import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { ortamiKur } from "./ortam.mjs";
import { gelirTaslagi, taslakKaydet } from "../src/creator-gelir.js";
import { creatorTemizle } from "../src/creator.js";
import { ilerlemeBolumu } from "../src/oduller.js";
import { acilanBolumler } from "../src/veri.js";

async function kur(t) {
  const x=await ortamiKur(t);
  const dosyalar=new Map();
  x.env.CREATOR={
    put:async(k,b)=>dosyalar.set(k,b),
    get:async k=>dosyalar.has(k)?{body:dosyalar.get(k)}:null,
    delete:async k=>[k].flat().forEach(a=>dosyalar.delete(a))
  };
  const [u,a,z]=await Promise.all([1,2,3].map(x.cerez));
  const sql=(s,...v)=>x.sqlite.prepare(s).get(...v);
  const proje=()=>sql("SELECT * FROM creator_projeler WHERE id=1");
  const islem=(cookie,kod,v={})=>x.post("/creator/1",{adim:proje().adim,islem:kod,...v},cookie);
  const yukle=async(cookie,v={},dosya="favicon.png")=>{
    const f=new FormData();
    for (const [k,r] of Object.entries({adim:proje().adim,islem:"yukle",...v})) f.set(k,String(r));
    f.set("gorsel",new Blob([await readFile(new URL("../public/"+dosya,import.meta.url))]),dosya);
    return x.req("/creator/1",{method:"POST",headers:{cookie,origin:x.yerel},body:f});
  };
  const yeni=()=>x.post("/creator",{ad:"Galata",hak:1},u);
  return {...x,u,a,z,sql,proje,islem,yukle,yeni,dosyalar};
}

function siparis(x) {
  x.sqlite.exec(`INSERT INTO studio_talepler(kullanici_id,istek,tarz,bolum,panel,baslik,hikaye,olusturma,guncelleme)
    VALUES(1,'sip','manga',1,1,'Postacı','Özel hikâye',1,1);
    INSERT INTO studio_siparisler(id,kullanici_id,istek,tutar,tarife,test,durum,olusturma)
    VALUES('ord',1,'sip',24900,'studio-2',1,'odendi',1)`);
}

const basvuru={imza:"Deniz",ozet:"Kayıp mektup",model1:"premium",fiyat1:"10",onay:1};
test("Özel teslimat, yetki, revizyon kopyası ve onaylı özel saklama",async t=>{
  const x=await kur(t);
  siparis(x);
  assert.equal((await x.post("/creator",{talep:1},x.u)).status,403);
  for(let i=0;i<2;i++) assert.equal((await x.post("/creator",{talep:1},x.a)).status,303);
  assert.equal(x.sql("SELECT COUNT(*) n FROM creator_projeler").n,1);
  assert.equal((await x.islem(x.a,"teslim",{onay:1})).status,303);
  assert.equal(x.proje().durum,"uretim");
  assert.equal(x.sql("SELECT durum FROM studio_talepler").durum,"incelemede");
  assert.equal((await x.yukle(x.u)).status,403);
  assert.equal((await x.yukle(x.a)).status,303);
  assert.equal((await x.get("/creator/panel/1",x.u)).status,404);
  assert.equal((await x.get("/creator/1",x.z)).status,404);
  await x.islem(x.a,"teslim",{onay:1});
  assert.equal(x.proje().durum,"teslim");
  assert.match(await (await x.get("/studio/taleplerim",x.u)).text(),/İncelemeni bekliyor/);
  const r=await x.get("/creator/panel/1",x.u);
  assert.equal(r.status,200);
  assert.match(r.headers.get("cache-control"),/no-store/);
  assert.equal((await x.get("/creator/panel/1",x.z)).status,404);
  await x.islem(x.u,"revizyon",{tur:"degistir",panel:1,not:"Renkleri düzenle"});
  assert.equal(x.proje().surum,2);
  assert.equal(x.proje().teslim,1);
  await x.yukle(x.a,{panel:2},"simge-192.png");
  assert.equal((await x.get("/creator/panel/2",x.u)).status,404);
  assert.equal((await x.get("/creator/panel/1",x.u)).status,200);
  assert.equal((await x.islem(x.u,"onay",{onay:1})).status,403);
  await x.islem(x.a,"teslim",{onay:1});
  assert.equal((await x.get("/creator/panel/2",x.u)).status,200);
  await x.islem(x.u,"onay",{onay:1});
  await x.islem(x.u,"ozel");
  assert.equal(x.proje().durum,"ozel");
  assert.equal(x.sql("SELECT COUNT(*) n FROM seriler").n,0);
  assert.equal((await x.yukle(x.a)).status,403);
  assert.deepEqual(x.cuzdan(),[]);
});

