import test from "node:test";
import assert from "node:assert/strict";
import { ortamiKur } from "./ortam.mjs";

import { TARIFE, studioTutar, studioBekleyenleriKontrolEt } from "../src/studio-odeme.js";

async function ortam(t) {
  const x = await ortamiKur(t);
  x.env.STUDIO_SATIS = "1";
  const oturumlar = new Map();
  x.istekler = [];
  t.mock.method(globalThis, "fetch", async (adres, init) => {
    const id = adres.split("/").at(-1);
    if (init.method === "GET") return Response.json(oturumlar.get(id));
    const f = new URLSearchParams(init.body);
    x.istekler.push(f);
    const ref = f.get("metadata[studio]");
    const o = {
      id: "cs_test_" + ref, mode: "payment", livemode: false,
      amount_total: Number(f.get("line_items[0][price_data][unit_amount]")),
      currency: f.get("line_items[0][price_data][currency]"),
      metadata: { studio: ref }, client_reference_id: f.get("client_reference_id"),
      url: "https://checkout.stripe.com/c/pay/" + ref, status: "open", payment_status: "unpaid"
    };
    oturumlar.set(o.id, o);
    x.oturum = o;
    return Response.json(o);
  });
  x.ode = () => Object.assign(x.oturum, { status: "complete", payment_status: "paid", payment_intent: "pi_" + x.oturum.metadata.studio });
  x.bildir = async () => assert.equal((await x.webhook("checkout.session.completed", x.ode())).status, 200);
  return x;
}


const form = () => ({
  istek: crypto.randomUUID(), tarz: "manga", baslik: "Gece postası", bolum: "3", panel: "22",
  hikaye: "Duru, bir ateş kuşuyla İstanbul semalarında karşılaşır.", notlar: "Ay ışığı", onay: "1", asama: "ode", sozlesme: "1", tutar: String(studioTutar(3,22))
});
const talepler = "/studio/taleplerim";
const panel = "/yonetim/studio";
const kayitlar = x => x.sqlite.prepare("SELECT * FROM studio_talepler ORDER BY id").all();

test("Studio örnekleri herkese açık, sipariş ve arşiv üyelik gerektiriyor", async t => {
  const x = await ortam(t);
  const r = await x.get("/studio");
  assert.equal(r.status, 200);
  const s = await r.text();
  for (const metin of ["Vertales Studio", "Webtoon", "Manga", "Çizgi roman", "Taslağı indir", "Giriş yap ve devam et"]) {
    assert.ok(s.includes(metin));
  }
  assert.match((await x.get(talepler)).headers.get("location"), /^\/giris\?devam=/);
  assert.match((await x.post("/studio", form(), "")).headers.get("location"), /^\/giris\?devam=/);
  assert.equal(kayitlar(x).length, 0);
});

test("Yalnızca ödenen sipariş bir kez iletiliyor, hikâye özel kalıyor", async t => {
  const x = await ortam(t);
  const cookie = await x.cerez(1);
  const html = await (await x.get("/studio", cookie)).text();
  const istek = /name="istek" value="([^"]+)"/.exec(html)[1];
  const veri = { ...form(), istek, baslik: "Gün & Gece", notlar: "<vapur>" };
  const once = x.cuzdan();
  for (let i = 0; i < 2; i++) {
    const r = await x.post("/studio", veri, cookie);
    assert.equal(r.status, 303);
    assert.ok(r.headers.get("location").startsWith("https://checkout.stripe.com/"));
  }
  assert.equal(kayitlar(x).length, 0);
  assert.equal(x.istekler.length, 1);
  assert.ok(!x.istekler[0].toString().includes("vapur"));
  assert.doesNotMatch(await (await x.get(panel, await x.cerez(2))).text(), /Gün &amp; Gece/);
  await x.bildir();
  await x.bildir();
  const kayit = kayitlar(x);
  assert.equal(kayit.length, 1);
  assert.equal(kayit[0].durum, "yeni");
  assert.equal(kayit[0].kullanici_id, 1);
  const r = await x.get(talepler, cookie);
  assert.match(r.headers.get("cache-control"), /no-store/);
  const metin = await r.text();
  assert.match(metin, /Gün &amp; Gece/);
  assert.match(metin, /&lt;vapur&gt;/);
  assert.match(metin, /Toplam 66 panel/);
  assert.ok(!(await (await x.get(talepler, await x.cerez(3))).text()).includes(veri.hikaye));
  assert.deepEqual(x.cuzdan(), once);
  for (const tablo of ["odemeler", "seriler", "bolumler"]) {
    assert.equal(x.sqlite.prepare(`SELECT count(*) n FROM ${tablo}`).get().n, 0);
  }
});

