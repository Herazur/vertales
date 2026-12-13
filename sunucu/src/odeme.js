// Jeton satışı: paketler, Stripe Checkout, Stripe bildirim imzası ve siparişin cüzdana işlenmesi.
// Stripe'a SDK'sız, doğrudan HTTPS ile bağlanılır. Tutarlar kuruş cinsindendir.

export const PARA_BIRIMI = "try";
// Ön bilgilendirme ve mesafeli satış metninin sürümü. Metin değişince güncelle; her sipariş onaylanan sürümü saklar.
export const SATIS_METNI_SURUM = "2026-12-11";

// Fiyatlar vergiler dahil son fiyattır. Stripe işlem başına sabit ücret de aldığı için küçük paketlerde kesinti oranı yüksektir.
export const PAKETLER = [
  { id: "j30", jeton: 30, bonus: 0, tutar: 4999 },
  { id: "j100", jeton: 100, bonus: 10, tutar: 14999, etiket: "En çok alınan" },
  { id: "j300", jeton: 300, bonus: 45, tutar: 39999 },
  { id: "j600", jeton: 600, bonus: 120, tutar: 74999, etiket: "En avantajlı" }
];
export const paketGetir = id => PAKETLER.find(p => p.id === id) || null;

const tl = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
export const tutarYaz = kurus => tl.format(kurus / 100);

export function stripeTestModu(env) {
  const mod = /^(?:sk|rk)_(test|live)_[A-Za-z0-9]+$/.exec(env.STRIPE_SECRET_KEY || "")?.[1];
  return mod ? mod === "test" : null;
}

// Satışın açılması için gerekenler. Eksikler yönetim panelinde listelenir.
export function satisDurumu(env, ozellik, { gelistirme = false } = {}) {
  const eksik = [];
  if (!ozellik.jeton) eksik.push("OZELLIK_JETON");
  if (!ozellik.jetonSatis) eksik.push("OZELLIK_JETON_SATIS");
  const test = stripeTestModu(env);
  if (test === null || test !== gelistirme) eksik.push(gelistirme ? "STRIPE_SECRET_KEY (test)" : "STRIPE_SECRET_KEY (canlı)");
  if (!/^whsec_[A-Za-z0-9]+$/.test(env.STRIPE_WEBHOOK_SECRET || "")) eksik.push("STRIPE_WEBHOOK_SECRET");
  if (!String(env.YASAL_UNVAN || "").trim()) eksik.push("YASAL_UNVAN");
  if (!String(env.YASAL_ADRES || "").trim()) eksik.push("YASAL_ADRES");
  return { acik: !eksik.length, eksik, test: test === true };
}

// ---- Stripe API ----
// { a: [{ b: 1 }] } → "a[0][b]=1"
export function formKodla(nesne, onek = "", parcalar = new URLSearchParams()) {
  for (const [ad, deger] of Object.entries(nesne)) {
    if (deger == null) continue;
    const anahtar = onek ? `${onek}[${ad}]` : ad;
    if (typeof deger === "object") formKodla(deger, anahtar, parcalar);
    else parcalar.append(anahtar, String(deger));
  }
  return parcalar;
}

export async function stripe(env, yol, { govde = null, tekrar = "", surum = "" } = {}) {
  const basliklar = { authorization: `Bearer ${env.STRIPE_SECRET_KEY}` };
  if (surum) basliklar["Stripe-Version"]=surum;
  if (govde) basliklar["content-type"] = "application/x-www-form-urlencoded";
  if (tekrar) basliklar["idempotency-key"] = tekrar;
  const yanit = await fetch(`https://api.stripe.com/v1${yol}`, {
    method: govde ? "POST" : "GET", headers: basliklar, body: govde ? formKodla(govde).toString() : undefined,
    redirect: "manual", signal: AbortSignal.timeout(10000)
  });
  const veri = await yanit.json().catch(() => null);
  if (!yanit.ok || !veri) throw new Error(`Stripe HTTP ${yanit.status}`);
  return veri;
}

// Okuru Stripe'ın ödeme sayfasına gönderen Checkout oturumu (1 saat geçerli)
export function odemeOturumuAc(env, siparis, donus) {
  const ad = `${siparis.jeton} ${env.SITE_ADI} jetonu`;
  return stripe(env, "/checkout/sessions", {
    tekrar: `oturum-${siparis.id}`,
    govde: {
      mode: "payment",
      client_reference_id: siparis.id,
      customer_email: siparis.eposta,
      locale: "tr",
      submit_type: "pay",
      success_url: `${donus}&oturum={CHECKOUT_SESSION_ID}`,
      cancel_url: `${donus}&vazgec=1`,
      expires_at: Math.floor(siparis.olusturma / 1000) + 3600,
      line_items: [{
        quantity: 1,
        price_data: {
          currency: siparis.para_birimi,
          unit_amount: siparis.tutar,
          product_data: { name: ad }
        }
      }],
      metadata: { siparis: siparis.id },
      payment_intent_data: { description: ad, metadata: { siparis: siparis.id } }
    }
  });
}

