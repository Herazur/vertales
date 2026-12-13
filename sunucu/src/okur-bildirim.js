import { buildPushPayload } from "@block65/webcrypto-web-push";
import { expoAdresi, expoGonder, expoKontrol } from "./mobil-bildirim.js";
import { ayniKaynak, bildir, formOku, json, jsonOku, yonlendir } from "./cekirdek.js";
import { OTURUM_CEREZ, rastgeleJeton, sha256Hex } from "./oturum.js";
import { GUN_MS } from "./yardimci.js";
import { html } from "./html.js";
import { epostaGonder } from "./eposta.js";
import { sayfa } from "./sayfalar/kabuk.js";

export const OKUR_CRON = "*/10 * * * *";
export const postaAcik = env => env.OKUR_EPOSTA === "1" && Boolean(env.EPOSTA && env.EPOSTA_GONDEREN);
export const pushAnahtari = env => env.WEB_PUSH_KEYS ? JSON.parse(env.WEB_PUSH_KEYS).publicKey : "";

function gecerliAdres(adres) {
  try {
    if (typeof adres !== "string" || adres.length > 2048) return false;
    const u = new URL(adres);
    return u.protocol === "https:" && !u.port && !u.username && !u.password && !u.hash && u.pathname.length > 1 &&
      /^(?:fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|(?:[\w-]+\.)*push\.apple\.com|(?:[\w-]+\.)+notify\.windows\.com)$/.test(u.hostname);
  } catch { return false; }
}

