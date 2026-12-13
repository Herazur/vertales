// Saf modüllerin birim testleri: node --test tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { html, ham, jsonGom } from "../src/html.js";
import { erisimDurumu } from "../src/erisim.js";
import { slugla, girdidenZaman, girdiTarihi, trGun, tarihKisa } from "../src/yardimci.js";
import { gorselBoyutu } from "../src/medya.js";
import { sifreOzeti, sifreDogrula } from "../src/oturum.js";
import { yonlendirici } from "../src/yonlendirici.js";
import { guvenliDevam } from "../src/cekirdek.js";
import { METINLER, mesafeliSozlesme } from "../src/sayfalar/metinler.js";
import { PAKETLER, formKodla, imzaDogrula, satisDurumu, tutarYaz } from "../src/odeme.js";

test("html değerleri kaçışlar, ham() dokunulmaz kalır", () => {
  const ad = `<script>alert("x")</script>`;
  assert.equal(String(html`<b>${ad}</b>`), "<b>&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;</b>");
  assert.equal(String(html`<i>${ham("<br>")}</i>`), "<i><br></i>");
  assert.equal(String(html`${[html`<a>`, "<"]}${null}${false}`), "<a>&lt;");
  assert.equal(String(jsonGom({ a: "</script>" })), '{"a":"\\u003c/script>"}');
});

test("erişim: ücretsiz, yakında, erken, bekle, ücretli", () => {
  const simdi = 1_000_000;
  const tam = { jeton: true, bekle: true };
  assert.equal(erisimDurumu({ erisim: "ucretsiz", yayin: simdi - 1 }, { simdi }).acik, true);
  assert.equal(erisimDurumu({ erisim: "ucretsiz", yayin: simdi + 1 }, { simdi }).tur, "yakinda");
  // erken: jetonla açık, süresi dolunca herkese
  assert.equal(erisimDurumu({ erisim: "erken", yayin: simdi - 1, serbest: simdi + 10, fiyat: 5 }, { simdi, ozellik: tam }).tur, "erken");
  assert.equal(erisimDurumu({ erisim: "erken", yayin: simdi - 1, serbest: simdi - 1 }, { simdi, ozellik: tam }).tur, "ucretsiz");
  assert.equal(erisimDurumu({ erisim: "erken", yayin: simdi - 1, serbest: simdi + 10 }, { simdi, ozellik: tam, acildi: true }).tur, "acildi");
  // jeton kapalıyken erken erişim "yakında" görünür, serbest zamanında açılır
  const kapali = erisimDurumu({ erisim: "erken", yayin: simdi - 1, serbest: simdi + 10 }, { simdi, ozellik: {} });
  assert.deepEqual([kapali.tur, kapali.zaman], ["yakinda", simdi + 10]);
  assert.equal(erisimDurumu({ erisim: "bekle", yayin: simdi - 1, fiyat: 3 }, { simdi, ozellik: tam }).tur, "bekle");
  assert.equal(erisimDurumu({ erisim: "bekle", yayin: simdi - 1 }, { simdi, ozellik: {} }).tur, "ucretsiz");
  assert.equal(erisimDurumu({ erisim: "bekle", yayin: simdi - 1, fiyat: 0 }, { simdi, ozellik: { jeton: true } }).tur, "ucretsiz");
  assert.equal(erisimDurumu({ erisim: "ucretli", yayin: simdi - 1, fiyat: 6 }, { simdi, ozellik: tam }).tur, "ucretli");
  assert.equal(erisimDurumu({ erisim: "ucretli", yayin: simdi - 1 }, { simdi, ozellik: {} }).tur, "kapali");
});

test("slug Türkçe karakterleri dönüştürür", () => {
  assert.equal(slugla("Son Boss Emekli Olmak İstiyor"), "son-boss-emekli-olmak-istiyor");
  assert.equal(slugla("  Çığ Öykü: Şu Ünlü Işık!  "), "cig-oyku-su-unlu-isik");
});

