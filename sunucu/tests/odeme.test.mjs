import assert from "node:assert/strict";
import { test } from "node:test";
import { googleIslemBaslat } from "../src/google.js";
import { ortamiKur } from "./ortam.mjs";

test("e-posta kaydı tek hediye verir, tekrar kayıt ve giriş bakiyeyi değiştirmez", async t => {
  const { sqlite, get, post } = await ortamiKur(t);
  const form = { ad: "Yeni", eposta: "yeni@example.test", sifre: "ornek-sifre", onay: "1" };
  const kayit = await post("/kayit?devam=/jeton", form, "");
  assert.equal(kayit.headers.get("location"), "/jeton");
  const cookie = kayit.headers.getSetCookie().find(s => s.startsWith("vt_oturum=")).split(";")[0];
  assert.match(await (await get("/jeton", cookie)).text(), /Hoş geldin hediyesi/);
  await post("/kayit", form, "");
  await post("/giris", form, "");
  assert.deepEqual(sqlite.prepare("SELECT kullanici_id, miktar, referans FROM cuzdan").all().map(Object.values), [[4, 5, "hosgeldin"]]);
});

test("Google ile yeni üyelikte aynı hediye bir kez verilir", async t => {
  const { sqlite, env, post } = await ortamiKur(t);
  Object.assign(env, { GOOGLE_CLIENT_ID: "test", GOOGLE_CLIENT_SECRET: "test" });
  const token = await googleIslemBaslat({ env, ekBasliklar: [] }, "kayit", { eposta: "google@example.test", sub: "1", devam: "/jeton" });
  const kayit = () => post("/giris/google/kayit", { ad: "Google", onay: "1" }, "vt_google=" + token);
  assert.equal((await kayit()).headers.get("location"), "/jeton");
  await kayit();
  assert.deepEqual(sqlite.prepare("SELECT kullanici_id, miktar FROM cuzdan").all().map(Object.values), [[4, 5]]);
});

async function seriKur(t) {
  const ortam = await ortamiKur(t);
  const { sqlite, req, cerez, yerel } = ortam;
  sqlite.exec("INSERT INTO seriler (id, slug, ad, yazar, durum, olusturma, guncelleme) VALUES (1, 'deneme', 'Deneme', 'Yazar', 'devam', 0, 0)");
  const cookie = await cerez(2);
  const baslangic = Date.now() - 60000;
  const kaydet = (no, ayar = {}) => req("/yonetim/api/bolum", { method: "POST", headers: { cookie, origin: yerel, "content-type": "application/json" },
    body: JSON.stringify({ seri_id: 1, no, yayin: baslangic, durum: "yayinda", ...ayar }) });
  return { ...ortam, cookie, baslangic, kaydet };
}

test("yalnız yeni, görselleri hazır taslak özel ücretli yayımlanabilir", async t => {
  const {sqlite,kaydet,get}=await seriKur(t);
  const onceki=await (await kaydet(1)).json();
  const ikinci=await (await kaydet(2)).json();
  assert.equal((await kaydet(2,{yalnizYeni:true,durum:"taslak"})).status,409);
  assert.equal((await kaydet(2,{ozelUcretli:true,taslakId:ikinci.id})).status,400);
  const taslak=await (await kaydet(3,{yalnizYeni:true,durum:"taslak"})).json();
  const yayin={ozelUcretli:true,taslakId:taslak.id};
  assert.equal((await kaydet(3,yayin)).status,400);
  sqlite.exec("UPDATE bolumler SET sayfa_sayisi=1,kucuk='resim.jpg'");
  assert.equal((await kaydet(3,{...yayin,taslakId:onceki.id})).status,409);
  assert.equal((await (await kaydet(3,yayin)).json()).fiyat,5);
  await kaydet(3,{ad:"Düzeltme",yayin:Date.now()});
  await kaydet(2,{durum:"taslak"});
  assert.equal((await kaydet(2,{ozelUcretli:true,taslakId:ikinci.id})).status,400);
  assert.deepEqual(sqlite.prepare("SELECT no,erisim,fiyat,serbest FROM bolumler ORDER BY no").all().map(Object.values),
    [[1,"ucretsiz",0,null],[2,"ucretsiz",0,null],[3,"ucretli",5,null]]);
  assert.doesNotMatch(await (await get("/jeton")).text(),/İlk 5 bölüm ücretsiz/);
});

