// Veritabanı sorguları. Sayfalar doğrudan SQL yazmaz, buradaki işlevleri kullanır.
import { turleriAyir, trGunAnahtari, GUN_MS } from "./yardimci.js";

const seriHazirla = s => (s ? { ...s, turler: turleriAyir(s.turler) } : null);

const SERI_SECIM = `s.*,
  (SELECT MAX(COALESCE(b.serbest, b.yayin)) FROM bolumler b WHERE b.seri_id = s.id AND b.durum = 'yayinda' AND COALESCE(b.serbest, b.yayin) <= ?1) AS son_yayin,
  (SELECT MIN(b.yayin) FROM bolumler b WHERE b.seri_id = s.id AND b.durum = 'yayinda') AS ilk_yayin,
  (SELECT COUNT(*) FROM bolumler b WHERE b.seri_id = s.id AND b.durum = 'yayinda' AND b.yayin <= ?1) AS bolum_sayisi`;

const bicimKosulu = ozellik => (ozellik.dikeyDizi ? "" : "AND s.bicim = 'webtoon'");

// ---- Seriler ----
export async function seriler(env, ozellik, simdi = Date.now()) {
  const { results } = await env.DB.prepare(
    `SELECT ${SERI_SECIM} FROM seriler s WHERE s.durum != 'taslak' ${bicimKosulu(ozellik)} ORDER BY s.okunma DESC, s.id`
  ).bind(simdi).all();
  return results.map(seriHazirla);
}

export async function seriSluglaGetir(env, slug, ozellik, simdi = Date.now()) {
  const s = await env.DB.prepare(
    `SELECT ${SERI_SECIM} FROM seriler s WHERE s.slug = ?2 AND s.durum != 'taslak' ${bicimKosulu(ozellik)}`
  ).bind(simdi, slug).first();
  return seriHazirla(s);
}

export async function seriIdIleGetir(env, id) {
  return seriHazirla(await env.DB.prepare("SELECT * FROM seriler WHERE id = ?").bind(id).first());
}

export async function seriBolumleri(env, seriId, { taslakDahil = false } = {}) {
  const { results } = await env.DB.prepare(
    `SELECT id, seri_id, no, ad, aciklama, durum, yayin, erisim, fiyat, serbest, kucuk, sayfa_sayisi, video_url, video_sure, begeni, okunma
     FROM bolumler WHERE seri_id = ? ${taslakDahil ? "" : "AND durum = 'yayinda'"} ORDER BY no`
  ).bind(seriId).all();
  return results;
}

// Vitrindeki serilerin okuma hedeflerini ve varsa okurun ilerlemesini tek sorguda getir.
export async function vitrinBolumleri(env, seriIdleri, kullaniciId) {
  const { results } = await env.DB.prepare(
    `SELECT b.id, b.seri_id, b.no, b.erisim, b.yayin, b.serbest, b.fiyat,
            i.bolum_id, i.en_fazla, i.guncelleme
     FROM bolumler b LEFT JOIN ilerleme i ON i.bolum_id = b.id AND i.kullanici_id = ?
     WHERE b.durum = 'yayinda' AND b.seri_id IN (${seriIdleri.map(() => "?").join(",")})
     ORDER BY b.no`
  ).bind(kullaniciId ?? null, ...seriIdleri).all();
  return results;
}

export async function ilkWebtoonBolumleri(env) {
  const { results } = await env.DB.prepare(
    `SELECT b.seri_id, b.no, b.yayin, b.erisim, b.fiyat, b.serbest
     FROM seriler s JOIN bolumler b ON b.seri_id = s.id
     WHERE s.bicim = 'webtoon' AND s.durum NOT IN ('taslak', 'yakinda')
       AND b.durum = 'yayinda'
       AND b.no = (SELECT MIN(ilk.no) FROM bolumler ilk WHERE ilk.seri_id = s.id AND ilk.durum = 'yayinda')`
  ).all();
  return new Map(results.map(b => [b.seri_id, b]));
}

// En yakın ücretsiz yayından başla. Okurun zaten açtığı bölümleri tekrar önerme.
export async function erkenWebtoonBolumleri(env, simdi, kullaniciId, sinir = 3) {
  const { results } = await env.DB.prepare(`SELECT b.id, b.seri_id, b.no, b.ad, b.yayin, b.kucuk, b.serbest, b.fiyat,
      s.slug, s.ad AS seri_adi, s.kapak, s.kare
    FROM bolumler b JOIN seriler s ON b.seri_id = s.id
    WHERE s.bicim = 'webtoon' AND s.durum IN ('devam', 'tamamlandi') AND b.durum = 'yayinda'
      AND b.erisim = 'erken' AND b.fiyat > 0 AND b.sayfa_sayisi > 0 AND b.yayin <= ?1 AND b.serbest > ?1
      AND NOT EXISTS (SELECT 1 FROM kilitler WHERE bolum_id = b.id AND kullanici_id = ?2)
    ORDER BY b.serbest, b.no, b.id LIMIT ?3`).bind(simdi, kullaniciId ?? null, sinir).all();
  return results;
}

