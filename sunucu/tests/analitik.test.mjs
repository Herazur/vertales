import { test } from "node:test";
import assert from "node:assert/strict";
import { sayfa } from "../src/sayfalar/kabuk.js";

function yanit(ayarlar = {}, secenekler = {}) {
  return sayfa({
    env: { SITE_ADI: "Vertales" }, guvenli: true, url: new URL("https://vertales.com/"),
    cerezler: {}, ekBasliklar: [], ozellik: {}, ...ayarlar
  }, { baslik: "Test", kanonik: "/", ...secenekler });
}

test("Cloudflare'ın sürümlü ve sabit betikleri GA4 ayarından bağımsız çalışır", async () => {
  for (const kimlik of ["", "G-ORNEK"]) {
    const cevap = yanit({ env: { SITE_ADI: "Vertales", GA4_OLCUM_KIMLIGI: kimlik } });
    const csp = cevap.headers.get("content-security-policy");
    const betikler = csp.match(/script-src ([^;]+)/)[1].split(" ");
    assert.deepEqual(betikler.filter(b => b.includes("cloudflareinsights")), [
      "https://static.cloudflareinsights.com/beacon.min.js",
      "https://static.cloudflareinsights.com/beacon.min.js/"
    ]);
    assert.ok(!betikler.includes("'unsafe-inline'") && !betikler.includes("'unsafe-eval'"));
    assert.ok(betikler.includes("https://challenges.cloudflare.com"));
    assert.match(csp, /connect-src 'self'/);
    assert.doesNotMatch(csp, /connect-src [^;]*cloudflareinsights/);
    assert.doesNotMatch(cevap.headers.get("cache-control"), /no-transform/);
    const metin = await cevap.text();
    assert.doesNotMatch(metin, /beacon\.min\.js|<script[^>]+googletagmanager/);
    assert.equal(metin.includes("data-analitik="), Boolean(kimlik));
  }
});

test("Özel, önizleme, hata ve geliştirme sayfaları ölçüm dışında kalır", () => {
  for (const cevap of [yanit({}, { robots: "noindex" }), yanit({}, { durum: 404 }),
    yanit({}, { kanonik: "" }), yanit({ gelistirme: true }), yanit({ guvenli: false })]) {
    assert.doesNotMatch(cevap.headers.get("content-security-policy"), /cloudflareinsights/);
    assert.match(cevap.headers.get("cache-control"), /no-transform/);
  }
});

test("Yönetici ve yaratıcı oturumları GA4 okur ölçümünden çıkarılır", async () => {
  for (const rol of ["yonetici", "yaratici", "okur"]) {
    const html = await yanit({ env: { SITE_ADI: "Vertales", GA4_OLCUM_KIMLIGI: "G-TEST" },
      kullanici: { rol, ad: "Deniz", eposta: "test@example.org" } }).text();
    assert.equal(html.includes('data-analitik="G-TEST"'), rol === "okur");
  }
});