test("tarih girdisi Türkiye saatiyle çalışır", () => {
  const t = girdidenZaman("2026-12-11T09:00");
  assert.equal(new Date(t).toISOString(), "2026-12-11T06:00:00.000Z");
  assert.equal(girdiTarihi(t), "2026-12-11T09:00");
  assert.equal(trGun(t), 5); // Cuma
  assert.equal(tarihKisa(t), "11 Ara");
  assert.equal(girdidenZaman("bozuk"), null);
});

test("görsel boyutu JPEG ve PNG başlığından okunur", async () => {
  const jpeg = new Uint8Array(await readFile(new URL("../../../Desktop/manga/son-boss/bolum01/yayin/01.jpg", import.meta.url)).catch(() => new Uint8Array()));
  if (jpeg.length) assert.deepEqual(gorselBoyutu(jpeg), { tur: "jpeg", genislik: 800, yukseklik: 1280 });
  const png = new Uint8Array(33);
  png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 3, 32, 0, 0, 5, 0]);
  assert.deepEqual(gorselBoyutu(png), { tur: "png", genislik: 800, yukseklik: 1280 });
  assert.equal(gorselBoyutu(new TextEncoder().encode("<svg></svg>")), null);
});

test("şifre özeti doğrulanır, yanlış şifre reddedilir", async () => {
  const ozet = await sifreOzeti("dogru-sifre-123");
  assert.match(ozet, /^pbkdf2\$100000\$/);
  assert.equal(await sifreDogrula("dogru-sifre-123", ozet), true);
  assert.equal(await sifreDogrula("yanlis", ozet), false);
  assert.equal(await sifreDogrula("x", "bozuk"), false);
});

test("yönlendirici parametreleri ayıklar", () => {
  const r = yonlendirici();
  r.get("/seri/:slug/:no", () => "bolum");
  r.get("/medya/:anahtar+", () => "medya");
  assert.deepEqual(r.bul("GET", "/seri/son-boss/3").params, { slug: "son-boss", no: "3" });
  assert.deepEqual(r.bul("HEAD", "/medya/s/1/kapak-ab.jpg").params, { anahtar: "s/1/kapak-ab.jpg" });
  assert.equal(r.bul("POST", "/seri/a/1"), null);
  assert.equal(r.bul("GET", "/seri/%E0%A4%A/1"), null);
});

test("devam adresi yalnızca site içi olabilir", () => {
  assert.equal(guvenliDevam("/seri/a"), "/seri/a");
  assert.equal(guvenliDevam("//kotu.com"), "/");
  assert.equal(guvenliDevam("/\\kotu.com"), "/");
  assert.equal(guvenliDevam("/\t/kotu.com"), "/");
  assert.equal(guvenliDevam("/seri/a#yorumlar"), "/seri/a#yorumlar");
  assert.equal(guvenliDevam("https://kotu.com"), "/");
});

test("yasal metinlerde yer tutucu kalmaz, sunan bilgisi vars'tan gelir", () => {
  const env = { SITE_ADI: "Vertales", ILETISIM_EPOSTA: "iletisim@vertales.com" };
  for (const [ad, { govde }] of Object.entries(METINLER)) {
    assert.doesNotMatch(String(govde({ env })), /\[[^\]]+\]/, ad);
  }
  const dolu = { ...env, YASAL_UNVAN: "Örnek A.Ş.", YASAL_ADRES: "Kadıköy, İstanbul", YASAL_IL: "İstanbul" };
  assert.match(String(METINLER.kvkk.govde({ env: dolu })), /Örnek A\.Ş\., Kadıköy, İstanbul/);
  assert.match(String(METINLER.kosullar.govde({ env: dolu })), /İstanbul mahkemeleri/);
});

