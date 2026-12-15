import { creatorErisim } from "./creator-erisim.js";
// R2'deki görselleri sunma ve yükleme.
import { cerezleriOku, ozellikler } from "./cekirdek.js";
import { erisimDurumu } from "./erisim.js";
import { mobilOturum, webOturum, sha256Hex } from "./oturum.js";

export const GORSEL_TURLERI = { jpeg: "image/jpeg", png: "image/png" };
const ANAHTAR_DESENI = /^[a-z0-9][a-z0-9/_.-]*$/i;
const BOLUM_GORSELI = /^s\/\d+\/b\/(\d+)\/([^/]+)$/i;
const DILIM_SIRASI = /^(\d{3})-/;

function gorselBulunamadi() {
  return new Response("Bulunamadı", { status: 404, headers: { "cache-control": "no-store" } });
}

// JPEG ya da PNG başlığından genişlik/yükseklik okur; tanınmazsa null.
export function gorselBoyutu(b) {
  if (b.length > 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
    return { tur: "png", genislik: dv.getUint32(16), yukseklik: dv.getUint32(20) };
  }
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m === 0xff) { i++; continue; }
      if (m === 0x01 || (m >= 0xd0 && m <= 0xd8)) { i += 2; continue; }
      if (m === 0xd9 || m === 0xda) return null;
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
        return { tur: "jpeg", yukseklik: (b[i + 5] << 8) | b[i + 6], genislik: (b[i + 7] << 8) | b[i + 8] };
      }
      i += 2 + ((b[i + 2] << 8) | b[i + 3]);
    }
  }
  return null;
}

export const rastgeleEk = () => [...crypto.getRandomValues(new Uint8Array(5))].map(x => x.toString(16).padStart(2, "0")).join("");
export const uzanti = tur => (tur === "png" ? "png" : "jpg");

export async function gorselKaydet(env, anahtar, govde, tur) {
  await env.MEDYA.put(anahtar, govde, {
    httpMetadata: { contentType: GORSEL_TURLERI[tur], cacheControl: "public, max-age=31536000, immutable" }
  });
}

export async function medyaSil(env, anahtarlar) {
  const liste = anahtarlar.filter(Boolean);
  for (let i = 0; i < liste.length; i += 1000) await env.MEDYA.delete(liste.slice(i, i + 1000));
}

// Yüksek çözünürlüklü kapakların dağıtım kopyaları. İçerik değişince ETag de
// değişir ve panelden yüklenen yeni görsel otomatik olarak öncelik kazanır.
const WEBP_KOPYALARI = new Map([
  ["fb7cfcf4a111363b9c71fef34bfa58d5", "/afisler/cehennem-afis.webp"],
  ["1a4b67c2567f596a56e0c3f4c54987f6", "/afisler/cehennem-kapak-kare.webp"],
  ["17cf2e9773d4a3aa16cdad9538e109ec", "/afisler/cehennem-kapak.webp"]
]);

