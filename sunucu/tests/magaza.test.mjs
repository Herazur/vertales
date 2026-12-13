import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPair,exportPKCS8} from 'jose';
import {ortamiKur} from './ortam.mjs';
import {oturumAc} from '../src/oturum.js';
import {playIadeleri} from '../src/mobil-magaza.js';

async function kur(t){
  const o=await ortamiKur(t);
  const auth=await oturumAc(o.env,1,true);
  const api=(path,data,token=auth)=>o.req('/api/mobil/v1/'+path,{method:data?'POST':'GET',body:JSON.stringify(data),
    headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})}});
  return {...o,api};
}
test("Yeni kayıt, şartlar, oturum ve tekrar denemesi",async t=>{
  const {api}=await kur(t);
  const yeni={eposta:"yenimobil@example.test",ad:"Deneme",sifre:"Deneme-1234"};
  assert.equal((await api("kayit",yeni,null)).status,400);
  const {token}=await (await api("kayit",{...yeni,onay:true},null)).json();
  const {hesap}=await (await api("durum",undefined,token)).json();
  assert.equal(hesap.ad,"Deneme");
  assert.equal(hesap.jeton,5);
  assert.equal((await api("kayit",{...yeni,onay:true},null)).status,400);
  assert.equal((await api("kimlik",{tur:"apple",kod:"invalid",onay:true},null)).status,400);
  assert.equal((await api("hesap-sil",{onay:true,tur:"google",idToken:"invalid"})).status,400);
});
test("Google Play doğrulaması, test ayrımı, sahiplik, tekrar ve iade",async t=>{
  const {api,env,cuzdan}=await kur(t);
  const v={sistem:"android",urun:"com.vertales.app.j30",islem:"abcdefg"};
  assert.equal((await api("satin-al",v)).status,503);
  const {privateKey}=await generateKeyPair("RS256",{extractable:true});
  env.PLAY_PUBLISHER_JSON=JSON.stringify({client_email:"test@example.test",private_key:await exportPKCS8(privateKey)});
  const {kod}=(await (await api("durum")).json()).hesap.magaza;
  const p={obfuscatedExternalAccountId:kod,productLineItem:[{productId:v.urun}],purchaseStateContext:{purchaseState:"PENDING"}};
  t.mock.method(globalThis,"fetch",async url=>Response.json(url.includes("oauth2")?{access_token:"ok"}:
    url.includes("voidedpurchases")?{voidedPurchases:[{purchaseToken:v.islem}]}:p));
  assert.equal((await api("satin-al",v)).status,409);
  p.purchaseStateContext.purchaseState="PURCHASED";
  p.testPurchaseContext={};
  assert.equal((await api("satin-al",v)).status,409);
  delete p.testPurchaseContext;
  const other=await oturumAc(env,3,true);
  await api("durum",undefined,other);
  assert.equal((await api("satin-al",v,other)).status,409);
  assert.equal((await api("satin-al",{...v,urun:"com.vertales.app.j600"})).status,409);
  for(const r of await Promise.all([api("satin-al",v),api("satin-al",v)])) assert.equal(r.status,200);
  assert.deepEqual(cuzdan(),[[30,"satin_alma"]]);
  await playIadeleri(env); await playIadeleri(env);
  assert.equal((await api("satin-al",v)).status,409);
  assert.deepEqual(cuzdan(),[[30,"satin_alma"],[-30,"iade"]]);
});
test("StoreKit, doğrulanmamış bildirim bakiyeyi değiştirmez",async t=>{
  const {api,env,cuzdan,req}=await kur(t);
  const {privateKey}=await generateKeyPair("ES256",{extractable:true});
  Object.assign(env,{APP_STORE_ISSUER:"test",APP_STORE_KEY_ID:"key",APP_STORE_KEY:await exportPKCS8(privateKey)});
  const {kod}=(await (await api("durum")).json()).hesap.magaza;
  const v={sistem:"ios",urun:"com.vertales.app.j100",islem:"1000000"};
  const p={appAccountToken:kod,bundleId:"com.vertales.app",productId:v.urun,type:"Consumable",environment:"Production",quantity:1,transactionId:v.islem};
  const jwt=obj=>"fake."+Buffer.from(JSON.stringify(obj)).toString('base64url')+".mock";
  t.mock.method(globalThis,"fetch",async ()=>Response.json({signedTransactionInfo:jwt(p)}));
  assert.equal((await api("satin-al",v)).status,200);
  const geri=()=>req("/odeme/app-store",{method:"POST",body:JSON.stringify({signedPayload:jwt({notificationType:"REFUND",data:{...p,signedTransactionInfo:jwt(p)}})})});
  assert.equal((await geri()).status,503);assert.deepEqual(cuzdan(),[[110,"satin_alma"]]);
  p.revocationDate=Date.now();
  assert.equal((await geri()).status,204);await geri();
  assert.deepEqual(cuzdan(),[[110,"satin_alma"],[-110,"iade"]]);
});