// Stripe'ın bildirim imzasını üretir: HMAC-SHA256("<t>.<gövde>")
async function stripeImzasi(govde, sir, t) {
  const kodla = new TextEncoder();
  const anahtar = await crypto.subtle.importKey("raw", kodla.encode(sir), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const imza = new Uint8Array(await crypto.subtle.sign("HMAC", anahtar, kodla.encode(`${t}.${govde}`)));
  return [...imza].map(b => b.toString(16).padStart(2, "0")).join("");
}

test("Stripe bildirim imzası doğrulanır; yanlış sır, değişmiş gövde ve eski zaman reddedilir", async () => {
  const govde = '{"id":"evt_1","type":"checkout.session.completed"}';
  const sir = "whsec_deneme";
  const simdi = 1_765_000_000_000;
  const t = simdi / 1000;
  const imza = await stripeImzasi(govde, sir, t);
  assert.equal(await imzaDogrula(govde, `t=${t},v1=${imza}`, sir, { simdi }), true);
  assert.equal(await imzaDogrula(govde, `t=${t},v1=${"0".repeat(64)},v1=${imza}`, sir, { simdi }), true);
  assert.equal(await imzaDogrula(govde, `t=${t},v1=${imza}`, "whsec_baska", { simdi }), false);
  assert.equal(await imzaDogrula(govde.replace("1", "2"), `t=${t},v1=${imza}`, sir, { simdi }), false);
  assert.equal(await imzaDogrula(govde, `t=${t},v1=${imza}`, sir, { simdi: simdi + 301_000 }), false);
  assert.equal(await imzaDogrula(govde, `v1=${imza}`, sir, { simdi }), false);
  assert.equal(await imzaDogrula(govde, `t=${t},v1=${imza}`, "", { simdi }), false);
  assert.equal(await imzaDogrula(govde, null, sir, { simdi }), false);
});

test("Stripe form kodlaması iç içe alanları köşeli parantezle yazar, boşları atlar", () => {
  const form = formKodla({ mode: "payment", line_items: [{ quantity: 1, price_data: { unit_amount: 4999, product_data: { description: null } } }] });
  assert.equal(decodeURIComponent(form.toString()), "mode=payment&line_items[0][quantity]=1&line_items[0][price_data][unit_amount]=4999");
});

test("jeton satışı yalnızca bayrak, Stripe anahtarları ve satıcı bilgisi tamken açılır", () => {
  const ozellik = { jeton: true, jetonSatis: true };
  const env = { STRIPE_SECRET_KEY: "sk_test_x", STRIPE_WEBHOOK_SECRET: "whsec_x", YASAL_UNVAN: "Herazur LLC", YASAL_ADRES: "Sheridan, WY" };
  const yerel = { gelistirme: true };
  const canli = { ...env, STRIPE_SECRET_KEY: "sk_live_x" };
  assert.deepEqual(satisDurumu(env, ozellik, yerel), { acik: true, eksik: [], test: true });
  assert.deepEqual(satisDurumu(canli, ozellik), { acik: true, eksik: [], test: false });
  assert.deepEqual(satisDurumu(env, ozellik).eksik, ["STRIPE_SECRET_KEY (canlı)"]);
  assert.deepEqual(satisDurumu(canli, ozellik, yerel).eksik, ["STRIPE_SECRET_KEY (test)"]);
  assert.deepEqual(satisDurumu({ ...env, YASAL_ADRES: " " }, ozellik, yerel).eksik, ["YASAL_ADRES"]);
  assert.deepEqual(satisDurumu(env, { jeton: true }, yerel).eksik, ["OZELLIK_JETON_SATIS"]);
});

test("paketler tutarlı, mesafeli satış metni paketi ve fiyatı gösterir", () => {
  assert.equal(new Set(PAKETLER.map(p => p.id)).size, PAKETLER.length);
  for (const p of PAKETLER) assert.ok(Number.isInteger(p.tutar) && p.tutar >= 1000 && p.jeton > 0 && p.bonus >= 0, p.id);
  assert.equal(tutarYaz(14999).replace(/\s/g, " "), "₺149,99");
  const env = { SITE_ADI: "Vertales", ILETISIM_EPOSTA: "iletisim@vertales.com", YASAL_UNVAN: "Herazur LLC", YASAL_ADRES: "Sheridan, WY" };
  const metin = String(mesafeliSozlesme({ env }, { paket: PAKETLER[1], eposta: "okur@ornek.com" }));
  assert.match(metin, /Herazur LLC, Sheridan, WY/);
  assert.match(metin, /110 jeton \(100 \+ 10 bonus\)/);
  assert.match(metin, /okur@ornek\.com/);
  assert.match(metin, /cayma hakkı kullanılamaz/);
});
