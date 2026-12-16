import { stripe, stripeTestModu, satisDurumu, siparisNo, OTURUM_DESENI, SIPARIS_DESENI } from "./odeme.js";
import { denemeAsildi, denemeKaydet } from "./oturum.js";

// TL tutarları kuruş cinsinden. Bir bölümde ilk 20 panel tek fiyat.
export const KALITELER = {
  "1K": { ad: "Standart", taban: 24900, ek: 1000, jeton: 230, ekJeton: 9 },
  "2K": { ad: "HD", taban: 34900, ek: 1500, jeton: 320, ekJeton: 14 },
  "4K": { ad: "Premium", taban: 49900, ek: 2300, jeton: 460, ekJeton: 21 },
  "8K": { ad: "Ultra", taban: 94900, ek: 4600, jeton: 850, ekJeton: 42 }
};
export const TARIFE = { dahil: 20, ...KALITELER["1K"] };
export const TARIFE_SURUM = "studio-2";
export function studioTutar(bolum, panel, kalite = "1K", yontem = "kart") {
  const k = KALITELER[kalite];
  const ek = Math.max(0, panel - TARIFE.dahil);
  return bolum * (yontem === "jeton" ? k.jeton + ek * k.ekJeton : k.taban + ek * k.ek);
}

// Okuma harcamaları önce o anda eldeki ücretsiz jetonları tüketir.
// En düşük kümülatif fark, daha sonra alınan hediyelerin harcanmış ücretli
// bakiyeyi geri getirmesini önler. İadeler ve Studio daima ücretli kısımdan düşer.
const UYGUN_BAKIYE = `SELECT MAX(0, MIN(COALESCE(SUM(miktar),0),
  COALESCE(SUM(ucretli),0) + MIN(0,COALESCE(MIN(serbest),0)))) AS uygun
  FROM (
    SELECT miktar, ucretli, SUM(CASE WHEN ucretli=0 AND neden!='satin_alma' THEN miktar ELSE 0 END)
      OVER (ORDER BY id ROWS UNBOUNDED PRECEDING) AS serbest
    FROM (
      SELECT c.id, c.neden, c.miktar, CASE
        WHEN c.neden='satin_alma' AND (
          (o.test=?2 AND o.durum IN ('odendi','iade','itiraz') AND o.odeme IS NOT NULL)
          OR m.ozet IS NOT NULL) THEN c.miktar
        WHEN c.miktar<0 AND (c.neden='iade' OR (c.neden='duzeltme' AND c.referans GLOB 'studio:*')) THEN c.miktar
        ELSE 0 END AS ucretli
      FROM cuzdan c
      LEFT JOIN odemeler o ON o.id=substr(c.referans,7) AND c.referans GLOB 'odeme:*' AND o.kullanici_id=c.kullanici_id
      LEFT JOIN mobil_makbuz m ON m.ozet=substr(c.referans,7) AND c.referans GLOB 'mobil:*' AND m.kullanici_id=c.kullanici_id
      WHERE c.kullanici_id=?1
    )
  )`;

export async function studioBakiye(c) {
  if (!c.kullanici) return 0;
  const r = await c.env.DB.prepare(UYGUN_BAKIYE).bind(c.kullanici.id, Number(c.gelistirme)).first();
  return r.uygun;
}