test("Tarz, panel, bölüm, içerik sınırları, hak onayı ve aynı kaynak denetleniyor", async t => {
  const x = await ortam(t);
  const cookie = await x.cerez(1);
  for (const fark of [{ tarz: "video" }, { panel: 201 }, { panel: 0 }, { bolum: 101 }, { bolum: 1.5 },
    { notlar: "a".repeat(2001) }, { baslik: "  " }, { hikaye: "Eksik" }, { hikaye: "a".repeat(10001) },
    { onay: "" }, { istek: "" }]) {
    assert.equal((await x.post("/studio", { ...form(), ...fark }, cookie)).status, 400);
  }
  assert.equal((await x.req("/studio", { method: "POST", body: new URLSearchParams(form()), headers: { cookie } })).status, 403);
  assert.equal(kayitlar(x).length, 0);
});

test("Yalnızca yönetici inceleyip yanıtlıyor, eski form güncel yanıtı ezmiyor", async t => {
  const x = await ortam(t);
  const u = await x.cerez(1);
  const a = await x.cerez(2);
  x.sqlite.exec("UPDATE kullanicilar SET rol='yaratici' WHERE id=3");
  await x.post("/studio", form(), u);
  await x.bildir();
  for (const cookie of [u, await x.cerez(3)]) {
    assert.equal((await x.get(panel, cookie)).status, 403);
    assert.equal((await x.post(panel + "/1", { islem: "incele" }, cookie)).status, 403);
  }
  const g = await x.get(panel, a);
  assert.equal(g.status, 200);
  assert.match(g.headers.get("cache-control"), /no-store/);
  assert.match(await g.text(), /Gece postası/);
  await x.post(panel + "/1", { islem: "incele", surum: kayitlar(x)[0].guncelleme }, a);
  assert.match(await (await x.get(talepler, u)).text(), /İncelemede/);
  const yanit = { islem: "yanit", yanit: "Ön teklifimiz hazır.", surum: kayitlar(x)[0].guncelleme };
  await x.post(panel + "/1", yanit, a);
  await x.post(panel + "/1", { ...yanit, surum: 0, yanit: "Eski" }, a);
  const r = await (await x.get(talepler, u)).text();
  assert.match(r, /Yanıtlandı/);
  assert.match(r, /Ön teklifimiz hazır/);
  assert.doesNotMatch(await (await x.get(panel + "?durum=yeni", a)).text(), /Gece postası/);
});

test("Yalnızca eski ücretsiz talepler sahibi tarafından silinebiliyor", async t => {
  const x = await ortam(t);
  const cookie = await x.cerez(1);
  x.sqlite.exec("INSERT INTO studio_talepler(kullanici_id,istek,tarz,bolum,panel,baslik,hikaye,olusturma,guncelleme) VALUES (1,'eski','manga',1,20,'Gece','Özet',1,1)");
  const sil = talepler + "/1/sil";
  assert.equal((await x.post(sil, { sil: 1 }, await x.cerez(3))).status, 404);
  assert.equal((await x.post(sil, {}, cookie)).status, 400);
  assert.equal(kayitlar(x).length, 1);
  assert.equal((await x.post(sil, { sil: 1 }, cookie)).status, 303);
  assert.equal(kayitlar(x).length, 0);
});

