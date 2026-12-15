import assert from "node:assert/strict";
import { test } from "node:test";
import { ortamiKur } from "./ortam.mjs";

const bolum = "/seri/deneme/1";
const kart = "/api/sahne-karti/1";
const yonetim = "/yonetim/bolum/1";
const gorsel = "s/1/b/1/002-b.jpg";

async function kur(t) {
  const o = await ortamiKur(t);
  o.sqlite.exec(`INSERT INTO seriler (id,slug,ad,yazar,durum,sahip_id,olusturma,guncelleme)
    VALUES (1,'deneme','Deneme','Çizer','devam',3,1,1);
    INSERT INTO bolumler (id,seri_id,no,durum,yayin,sayfa_sayisi,olusturma)
    VALUES (1,1,1,'yayinda',1,2,1);
    INSERT INTO bolum_sayfalari VALUES
      (1,1,'s/1/b/1/001-a.jpg',800,1280,10),(1,2,'${gorsel}',800,720,10);
    UPDATE kullanicilar SET rol='yaratici' WHERE id=3;`);
  o.admin = await o.cerez(2);
  o.izin = (form = { gorsel }, cookie = o.admin) => o.post(yonetim + "/kartlar", { kaydet: "1", ...form }, cookie);
  return o;
}

test("Diğer serilerde sahne kartı izni varsayılan olarak kapalıdır, yalnızca yetkili seçebilir ve kaldırabilir", async t => {
  const o = await kur(t);
  assert.equal((await o.get(kart)).status, 404);
  const ilk = await (await o.get(bolum)).text();
  assert.match(ilk, /data-paylas/);
  assert.doesNotMatch(ilk, /data-kart-ac/);
  assert.equal((await o.izin(undefined, await o.cerez(1))).status, 403);
  const sahip = await o.cerez(3);
  assert.equal((await o.izin(undefined, sahip)).status, 303);
  assert.match(await (await o.get(yonetim, sahip)).text(), /002-b.jpg" checked/);
  o.sqlite.exec("UPDATE seriler SET sahip_id = NULL");
  assert.equal((await o.izin({}, sahip)).status, 404);
  assert.equal((await o.get(kart)).status, 200);
  assert.equal((await o.izin({})).status, 303);
  assert.equal((await o.get(kart)).status, 404);
});

test("Web ve mobil yalnızca seçilmiş dilimi sunar, QR bağlantısı bölümün temiz adresidir", async t => {
  const o = await kur(t);
  await o.izin();
  const sayfa = await (await o.get(bolum)).text();
  assert.match(sayfa, /data-kart-ac/);
  assert.match(sayfa, /data-kart-sira="2"/);
  assert.doesNotMatch(sayfa, /data-kart-sira="1"/);
  assert.doesNotMatch(await (await o.get(yonetim + "/onizle", o.admin)).text(), /data-kart-ac/);
  const mobil = await (await o.get("/api/mobil/v1/sayfalar?id=1")).json();
  assert.deepEqual(mobil.sayfalar.map(p => p.kart), [0, 1]);
  assert.match(await (await o.get("/sahne-karti/1")).text(), /data-kart="1"/);
  const yanit = await o.get(kart + "?sahne=1234", o.admin);
  assert.equal(yanit.headers.get("cache-control"), "no-store");
  const veri = await yanit.json();
  assert.equal(veri.url, o.yerel + bolum);
  assert.deepEqual(veri.sahneler, [{ sira: 2, src: "/medya/" + gorsel }]);
  assert.ok(veri.qr.length > 20 && veri.qr.every(row => row.length === veri.qr.length && /^[01]+$/.test(row)));
  assert.equal((await o.get(kart + "abc")).status, 404);
});

test("Ücretli, biletli, taslak ve gelecekteki içerikler kart olamaz. Erken erişim bitince izin geçerlidir", async t => {
  const o = await kur(t);
  await o.izin();
  for (const ayar of ["erisim='ucretli'", "erisim='bekle'", "erisim='erken',serbest=9999999999999",
    "erisim='ucretsiz',yayin=9999999999999", "yayin=1,durum='taslak'"]) {
    o.sqlite.exec("UPDATE bolumler SET " + ayar);
    assert.equal((await o.get(kart, o.admin)).status, 404, ayar);
  }
  o.sqlite.exec("UPDATE bolumler SET durum='yayinda',erisim='erken',serbest=1");
  assert.equal((await o.get(kart)).status, 200);
  for (const ayar of ["durum='yakinda'", "durum='taslak'", "durum='devam',bicim='dikey-dizi'"]) {
    o.sqlite.exec("UPDATE seriler SET " + ayar);
    assert.equal((await o.get(kart)).status, 404, ayar);
  }
});

test("İzin aynı sıraya yüklenen başka bir görsele taşınmaz", async t => {
  const o = await kur(t);
  await o.izin();
  o.sqlite.exec("UPDATE bolum_sayfalari SET anahtar='s/1/b/1/002-yeni.jpg' WHERE sira=2");
  assert.equal((await o.get(kart)).status, 404);
  await o.izin();
  assert.equal((await o.get(kart)).status, 404);
  await o.izin({ gorsel: "s/1/b/1/002-yeni.jpg" });
  assert.equal((await o.get(kart)).status, 200);
  o.sqlite.exec("DELETE FROM bolum_sayfalari WHERE sira=2");
  assert.equal(o.sqlite.prepare("SELECT COUNT(*) AS n FROM sahne_kartlari").get().n, 0);
});

test("Orijinal seride misafir her ücretsiz sayfayı seçebilir, yönetici istisna tanımlayabilir", async t => {
  const o = await kur(t);
  o.sqlite.exec("UPDATE seriler SET orijinal=1");
  const liste = async () => (await (await o.get(kart)).json()).sahneler.map(p => p.sira);
  assert.deepEqual(await liste(), [1, 2]);
  assert.deepEqual((await (await o.get("/api/mobil/v1/sayfalar?id=1")).json()).sayfalar.map(p => p.kart), [1, 1]);
  assert.equal((await o.izin()).status, 303);
  assert.deepEqual(await liste(), [2]);
  assert.doesNotMatch(await (await o.get(bolum)).text(), /data-kart-sira="1"/);
  await o.izin({});
  assert.equal((await o.get(kart)).status, 404);
  await o.izin();
  assert.deepEqual(await liste(), [2]);
  o.sqlite.exec("UPDATE bolumler SET erisim='erken',serbest=9999999999999");
  assert.equal((await o.get(kart)).status, 404);
});