test("Bağımsız yükleme, geri çekme, ret ve elle yayın onayı", async t=>{
  const x=await kur(t);
  await x.yeni();
  assert.equal((await x.get("/creator/1",x.a)).status,404);
  assert.equal((await x.get("/creator/1",x.u)).status,200);
  await x.yukle(x.u);
  assert.equal((await x.islem(x.u,"basvuru",basvuru)).status,403);
  await x.islem(x.u,"onay",{onay:1});
  for (const v of [{fiyat1:2},{fiyat1:0},{model1:"ucretsiz"},{onay:0},{model1:"erken",gun1:-1}]) {
    await x.islem(x.u,"basvuru",{...basvuru,...v});
    assert.equal(x.proje().durum,"onay");
  }
  await x.islem(x.u,"basvuru",basvuru);
  assert.equal(x.proje().durum,"basvuru");
  assert.equal((await x.get("/creator/panel/1",x.a)).status,200);
  assert.equal((await x.islem(x.u,"yayimla",{yas:"13+",onay:1})).status,403);
  await x.islem(x.u,"ozel");
  assert.equal((await x.get("/creator/panel/1",x.a)).status,404);
  await x.islem(x.u,"basvuru",basvuru);
  await x.islem(x.a,"ret",{not:"Özeti düzenle"});
  assert.equal(x.proje().durum,"ret");
  await x.islem(x.u,"basvuru",basvuru);
  const adim=x.proje().adim;
  await x.islem(x.a,"yayimla",{yas:"13+",onay:1});
  await x.islem(x.a,"yayimla",{yas:"13+",onay:1,adim});
  assert.equal(x.proje().durum,"yayinda");
  assert.equal(x.sql("SELECT COUNT(*) n FROM seriler").n,1);
  assert.equal(x.sql("SELECT fiyat FROM bolumler").fiyat,10);
  assert.equal((await x.get("/creator/1",x.u)).status,200);
  assert.equal((await x.get("/creator",x.u)).status,200);
  assert.equal((await x.get("/yonetim/creator",x.a)).status,200);
});

test("Katalog ve görsel erişimi tüm modellerde üyelik ve kilit durumunu izler",async t=>{
  const x=await kur(t);
  await x.yeni();
  for(let no=1;no<=4;no++){
    if(no>1) await x.islem(x.u,"bolum");
    await x.yukle(x.u,{bolum:no});
  }
  await x.islem(x.u,"onay",{onay:1});
  await x.islem(x.u,"basvuru",{...basvuru,model2:"ucretsiz",fiyat2:0,model3:"jeton",fiyat3:30,model4:"erken",fiyat4:15,gun4:7});
  await x.islem(x.a,"yayimla",{yas:"13+",onay:1});
  const slug=x.sql("SELECT slug FROM seriler").slug;
  const dosya=no=>"/medya/"+x.sql("SELECT anahtar FROM bolum_sayfalari WHERE bolum_id=?",no).anahtar;
  assert.equal((await x.get(dosya(1))).status,404);
  assert.equal((await x.get(dosya(2))).status,200);
  assert.equal((await x.get("/seri/"+slug+"/2")).status,200);
  x.sqlite.prepare("INSERT INTO web_premium(okur,kod,durum,bitis,zaman) VALUES(3,'aktif','active',?,0)").run(Date.now()+90000);
  const ilerleme=()=>ilerlemeBolumu({env:x.env,kullanici:{id:3},ozellik:{jeton:true}},1,Date.now());
  assert.equal((await ilerleme()).id,1);
  assert.match(await (await x.get("/seri/"+slug+"/3",x.z)).text(),/sadece jetonla açılır/);
  const acik=await acilanBolumler(x.env,3,1);
  assert.deepEqual([...acik].sort(),[1,4]);
  for (const n of [1,2,4]) assert.equal((await x.get(dosya(n),x.z)).status,200);
  assert.equal((await x.get(dosya(3),x.z)).status,404);
  assert.equal(x.sql("SELECT COUNT(*) n FROM mobil_gunluk").n,0);
  x.sqlite.exec("UPDATE web_premium SET bitis=0");
  assert.equal(await ilerleme(),null);
  assert.equal((await x.get(dosya(1),x.z)).status,404);
  x.sqlite.exec("INSERT INTO cuzdan(kullanici_id,miktar,neden,olusturma) VALUES(3,40,'bonus',1)");
  await x.post("/seri/"+slug+"/3/ac",{yontem:"jeton",fiyat:30},x.z);
  assert.equal((await x.get(dosya(3),x.z)).status,200);
  assert.equal(x.sql("SELECT SUM(miktar) n FROM cuzdan WHERE kullanici_id=3").n,10);
  x.sqlite.prepare("INSERT INTO mobil_premium VALUES('mobil',3,'ios',?,0)").run(Date.now()+90000);
  assert.equal((await x.get(dosya(1),x.z)).status,200);
  await x.post("/seri/"+slug+"/1/ac",{yontem:"jeton",fiyat:10},x.z);
  assert.equal(x.sql("SELECT SUM(miktar) n FROM cuzdan WHERE kullanici_id=3").n,10);
  x.sqlite.exec("UPDATE mobil_premium SET bitis=0");
  assert.equal((await x.get(dosya(1),x.z)).status,404);
  assert.equal((await x.get(dosya(3),x.z)).status,200);
  x.sqlite.exec("UPDATE bolumler SET serbest=1 WHERE id=4");
  assert.equal((await x.get(dosya(4))).status,200);
  assert.equal(x.sql("SELECT COUNT(*) n FROM creator_gelir_taslak").n,0);
});

