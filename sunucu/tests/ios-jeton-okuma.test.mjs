import {test} from "node:test";
import assert from "node:assert/strict";
import {generateKeyPair, exportPKCS8} from "jose";
import {ortamiKur} from "./ortam.mjs";
import {oturumAc} from "../src/oturum.js";

// Build 7 sends the StoreKit transaction ID. Only the App Store response and
// object storage are stubbed. The Worker handles HTTP, auth and wallet writes.
test("iOS sandbox / Jeton / ücretli bölüm / okuma ve tekrar giriş", async t => {
  const {env,sqlite,req}=await ortamiKur(t);
  const {privateKey}=await generateKeyPair("ES256",{extractable:true});
  Object.assign(env,{APP_STORE_KEY:await exportPKCS8(privateKey),APP_STORE_KEY_ID:"test",
    APP_STORE_ISSUER:"test",MOBIL_ILK_BONUS:"1",
    MEDYA:{get:async key=>({body:key,httpEtag:'"fixture"',writeHttpMetadata(){}})}});
  sqlite.exec(`INSERT INTO seriler(id,slug,ad,yazar,durum,gun,olusturma,guncelleme)
    VALUES(3,'cehennemin-insan-kaynaklari-muduru','Cehennemin İnsan Kaynakları Müdürü','Vertales Stüdyo','devam',1,1,1);
    INSERT INTO bolumler(id,seri_id,no,ad,durum,yayin,sayfa_sayisi,olusturma,erisim,fiyat)
    VALUES(5,3,1,'Sizi Arayacağız','yayinda',1,1,1,'ucretsiz',0),
          (11,3,2,'Yerime Kim Bakacak?','yayinda',2,2,2,'ucretli',5);
    INSERT INTO bolum_sayfalari VALUES(5,1,'s/3/b/5/001-c.jpg',800,1280,20),
      (11,1,'s/3/b/11/001-a.jpg',800,1280,20),(11,2,'s/3/b/11/002-b.jpg',800,900,20);
    INSERT INTO cuzdan(kullanici_id,miktar,neden,referans,olusturma) VALUES(1,5,'bonus','hosgeldin',1);`);
  let token=await oturumAc(env,1,true);
  const other=await oturumAc(env,3,true);
  const call=(path,data,auth=token)=>req(path.startsWith("/")?path:"/api/mobil/v1/"+path,{
    method:data?"POST":"GET",body:data?JSON.stringify(data):undefined,
    headers:{"content-type":"application/json",...(auth?{authorization:"Bearer "+auth}:{})}});
  const state=async()=> (await call("durum")).json();
  const wallet=async()=> (await state()).hesap.jeton;
  const market=(await state()).hesap.magaza;
  assert.deepEqual(market.paketler.map(p=>p.jeton),[30,110,345,720]);
  assert.equal(await wallet(),5);
  env.MAGAZA_TEST_KODLARI=market.kod;
  const payment={sistem:"ios",urun:"com.vertales.app.j30",islem:"1234512345"};
  const transaction={appAccountToken:market.kod.toUpperCase(),bundleId:"com.vertales.app",
    productId:payment.urun,type:"Consumable",environment:"Sandbox",quantity:1,transactionId:payment.islem};
  const hosts=[];
  t.mock.method(globalThis,"fetch",async url=>{
    hosts.push(new URL(url).hostname);
    return Response.json({signedTransactionInfo:"mock."+Buffer.from(JSON.stringify(transaction)).toString("base64url")+".mock"});
  });
  const path="sayfalar?id=11", image="/medya/s/3/b/11/001-a.jpg";
  const unlock={bolum:11,yontem:"jeton",fiyat:5};
  assert.equal((await call("sayfalar?id=5",null,null)).status,200);
  assert.equal((await call(path)).status,403);
  assert.equal((await call(image)).status,404);
  assert.equal((await call("ac",unlock,other)).status,409);
  await call("durum",null,other);
  assert.equal((await call("satin-al",payment,other)).status,409);
  assert.equal(hosts.at(-1),"api.storekit.apple.com");
  for(const bad of [{appAccountToken:crypto.randomUUID()},{environment:"Production"},
    {productId:"com.vertales.app.j600"},{revocationDate:Date.now()}]){
    const original={...transaction};
    Object.assign(transaction,bad);
    assert.equal((await call("satin-al",payment)).status,409);
    assert.equal(await wallet(),5);
    for(const key of Object.keys(bad)) delete transaction[key];
    Object.assign(transaction,original);
  }
  assert.equal((await call("satin-al",payment)).status,200);
  assert.equal(hosts.at(-1),"api.storekit-sandbox.apple.com");
  assert.equal(await wallet(),41);
  assert.equal((await call("satin-al",payment)).status,200);
  assert.equal(await wallet(),41);
  assert.equal((await call(path)).status,403);
  assert.equal((await call("ac",{...unlock,fiyat:4})).status,409);
  assert.equal(await wallet(),41);
  for(let i=0;i<2;i++) assert.equal((await call("ac",unlock)).status,200);
  assert.equal(await wallet(),36);
  assert.equal((await call(path,null,other)).status,403);
  assert.equal((await call(image,null,null)).status,404);
  const pages=(await (await call(path)).json()).sayfalar;
  assert.equal(pages.length,2);
  for(const page of pages){
    const res=await call("/medya/"+page.anahtar);
    assert.equal(res.status,200);
    assert.equal(await res.text(),page.anahtar);
  }
  assert.equal((await call("ilerleme",{bolum:11,konum:1,en_fazla:1,zaman:Date.now()})).status,200);
  await call("cikis",{});
  token=await oturumAc(env,1,true);
  const chapter=(await state()).katalog[0].bolumler.find(b=>b.id===11);
  assert.equal(chapter.acildi,true);
  assert.equal(chapter.konum,1);
  assert.equal((await call(path)).status,200);
  assert.equal(await wallet(),36);
});