test("Fiyat her bölüm için ayrı hesaplanıyor, özet onaydan önce gösteriliyor", async t => {
  const x = await ortam(t);
  const cookie = await x.cerez(1);
  assert.equal(studioTutar(1,1), TARIFE.taban);
  assert.equal(studioTutar(2,20), 2*TARIFE.taban);
  assert.equal(studioTutar(3,22), 3*TARIFE.taban + 6*TARIFE.ek);
  const r = await x.post("/studio", { ...form(), asama: "" }, cookie);
  assert.equal(r.status, 200);
  assert.match(await r.text(), /6 ek panel/);
  for (const fark of [{ tutar: "1" }, { sozlesme: "" }, { panel: "60" }]) {
    assert.equal((await x.post("/studio", { ...form(), ...fark }, cookie)).status, 400);
  }
  x.env.STUDIO_SATIS = "0";
  assert.equal((await x.post("/studio", form(), cookie)).status, 400);
  assert.equal(x.istekler.length, 0);
  assert.equal(kayitlar(x).length, 0);
});

test("İmzasız, eksik, farklı para birimli, bekleyen veya başarısız ödeme talep oluşturmuyor", async t => {
  const x = await ortam(t);
  const cookie = await x.cerez(1);
  await x.post("/studio", form(), cookie);
  const tam = x.ode();
  const event = "checkout.session.completed";
  assert.equal((await x.webhook(event, tam, { sir: "gecersiz" })).status, 400);
  for (const fark of [{ amount_total: 1 }, { currency: "eur" }, { id: "cs_test_farkli" }, { livemode: true },
    { status: "open" }, { client_reference_id: "farkli" }, { payment_status: "unpaid" }]) {
    await x.webhook(event, { ...tam, ...fark });
  }
  assert.equal(kayitlar(x).length, 0);
  await x.webhook("checkout.session.async_payment_failed", { ...tam, payment_status: "unpaid" });
  assert.equal(kayitlar(x).length, 0);
});

test("Vazgeçme ve dönüş sayfası ödemeyi kendisi doğruluyor, ikinci kez sipariş açmıyor", async t => {
  const x = await ortam(t);
  const cookie = await x.cerez(1);
  await x.post("/studio", form(), cookie);
  const url = "/studio/odeme/" + x.oturum.metadata.studio;
  assert.equal((await x.get(url, await x.cerez(3))).status, 404);
  assert.match(await (await x.get(url + "?vazgec=1", cookie)).text(), /Ödemeye dön/);
  assert.equal(kayitlar(x).length, 0);
  x.ode();
  assert.equal((await x.get(url, cookie)).headers.get("location"), talepler);
  await x.bildir();
  assert.equal(kayitlar(x).length, 1);
  assert.equal((await x.post(talepler + "/1/sil", { sil: "1" }, cookie)).status, 404);
  assert.equal(x.sqlite.prepare("SELECT taslak FROM studio_siparisler").get().taslak, null);
});

test("Gecikmeli ödeme, iade ve tekrarlanan bildirimler jeton hesabını değiştirmiyor", async t => {
  const x = await ortam(t);
  const cookie = await x.cerez(1);
  await x.post("/studio", form(), cookie);
  await x.webhook("checkout.session.completed", { ...x.oturum, status: "complete" });
  assert.equal(kayitlar(x).length, 0);
  await x.webhook("checkout.session.async_payment_succeeded", x.ode());
  await x.webhook("charge.refunded", { refunded: true, payment_intent: x.oturum.payment_intent });
  await x.bildir();
  assert.equal(kayitlar(x).length, 1);
  assert.match(await (await x.get(talepler, cookie)).text(), /İade edildi/);
  assert.deepEqual(x.cuzdan(), []);
});

test("Dönüş ve bildirim gelmese bile bakım görevi ödenen siparişi buluyor", async t => {
  const x = await ortam(t);
  await x.post("/studio", form(), await x.cerez(1));
  x.ode();
  x.sqlite.exec("UPDATE studio_siparisler SET olusturma=1");
  await studioBekleyenleriKontrolEt(x.env);
  await studioBekleyenleriKontrolEt(x.env);
  assert.equal(kayitlar(x).length, 1);
});
