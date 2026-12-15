// İstek bağlamı ve yanıt yardımcıları.
export const SURUM = "23";

export function ozellikler(env) {
  // Değer panelden ya da --var ile sayı/boolean olarak da gelebilir
  const acik = ad => ["1", "true"].includes(String(env[ad] ?? "").trim().toLowerCase());
  return {
    dikeyDizi: acik("OZELLIK_DIKEY_DIZI"),
    jeton: acik("OZELLIK_JETON"),
    jetonSatis: acik("OZELLIK_JETON_SATIS"),
    bekle: acik("OZELLIK_BEKLE"),
    yorum: acik("OZELLIK_YORUM"),
    yorumOnay: acik("OZELLIK_YORUM_ONAY"),
    yaratici: acik("OZELLIK_YARATICI")
  };
}

export function cerezleriOku(istek) {
  const sonuc = {};
  for (const parca of (istek.headers.get("cookie") || "").split(/;\s*/)) {
    const i = parca.indexOf("=");
    if (i < 1) continue;
    try { sonuc[parca.slice(0, i)] = decodeURIComponent(parca.slice(i + 1)); } catch { /* bozuk çerez */ }
  }
  return sonuc;
}

const GUVENLIK = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "SAMEORIGIN",
  "permissions-policy": "camera=(), microphone=(), geolocation=()"
};

function guvenlikPolitikasi(env, { analitik, webAnalitik }) {
  let medya = "";
  try { medya = env.MEDYA_URL ? new URL(env.MEDYA_URL).origin : ""; } catch { /* geçersiz adres */ }
  const etiket = analitik ? " https://www.googletagmanager.com" : "";
  const olcum = analitik ? " https://*.google-analytics.com" : "";
  // Otomatik eklenen betik sürümlü de olabilir. Ölçümler aynı alan adındaki /cdn-cgi/rum'a gider.
  const beacon = webAnalitik
    ? " https://static.cloudflareinsights.com/beacon.min.js https://static.cloudflareinsights.com/beacon.min.js/"
    : "";
  return [
    "default-src 'self'",
    `img-src 'self' data: blob: ${medya}${etiket}${olcum}`.replace(/ +/g, " ").trim(),
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    `script-src 'self' https://challenges.cloudflare.com${beacon}${etiket}`,
    "frame-src https://challenges.cloudflare.com",
    "media-src 'self' https: blob:",
    `connect-src 'self'${etiket}${olcum}${analitik ? " https://*.google.com" : ""}`,
    // Jeton satın alma formu Stripe'ın ödeme sayfasına yönlendirir
    "form-action 'self' https://appleid.apple.com https://checkout.stripe.com",
    "base-uri 'self'",
    "frame-ancestors 'self'"
  ].join("; ");
}

export function htmlYanit(c, govde, durum = 200, olcum = {}) {
  const onbellek = olcum.webAnalitik ? "private, no-cache" : "private, no-cache, no-transform";
  const basliklar = new Headers({ "content-type": "text/html; charset=utf-8", "cache-control": onbellek, ...GUVENLIK });
  if(c.url?.pathname==="/sifre-yenile"){
    basliklar.set("cache-control","private, no-store");
    basliklar.set("referrer-policy","no-referrer");
  }
  basliklar.set("content-security-policy", guvenlikPolitikasi(c.env, olcum));
  for (const [k, v] of c.ekBasliklar) basliklar.append(k, v);
  return new Response(String(govde), { status: durum, headers: basliklar });
}

export function yonlendir(c, konum, durum = 303) {
  const basliklar = new Headers({ location: konum, ...GUVENLIK });
  for (const [k, v] of c.ekBasliklar) basliklar.append(k, v);
  return new Response(null, { status: durum, headers: basliklar });
}

export function json(c, veri, durum = 200) {
  const basliklar = new Headers({ "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...GUVENLIK });
  for (const [k, v] of c.ekBasliklar) basliklar.append(k, v);
  return new Response(JSON.stringify(veri), { status: durum, headers: basliklar });
}

// Sonraki sayfada bir kez gösterilecek kısa bildirim
export function bildir(c, metin) {
  c.ekBasliklar.push(["set-cookie", `vt_bildirim=${encodeURIComponent(metin)}; Path=/; Max-Age=60; SameSite=Lax`]);
}

export async function formOku(c) {
  try { return await c.istek.formData(); } catch { return new FormData(); }
}
export async function jsonOku(c) {
  try { return await c.istek.json(); } catch { return {}; }
}

// Yalnızca site içi göreli adreslere geri dön
export const guvenliDevam = deger =>
  typeof deger === "string" && /^\/(?!\/)/.test(deger) && !/[\\\x00-\x1f\x7f]/.test(deger) ? deger : "/";

// Çerezle gelen POST isteklerinde başka siteden gönderimi engelle
export function ayniKaynak(c) {
  const kaynak = c.istek.headers.get("origin");
  if (kaynak) return kaynak === c.url.origin;
  return c.istek.headers.get("sec-fetch-site") === "same-origin";
}