test("panel ve API ilk beşi korur, üç bölümden fazlasını haftalık sıraya alır", async t => {
  const { sqlite, cookie, kaydet, baslangic, post, get } = await seriKur(t);
  const hafta = 7 * 86400000;
  assert.equal((await kaydet(6)).status, 400);
  for (let no = 1; no <= 5; no++) {
    const b = await (await kaydet(no, { erisim: "ucretli", fiyat: 20 })).json();
    assert.equal(b.fiyat, 0);
    assert.equal(b.serbest, null);
  }
  await kaydet(6, { durum: "taslak" });
  for (let no = 6; no <= 10; no++) {
    const b = await (await kaydet(no, { fiyat: 99, erisim: "ucretsiz" })).json();
    assert.equal(b.fiyat, 5);
    assert.equal(b.yayin, baslangic + Math.max(0, no - 8) * hafta);
    assert.equal(b.serbest, baslangic + (no - 5) * hafta);
  }
  const taslak = await (await get("/yonetim/bolum/6", cookie)).text();
  assert.match(taslak, /Otomatik erişim/);
  const yayin = /name="yayin"[^>]+value="([^"]+)"/.exec(taslak)[1];
  await post("/yonetim/bolum/6", { no: "6", ad: "Düzenlendi", durum: "yayinda", yayin }, cookie);
  const b = sqlite.prepare("SELECT ad, serbest FROM bolumler WHERE no = 6").get();
  assert.equal(b.ad, "Düzenlendi");
  assert.equal(b.serbest, baslangic + hafta);
  assert.equal((await kaydet(9, { yayin: baslangic + 8 * hafta })).status, 400);
});

test("hediyeyle açma, eksik görsel, tekrar, yetersiz bakiye ve haftalık ücretsiz geçiş", async t => {
  const { sqlite, env, get, post, kaydet, baslangic } = await seriKur(t);
  for (let no = 1; no <= 9; no++) await kaydet(no);
  const yanit = await post("/kayit", { ad: "Okur", eposta: "dene@example.test", sifre: "test-sifre", onay: "1" }, "");
  const cookie = yanit.headers.getSetCookie().find(s => s.startsWith("vt_oturum=")).split(";")[0];
  const bolum = "/seri/deneme/";
  const ac = no => post(bolum + no + "/ac", { yontem: "jeton" }, cookie);
  const bakiye = () => sqlite.prepare("SELECT SUM(miktar) AS n FROM cuzdan").get().n;
  await ac(6);
  assert.equal(bakiye(), 5);
  sqlite.exec(`UPDATE bolumler SET sayfa_sayisi = 1;
    INSERT INTO bolum_sayfalari SELECT id, 1, 's/1/b/' || id || '/001-ornek.jpg', 800, 1280, 5 FROM bolumler`);
  env.MEDYA = { get: async () => ({ body: "panel", writeHttpMetadata() {}, httpEtag: "ornek" }) };
  const panel = "/medya/s/1/b/6/001-ornek.jpg";
  for (const yol of ["/", "/jeton"]) {
    const sayfa = await (await get(yol)).text();
    assert.match(sayfa, /href="\/seri\/deneme\/6"/);
    assert.doesNotMatch(sayfa, /href="\/seri\/deneme\/9"/);
  }
  assert.equal((await get(panel)).status, 404);
  assert.match(await (await get(bolum + 6)).text(), /Kaydol, 5 jeton kazan/);
  assert.match(await (await get(bolum + 6, cookie)).text(), /5 jetonla hemen aç/);
  await ac(5);
  await ac(9);
  assert.equal(bakiye(), 5);
  await ac(6);
  await ac(6);
  await ac(7);
  assert.equal(bakiye(), 0);
  assert.equal(sqlite.prepare("SELECT count(*) n FROM kilitler").get().n, 1);
  assert.equal((await get(panel, cookie)).status, 200);
  const cuzdanSayfasi = await (await get("/jeton", cookie)).text();
  assert.doesNotMatch(cuzdanSayfasi, /href="\/seri\/deneme\/6"/);
  assert.match(cuzdanSayfasi, /href="\/seri\/deneme\/7"/);
  assert.equal((await get(panel)).status, 404);
  assert.match(await (await get(bolum + 7, cookie)).text(), /Jeton yetmiyor/);
  t.mock.method(Date, "now", () => baslangic + 7 * 86400000);
  assert.equal((await get(panel)).status, 200);
  assert.match(await (await get(bolum + 6)).text(), /data-okuyucu/);
  assert.match(await (await get("/kesfet?sekme=bolumler")).text(), /href="\/seri\/deneme\/6"/);
  assert.doesNotMatch(await (await get("/kesfet?sekme=bolumler")).text(), /href="\/seri\/deneme\/7"/);
  assert.match(await (await get(bolum + 9)).text(), /Bölüm 9 erken erişimde/);
  await ac(6);
  assert.equal(bakiye(), 0);
});