export async function sonWebtoonBolumleri(env, simdi, sinir = 3, atla = 0) {
  const { results } = await env.DB.prepare(
    `SELECT b.id, b.seri_id, b.no, b.ad, COALESCE(b.serbest, b.yayin) AS yayin, b.kucuk
     FROM bolumler b JOIN seriler s ON s.id = b.seri_id
     WHERE s.bicim = 'webtoon' AND s.durum NOT IN ('taslak', 'yakinda')
       AND b.durum = 'yayinda' AND b.yayin <= ?1
       AND (b.erisim = 'ucretsiz' OR (b.erisim = 'erken' AND COALESCE(b.serbest, b.yayin) <= ?1))
     ORDER BY COALESCE(b.serbest, b.yayin) DESC, b.no DESC, b.id DESC LIMIT ?2 OFFSET ?3`
  ).bind(simdi, sinir, atla).all();
  return results;
}

// Kişisel kilit açma ve biletler paylaşım izni vermez.
const kartKosulu = `s.bicim = 'webtoon' AND s.durum IN ('devam','tamamlandi')
  AND b.durum = 'yayinda' AND b.yayin <= ?2 AND b.sayfa_sayisi > 0
  AND (b.erisim = 'ucretsiz' OR (b.erisim = 'erken' AND b.serbest <= ?2))`;
const kartTablolari = `FROM bolum_sayfalari p
  JOIN bolumler b ON b.id = p.bolum_id JOIN seriler s ON s.id = b.seri_id
  LEFT JOIN sahne_kartlari k ON k.bolum_id = p.bolum_id AND k.sira = p.sira AND k.anahtar = p.anahtar`;

export const bolumSayfalari = async (env, bolumId, { yonetim = false } = {}) =>
  (await env.DB.prepare(`SELECT p.sira, p.anahtar, p.genislik, p.yukseklik,
    CASE WHEN COALESCE(k.paylas, s.orijinal) = 1 AND (?3 OR (${kartKosulu})) THEN 1 ELSE 0 END AS kart
    ${kartTablolari} WHERE p.bolum_id = ?1 ORDER BY p.sira`).bind(bolumId, Date.now(), Number(yonetim)).all()).results;

export const sahneKartlari = async (env, bolumId) =>
  (await env.DB.prepare(`SELECT s.ad, s.yazar, s.slug, b.no, p.sira, p.anahtar
    ${kartTablolari} WHERE p.bolum_id = ?1 AND COALESCE(k.paylas, s.orijinal) = 1 AND ${kartKosulu}
    ORDER BY p.sira`).bind(bolumId, Date.now()).all()).results;

// Rehberde yalnızca halen ücretsiz olan açılış paneli gösterilir.
export const ornekPanel = (env, slug) => env.DB.prepare(
  `SELECT p.anahtar, p.genislik, p.yukseklik FROM bolum_sayfalari p
   JOIN bolumler b ON b.id = p.bolum_id JOIN seriler s ON s.id = b.seri_id
   WHERE s.slug = ? AND s.bicim = 'webtoon' AND s.durum IN ('devam','tamamlandi')
     AND b.no = 1 AND b.durum = 'yayinda' AND b.yayin <= ? AND b.erisim = 'ucretsiz'
   ORDER BY p.sira LIMIT 1`
).bind(slug, Date.now()).first();

// Site haritası için seri başına sorgu yerine tek sorgu, yalnızca ilk panel.
export async function haritaBolumleri(env, ozellik, simdi) {
  const { results } = await env.DB.prepare(
    `SELECT b.seri_id, b.no, b.yayin, b.erisim, b.serbest, b.fiyat, b.video_url,
            (SELECT p.anahtar FROM bolum_sayfalari p WHERE p.bolum_id = b.id ORDER BY p.sira LIMIT 1) AS panel
     FROM bolumler b JOIN seriler s ON s.id = b.seri_id
     WHERE s.durum IN ('devam','tamamlandi') ${bicimKosulu(ozellik)}
       AND b.durum = 'yayinda' AND b.yayin <= ?
     ORDER BY b.seri_id, b.no`
  ).bind(simdi).all();
  return results;
}