// Aynı D1 işlemi içinde bakiyeyi yeniden oku, siparişi oluştur, jetonu düş ve talebi ilet.
// Sadece bu denemede oluşturulan rastgele sipariş kimliği harcama yapabilir.
export async function studioJetonOde(c, d) {
  const db = c.env.DB;
  const id = siparisNo();
  const uid = c.kullanici.id;
  const tutar = studioTutar(d.bolum, d.panel, d.kalite);
  const jeton = studioTutar(d.bolum, d.panel, d.kalite, "jeton");
  const zaman = Date.now();
  const [siparis] = await db.batch([
    db.prepare(`INSERT INTO studio_siparisler
      (id,kullanici_id,istek,kalite,tutar,tarife,test,durum,yontem,jeton,olusturma,odeme_zamani)
      SELECT ?3,?1,?4,?5,?6,?7,?2,'odendi','jeton',?8,?9,?9
      WHERE ?8 <= (${UYGUN_BAKIYE}) AND NOT EXISTS (
        SELECT 1 FROM studio_talepler WHERE kullanici_id=?1 AND istek=?4)
      ON CONFLICT(kullanici_id,istek) DO NOTHING`)
      .bind(uid, Number(c.gelistirme), id, d.istek, d.kalite, tutar, TARIFE_SURUM, jeton, zaman),
    db.prepare(`INSERT INTO cuzdan(kullanici_id,miktar,neden,referans,olusturma)
      SELECT kullanici_id,-jeton,'duzeltme','studio:'||id,olusturma FROM studio_siparisler WHERE id=?`).bind(id),
    db.prepare(`INSERT INTO studio_talepler(kullanici_id,istek,tarz,bolum,panel,baslik,hikaye,notlar,olusturma,guncelleme)
      SELECT kullanici_id,istek,?,?,?,?,?,?,olusturma,olusturma FROM studio_siparisler WHERE id=?`)
      .bind(d.tarz,d.bolum,d.panel,d.baslik,d.hikaye,d.notlar,id)
  ]);
  if (siparis.meta.changes) return { id, yontem: "jeton", durum: "odendi" };
  return db.prepare("SELECT id,yontem,durum FROM studio_siparisler WHERE kullanici_id=? AND istek=?")
    .bind(uid, d.istek).first();
}

export const studioAcik = c => c.env.STUDIO_SATIS === "1" && satisDurumu(c.env, c.ozellik, c).acik;
export const studioYolu = id => `/studio/odeme/${id}`;
export const studioSiparis = (env, id) =>
  env.DB.prepare("SELECT * FROM studio_siparisler WHERE id=?").bind(id).first();

export async function studioKaydet(c, d) {
  const { env, kullanici } = c;
  const bul = () => env.DB.prepare("SELECT * FROM studio_siparisler WHERE kullanici_id=? AND istek=?")
    .bind(kullanici.id, d.istek).first();
  const eski = await bul();
  if (eski) return eski;
  const sinir = "studio:" + kullanici.id;
  if (await denemeAsildi(env, sinir)) return null;
  const r = await env.DB.prepare(`INSERT INTO studio_siparisler
    (id,kullanici_id,istek,taslak,tutar,tarife,test,olusturma,kalite) VALUES(?,?,?,?,?,?,?,?,?)
    ON CONFLICT(kullanici_id,istek) DO NOTHING`)
    .bind(siparisNo(), kullanici.id, d.istek, JSON.stringify(d), studioTutar(d.bolum, d.panel, d.kalite),
      TARIFE_SURUM, Number(stripeTestModu(env)), Date.now(), d.kalite).run();
  if (r.meta.changes) await denemeKaydet(env, sinir);
  return bul();
}

function eslesir(s, o) {
  return Boolean(s && s.yontem === "kart" && o && OTURUM_DESENI.test(o.id) && o.id.startsWith(s.test ? "cs_test_" : "cs_live_") &&
    (!s.oturum || s.oturum === o.id) && o.mode === "payment" && o.livemode === !s.test &&
    o.client_reference_id === "studio_" + s.id && o.metadata?.studio === s.id &&
    o.currency === "try" && o.amount_total === s.tutar);
}