test("Taslak mutabakat ücretli pay, iade, tekil okuma ve platform eserlerini ayırır",async t=>{
  const x=await kur(t);
  const g={kaynak:"jeton",olay:"x",donem:"2026-12",okur:1,sahip:3,seri:1,fiyat:10,ucretli:10,
    brut:1300,vergi:100,komisyon:100,iade:100,zaman:10,dogrulandi:true};
  const [s]=gelirTaslagi(g);
  assert.equal(s.sahip,700); assert.equal(s.vertales,300);
  assert.equal(s.incelemeSonu,10+30*86400000);
  assert.deepEqual(gelirTaslagi({...g,ucretli:0}),[]);
  assert.equal(gelirTaslagi({...g,ucretli:5})[0].sahip,350);
  assert.equal(gelirTaslagi({...g,sahip:null})[0].vertales,1000);
  const okuma={donem:g.donem,okur:1,bolum:1,seri:1,sahip:3,gecerli:true};
  const p={...g,kaynak:"premium",okumalar:[okuma,okuma,{...okuma,bolum:2,seri:2,sahip:null},
    {...okuma,bolum:3,okur:2},{...okuma,bolum:4,gecerli:false},{...okuma,bolum:5,sahip:1}]};
  assert.deepEqual(gelirTaslagi(p).map(r=>[r.sahip,r.vertales]),[[300,200],[0,500]]);
  x.sqlite.exec("INSERT INTO seriler(id,slug,ad,yazar,olusturma,guncelleme) VALUES(1,'a','A','A',0,0),(2,'b','B','B',0,0)");
  await taslakKaydet(x.env.DB,p);
  await taslakKaydet(x.env.DB,p);
  assert.equal(x.sql("SELECT COUNT(*) n FROM creator_gelir_taslak").n,2);
  await taslakKaydet(x.env.DB,g);
  assert.equal(x.sql("SELECT uretici FROM creator_gelir_taslak WHERE kaynak='jeton'").uretici,3);
  await taslakKaydet(x.env.DB,{...g,iade:1300});
  assert.equal(x.sql("SELECT SUM(sahip_kurus) n FROM creator_gelir_taslak WHERE kaynak='jeton'").n,0);
  assert.deepEqual(x.cuzdan(),[]);
});

test("İade edilen siparişten üretim ve teslimat yapılamaz",async t=>{
  const x=await kur(t);
  siparis(x);
  x.sqlite.exec("UPDATE studio_siparisler SET durum='iade'");
  assert.equal((await x.post("/creator",{talep:1},x.a)).status,404);
  x.sqlite.exec("UPDATE studio_siparisler SET durum='odendi'");
  await x.post("/creator",{talep:1},x.a);
  await x.yukle(x.a);
  x.sqlite.exec("UPDATE studio_siparisler SET durum='itiraz'");
  await x.islem(x.a,"teslim",{onay:1});
  assert.equal(x.proje().teslim,0);
  assert.equal((await x.get("/creator/panel/1",x.u)).status,404);
});

