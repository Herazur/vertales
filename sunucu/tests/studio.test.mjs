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
    if (adres.includes("/payment_intents/")) {
      const o = [...oturumlar.values()].find(v => v.payment_intent === id);
      assert.ok(o);
      return Response.json({ id, status: "succeeded", livemode: o.livemode, currency: o.currency,
        amount_received: o.amount_total, metadata: o.metadata, ...x.niyetFarki });
    }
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
  istek: crypto.randomUUID(), kalite: "1K", yontem: "kart", tarz: "manga", baslik: "Gece postası", bolum: "3", panel: "22",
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

const coinForm = () => ({ ...form(), yontem: "jeton", bolum: "1", panel: "50", tutar: "500" });
function satinAl(x, miktar = 720) {
  x.sqlite.prepare(`INSERT INTO odemeler(id,kullanici_id,eposta,paket,jeton,tutar,para_birimi,odeme,durum,onay,olusturma,test)
    VALUES('paket',1,'okur@example.test','j600',?,74999,'try','pi_test','odendi','ok',1,1)`).run(miktar);
  x.sqlite.prepare("INSERT INTO cuzdan(kullanici_id,miktar,neden,referans,olusturma) VALUES(1,?,'satin_alma','odeme:paket',1)").run(miktar);
}

test("Dört kalite ve altı panel örneği, TL ve jeton tarifeleri", () => {
  const paneller = [20,30,45,50,75,100];
  for (const [kalite, kart, jetonlar] of [
    ["1K",54900,[230,320,455,500,725,950]],
    ["2K",79900,[320,460,670,740,1090,1440]],
    ["4K",118900,[460,670,985,1090,1615,2140]],
    ["8K",232900,[850,1270,1900,2110,3160,4210]]
  ]) {
    assert.equal(studioTutar(1,50,kalite),kart);
    assert.deepEqual(paneller.map(n=>studioTutar(1,n,kalite,"jeton")),jetonlar);
    assert.equal(studioTutar(3,50,kalite,"jeton"),3*jetonlar[3]);
  }
});

test("720 jetonun 500'ü tek kez düşülür. Tekrar ve eşzamanlı başka sipariş bakiyeyi aşmaz", async t => {
  const x = await ortam(t);
  const cookie = await x.cerez(1);
  satinAl(x);
  const d = coinForm();
  const incele = await x.post("/studio",{ ...d, asama: "" },cookie);
  assert.match(await incele.text(), /220 jeton kalır/);
  const r = await Promise.all([d,d,coinForm()].map(v=>x.post("/studio",v,cookie)));
  assert.ok(r.some(o=>o.status===303));
  assert.equal(kayitlar(x).length,1);
  assert.equal(x.istekler.length,0);
  assert.equal(x.sqlite.prepare("SELECT SUM(miktar) AS n FROM cuzdan").get().n,220);
  const siparis = x.sqlite.prepare("SELECT * FROM studio_siparisler").get();
  assert.equal(siparis.jeton,500);
  assert.equal(siparis.taslak,null);
  assert.equal(siparis.odeme,null);
  assert.match(await (await x.get(panel,await x.cerez(2))).text(),/1K · 500 jeton · Ödendi/);
  assert.match(await (await x.get("/studio",cookie)).text(),/220 jeton|◆ 220/);
});

test("Ödüller, iade, geçersiz kalite, ödeme değişikliği ve yetersiz bakiye sipariş üretmez", async t => {
  const x=await ortam(t);
  const cookie=await x.cerez(1);
  x.sqlite.exec(`INSERT INTO cuzdan(kullanici_id,miktar,neden,referans,olusturma)
    VALUES (1,2000,'bonus','damga:1',1),(1,1000,'duzeltme','hediye',2),(1,900,'satin_alma','odeme:yok',3)`);
  for (const fark of [{},{kalite:"16K"},{yontem:"bedava"},{tutar:"1"},{kalite:"4K"}]) {
    assert.equal((await x.post("/studio",{ ...coinForm(), ...fark },cookie)).status,400);
  }
  satinAl(x);
  x.sqlite.exec(`INSERT INTO cuzdan(kullanici_id,miktar,neden,referans,olusturma) VALUES (1,-720,'iade','odeme:paket',4);
    UPDATE odemeler SET durum='iade'`);
  assert.equal((await x.post("/studio",coinForm(),cookie)).status,400);
  assert.equal(kayitlar(x).length,0);
  assert.equal(x.istekler.length,0);
});

test("Okumada önce eldeki ücretsiz jetonlar düşer, yeni ödül eski harcamayı karşılamaz", async t => {
  const x=await ortam(t);
  const cookie=await x.cerez(1);
  satinAl(x,500);
  x.sqlite.exec(`INSERT INTO cuzdan(kullanici_id,miktar,neden,referans,olusturma)
    VALUES (1,20,'bonus','hosgeldin',2),(1,-25,'kilit','bolum:1',3),(1,10,'bonus','damga:1',4)`);
  assert.equal((await x.post("/studio",coinForm(),cookie)).status,400);
  assert.match(await (await x.get("/studio",cookie)).text(), /◆ 495/);
  x.sqlite.exec(`INSERT INTO mobil_makbuz(ozet,kullanici_id,platform,urun,jeton,olusturma) VALUES('abc',1,'ios','j30',30,5);
    INSERT INTO cuzdan(kullanici_id,miktar,neden,referans,olusturma) VALUES (1,30,'satin_alma','mobil:abc',5)`);
  assert.equal((await x.post("/studio",coinForm(),cookie)).status,303);
  assert.match(await (await x.get("/studio",cookie)).text(), /◆ 25</);
});