export async function haftalikOkunma(env, simdi = Date.now()) {
  const { results } = await env.DB.prepare("SELECT seri_id, SUM(adet) AS adet FROM gunluk_okunma WHERE gun >= ? GROUP BY seri_id")
    .bind(trGunAnahtari(simdi - 6 * GUN_MS)).all();
  return new Map(results.map(r => [r.seri_id, r.adet]));
}

// ---- Okura özel durum ----
export async function aboneMi(env, kullaniciId, seriId) {
  return Boolean(await env.DB.prepare("SELECT 1 FROM abonelikler WHERE kullanici_id = ? AND seri_id = ?").bind(kullaniciId, seriId).first());
}
export async function aboneOlunanlar(env, kullaniciId) {
  const { results } = await env.DB.prepare("SELECT seri_id FROM abonelikler WHERE kullanici_id = ? ORDER BY olusturma DESC").bind(kullaniciId).all();
  return results.map(r => r.seri_id);
}
export async function begendiMi(env, kullaniciId, bolumId) {
  return Boolean(await env.DB.prepare("SELECT 1 FROM begeniler WHERE kullanici_id = ? AND bolum_id = ?").bind(kullaniciId, bolumId).first());
}
export async function acilanBolumler(env, kullaniciId, seriId) {
  const { results } = await env.DB.prepare(
    "SELECT k.bolum_id FROM kilitler k JOIN bolumler b ON b.id = k.bolum_id WHERE k.kullanici_id = ? AND b.seri_id = ?"
  ).bind(kullaniciId, seriId).all();
  return new Set(results.map(r => r.bolum_id));
}
export async function bakiye(env, kullaniciId) {
  const r = await env.DB.prepare("SELECT COALESCE(SUM(miktar), 0) AS toplam FROM cuzdan WHERE kullanici_id = ?").bind(kullaniciId).first();
  return r?.toplam || 0;
}

export async function jetonlaAcilanBolumVar(env, ozellik, simdi = Date.now()) {
  const bolum = await env.DB.prepare(`SELECT 1 FROM bolumler b JOIN seriler s ON s.id = b.seri_id
    WHERE b.durum = 'yayinda' AND b.yayin <= ?1 AND s.durum != 'taslak' ${bicimKosulu(ozellik)}
      AND (s.bicim != 'webtoon' OR b.sayfa_sayisi > 0) AND b.fiyat > 0 AND (b.erisim IN ('bekle', 'ucretli') OR (b.erisim = 'erken' AND b.serbest > ?1))
    LIMIT 1`).bind(simdi).first();
  return Boolean(bolum);
}
export const cuzdanHareketleri = async (env, kullaniciId) =>
  (await env.DB.prepare("SELECT c.*,m.platform FROM cuzdan c LEFT JOIN mobil_makbuz m ON c.referans='mobil:'||m.ozet AND c.kullanici_id=m.kullanici_id WHERE c.kullanici_id = ? ORDER BY c.id DESC LIMIT 100")
    .bind(kullaniciId).all()).results;
export async function biletZamani(env, kullaniciId, seriId) {
  const r = await env.DB.prepare("SELECT hazir FROM bekle_biletleri WHERE kullanici_id = ? AND seri_id = ?").bind(kullaniciId, seriId).first();
  return r?.hazir || 0;
}
export async function seriIlerlemesi(env, kullaniciId, seriId) {
  const { results } = await env.DB.prepare(
    "SELECT bolum_id, konum, en_fazla, guncelleme FROM ilerleme WHERE kullanici_id = ? AND seri_id = ?"
  ).bind(kullaniciId, seriId).all();
  return new Map(results.map(r => [r.bolum_id, r]));
}

// Tek tek her seriyi sorgulamak yerine okurun kitaplığındaki bölümleri topluca getir.
// Geçmiş temizlense bile sahne işaretleri ve açılmış bölümler bağımsız kalır.
export async function kitaplikVerisi(env, ozellik, id, simdi) {
  const [liste, takip, bolumler, sahneler] = await Promise.all([
    seriler(env, ozellik, simdi),
    aboneOlunanlar(env, id),
    env.DB.prepare(
      `SELECT b.id, b.seri_id, b.no, b.ad, b.yayin, b.erisim, b.serbest, b.fiyat,
              i.guncelleme, i.en_fazla, k.olusturma AS acilis
       FROM bolumler b JOIN seriler s ON s.id = b.seri_id
       LEFT JOIN ilerleme i ON i.bolum_id = b.id AND i.kullanici_id = ?1
       LEFT JOIN kilitler k ON k.bolum_id = b.id AND k.kullanici_id = ?1
       WHERE b.seri_id IN (
         SELECT seri_id FROM ilerleme WHERE kullanici_id = ?1
         UNION SELECT seri_id FROM abonelikler WHERE kullanici_id = ?1
         UNION SELECT seri_id FROM bolumler WHERE id IN (SELECT bolum_id FROM kilitler WHERE kullanici_id = ?1)
         UNION SELECT seri_id FROM bolumler WHERE id IN (SELECT bolum FROM sahneler WHERE okur = ?1)
       ) AND s.durum IN ('devam','tamamlandi') ${bicimKosulu(ozellik)}
         AND b.durum = 'yayinda' AND b.yayin <= ?2 AND (s.bicim != 'webtoon' OR b.sayfa_sayisi > 0)
       ORDER BY b.seri_id, b.no`
    ).bind(id, simdi).all(),
    env.DB.prepare("SELECT bolum, konum FROM sahneler WHERE okur = ? ORDER BY zaman DESC, bolum, konum").bind(id).all()
  ]);
  return { liste, takip, bolumler: bolumler.results, sahneler: sahneler.results };
}

