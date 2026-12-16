import assert from "node:assert/strict";
import { test } from "node:test";
import { createECDH, randomBytes } from "node:crypto";
import { ortamiKur } from "./ortam.mjs";
import { gunlukGiris, seriHesapla } from "../src/oduller.js";
import { okurBildirimleri } from "../src/okur-bildirim.js";
import { GUN_MS } from "../src/yardimci.js";

const zaman = Date.parse("2026-12-12T20:59:59Z");
function katalog(db) {
  db.exec(`INSERT INTO seriler (id,slug,ad,yazar,durum,gun,olusturma,guncelleme)
      VALUES (1,'deneme','Deneme','Test','devam',3,1,1);
    INSERT INTO bolumler (id,seri_id,no,durum,yayin,sayfa_sayisi,olusturma)
      VALUES (1,1,1,'yayinda',1,1,1),(2,1,2,'yayinda',2,1,2),(3,1,3,'taslak',3,1,3);
    INSERT INTO abonelikler VALUES (1,1,1);`);
}
function anahtarlar() {
  const d = createECDH("prime256v1");
  const publicKey = d.generateKeys().toString("base64url");
  return { publicKey, privateKey: Buffer.from(d.getPrivateKey().toString("hex").padStart(64, "0"),"hex").toString("base64url") };
}
const api = (o, yol, cookie, veri) => o.req(yol, { method: "POST", headers: { cookie, origin: o.yerel, "content-type": "application/json" }, body: JSON.stringify(veri) });

test("Türkiye gün sınırı, aynı gün tekrarı, beş damga, ara ve rekor", async t => {
  const { env, cuzdan, sqlite } = await ortamiKur(t);
  for (const ms of [0, 0, 1000, 1000, 2*GUN_MS, 4*GUN_MS, 5*GUN_MS, 5*GUN_MS]) await gunlukGiris(env.DB, 1, zaman + ms);
  assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM giris_gunleri").get().n, 5);
  assert.deepEqual(cuzdan(), [[1, "bonus"]]);
  const gunler = ["2026-12-08","2026-12-09","2026-12-10","2026-12-12"];
  assert.deepEqual(seriHesapla(gunler, zaman), { seri: 1, rekor: 3, bugun: true });
  assert.equal(seriHesapla(gunler, zaman + 1000).seri, 1);
  assert.equal(seriHesapla(gunler, zaman + 2*GUN_MS).seri, 0);
});

test("davet yalnızca yeni okurun iki farklı günde iki bölüm bitirmesiyle bir kez ödüllendirilir", async t => {
  const o = await ortamiKur(t);
  katalog(o.sqlite);
  let simdi = zaman;
  t.mock.method(Date,"now",()=>simdi);
  const davetci = await o.cerez(1);
  const metin = await (await o.get("/oduller", davetci)).text();
  const davet = metin.match(/\/davet\/[\w-]{22}/)[0];
  assert.equal((await o.get(davet, davetci)).headers.get("location"), "/");
  const cookie = (await o.get(davet)).headers.get("set-cookie").split(";")[0];
  const form = { ad: "Davet", eposta: "davet@example.test", sifre: "12345678", onay: "1" };
  const yeni = await o.post("/kayit", form, cookie);
  const okur = yeni.headers.getSetCookie().find(x => x.startsWith("vt_oturum=")).split(";")[0];
  await o.post("/kayit", form, cookie);
  const oku = async (bolum_id,oran=1) => (await (await api(o,"/api/ilerleme",okur,{bolum_id,oran})).json()).bitirdi;
  assert.equal(await oku(1,.91),false);
  assert.equal(await oku(1),true);
  assert.equal(await oku(3),false);
  simdi += 2000;
  assert.equal(await oku(1),true);
  assert.deepEqual(o.cuzdan(),[]);
  assert.equal(await oku(2),true);
  assert.equal(await oku(2),false);
  assert.deepEqual(o.cuzdan(),[[5,"bonus"]]);
  const sayfa = await (await o.get("/oduller",okur)).text();
  assert.match(sayfa,/2 <span>gün/);
  assert.match(sayfa,/Kazanıldı/);
  assert.match(await (await o.get("/jeton",davetci)).text(),/Davet ödülü/);
});

test("yayın günü tahmini, kesin tarih ve tamamlanan seri", async t => {
  const o = await ortamiKur(t);
  katalog(o.sqlite);
  t.mock.method(Date,"now",()=>zaman);
  const son = async () => (await o.get("/seri/deneme/2")).text();
  const belirsiz = await son();
  assert.match(belirsiz, /Yeni bölüm her Çarşamba/);
  assert.doesNotMatch(belirsiz, /data-sayac/);
  o.sqlite.exec("UPDATE seriler SET durum='tamamlandi'");
  assert.doesNotMatch(await son(),/data-sayac/);
  o.sqlite.prepare("UPDATE bolumler SET durum='yayinda',yayin=? WHERE no=3").run(zaman+60000);
  assert.ok((await son()).includes('data-sayac="'+(zaman+60000)+'"'));
});