export const oturumGetir = (env, id) => stripe(env, `/checkout/sessions/${encodeURIComponent(id)}`);

export const iadeEt = (env, siparis) =>
  stripe(env, "/refunds", { tekrar: `iade-${siparis.id}`, govde: { payment_intent: siparis.odeme, metadata: { siparis: siparis.id } } });

// Stripe-Signature: "t=1700000000,v1=<hex>,v1=<hex>". Gövde, JSON.parse'tan önceki ham metin olmalı.
const kodla = new TextEncoder();
export async function imzaDogrula(govde, baslik, sir, { simdi = Date.now(), tolerans = 300 } = {}) {
  if (!sir || !baslik) return false;
  let t = "";
  const imzalar = [];
  for (const parca of String(baslik).split(",")) {
    const i = parca.indexOf("=");
    const [ad, deger] = [parca.slice(0, i).trim(), parca.slice(i + 1).trim()];
    if (ad === "t") t = deger;
    else if (ad === "v1" && /^[0-9a-f]{64}$/i.test(deger)) imzalar.push(Uint8Array.from(deger.match(/../g), h => parseInt(h, 16)));
  }
  if (!/^\d+$/.test(t) || !imzalar.length || Math.abs(simdi / 1000 - Number(t)) > tolerans) return false;
  const anahtar = await crypto.subtle.importKey("raw", kodla.encode(sir), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const veri = kodla.encode(`${t}.${govde}`);
  for (const imza of imzalar) {
    if (await crypto.subtle.verify("HMAC", anahtar, imza, veri)) return true;
  }
  return false;
}

// ---- Siparişler ----
export const siparisNo = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, "0")).join("");
export const SIPARIS_DESENI = /^[a-f0-9]{24}$/;
export const OTURUM_DESENI = /^cs_(?:test|live)_[A-Za-z0-9]+$/;
const ODEME_DESENI = /^pi_[A-Za-z0-9]+$/;
const stripeKimligi = deger => typeof deger === "string" ? deger : deger?.id || "";

export const siparisGetir = (env, id) => env.DB.prepare("SELECT * FROM odemeler WHERE id = ?").bind(String(id || "")).first();

export function siparisOlustur(env, { id, kullanici, paket, devam, test, simdi = Date.now() }) {
  return env.DB.prepare(`INSERT INTO odemeler (id, kullanici_id, eposta, paket, jeton, tutar, para_birimi, onay, olusturma, devam, test)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING`)
    .bind(id, kullanici.id, kullanici.eposta, paket.id, paket.jeton + paket.bonus, paket.tutar, PARA_BIRIMI, SATIS_METNI_SURUM, simdi, devam, Number(test)).run();
}

export const siparisOturumu = (env, id, oturum) =>
  env.DB.prepare("UPDATE odemeler SET oturum = ? WHERE id = ? AND oturum IS NULL").bind(oturum, id).run();

export function oturumSipariseAit(s, o) {
  return Boolean(s && o && OTURUM_DESENI.test(o.id) && o.id.startsWith(s.test ? "cs_test_" : "cs_live_") &&
    o.livemode === !s.test && o.mode === "payment" && o.client_reference_id === s.id && o.metadata?.siparis === s.id &&
    (!s.oturum || s.oturum === o.id) && o.amount_total === s.tutar && o.currency === s.para_birimi);
}

export const siparisIptal = (env, id) =>
  env.DB.prepare("UPDATE odemeler SET durum = 'iptal' WHERE id = ? AND durum = 'bekliyor'").bind(String(id || "")).run();

// Ödenmiş Checkout oturumunu siparişe işler. Aynı oturum kaç kez gelirse gelsin jeton bir kez yüklenir.
export async function oturumuIsle(env, oturum) {
  if (!SIPARIS_DESENI.test(oturum?.client_reference_id || "")) return null;
  const s = await siparisGetir(env, oturum.client_reference_id);
  if (!oturumSipariseAit(s, oturum)) return null;
  const odeme = stripeKimligi(oturum.payment_intent);
  if (oturum.status !== "complete" || oturum.payment_status !== "paid" || !ODEME_DESENI.test(odeme)) return s;
  if (!["bekliyor", "iptal"].includes(s.durum)) return s;
  const simdi = Date.now();
  const db = env.DB;
  const [, guncelleme] = await db.batch([
    db.prepare(`INSERT INTO cuzdan (kullanici_id, miktar, neden, referans, olusturma)
      SELECT kullanici_id, jeton + CASE WHEN ?5=1 AND NOT EXISTS(SELECT 1 FROM cuzdan cc WHERE cc.kullanici_id=odemeler.kullanici_id AND cc.neden='satin_alma') THEN CAST(jeton/5 AS INTEGER) ELSE 0 END, 'satin_alma', 'odeme:' || id, ?2 FROM odemeler
      WHERE id = ?1 AND durum IN ('bekliyor', 'iptal') AND kullanici_id IS NOT NULL
        AND (oturum IS NULL OR oturum = ?3) AND (odeme IS NULL OR odeme = ?4)
      ON CONFLICT DO NOTHING`).bind(s.id, simdi, oturum.id, odeme, Number(env.MOBIL_ILK_BONUS==="1")),
    db.prepare(`UPDATE odemeler SET durum = 'odendi', oturum = ?2, odeme = ?3, odeme_zamani = ?4
      WHERE id = ?1 AND durum IN ('bekliyor', 'iptal') AND (oturum IS NULL OR oturum = ?2) AND (odeme IS NULL OR odeme = ?3)`)
      .bind(s.id, oturum.id, odeme, simdi)
  ]);
  if (guncelleme.meta.changes) console.log(JSON.stringify({ olay: "odeme_alindi", siparis: s.id, tutar: s.tutar }));
  return siparisGetir(env, s.id);
}