const API = "2026-11-18.endive";
export async function studioCheckout(c, s) {
  const { env } = c;
  if (s.yontem !== "kart" || s.test !== Number(stripeTestModu(env)) || s.durum !== "bekliyor" || !s.taslak) return null;
  if (s.oturum) return studioKontrol(env, s);
  if (Date.now() - s.olusturma > 25 * 60000) return null;
  const d = JSON.parse(s.taslak);
  const donus = c.url.origin + studioYolu(s.id);
  const ad = `Vertales Studio · ${s.kalite} · ${d.bolum} bölüm × ${d.panel} panel`;
  const metadata = { studio: s.id };
  // Aynı anahtarla tekrarda bütün alanlar sabit kalır.
  const etiket = s.id.slice(0, 8).replace(/[0-9]/g, n => String.fromCharCode(103 + Number(n)));
  const o = await stripe(env, "/checkout/sessions", {
    surum: API, tekrar: "studio-" + s.id,
    govde: {
      mode: "payment", locale: "tr", submit_type: "pay", integration_identifier: "vertales_studio_" + etiket,
      client_reference_id: "studio_" + s.id, metadata, payment_intent_data: { metadata, description: ad },
      success_url: donus, cancel_url: donus + "?vazgec=1", expires_at: Math.floor(s.olusturma / 1000) + 3600,
      line_items: [{ quantity: 1, price_data: { currency: "try", unit_amount: s.tutar, product_data: { name: ad } } }]
    }
  });
  if (!eslesir(s, o)) throw new Error("Studio oturumu eşleşmedi");
  await env.DB.prepare("UPDATE studio_siparisler SET oturum=? WHERE id=? AND oturum IS NULL").bind(o.id, s.id).run();
  return o;
}

export async function studioKontrol(env, s) {
  if (!s.oturum || s.test !== Number(stripeTestModu(env))) return null;
  const o = await stripe(env, "/checkout/sessions/" + encodeURIComponent(s.oturum), { surum: API });
  if (!eslesir(s, o)) throw new Error("Studio oturumu eşleşmedi");
  await studioIsle(env, s, o);
  return o;
}

// İmzalı webhook ve sunucudan doğrulanan dönüş aynı işlemi kullanır.
// Ödeme durumu, özel taslağın taşınması ve kopyanın temizlenmesi tek D1 işlemi.
async function studioIsle(env, s, o, basarisiz = false) {
  if (!eslesir(s, o) || !["bekliyor", "isleniyor"].includes(s.durum)) return;
  const db = env.DB;
  const pi = typeof o.payment_intent === "string" ? o.payment_intent : o.payment_intent?.id;
  if (basarisiz || o.status === "expired") {
    await db.prepare(`UPDATE studio_siparisler SET durum='iptal'
      WHERE id=? AND durum IN ('bekliyor','isleniyor')`).bind(s.id).run();
    return;
  }
  if (o.status !== "complete") return;
  if (o.payment_status !== "paid") {
    await db.prepare("UPDATE studio_siparisler SET durum='isleniyor', oturum=? WHERE id=? AND durum='bekliyor'")
      .bind(o.id, s.id).run();
    return;
  }
  if (!/^pi_[a-zA-Z0-9]+$/.test(pi || "")) throw new Error("Studio ödeme referansı eksik");
  const zaman = Date.now();
  await db.batch([
    db.prepare(`UPDATE studio_siparisler SET durum='odendi', odeme=?, oturum=?, odeme_zamani=?
      WHERE id=? AND durum IN ('bekliyor','isleniyor') AND (oturum IS NULL OR oturum=?)`)
      .bind(pi, o.id, zaman, s.id, o.id),
    db.prepare(`INSERT INTO studio_talepler(kullanici_id,istek,tarz,bolum,panel,baslik,hikaye,notlar,olusturma,guncelleme)
      SELECT kullanici_id,istek,json_extract(taslak,'$.tarz'),json_extract(taslak,'$.bolum'),json_extract(taslak,'$.panel'),
        json_extract(taslak,'$.baslik'),json_extract(taslak,'$.hikaye'),json_extract(taslak,'$.notlar'),?,?
      FROM studio_siparisler WHERE id=? AND durum='odendi' AND odeme=? AND taslak IS NOT NULL AND kullanici_id IS NOT NULL
      ON CONFLICT(kullanici_id,istek) DO NOTHING`).bind(zaman, zaman, s.id, pi),
    db.prepare("UPDATE studio_siparisler SET taslak=NULL WHERE id=? AND durum='odendi' AND odeme=?").bind(s.id, pi)
  ]);
}