// Her seri için en son okunan bölüm (kitaplık ve ana sayfadaki "devam et")
export async function sonOkunanlar(env, kullaniciId, sinir = 24) {
  const { results } = await env.DB.prepare(
    `SELECT i.seri_id, i.bolum_id, i.konum, i.en_fazla, i.guncelleme, b.no
     FROM ilerleme i JOIN bolumler b ON b.id = i.bolum_id
     WHERE i.kullanici_id = ?1 AND i.guncelleme = (
       SELECT MAX(guncelleme) FROM ilerleme WHERE kullanici_id = ?1 AND seri_id = i.seri_id)
     ORDER BY i.guncelleme DESC LIMIT ?2`
  ).bind(kullaniciId, sinir).all();
  return results;
}

export async function yorumlar(env, bolumId, sinir = 50, okur=0) {
  const { results } = await env.DB.prepare(
    `SELECT y.id, y.metin,y.spoiler,y.yanit,(SELECT COUNT(*) FROM yorum_kalp WHERE yorum=y.id) kalp, EXISTS(SELECT 1 FROM yorum_kalp WHERE yorum=y.id AND okur=?3) begendim, y.olusturma, y.kullanici_id, k.ad, CASE WHEN json_extract(pa.veri,'$.yorumStili')=1 THEN json_extract(pa.veri,'$.karakter') END karakter,
      CASE WHEN json_extract(pa.veri,'$.yorumStili')=1 THEN json_extract(pa.veri,'$.cerceve') END cerceve FROM yorumlar y JOIN kullanicilar k ON k.id = y.kullanici_id LEFT JOIN okur_ayar pa ON pa.okur=k.id
     WHERE y.bolum_id = ?1 AND y.durum = 'yayinda' AND NOT EXISTS(SELECT 1 FROM mobil_engel WHERE (okur=?3 AND engel=y.kullanici_id) OR (engel=?3 AND okur=y.kullanici_id)) AND NOT EXISTS(SELECT 1 FROM mobil_sikayet WHERE okur=?3 AND yorum=y.id) ORDER BY y.olusturma DESC LIMIT ?2`
  ).bind(bolumId, sinir, okur).all();
  return results;
}
export async function yorumSayisi(env, bolumId) {
  const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM yorumlar WHERE bolum_id = ? AND durum = 'yayinda'").bind(bolumId).first();
  return r?.n || 0;
}

// Web cüzdanı. Filtreyi sayfalamadan önce uygula, mobil API'nin son 100 kaydını değiştirme.
export async function jetonGecmisi(env, ozellik, id, yon, sinir, atla) {
  const kosul = yon === "gelen" ? "AND c.miktar > 0" : yon === "giden" ? "AND c.miktar < 0" : "";
  const { results } = await env.DB.prepare(
    `SELECT c.miktar, c.neden, c.referans, c.olusturma, m.platform, s.ad, s.slug, b.no
     FROM cuzdan c
     LEFT JOIN mobil_makbuz m ON m.kullanici_id = c.kullanici_id AND m.ozet = substr(c.referans, 7)
       AND c.referans LIKE 'mobil:%'
     LEFT JOIN bolumler b ON b.id = CAST(substr(c.referans, 7) AS INTEGER)
       AND c.neden = 'kilit' AND c.referans = 'bolum:' || b.id AND b.durum = 'yayinda' AND b.yayin <= ?
     LEFT JOIN seriler s ON s.id = b.seri_id AND s.durum IN ('devam','tamamlandi') ${bicimKosulu(ozellik)}
     WHERE c.kullanici_id = ? ${kosul} ORDER BY c.id DESC LIMIT ? OFFSET ?`
  ).bind(Date.now(), id, sinir, atla).all();
  return results;
}
