import { GUN_MS } from "./yardimci.js";

// Bir bölümün okura açık olup olmadığına karar veren saf mantık. Webtoon ve dikey dizi için aynıdır.
//
// erisim türleri:
//   ucretsiz  yayin zamanından itibaren herkese açık
//   erken     yayin'dan serbest'e kadar jetonla, sonra herkese ücretsiz
//   bekle     "bekle, ücretsiz oku" biletiyle ya da jetonla
//   ucretli   yalnızca jetonla (ör. dikey dizinin ücretsiz bölümlerinden sonrası)
//

export const BILET_SAAT = 23;
export const UCRETSIZ_BOLUM = 5;
export const ERKEN_SINIR = 3;
export const ERKEN_FIYAT = 5;
const HAFTA = 7 * GUN_MS;

// Yayın zamanı erişimin başlayabileceği en erken an. Her bölümün ücretsiz
// tarihi kayıtta kesinleşir, yeni bölüm gelmese de süre kendiliğinden dolar.
export function webtoonTakvimi(no, yayin, onceki) {
  if (no <= UCRETSIZ_BOLUM) return { yayin, erisim: "ucretsiz", fiyat: 0, serbest: null };
  const oncekiUcretsiz = onceki?.serbest ?? onceki?.yayin ?? yayin;
  const serbest = Math.max(yayin, oncekiUcretsiz) + HAFTA;
  return {
    yayin: Math.max(yayin, onceki?.yayin ?? yayin, serbest - ERKEN_SINIR * HAFTA),
    erisim: "erken", fiyat: ERKEN_FIYAT, serbest
  };
}

// Döner: { acik, tur, fiyat?, zaman? }  tur: ucretsiz | acildi | yakinda | erken | bekle | ucretli | kapali
export function erisimDurumu(bolum, { simdi = Date.now(), ozellik = {}, acildi = false } = {}) {
  const { erisim = "ucretsiz", yayin, serbest, fiyat = 0 } = bolum;
  const jeton = Boolean(ozellik.jeton);
  const bekle = Boolean(ozellik.bekle);

  if (erisim === "erken") {
    const ucretsizZaman = serbest ?? yayin;
    if (simdi >= ucretsizZaman) return { acik: true, tur: "ucretsiz" };
    if (!jeton || simdi < yayin) return { acik: false, tur: "yakinda", zaman: jeton ? yayin : ucretsizZaman };
    if (acildi) return { acik: true, tur: "acildi" };
    return { acik: false, tur: "erken", fiyat, zaman: ucretsizZaman };
  }

  if (simdi < yayin) return { acik: false, tur: "yakinda", zaman: yayin };
  if (erisim === "ucretsiz") return { acik: true, tur: "ucretsiz" };
  if (acildi) return { acik: true, tur: "acildi" };

  if (erisim === "bekle") {
    if (bekle) return { acik: false, tur: "bekle", fiyat };
    if (jeton && fiyat > 0) return { acik: false, tur: "ucretli", fiyat };
    return { acik: true, tur: "ucretsiz" };
  }
  // ucretli
  if (jeton) return { acik: false, tur: "ucretli", fiyat };
  return { acik: false, tur: "kapali" };
}

// Liste ve takvimde gösterilecek mi? (Taslaklar hiçbir zaman, gelecek bölümlerden yalnızca ilki.)
export const yayindaMi = (bolum, simdi = Date.now(), ozellik = {}) =>
  bolum.durum === "yayinda" && erisimDurumu(bolum, { simdi, ozellik }).tur !== "yakinda";
