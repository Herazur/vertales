import { stripe, stripeTestModu, satisDurumu, siparisNo, OTURUM_DESENI } from "./odeme.js";
import { denemeAsildi, denemeKaydet } from "./oturum.js";

// Tüm tutarlar kuruş. Formdan gelen fiyat yalnızca kullanıcının gördüğü özeti doğrular.
export const TARIFE = Object.freeze({ dahil: 20, taban: 34900, ek: 1500 });
export const TARIFE_SURUM = "studio-1";
export const studioTutar = (bolum, panel) =>
  bolum * (TARIFE.taban + Math.max(0, panel - TARIFE.dahil) * TARIFE.ek);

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
    (id,kullanici_id,istek,taslak,tutar,tarife,test,olusturma) VALUES(?,?,?,?,?,?,?,?)
    ON CONFLICT(kullanici_id,istek) DO NOTHING`)
    .bind(siparisNo(), kullanici.id, d.istek, JSON.stringify(d), studioTutar(d.bolum, d.panel),
      TARIFE_SURUM, Number(stripeTestModu(env)), Date.now()).run();
  if (r.meta.changes) await denemeKaydet(env, sinir);
  return bul();
}

function eslesir(s, o) {
  return Boolean(s && o && OTURUM_DESENI.test(o.id) && o.id.startsWith(s.test ? "cs_test_" : "cs_live_") &&
    (!s.oturum || s.oturum === o.id) && o.mode === "payment" && o.livemode === !s.test &&
    o.client_reference_id === "studio_" + s.id && o.metadata?.studio === s.id &&
    o.currency === "try" && o.amount_total === s.tutar);
}

const API = "2026-11-18.endive";
export async function studioCheckout(c, s) {
  const { env } = c;
  if (s.test !== Number(stripeTestModu(env)) || s.durum !== "bekliyor" || !s.taslak) return null;
  if (s.oturum) return studioKontrol(env, s);
  if (Date.now() - s.olusturma > 25 * 60000) return null;
  const d = JSON.parse(s.taslak);
  const donus = c.url.origin + studioYolu(s.id);
  const ad = `Vertales Studio · ${d.bolum} bölüm × ${d.panel} panel`;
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
  const pi = typeof o.payment_intent === "string" ? o.payment_intent : o.payment_intent?.id;
  if (!pi) return false;
  const s = await env.DB.prepare("SELECT * FROM studio_siparisler WHERE odeme=?").bind(pi).first();
  if (!s) return false;
  const tam = olay.type === "charge.refunded" ? o.refunded : o.status === "succeeded" && o.amount === s.tutar;
  if (olay.livemode === !s.test && (itiraz || tam)) {
    await env.DB.prepare("UPDATE studio_siparisler SET durum=? WHERE id=? AND durum='odendi'")
      .bind(itiraz ? "itiraz" : "iade", s.id).run();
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