async function pushHazirla(t) {
  const o = await ortamiKur(t);
  katalog(o.sqlite);
  const { publicKey,privateKey } = anahtarlar();
  o.env.WEB_PUSH_KEYS = JSON.stringify({ publicKey, privateKey });
  const abone = { endpoint: "https://fcm.googleapis.com/fcm/send/test", keys: { p256dh: anahtarlar().publicKey, auth: randomBytes(16).toString("base64url") } };
  const cookie = await o.cerez(1);
  const tercih = (islem, veri = abone) => api(o,"/api/bildirim",cookie,{islem,...veri});
  assert.equal((await tercih("ac",{...abone,endpoint:"https://example.org/yanlis"})).status,400);
  assert.equal((await tercih("ac")).status,200);
  assert.equal((await tercih("ac")).status,200);
  assert.equal(o.sqlite.prepare("SELECT COUNT(*) n FROM okur_kanallari").get().n,1);
  const ilk = Date.now()+15000;
  o.sqlite.prepare("UPDATE bolumler SET yayin=?,durum='yayinda',erisim='erken',serbest=?,fiyat=5 WHERE no=3").run(ilk,ilk+60000);
  return { ...o, ilk, tercih, abone, cookie };
}

test("şifreli Web Push yalnızca izinli seride, her aşamada bir kez iletilir", async t => {
  const o = await pushHazirla(t);
  const istekler = [];
  t.mock.method(globalThis,"fetch",async (url,payload)=>{
    istekler.push({url,payload});
    return new Response("",{status:201});
  });
  for (const ms of [-1,0,1,60000,62000]) await okurBildirimleri(o.env,o.ilk+ms);
  assert.equal(istekler.length,2);
  assert.equal(istekler[0].url,o.abone.endpoint);
  assert.equal(istekler[0].payload.redirect,"manual");
  assert.match(istekler[0].payload.headers.authorization,/^vapid /);
  assert.equal(istekler[0].payload.headers["content-encoding"],"aes128gcm");
  assert.equal((await (await o.tercih("kapat")).json()).acik,false);
  assert.equal(o.sqlite.prepare("SELECT COUNT(*) n FROM okur_kanallari").get().n,0);
});

test("çıkışta cihaz izni silinir, abonelikten çıkan veya bölümü açan okura bildirim gitmez", async t => {
  const o = await pushHazirla(t);
  let giden = 0;
  t.mock.method(globalThis,"fetch", async () => { giden++; return new Response(""); });
  o.sqlite.exec("DELETE FROM abonelikler");
  await okurBildirimleri(o.env,o.ilk);
  o.sqlite.exec("INSERT INTO abonelikler VALUES(1,1,1); INSERT INTO kilitler VALUES(1,3,'jeton',1)");
  await okurBildirimleri(o.env,o.ilk+60000);
  assert.equal(giden,0);
  await o.post("/cikis",{},o.cookie);
  assert.equal(o.sqlite.prepare("SELECT COUNT(*) n FROM okur_kanallari").get().n,0);
});

test("push geçici hatada tekrar dener, geçersiz cihazı kaldırır", async t => {
  const o = await pushHazirla(t);
  o.sqlite.prepare("UPDATE bolumler SET serbest = ? WHERE no=3").run(o.ilk+GUN_MS);
  let n=0;
  t.mock.method(globalThis,"fetch",async ()=>new Response("",{status:++n===1?503:410}));
  await okurBildirimleri(o.env,o.ilk);
  await okurBildirimleri(o.env,o.ilk+5000);
  assert.equal(n,1);
  await okurBildirimleri(o.env,o.ilk+600000);
  assert.equal(n,2);
  assert.equal(o.sqlite.prepare("SELECT COUNT(*) n FROM okur_kanallari").get().n,0);
});

test("e-posta varsayılan kapalı, açıldığında onaydan önce ve iptalden sonra bildirim gitmez", async t=>{
  const o = await ortamiKur(t);
  katalog(o.sqlite);
  const iletiler = [];
  o.env.EPOSTA = {send: async mail=>iletiler.push(mail)};
  o.env.EPOSTA_GONDEREN = "test@example.test";
  const cookie = await o.cerez(1);
  const ayar = (islem,kod="")=>o.post("/bildirim/eposta",{islem,kod},cookie);
  await ayar("ac");
  assert.equal(iletiler.length,0);
  o.env.OKUR_EPOSTA = "1";
  await ayar("ac");
  const kod = iletiler[0].text.match(/kod=([\w-]+)/)[1];
  const ilk=Date.now()+10000;
  o.sqlite.prepare("UPDATE bolumler SET yayin=?,durum='yayinda' WHERE no=3").run(ilk);
  await ayar("onay","gecersiz");
  await okurBildirimleri(o.env,ilk);
  assert.equal(iletiler.length,1);
  await ayar("onay",kod);
  await okurBildirimleri(o.env,ilk);
  assert.equal(iletiler.length,2);
  await ayar("kapat");
  o.sqlite.prepare("UPDATE bolumler SET yayin=? WHERE no=2").run(ilk+1);
  await okurBildirimleri(o.env,ilk+2);
  assert.equal(iletiler.length,2);
});