export async function studioOlay(env, olay) {
  const o = olay?.data?.object;
  if (!o) return false;
  if (olay.type?.startsWith("checkout.session.") && o.metadata?.studio) {
    const s = await studioSiparis(env, o.metadata.studio);
    if (["checkout.session.completed", "checkout.session.async_payment_succeeded",
      "checkout.session.async_payment_failed", "checkout.session.expired"].includes(olay.type)) {
      await studioIsle(env, s, o, olay.type.endsWith("failed"));
    }
    return true;
  }
  const itiraz = olay.type === "charge.dispute.created";
  if (!itiraz && !["charge.refunded", "refund.created", "refund.updated"].includes(olay.type)) return false;
  if (!itiraz && (olay.type === "charge.refunded" ? !o.refunded : o.status !== "succeeded")) return false;
  const pi = typeof o.payment_intent === "string" ? o.payment_intent : o.payment_intent?.id;
  if (!/^pi_[a-zA-Z0-9]+$/.test(pi || "")) return false;
  let s = await env.DB.prepare("SELECT * FROM studio_siparisler WHERE odeme=?").bind(pi).first();
  if (!s) {
    // Stripe iade veya itirazı Checkout onayından önce gönderebilir.
    // Jeton paketlerini kendi işleyicisine bırak, Studio bağını Stripe üzerinden doğrula.
    if (await env.DB.prepare("SELECT 1 FROM odemeler WHERE odeme=?").bind(pi).first()) return false;
    const niyet = await stripe(env, "/payment_intents/" + pi, { surum: API });
    const id = niyet.metadata?.studio;
    if (!SIPARIS_DESENI.test(id || "")) return false;
    s = await studioSiparis(env, id);
    if (!s || s.yontem !== "kart" || niyet.id !== pi || niyet.status !== "succeeded" ||
        niyet.livemode !== !s.test || niyet.currency !== "try" || niyet.amount_received !== s.tutar) return true;
  }
  const tam = olay.type === "charge.refunded" || (o.amount === s.tutar && o.currency === "try");
  if (olay.livemode === !s.test && (itiraz || tam)) {
    await env.DB.prepare(`UPDATE studio_siparisler SET durum=?, odeme=?, taslak=NULL
      WHERE id=? AND yontem='kart' AND (odeme IS NULL OR odeme=?) AND durum IN ('bekliyor','isleniyor','odendi')`)
      .bind(itiraz ? "itiraz" : "iade", pi, s.id, pi).run();
  }
  return true;
}

// İmzalı bildirim gecikmiş ve alıcı sekmeyi kapatmışsa bakım görevi Stripe'dan tekrar okur.
export async function studioBekleyenleriKontrolEt(env) {
  const test = stripeTestModu(env);
  if (test === null) return;
  const simdi = Date.now();
  const { results } = await env.DB.prepare(`SELECT * FROM studio_siparisler
    WHERE durum IN ('bekliyor','isleniyor') AND oturum IS NOT NULL AND test=?
    AND olusturma<? AND kontrol<? ORDER BY kontrol LIMIT 5`)
    .bind(Number(test), simdi - 3600000, simdi - 3600000).all();
  for (const s of results) {
    const kilit = await env.DB.prepare("UPDATE studio_siparisler SET kontrol=? WHERE id=? AND kontrol=?")
      .bind(simdi, s.id, s.kontrol).run();
    if (kilit.meta.changes) {
      try { await studioKontrol(env, s); }
      catch { console.error(JSON.stringify({ olay: "studio_kontrol_hatasi", siparis: s.id })); }
    }
  }
}