test("İlk alış bonusu ve tam iadesi, StoreKit aboneliği ve günlük hak",async t=>{
 const {api,env,cuzdan,sqlite}=await kur(t);
 const {privateKey}=await generateKeyPair("ES256",{extractable:true});
 Object.assign(env,{APP_STORE_ISSUER:"test",APP_STORE_KEY_ID:"key",APP_STORE_KEY:await exportPKCS8(privateKey),MOBIL_ILK_BONUS:"1",MOBIL_PREMIUM:"1"});
 const {kod}=(await (await api("durum")).json()).hesap.magaza;
 const p={appAccountToken:kod,bundleId:"com.vertales.app",productId:"com.vertales.app.j30",type:"Consumable",environment:"Production",quantity:1,transactionId:"10000001"};
 const jwt=obj=>"fake."+Buffer.from(JSON.stringify(obj)).toString("base64url")+".mock";
 t.mock.method(globalThis,"fetch",async()=>Response.json({signedTransactionInfo:jwt(p)}));
 const buy=()=>api("satin-al",{sistem:"ios",islem:p.transactionId,urun:p.productId});
 assert.equal((await buy()).status,200);assert.equal((await buy()).status,200);
 p.transactionId="10000002";await buy();
 assert.deepEqual(cuzdan(),[[36,"satin_alma"],[30,"satin_alma"]]);
 p.transactionId="10000001";p.revocationDate=Date.now();
 const {appleBildirim}=await import('../src/mobil-magaza.js');
 await appleBildirim({env,istek:new Request("https://example.test",{method:"POST",body:JSON.stringify({signedPayload:jwt({notificationType:"REFUND",data:{...p,signedTransactionInfo:jwt(p)}})})})});
 assert.deepEqual(cuzdan().at(-1),[-36,"iade"]);
 sqlite.exec(`INSERT INTO seriler(id,slug,ad,yazar,durum,gun,olusturma,guncelleme) VALUES(1,'abc','ABC','Test','devam',3,1,1);
 INSERT INTO bolumler(id,seri_id,no,durum,yayin,sayfa_sayisi,olusturma,erisim,fiyat) VALUES
 (1,1,1,'yayinda',1,1,1,'ucretli',5),(2,1,2,'yayinda',2,1,1,'ucretli',5);`);
 Object.assign(p,{type:"Auto-Renewable Subscription",transactionId:"20000001",originalTransactionId:"20000001",productId:"com.vertales.app.premium.monthly",expiresDate:Date.now()+60000});
 const v={yontem:"premium",sistem:"ios",islem:p.transactionId,urun:p.productId};
 assert.equal((await api('premium',v)).status,409);
 delete p.revocationDate;
 assert.equal((await api('premium',v)).status,200);
 const r=await Promise.all([1,2].map(bolum=>api("ac",{...v,bolum})));
 assert.deepEqual(r.map(x=>x.status).sort(),[200,409]);
 assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM kilitler WHERE yontem='abonelik'").get().n,1);
 p.expiresDate=1;assert.equal((await api("premium",v)).status,409);
});
test("Play aboneliği, bekletme ve süresi bitmemiş iptal",async t=>{
 const {api,env}=await kur(t);
 const {privateKey}=await generateKeyPair("RS256",{extractable:true});
 env.MOBIL_PREMIUM="1";
 env.PLAY_PUBLISHER_JSON=JSON.stringify({client_email:"test@example.test",private_key:await exportPKCS8(privateKey)});
 const {kod}=(await (await api("durum")).json()).hesap.magaza;
 const v={sistem:"android",urun:"com.vertales.app.premium.monthly",islem:"1234-abc"};
 const p={subscriptionState:"SUBSCRIPTION_STATE_ON_HOLD",externalAccountIdentifiers:{obfuscatedExternalAccountId:kod},lineItems:[{productId:v.urun,expiryTime:new Date(Date.now()+60000).toISOString()}]};
 t.mock.method(globalThis,"fetch",async url=>Response.json(url.includes("oauth2")?{access_token:"ok"}:p));
 assert.equal((await api("premium",v)).status,409);
 p.subscriptionState="SUBSCRIPTION_STATE_CANCELED";
 assert.equal((await api("premium",v)).status,200);
 p.externalAccountIdentifiers.obfuscatedExternalAccountId="other";
 assert.equal((await api("premium",v)).status,409);
});