// İade/itiraz bildirimi Checkout bildiriminden önce gelirse sipariş bağlantısı PaymentIntent'tan alınır.
async function siparisOdemeden(env, odeme) {
  if (!ODEME_DESENI.test(odeme)) return null;
  const kayitli = await env.DB.prepare("SELECT * FROM odemeler WHERE odeme = ?").bind(odeme).first();
  if (kayitli) return kayitli;
  const niyet = await stripe(env, `/payment_intents/${odeme}`);
  const id = niyet.metadata?.siparis;
  if (!SIPARIS_DESENI.test(id || "")) return null;
  const s = await siparisGetir(env, id);
  return s && (!s.odeme || s.odeme === odeme) && niyet.id === odeme && niyet.status === "succeeded" &&
    niyet.livemode === !s.test && niyet.amount_received === s.tutar && niyet.currency === s.para_birimi ? s : null;
}

// İade ya da ödeme itirazında yüklenen jetonu geri alır. Okur jetonu harcadıysa bakiyesi eksiye düşer.
export async function odemeGeriAl(env, s, odeme, durum) {
  const simdi = Date.now();
  const db = env.DB;
  const [, guncelleme] = await db.batch([
    db.prepare(`INSERT INTO cuzdan (kullanici_id, miktar, neden, referans, olusturma)
      SELECT kullanici_id, -COALESCE((SELECT miktar FROM cuzdan WHERE neden='satin_alma' AND referans='odeme:'||odemeler.id AND kullanici_id=odemeler.kullanici_id),jeton), 'iade', 'odeme:' || id, ?2 FROM odemeler
      WHERE id = ?1 AND odeme = ?3 AND durum = 'odendi' AND kullanici_id IS NOT NULL
      ON CONFLICT DO NOTHING`).bind(s.id, simdi, odeme),
    db.prepare(`UPDATE odemeler SET durum = ?2, iade_zamani = ?3, odeme = ?4
      WHERE id = ?1 AND durum IN ('bekliyor', 'iptal', 'odendi') AND (odeme IS NULL OR odeme = ?4)`)
      .bind(s.id, durum, simdi, odeme)
  ]);
  if (guncelleme.meta.changes) console.log(JSON.stringify({ olay: "odeme_geri_alindi", odeme, durum }));
  return guncelleme.meta.changes > 0;
}

// Kısmi veya bekleyen iadeyi tam iade sayma. Birkaç kısmi iade toplam tutarı karşılayabilir.
export async function tamIadeyiIsle(env, s, odeme) {
  if (s.durum === "iade") return true;
  const sorgu = new URLSearchParams({ payment_intent: odeme, limit: "100" });
  let toplam = 0;
  for (;;) {
    const { data, has_more } = await stripe(env, `/refunds?${sorgu}`);
    toplam += data.filter(iade => iade.status === "succeeded" && iade.currency === s.para_birimi)
      .reduce((tutar, iade) => tutar + iade.amount, 0);
    if (toplam >= s.tutar) {
      await odemeGeriAl(env, s, odeme, "iade");
      return true;
    }
    if (!has_more || !data.length) return false;
    sorgu.set("starting_after", data.at(-1).id);
  }
}

// Stripe bildirimleri (webhook). Desteklenmeyen olaylar sessizce kabul edilir.
export async function bildirimIsle(env, olay) {
  const n = olay?.data?.object || {};
  switch (olay?.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      await oturumuIsle(env, n);
      break;
    case "checkout.session.expired":
    case "checkout.session.async_payment_failed": {
      if (!SIPARIS_DESENI.test(n.client_reference_id || "")) break;
      const s = await siparisGetir(env, n.client_reference_id);
      if (oturumSipariseAit(s, n)) await siparisIptal(env, s.id);
      break;
    }
    case "charge.refunded":
    case "refund.created":
    case "refund.updated": {
      if (olay.type === "charge.refunded" ? !n.refunded : n.status !== "succeeded") break;
      const odeme = stripeKimligi(n.payment_intent);
      const s = await siparisOdemeden(env, odeme);
      if (s && s.test === Number(!olay.livemode) && s.durum !== "itiraz") await tamIadeyiIsle(env, s, odeme);
      break;
    }
    case "charge.dispute.created": {
      const odeme = stripeKimligi(n.payment_intent);
      const s = await siparisOdemeden(env, odeme);
      if (s && s.test === Number(!olay.livemode)) await odemeGeriAl(env, s, odeme, "itiraz");
      break;
    }
  }
}