// GET /medya/:anahtar+ — kapaklar ve küçük resimler paylaşılabilir, bölüm dilimleri erişim durumuna bağlıdır.
export async function medyaSun(istek, env, ctx, anahtar) {
  if (!ANAHTAR_DESENI.test(anahtar) || anahtar.includes("..")) return gorselBulunamadi();
  const bolumGorseli = BOLUM_GORSELI.exec(anahtar);
  const dilim = bolumGorseli && !/^kucuk-/i.test(bolumGorseli[2]);
  if (dilim && !(await dilimOkunabilir(istek, env, anahtar, bolumGorseli))) return gorselBulunamadi();
  const es = dilim && /^\d{3}-creator-([a-f0-9-]+\.(?:png|jpg))$/.exec(bolumGorseli[2]);
  if (es) {
    const dosya = await env.CREATOR.get(es[1]);
    if (!dosya) return gorselBulunamadi();
    return new Response(istek.method === "HEAD" ? null : dosya.body, { headers: {
      "content-type": es[1].endsWith(".png") ? "image/png" : "image/jpeg",
      "cache-control":"private, no-store", "x-content-type-options":"nosniff",
      "cross-origin-resource-policy":"same-origin", "vary":"Cookie, Authorization"
    } });
  }
  // Eski kapak URL'lerini önceki sürümün paylaşılan önbelleğinden sunma.
  const webp = !bolumGorseli && istek.method === "GET" && istek.headers.get("accept")?.includes("image/webp");
  const onbellek = !dilim && istek.method === "GET" ? await caches.open(webp ? "vertales-kapak-webp" : "vertales-medya-v2") : null;
  if (onbellek) {
    const kayitli = await onbellek.match(istek);
    if (kayitli) return kayitli;
  }
  const nesne = await env.MEDYA.get(anahtar, { onlyIf: istek.headers });
  if (!nesne) return gorselBulunamadi();
  const kopya = webp && WEBP_KOPYALARI.get(nesne.etag);
  if (kopya) {
    if (nesne.body) ctx.waitUntil(nesne.body.cancel());
    const yonlendirme = new Response(null, { status: 302, headers: {
      location: kopya, vary: "Accept", "cache-control": "public, max-age=86400"
    } });
    ctx.waitUntil(onbellek.put(istek, yonlendirme.clone()));
    return yonlendirme;
  }
  const basliklar = new Headers();
  nesne.writeHttpMetadata(basliklar);
  basliklar.set("etag", nesne.httpEtag);
  basliklar.set("cache-control", dilim ? "private, no-cache" : "public, max-age=31536000, immutable");
  if (dilim) {
    basliklar.set("vary", "Cookie, Authorization");
    basliklar.set("cross-origin-resource-policy", "same-origin");
  }
  basliklar.set("x-content-type-options", "nosniff");
  if (!("body" in nesne)) return new Response(null, { status: 304, headers: basliklar });
  const yanit = new Response(istek.method === "HEAD" ? null : nesne.body, { headers: basliklar });
  if (onbellek) ctx.waitUntil(onbellek.put(istek, yanit.clone()));
  return yanit;
}

async function dilimOkunabilir(istek, env, anahtar, [, bolumId, dosya]) {
  const sira = DILIM_SIRASI.exec(dosya)?.[1];
  if (!sira) return false;
  const simdi = Date.now();
  const jeton = mobilOturum(istek) || webOturum(cerezleriOku(istek));
  const ozet = jeton && jeton.length <= 100 ? await sha256Hex(jeton) : null;
  const b = await env.DB.prepare(`SELECT b.durum, b.erisim, b.yayin, b.serbest, b.fiyat,
      s.durum AS seri_durum, s.bicim, s.sahip_id, k.id AS okur_id, k.rol, (l.bolum_id IS NOT NULL OR ${creatorErisim("b.id","k.id","?2")}) AS acildi
    FROM bolum_sayfalari p JOIN bolumler b ON b.id = p.bolum_id JOIN seriler s ON s.id = b.seri_id
    LEFT JOIN oturumlar o ON o.kimlik = ?1 AND o.bitis > ?2
    LEFT JOIN kullanicilar k ON k.id = o.kullanici_id
    LEFT JOIN kilitler l ON l.kullanici_id = k.id AND l.bolum_id = b.id
    WHERE p.bolum_id = ?3 AND p.sira = ?4 AND p.anahtar = ?5`)
    .bind(ozet, simdi, Number(bolumId), Number(sira), anahtar).first();
  if (!b) return false;
  if (b.rol === "yonetici" || (b.rol === "yaratici" && b.okur_id === b.sahip_id)) return true;
  const ozellik = ozellikler(env);
  return b.durum === "yayinda" && b.seri_durum !== "taslak" && (b.bicim === "webtoon" || ozellik.dikeyDizi) &&
    erisimDurumu(b, { simdi, ozellik, acildi: Boolean(b.acildi) }).acik;
}