function sahteStripe(t) {
  const oturumlar = new Map();
  const istekler = [];
  const iadeler = new Map();
  let ilkCevabiKaybet = false;
  t.mock.method(globalThis, "fetch", async (adres, opts) => {
    const url = new URL(adres);
    assert.equal(url.origin, "https://api.stripe.com");
    assert.equal(opts.redirect, "manual");
    assert.equal(opts.headers.authorization, "Bearer sk_test_mock");
    const form = new URLSearchParams(opts.body);
    istekler.push({ yol: url.pathname, form: form.toString(), tekrar: opts.headers["idempotency-key"] });
    if (url.pathname === "/v1/checkout/sessions" && opts.method === "POST") {
      const siparis = form.get("client_reference_id");
      const id = `cs_test_${siparis}`;
      const oturum = oturumlar.get(id) || {
        id, livemode: false, mode: "payment", status: "open", payment_status: "unpaid", payment_intent: null,
        url: `https://checkout.stripe.com/c/pay/${id}`, client_reference_id: siparis, metadata: { siparis },
        amount_total: Number(form.get("line_items[0][price_data][unit_amount]")), currency: form.get("line_items[0][price_data][currency]")
      };
      oturumlar.set(id, oturum);
      if (ilkCevabiKaybet) { ilkCevabiKaybet = false; throw new Error("Bağlantı kesildi (test)"); }
      return Response.json(oturum);
    }
    if (url.pathname.startsWith("/v1/checkout/sessions/")) return Response.json(oturumlar.get(url.pathname.split("/").at(-1)));
    if (url.pathname.startsWith("/v1/payment_intents/")) {
      const odeme = url.pathname.split("/").at(-1);
      const o = [...oturumlar.values()].find(x => x.payment_intent === odeme);
      assert.ok(o);
      return Response.json({ id: odeme, livemode: false, status: "succeeded", currency: o.currency, amount_received: o.amount_total, metadata: o.metadata });
    }
    if (url.pathname === "/v1/refunds") {
      if (opts.method === "POST") return Response.json({ status: "pending", payment_intent: form.get("payment_intent") });
      return Response.json({ data: iadeler.get(url.searchParams.get("payment_intent")) || [], has_more: false });
    }
    assert.fail(`Beklenmeyen Stripe isteği: ${url.pathname}`);
  });
  return {
    istekler, iadeler,
    cevapKaybolsun() { ilkCevabiKaybet = true; },
    ode(id) {
      const oturum = oturumlar.get(`cs_test_${id}`);
      Object.assign(oturum, { status: "complete", payment_status: "paid", payment_intent: `pi_${id}` });
      return oturum;
    }
  };
}

