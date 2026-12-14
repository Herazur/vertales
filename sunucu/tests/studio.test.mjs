import test from "node:test";
import assert from "node:assert/strict";
import { ortamiKur } from "./ortam.mjs";

const form = () => ({
  istek: crypto.randomUUID(), tarz: "manga", baslik: "Gece postası", bolum: "3", panel: "22",
  hikaye: "Duru, bir ateş kuşuyla İstanbul semalarında karşılaşır.", notlar: "Ay ışığı", onay: "1"
});
const talepler = "/studio/taleplerim";
const panel = "/yonetim/studio";
const kayitlar = x => x.sqlite.prepare("SELECT * FROM studio_talepler ORDER BY id").all();

test("Studio örnekleri herkese açık, teklif ve arşiv üyelik gerektiriyor", async t => {
  const x = await ortamiKur(t);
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

test("Bir form tek talep oluşturuyor, hikâye özel kalıyor, ödeme ve yayın oluşmuyor", async t => {
  const x = await ortamiKur(t);
  const cookie = await x.cerez(1);
  const html = await (await x.get("/studio", cookie)).text();
  const istek = /name="istek" value="([^"]+)"/.exec(html)[1];
  const veri = { ...form(), istek, baslik: "Gün & Gece", notlar: "<vapur>" };
  const once = x.cuzdan();
  for (let i = 0; i < 2; i++) {
    const r = await x.post("/studio", veri, cookie);
    assert.equal(r.status, 303);
    assert.equal(r.headers.get("location"), talepler);
  }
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
  const x = await ortamiKur(t);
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
  const x = await ortamiKur(t);
  const u = await x.cerez(1);
  const a = await x.cerez(2);
  x.sqlite.exec("UPDATE kullanicilar SET rol='yaratici' WHERE id=3");
  await x.post("/studio", form(), u);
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

test("Yalnızca hikâye sahibi onay vererek talebini silebiliyor", async t => {
  const x = await ortamiKur(t);
  const cookie = await x.cerez(1);
  await x.post("/studio", form(), cookie);
  const sil = talepler + "/1/sil";
  assert.equal((await x.post(sil, { sil: 1 }, await x.cerez(3))).status, 404);
  assert.equal((await x.post(sil, {}, cookie)).status, 400);
  assert.equal(kayitlar(x).length, 1);
  assert.equal((await x.post(sil, { sil: 1 }, cookie)).status, 303);
  assert.equal(kayitlar(x).length, 0);
});