test("Cüzdan düşümü ile talep kaydı aynı işlemde geri alınır", async t => {
  const x=await ortam(t);
  satinAl(x);
  x.sqlite.exec("CREATE TRIGGER reddet BEFORE INSERT ON studio_talepler BEGIN SELECT RAISE(ABORT,'test'); END");
  assert.equal((await x.post("/studio",coinForm(),await x.cerez(1))).status,500);
  assert.equal(x.sqlite.prepare("SELECT SUM(miktar) AS n FROM cuzdan").get().n,720);
  assert.equal(x.sqlite.prepare("SELECT count(*) AS n FROM studio_siparisler").get().n,0);
});

for (const [olay, durum] of [["charge.refunded", "iade"], ["charge.dispute.created", "itiraz"]]) {
  test(`${olay} Checkout onayından önce gelirse geç onay üretim başlatmaz`, async t => {
    const x = await ortam(t);
    const cookie = await x.cerez(1);
    await x.post("/studio", form(), cookie);
    const o = x.ode();
    const nesne = { payment_intent: o.payment_intent, refunded: true };
    assert.equal((await x.webhook(olay, nesne)).status, 200);
    await x.webhook(olay, nesne);
    await x.bildir();
    await x.webhook("checkout.session.async_payment_succeeded", o);
    const s = x.sqlite.prepare("SELECT * FROM studio_siparisler").get();
    assert.equal(s.durum, durum);
    assert.equal(s.odeme, o.payment_intent);
    assert.equal(s.taslak, null);
    assert.equal(kayitlar(x).length, 0);
    assert.deepEqual(x.cuzdan(), []);
    const donus = await x.get("/studio/odeme/" + s.id, cookie);
    assert.equal(donus.status, 200);
    assert.match(await donus.text(), durum === "iade" ? /Ödeme iade edildi/ : /Ödemeye itiraz edildi/);
  });
}

test("Eşleşmeyen ödeme ve kısmi iade Studio siparişini kapatmaz", async t => {
  const x = await ortam(t);
  await x.post("/studio", form(), await x.cerez(1));
  const o = x.ode();
  const durum = () => x.sqlite.prepare("SELECT durum FROM studio_siparisler").get().durum;
  for (const fark of [{ currency: "eur" }, { amount_received: 1 }, { livemode: true },
    { status: "processing" }, { id: "pi_farkli" }, { metadata: { studio: "0".repeat(24) } }]) {
    x.niyetFarki = fark;
    await x.webhook("charge.refunded", { payment_intent: o.payment_intent, refunded: true });
    assert.equal(durum(), "bekliyor");
  }
  x.niyetFarki = {};
  const iade = { payment_intent: { id: o.payment_intent }, currency: "try", status: "succeeded", amount: o.amount_total };
  await x.webhook("refund.created", { ...iade, amount: 1 });
  await x.webhook("refund.updated", { ...iade, status: "pending" });
  await x.webhook("refund.updated", { ...iade, currency: "eur" });
  assert.equal(durum(), "bekliyor");
  await x.webhook("refund.updated", iade);
  await x.bildir();
  assert.equal(durum(), "iade");
  assert.equal(kayitlar(x).length, 0);
});

test("Açık kart siparişi jetonla tekrar ödenemez, iptalden sonra yeni onay gerekir", async t => {
  const x = await ortam(t);
  satinAl(x);
  const cookie = await x.cerez(1);
  const d = coinForm();
  await x.post("/studio", { ...d, yontem: "kart", tutar: "54900" }, cookie);
  const r = await x.post("/studio", d, cookie);
  assert.equal(r.status, 400);
  const html = await r.text();
  assert.match(html, /Jeton düşülmedi/);
  assert.ok(html.includes("/studio/odeme/" + x.oturum.metadata.studio));
  assert.doesNotMatch(html, /name="asama" value="ode"/);
  assert.equal(kayitlar(x).length, 0);
  assert.deepEqual(x.cuzdan(), [[720, "satin_alma"]]);
  await x.webhook("checkout.session.expired", { ...x.oturum, status: "expired" });
  const tekrar = await x.post("/studio", d, cookie);
  assert.equal(tekrar.status, 400);
  const istek = /name="istek" value="([^"]+)"/.exec(await tekrar.text())[1];
  assert.notEqual(istek, d.istek);
  assert.equal((await x.post("/studio", { ...d, istek }, cookie)).status, 303);
  assert.equal(kayitlar(x).length, 1);
  assert.deepEqual(x.cuzdan(), [[720, "satin_alma"], [-500, "duzeltme"]]);
});

test("Düzenleme ve form hatasında toplam bakiye ücretsiz jetonları da gösterir", async t => {
  const x = await ortam(t);
  const cookie = await x.cerez(1);
  satinAl(x);
  x.sqlite.exec("INSERT INTO cuzdan(kullanici_id,miktar,neden,referans,olusturma) VALUES(1,15,'bonus','hediye',2)");
  const inceleme = await x.post("/studio", { ...coinForm(), asama: "" }, cookie);
  assert.match(await inceleme.text(), /class="jeton-hap"[^>]*><span[^>]*>◆<\/span>735<\/a>/);
  for (const fark of [{ asama: "duzenle" }, { hikaye: "Kısa" }]) {
    const html = await (await x.post("/studio", { ...coinForm(), ...fark }, cookie)).text();
    assert.match(html, /Toplam bakiye <b>◆ 735</);
    assert.match(html, /Studio bakiyesi <b>◆ 720</);
  }
});