test("Stripe Checkout aynı form tekrarında tek sipariş kullanır ve yalnızca doğru ödeme bir kez jeton yükler", async t => {
  const app = await ortamiKur(t);
  const stripe = sahteStripe(t);
  const cookie = await app.cerez(1);
  const baska = await app.cerez(3);
  const form = await app.siparisFormu(cookie, "/seri/ornek/4");
  const id = form.siparis;
  assert.equal((await app.get("/jeton/satin-al?paket=j100", cookie, "https://vertales.test")).status, 404);
  assert.equal((await app.post("/jeton/satin-al", form, cookie, "https://diger.test")).status, 403);
  assert.match(await (await app.post("/jeton/satin-al", { ...form, onay_cayma: "" }, cookie)).text(), /iki onay/);
  assert.equal(app.siparis(id), undefined);
  stripe.cevapKaybolsun();
  assert.match(await (await app.post("/jeton/satin-al", form, cookie)).text(), /Aynı siparişle/);
  assert.equal(app.siparis(id).durum, "bekliyor");
  assert.equal((await app.post("/jeton/satin-al", form, baska)).status, 403);
  const odeme = await app.post("/jeton/satin-al", form, cookie);
  assert.equal(odeme.headers.get("location"), `https://checkout.stripe.com/c/pay/cs_test_${id}`);
  assert.equal(stripe.istekler[0].tekrar, stripe.istekler[1].tekrar);
  assert.equal(stripe.istekler[0].form, stripe.istekler[1].form);
  assert.match(new URLSearchParams(stripe.istekler[0].form).get("success_url"), /\{CHECKOUT_SESSION_ID\}/);
  const oturum = stripe.ode(id);
  assert.equal((await app.webhook("checkout.session.completed", oturum, { sir: "whsec_bad" })).status, 400);
  assert.equal((await app.webhook("checkout.session.completed", oturum, { livemode: true })).status, 400);
  await app.webhook("checkout.session.completed", { ...oturum, payment_status: "unpaid" });
  await app.webhook("checkout.session.completed", { ...oturum, amount_total: 1 });
  assert.deepEqual(app.cuzdan(), []);
  assert.equal((await app.get(`/jeton/sonuc?siparis=${id}`, baska)).headers.get("location"), "/jeton");
  const donus = await app.get(`/jeton/sonuc?siparis=${id}&devam=/kesfet`, cookie);
  assert.equal(donus.headers.get("location"), "/seri/ornek/4");
  await app.webhook("checkout.session.completed", oturum);
  await app.webhook("checkout.session.async_payment_succeeded", oturum);
  assert.deepEqual(app.cuzdan(), [[110, "satin_alma"]]);
  assert.equal(app.siparis(id).durum, "odendi");
});

test("Stripe iadeleri yalnızca tam ve başarılıysa bir kez düşer, bildirim sırası bakiyeyi bozmaz", async t => {
  const app = await ortamiKur(t);
  const stripe = sahteStripe(t);
  const cookie = await app.cerez(1);
  const admin = await app.cerez(2);
  const ilk = await app.siparisFormu(cookie);
  await app.post("/jeton/satin-al", ilk, cookie);
  const o1 = stripe.ode(ilk.siparis);
  await app.webhook("checkout.session.completed", o1);
  const panel = await app.get("/yonetim/gelir", admin);
  assert.equal(panel.status, 200);
  assert.match(await panel.text(), /Açık · test modu/);
  const iadeYolu = `/yonetim/odeme/${ilk.siparis}/iade`;
  assert.equal((await app.post(iadeYolu, { onay: "1" }, cookie)).status, 403);
  await app.post(iadeYolu, { onay: "1" }, admin);
  const iade = { status: "pending", payment_intent: o1.payment_intent, amount: o1.amount_total, currency: "try" };
  await app.webhook("refund.created", iade);
  assert.deepEqual(app.cuzdan(), [[110, "satin_alma"]]);
  stripe.iadeler.set(o1.payment_intent, [{ ...iade, status: "succeeded", amount: 4999 }]);
  await app.webhook("refund.updated", { ...iade, status: "succeeded", amount: 4999 });
  assert.equal(app.siparis(ilk.siparis).durum, "odendi");
  stripe.iadeler.set(o1.payment_intent, [{ ...iade, status: "succeeded", amount: 4999 }, { ...iade, status: "succeeded", amount: 10000 }]);
  await app.webhook("refund.updated", { ...iade, status: "succeeded", amount: 10000 });
  await app.webhook("charge.refunded", { refunded: true, payment_intent: o1.payment_intent });
  assert.equal(app.siparis(ilk.siparis).durum, "iade");
  assert.deepEqual(app.cuzdan(), [[110, "satin_alma"], [-110, "iade"]]);
  const ikinci = await app.siparisFormu(cookie);
  stripe.cevapKaybolsun();
  await app.post("/jeton/satin-al", ikinci, cookie);
  const o2 = stripe.ode(ikinci.siparis);
  await app.webhook("charge.dispute.created", { payment_intent: o2.payment_intent });
  await app.webhook("checkout.session.completed", o2);
  assert.equal(app.siparis(ikinci.siparis).durum, "itiraz");
  assert.deepEqual(app.cuzdan(), [[110, "satin_alma"], [-110, "iade"]]);
});