async function gecerliAnahtarlar(keys) {
  if (!/^[a-zA-Z0-9_-]{87}$/.test(keys?.p256dh || "") || !/^[a-zA-Z0-9_-]{22}$/.test(keys?.auth || "")) return false;
  try {
    const bytes = Uint8Array.from(atob(keys.p256dh.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
    await crypto.subtle.importKey("raw", bytes, { name: "ECDH", namedCurve: "P-256" }, false, []);
    return true;
  } catch { return false; }
}

export async function pushTercihi(c) {
  if (!ayniKaynak(c)) return json(c, {}, 403);
  if (!c.kullanici) return json(c, {}, 401);
  const { islem, endpoint, keys } = (await jsonOku(c)) || {};
  const db = c.env.DB, id = c.kullanici.id;
  if (islem === "hepsini-kapat") {
    await db.prepare("DELETE FROM okur_kanallari WHERE kullanici_id = ? AND tur = 'push'").bind(id).run();
    return json(c, { acik: false });
  }
  if (!gecerliAdres(endpoint)) return json(c, {}, 400);
  if (islem === "durum") {
    const kayit = await db.prepare("SELECT 1 FROM okur_kanallari WHERE tur = 'push' AND adres = ? AND kullanici_id = ?").bind(endpoint, id).first();
    return json(c, { acik: Boolean(kayit) });
  }
  if (islem === "kapat") {
    await db.prepare("DELETE FROM okur_kanallari WHERE tur = 'push' AND adres = ? AND kullanici_id = ?").bind(endpoint, id).run();
    return json(c, { acik: false });
  }
  if (!pushAnahtari(c.env) || islem !== "ac" || !(await gecerliAnahtarlar(keys))) return json(c, {}, 400);
  const sonuc = await db.prepare(`INSERT INTO okur_kanallari (kullanici_id, tur, adres, anahtarlar, baslangic, oturum)
    SELECT ?1, 'push', ?2, ?3, ?4, ?5 WHERE (SELECT COUNT(*) FROM okur_kanallari WHERE kullanici_id = ?1 AND tur = 'push' AND adres != ?2) < 10
    ON CONFLICT(adres) DO UPDATE SET kullanici_id = excluded.kullanici_id, anahtarlar = excluded.anahtarlar, oturum = excluded.oturum, baslangic = excluded.baslangic`)
    .bind(id, endpoint, JSON.stringify({ p256dh: keys.p256dh, auth: keys.auth }), Date.now(), await sha256Hex(c.cerezler[OTURUM_CEREZ])).run();
  return json(c, { acik: Boolean(sonuc.meta.changes) }, sonuc.meta.changes ? 200 : 429);
}

const ayarlar = "/oduller#bildirimler";
export async function postaTercihi(c) {
  if (!c.kullanici || !ayniKaynak(c)) return json(c, {}, 403);
  const { id, eposta } = c.kullanici;
  const db = c.env.DB;
  const form = await formOku(c);
  const islem = form.get("islem");
  const simdi = Date.now();
  if (islem === "kapat") {
    await db.prepare("DELETE FROM okur_kanallari WHERE kullanici_id = ? AND tur = 'eposta'").bind(id).run();
    bildir(c, "E-posta bildirimleri kapatıldı.");
  } else if (!postaAcik(c.env)) {
    bildir(c, "E-posta bildirimleri şu an kapalı.");
  } else if (islem === "onay") {
    const sonuc = await db.prepare(`UPDATE okur_kanallari SET onay = NULL, baslangic = ?1 WHERE kullanici_id = ?2 AND tur = 'eposta'
      AND onay = ?3 AND baslangic > ?4`).bind(simdi, id, await sha256Hex(form.get("kod") || ""), simdi - GUN_MS).run();
    bildir(c, sonuc.meta.changes ? "E-posta bildirimleri açıldı." : "Bağlantı geçersiz veya süresi dolmuş.");
  } else if (islem === "ac") {
    const kod = rastgeleJeton();
    const kayit = await db.prepare(`INSERT INTO okur_kanallari (kullanici_id, tur, adres, onay, baslangic)
      VALUES (?1, 'eposta', ?2, ?3, ?4) ON CONFLICT(adres) DO UPDATE SET onay = excluded.onay, baslangic = excluded.baslangic
      WHERE onay IS NOT NULL AND baslangic < ?5`).bind(id, "eposta:" + id, await sha256Hex(kod), simdi, simdi - 15 * 60000).run();
    if (!kayit.meta.changes) bildir(c, "Son gönderilen bağlantıyı kullan veya 15 dakika bekle.");
    else {
      const bag = "https://vertales.com/bildirim-onay?kod=" + kod;
      const gitti = await epostaGonder(c.env, { kime: eposta, konu: "Vertales · Bölüm bildirimlerini onayla",
        metin: `Takip ettiğin serilerin bildirimlerini açmak için 24 saat içinde onayla. Bu isteği sen yapmadıysan e-postayı yok say.\n${bag}`,
        htmlMetin: String(html`<p>Takip ettiğin serilerin bildirimlerini açmak için 24 saat içinde <a href="${bag}">onayla</a>. Bu isteği sen yapmadıysan e-postayı yok say.</p>`) });
      bildir(c, gitti ? "Gelen kutundaki bağlantıyla onayla." : "E-posta gönderilemedi. Daha sonra tekrar dene.");
    }
  }
  return yonlendir(c, ayarlar);
}

export function postaOnay(c) {
  if (!c.kullanici) return yonlendir(c, "/giris?devam=" + encodeURIComponent(c.url.pathname + c.url.search));
  return sayfa(c, { baslik: "Bölüm bildirimleri", robots: "noindex", govde: html`<div class="kap dar dikey-bosluk">
    <form action="/bildirim/eposta" method="post" class="panel form"><h1>Bölüm bildirimleri</h1>
    <p>Abone olduğun seriler için ${c.kullanici.eposta} adresine e-posta gönderilsin mi?</p>
    <input type="hidden" name="kod" value="${c.sorgu.get("kod")}">
    <button name="islem" value="onay" class="btn btn-ana">Onayla</button></form></div>` });
}

export async function gonder(env, is) {
  const yol = `/seri/${is.slug}/${is.no}`+(is.duyuru?'?duyuru='+is.duyuru:'');
  const baslik = `${is.seri} · Bölüm ${is.no}`.replace(/[\r\n]/g, " ");
  const metin = is.mesaj || (is.evre === "erken" ? "Yeni bölüm erken erişimde." : "Yeni bölüm ücretsiz yayında.");
  if (is.tur === "eposta") {
    if (!postaAcik(env)) return "dur";
    const url = "https://vertales.com" + yol;
    const kapat = "https://vertales.com" + ayarlar;
    const ok = await epostaGonder(env, { kime: is.eposta, konu: baslik,
      metin: `${metin}\n${url}\nBildirimleri kapatmak için ${kapat}`,
      htmlMetin: String(html`<h2>${baslik}</h2><p>${metin}</p><a href="${url}">Bölümü oku</a><p><a href="${kapat}">Bildirimleri yönet</a></p>`) });
    return ok ? "tamam" : "tekrar";
  }
  if (expoAdresi(is.adres)) return expoGonder(env, is, baslik, metin);
  if (!gecerliAdres(is.adres)) return "sil";
  const payload = await buildPushPayload({ data: { baslik, metin, yol, etiket: `b${is.bolum}-${is.evre}` }, options: { ttl: 86400 } },
    { endpoint: is.adres, keys: JSON.parse(is.anahtarlar) },
    { ...JSON.parse(env.WEB_PUSH_KEYS), subject: "mailto:" + env.ILETISIM_EPOSTA });
  const yanit = await fetch(is.adres, { ...payload, redirect: "manual", signal: AbortSignal.timeout(8000) });
  if (yanit.status === 404 || yanit.status === 410) return "sil";
  return yanit.ok ? "tamam" : "tekrar";
}

// Bildirimler yalnızca hem seri aboneliği hem de kanal izni verildikten sonraki yayınlar için.
export async function okurBildirimleri(env, simdi = Date.now()) {
  const mobil = env.MOBIL_PUSH === "1";
  if (!pushAnahtari(env) && !postaAcik(env) && !mobil) return;
  if (mobil) await expoKontrol(env, simdi).catch(() => console.warn("Expo teslim durumu alınamadı"));
  const db = env.DB;
  const { results } = await db.prepare(`WITH yayinlar AS (
    SELECT b.id bolum, s.ad seri, s.slug, s.id seri_id, b.no,
      CASE WHEN b.erisim = 'erken' AND b.serbest > ?1 THEN 'erken' ELSE 'ucretsiz' END evre,
      MAX(COALESCE(b.ilk_yayim, b.olusturma), CASE WHEN b.erisim = 'erken' AND b.serbest <= ?1 THEN b.serbest ELSE b.yayin END) zaman
    FROM bolumler b JOIN seriler s ON s.id = b.seri_id
    WHERE b.durum = 'yayinda' AND b.yayin <= ?1 AND b.sayfa_sayisi > 0 AND s.bicim = 'webtoon'
      AND s.durum IN ('devam','tamamlandi') AND (b.erisim = 'ucretsiz' OR (b.erisim = 'erken' AND (b.serbest <= ?1 OR ?5)))
  )
  SELECT y.*, k.id kanal, k.adres, k.anahtarlar, k.tur, u.eposta, k.baslangic
    FROM okur_kanallari k JOIN kullanicilar u ON u.id = k.kullanici_id
    JOIN abonelikler a ON a.kullanici_id = k.kullanici_id JOIN yayinlar y ON y.seri_id = a.seri_id
    LEFT JOIN okur_iletileri i ON i.kanal = k.id AND i.bolum_id = y.bolum AND i.tur = y.evre
    WHERE k.onay IS NULL AND ((k.tur = 'push' AND (CASE WHEN k.adres LIKE 'Exp%' THEN ?6 ELSE ?3 END)
      AND EXISTS (SELECT 1 FROM oturumlar o WHERE o.kimlik = k.oturum AND o.bitis > ?1)) OR (k.tur = 'eposta' AND ?4))
      AND y.zaman > MAX(k.baslangic, a.olusturma, ?2) AND y.zaman <= ?1
      AND (i.kanal IS NULL OR (i.tekrar <= ?1 AND i.deneme < 3))
      AND NOT EXISTS (SELECT 1 FROM kilitler l WHERE l.kullanici_id = k.kullanici_id AND l.bolum_id = y.bolum)
    ORDER BY y.zaman, k.id LIMIT 10`)
    .bind(simdi, simdi - GUN_MS, Number(Boolean(pushAnahtari(env))), Number(postaAcik(env)), Number(env.OZELLIK_JETON === "1"), Number(mobil)).all();
  for (const is of results) {
    const al = await db.prepare(`INSERT INTO okur_iletileri (kanal, bolum_id, tur)
      SELECT ?1, ?2, ?3 WHERE EXISTS (SELECT 1 FROM okur_kanallari k JOIN abonelikler a ON k.kullanici_id = a.kullanici_id
        WHERE k.id = ?4 AND k.baslangic = ?5 AND k.onay IS NULL AND a.seri_id = ?6 AND a.olusturma < ?7)
      ON CONFLICT(kanal, bolum_id, tur) DO UPDATE SET deneme = deneme + 1, tekrar = NULL
        WHERE tekrar <= ?8 AND deneme < 3`)
      .bind(is.kanal, is.bolum, is.evre, is.kanal, is.baslangic, is.seri_id, is.zaman, simdi).run();
    if (!al.meta.changes) continue;
    const sonuc = await gonder(env, is).catch(() => {
      console.warn(JSON.stringify({ olay: "okur_bildirim_hatasi", kanal: is.tur }));
      return "tekrar";
    });
    if (sonuc === "sil") await db.prepare("DELETE FROM okur_kanallari WHERE id = ? AND baslangic = ?").bind(is.kanal, is.baslangic).run();
    if (sonuc === "tekrar") await db.prepare("UPDATE okur_iletileri SET tekrar = ? WHERE kanal = ? AND bolum_id = ? AND tur = ?")
      .bind(simdi + 600000, is.kanal, is.bolum, is.evre).run();
  }
}