test("Silinen hesapta özel taslaklar ve görseller temizlenir",async t=>{
  const x=await kur(t);
  await x.yeni();
  await x.yukle(x.u);
  await x.islem(x.u,"bolum");
  await x.islem(x.u,"bos-bolum-sil",{bolum:2});
  assert.equal(x.sql("SELECT COUNT(*) n FROM creator_bolumler").n,1);
  assert.equal(x.dosyalar.size,1);
  x.sqlite.exec("DELETE FROM kullanicilar WHERE id=1");
  assert.equal(x.proje(),undefined);
  await creatorTemizle(x.env);
  assert.equal(x.dosyalar.size,0);
  assert.equal(x.sql("SELECT COUNT(*) n FROM creator_silinecek").n,0);
});

test("Ziyaretçi Creator seçeneklerini görür, özel eserler giriş gerektirir",async t=>{
  const x=await kur(t);
  await x.yeni();
  const r=await x.get("/creator");
  assert.equal(r.status,200);
  const sayfa=await r.text();
  assert.match(sayfa,/Webtoon yükle/);
  assert.match(sayfa,/giris\?devam=%2Fcreator/);
  assert.doesNotMatch(sayfa,/Galata|name="adim"/);
  assert.equal((await x.get("/creator/1")).status,303);
  assert.equal((await x.get("/yonetim/creator",x.u)).status,403);
  assert.match(await (await x.get("/sayfa/yaraticilar")).text(),/Creator Program’a git/);
});

test("Ödenmiş Studio siparişi iki panelde de bekler, üretim elle başlar",async t=>{
  const x=await kur(t);
  siparis(x);
  for (const [yol,rol] of [["/creator",x.u],["/yonetim/creator",x.a]]) {
    assert.match(await (await x.get(yol,rol)).text(),/1 ödenmiş sipariş/);
  }
  for (const [yol,rol] of [["/studio/taleplerim",x.u],["/yonetim/studio",x.a]]) {
    assert.match(await (await x.get(yol+"?durum=bekleyen",rol)).text(),/Postacı/);
  }
  assert.doesNotMatch(await (await x.get("/creator",x.z)).text(),/ödenmiş sipariş/);
  assert.doesNotMatch(await (await x.get("/studio/taleplerim?durum=bekleyen",x.z)).text(),/Postacı/);
  assert.equal(x.proje(),undefined);
  await x.post("/creator",{talep:1},x.a);
  assert.doesNotMatch(await (await x.get("/yonetim/studio?durum=bekleyen",x.a)).text(),/Postacı/);
  assert.match(await (await x.get("/creator",x.u)).text(),/Hazırlanıyor/);
});

test("Yöneticinin kendi eserini yayınlaması da ayrı bir inceleme kararı gerektirir",async t=>{
  const x=await kur(t);
  await x.post("/creator",{ad:"Ay",hak:1},x.a);
  await x.yukle(x.a);
  await x.islem(x.a,"onay",{onay:1});
  const yol="/yonetim/creator/1";
  const karar=()=>({islem:"yayimla",adim:x.proje().adim,yas:"13+",onay:1});
  assert.equal((await x.post(yol,karar(),x.a)).status,403);
  await x.islem(x.a,"basvuru",basvuru);
  assert.equal((await x.post(yol,karar(),x.u)).status,403);
  assert.equal((await x.post("/creator/1",karar(),x.a)).status,403);
  assert.match(await (await x.get(yol,x.a)).text(),/Onayla ve yayımla/);
  assert.equal(x.sql("SELECT COUNT(*) n FROM seriler").n,0);
  await x.post(yol,karar(),x.a);
  assert.equal(x.proje().durum,"yayinda");
});

test("Yönetici değişiklik istediğinde özel proje listeden çıkar ve inceleme masasına dönülür",async t=>{
  const x=await kur(t);
  await x.yeni();
  await x.yukle(x.u);
  await x.islem(x.u,"onay",{onay:1});
  await x.islem(x.u,"basvuru",basvuru);
  const r=await x.post("/yonetim/creator/1",{islem:"ret",adim:x.proje().adim,not:"Başlığı güncelle"},x.a);
  assert.equal(r.headers.get("location"),"/yonetim/creator");
  assert.equal((await x.get("/creator/1",x.a)).status,404);
  assert.match(await (await x.get("/creator/1",x.u)).text(),/Başlığı güncelle/);
});
