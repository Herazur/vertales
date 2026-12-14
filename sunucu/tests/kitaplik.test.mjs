import test from "node:test";
import assert from "node:assert/strict";
import { ortamiKur } from "./ortam.mjs";

async function kur(t) {
  const x = await ortamiKur(t);
  const cookie = await x.cerez(1);
  const oku = async (sorgu = "", cerez = cookie) => {
    const r = await x.get("/kitaplik?" + sorgu, cerez);
    assert.equal(r.status, 200);
    return (await r.text()).split('<div class="kap kitaplik">')[1].split("</main>")[0];
  };
  x.sqlite.exec(`
    INSERT INTO seriler(id,slug,ad,yazar,turler,durum,olusturma,guncelleme) VALUES
      (1,'isik','Işık','İpek','["Gizem"]','devam',0,0),
      (2,'ay','Ay','Can','[]','tamamlandi',0,0),
      (3,'su','Su','Ece','[]','devam',0,0),
      (4,'gizli','Gizli','Can','[]','taslak',0,0);
    INSERT INTO bolumler(id,seri_id,no,ad,durum,yayin,sayfa_sayisi,olusturma) VALUES
      (1,1,1,'İlk','yayinda',1,1,0),(2,1,2,'Gölge','yayinda',2,1,0),
      (3,1,3,'Son','yayinda',3,1,0),(4,2,1,'Ay','yayinda',1,1,0),
      (5,3,1,'Su','yayinda',1,1,0),(6,4,1,'Gizli','yayinda',1,1,0),
      (7,2,2,'Yarın','yayinda',9999999999999,1,0),(8,2,3,'Taslak','taslak',1,1,0);
    INSERT INTO ilerleme VALUES (1,1,1,1,1,10),(1,3,1,1,1,30),(1,4,2,1,0.95,20),(3,5,3,0.2,0.2,40);
    INSERT INTO abonelikler VALUES (1,1,1),(1,2,2),(1,3,3);
    INSERT INTO sahneler VALUES (1,2,0,2),(1,2,7500,1),(1,6,2626,3),(1,7,2626,4),(1,8,2626,5),(3,5,8383,6);
    INSERT INTO kilitler VALUES (1,1,'jeton',5),(1,2,'bilet',10),(1,6,'jeton',11),(1,8,'jeton',12);
  `);
  return { ...x, oku, cookie };
}
const hedefler = h => [...h.matchAll(/class="kitap-hedef" href="([^"]+)"/g)].map(m => m[1]);

test("Kitaplık: son okuma, atlanmış bölüm, tamamlanma ve Türkçe arama", async t => {
  const { oku } = await kur(t);
  assert.deepEqual(hedefler(await oku()), ["/seri/isik/2", "/seri/ay/1"]);
  for (const q of ["ISIK", "ipek", "GIZEM", "golge"]) {
    assert.deepEqual(hedefler(await oku("q=" + q)), ["/seri/isik/2"]);
  }
  assert.deepEqual(hedefler(await oku("durum=bitti")), ["/seri/ay/1"]);
  assert.deepEqual(hedefler(await oku("sekme=abone&durum=yeni")), ["/seri/su/1"]);
  assert.deepEqual(hedefler(await oku("sira=ad")), ["/seri/ay/1", "/seri/isik/2"]);
  const bos = await oku("q=%22%3E%3Cscript%3E");
  assert.match(bos, /Eşleşme bulunamadı/);
  assert.match(bos, /&quot;&gt;&lt;script&gt;/);
  assert.doesNotMatch(bos, /data-vt="gecmis"/);
});

test("Kitaplık: yalnızca oturum sahibinin yayımlanmış kayıtları ve sahne konumları", async t => {
  const { get, oku, cerez, req, cookie, yerel } = await kur(t);
  assert.match((await get("/kitaplik")).headers.get("location"), /giris/);
  assert.deepEqual(hedefler(await oku("", await cerez(3))), ["/seri/su/1"]);
  const sahneler = ["/seri/isik/2?sahne=0", "/seri/isik/2?sahne=7500"];
  assert.deepEqual(hedefler(await oku("sekme=sahne")), sahneler);
  assert.deepEqual(hedefler(await oku("sekme=acilan")), ["/seri/isik/2", "/seri/isik/1"]);
  assert.match(await oku(), /data-vt="gecmis" data-seri="1"/);
  const sil = await req("/api/okur/gecmis", {
    method: "POST", headers: { cookie, origin: yerel, "content-type": "application/json" },
    body: JSON.stringify({ seri: 1 })
  });
  assert.equal(sil.status, 200);
  assert.deepEqual(hedefler(await oku()), ["/seri/ay/1"]);
  assert.deepEqual(hedefler(await oku("sekme=sahne")), sahneler);
  assert.equal(hedefler(await oku("sekme=acilan")).length, 2);
});

test("Kitaplık: sayfa sınırından önce tüm geçmiş ve açılan bölümler aranır", async t => {
  const { sqlite, oku } = await kur(t);
  for (let i = 10; i < 112; i++) {
    sqlite.exec(`
      INSERT INTO seriler(id,slug,ad,yazar,durum,olusturma,guncelleme) VALUES(${i},'s-${i}','Dizi ${i}','Ada','devam',0,0);
      INSERT INTO bolumler(id,seri_id,no,durum,yayin,sayfa_sayisi,olusturma) VALUES(${i},${i},1,'yayinda',1,1,0);
      INSERT INTO ilerleme VALUES(1,${i},${i},0.4,0.4,${i + 100});
      INSERT INTO kilitler VALUES(1,${i},'jeton',${i + 100});`);
  }
  assert.equal(hedefler(await oku()).length, 24);
  assert.deepEqual(hedefler(await oku("q=isik")), ["/seri/isik/2"]);
  assert.deepEqual(hedefler(await oku("sekme=acilan&q=ilk")), ["/seri/isik/1"]);
  const ikinci = await oku("q=ada&durum=devam&sayfa=2");
  assert.equal(hedefler(ikinci)[0], "/seri/s-87/1");
  assert.match(ikinci, /q=ada&amp;durum=devam&amp;sira=son&amp;sayfa=3/);
});
