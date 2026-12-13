import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPair,exportPKCS8} from 'jose';
import {ortamiKur} from './ortam.mjs';
import {oturumAc} from '../src/oturum.js';
import {playIadeleri,zamanliPlayIadeleri} from '../src/mobil-magaza.js';

async function hazir(t){
 const ctx=await ortamiKur(t);
 const {env,req}=ctx;
 const auth=await oturumAc(env,1,true);
 const api=(path,data)=>req('/api/mobil/v1/'+path,{method:data?'POST':'GET',body:JSON.stringify(data),
   headers:{'content-type':'application/json',authorization:'Bearer '+auth}});
 const {privateKey}=await generateKeyPair('RS256',{extractable:true});
 env.PLAY_PUBLISHER_JSON=JSON.stringify({client_email:'test@example.test',private_key:await exportPKCS8(privateKey)});
 const {kod,paketler}=(await (await api('durum')).json()).hesap.magaza;
 const siparisler=new Map();
 let stale=false, redirect=false, durum=404, testMi=false, state='PURCHASED';
 t.mock.method(globalThis,'fetch',async (url,options)=>{
   assert.equal(options.redirect,'manual');
   if(redirect)return new Response(null,{status:307,headers:{location:'https://example.invalid/'}});
   if(url.startsWith('https://oauth2.googleapis.com/'))return Response.json({access_token:'ok'});
   assert.ok(url.startsWith('https://androidpublisher.googleapis.com/androidpublisher/v3/applications/com.vertales.app/'));
   if(url.includes('voidedpurchases'))return durum===200
     ?Response.json({voidedPurchases:[...siparisler.values()].map(x=>({purchaseToken:x.purchaseToken}))})
     :Response.json({error:{errors:[{reason:'applicationNotFound'}]}},{status:durum});
   if(url.includes('orders:batchGet')){
     if(durum===404 && stale==='app404') return Response.json({error:{errors:[{reason:'applicationNotFound'}]}},{status:404});
     const ids=new URL(url).searchParams.getAll('orderIds');
     const orders=ids.map(id=>siparisler.get(id));
     return Response.json({orders:stale?orders.slice(1):orders});
   }
   assert.ok(url.includes('productsv2/tokens/'));
   const token=url.split('/').pop();
   const order=[...siparisler.values()].find(x=>x.purchaseToken===token);
   return Response.json({orderId:order.orderId,obfuscatedExternalAccountId:kod,
     ...(testMi?{testPurchaseContext:{}}:{}),productLineItem:order.lineItems,purchaseStateContext:{purchaseState:state}});
 });
 const al=async i=>{
    const {urun}=paketler[i];const orderId='GPA.1000-0001-1000-0000'+i;
    const islem='test-token-'+i;
    if(!siparisler.has(orderId))siparisler.set(orderId,{orderId,purchaseToken:islem,state:'PROCESSED',lineItems:[{productId:urun}]});
    return (await api('satin-al',{sistem:'android',urun,islem})).status;
 };
 return {...ctx,al,kod,siparisler,stale:v=>stale=v,status:v=>durum=v,redirect:v=>redirect=v,testMi:v=>testMi=v,state:v=>state=v};
}

test('Play · 4 paket, iptal, bekleme, yeniden deneme, inceleme hesabı ve 404 sonrası geçiş',async t=>{
 const o=await hazir(t);
 o.redirect(true);assert.equal(await o.al(0),503);
 o.redirect(false);o.testMi(true);assert.equal(await o.al(0),409);
 o.env.MAGAZA_TEST_KODLARI=o.kod;
 o.state('CANCELLED');assert.equal(await o.al(0),409);
 o.state('PENDING');assert.equal(await o.al(0),409);
 assert.deepEqual(o.cuzdan(),[]);o.state('PURCHASED');
 for(let i=0;i<4;i++){assert.equal(await o.al(i),200);assert.equal(await o.al(i),200);}
 assert.deepEqual(o.cuzdan().map(x=>x[0]).sort((a,b)=>a-b),[30,110,345,720]);
 const satirlar=o.sqlite.prepare('SELECT * FROM play_siparis').all();
 assert.equal(satirlar.length,4);assert.ok(!JSON.stringify(satirlar).includes('test-token-'));
 const orders=[...o.siparisler.values()];
 orders[0].state='PENDING_REFUND';
 orders[1].state='REFUNDED';
 assert.deepEqual(await playIadeleri(o.env),{durum:'yedek',kaynak:'orders.batchGet',adet:4});
 assert.equal(o.cuzdan().length,5);assert.equal(await o.al(1),409);
 await playIadeleri(o.env);assert.equal(o.cuzdan().length,5);
 o.status(200);assert.equal((await playIadeleri(o.env)).durum,'tamam');
 await playIadeleri(o.env);
 assert.equal(o.cuzdan().length,8);
 assert.equal(o.cuzdan().reduce((n,[m])=>n+m,0),0);
});
test('Play · yanlış ürün, belirteç ve kısmi iade tam ters kayıt oluşturamaz',async t=>{
 const o=await hazir(t);
 for(let i=0;i<4;i++)assert.equal(await o.al(i),200);
 const a=[...o.siparisler.values()];
 for(const x of a)x.state='REFUNDED';
 a[0].lineItems[0].productId='wrong';a[1].purchaseToken='wrong';a[2].state='PARTIALLY_REFUNDED';
 await assert.rejects(playIadeleri(o.env),/başarısız/);
 assert.equal(o.cuzdan().length,5);assert.equal(await o.al(3),409);
 o.stale(true);await assert.rejects(playIadeleri(o.env),/başarısız/);
 o.status(403);await assert.rejects(playIadeleri(o.env),/başarısız/);
 assert.equal(o.cuzdan().length,5);
});
test('Şifre yenileme · teslim edilemeyen bağlantı geçersiz, bilinmeyen adresle aynı cevap',async t=>{
 const {req,sqlite,env}=await ortamiKur(t);
 let count=0;
 env.EPOSTA={send:async()=>{count++;throw Error('rejected')}};
 const api=mail=>req('/api/mobil/v1/sifre-talebi',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({eposta:mail})},'https://vertales.com');
 const r=await api('okur@example.test');assert.equal(r.status,200);
 assert.equal(await r.text(),await (await api('ghost@example.test')).text());
 assert.equal(count,1);assert.equal(sqlite.prepare('SELECT count(*) n FROM sifre_sifirlama').get().n,0);
 delete env.EPOSTA;assert.equal((await api('okur@example.test')).status,503);
});
test('Şifre yenileme · sabit HTTPS adresi, süre dolumu, çakışan iki gönderimden biri geçer',async t=>{
 const {env,req,post,sqlite,get}=await ortamiKur(t);
 const paths=[];env.EPOSTA={send:async m=>paths.push(new URL(m.text.match(/https:\/\/[^\s]+/)[0]))};
 const request=()=>req('/api/mobil/v1/sifre-talebi',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({eposta:'okur@example.test'})},'https://test.example');
 await request();assert.equal(paths[0].origin,'https://vertales.com');
 const route=i=>paths[i].pathname+paths[i].search;
 sqlite.exec('UPDATE sifre_sifirlama SET bitis=0');
 const reset=i=>post(route(i),{sifre:'Yeni-Okur-101'},'');
 assert.equal((await reset(0)).status,200);
 await request();await request();
 const page=await get(route(1));
 assert.match(page.headers.get('cache-control'),/no-store/);
 assert.equal(page.headers.get('referrer-policy'),'no-referrer');
 const cevap=await Promise.all([reset(1),reset(1)]);
 assert.equal(cevap.filter(x=>x.status>=300 && x.status<400).length,1);
 assert.equal((await reset(2)).status,200);
 assert.equal(sqlite.prepare('SELECT count(*) n FROM oturumlar WHERE kullanici_id=1').get().n,1);
});
test('Şifre yenileme · sınırlı alıcı modunda sadece doğrulanmış adrese gider',async t=>{
 const {env,req,post,sqlite}=await ortamiKur(t);
 const {sha256Hex}=await import('../src/oturum.js');
 const mail='okur@example.test';
 const giden=[];
 env.EPOSTA_ALICI_OZET=await sha256Hex(mail);
 env.EPOSTA={send:async m=>giden.push(m.to)};
 const status=await (await req('/api/mobil/v1/durum')).json();
 assert.equal(status.ozellik.eposta,false);
 const dest='/sifremi-unuttum';
 const a=await post(dest,{eposta:'admin@example.test'},'');
 const b=await post(dest,{eposta:mail},'');
 assert.deepEqual(giden,[mail]);
 for(const r of [a,b])assert.match(await r.text(),/Otomatik gönderim şu an yalnızca doğrulanmış/);
 assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM sifre_sifirlama').get().n,1);
});
test('Play · sınırlı test süresi, test ve normal makbuzlar ayrı tutulur',async t=>{
 const o=await hazir(t);
 const {sha256Hex}=await import('../src/oturum.js');
 o.env.PLAY_QA_OZET=await sha256Hex(o.kod);
 o.env.PLAY_QA_BITIS=String(Date.now()+60000);
 assert.equal(await o.al(0),409);
 o.testMi(true);
 assert.equal(await o.al(0),200);
 o.env.PLAY_QA_BITIS=String(Date.now()-1000);
 assert.equal(await o.al(1),409);
 assert.equal(o.cuzdan().length,1);
});


test('Play gece görevi · yalnız açık Android makbuzu varken Google sorgulanır',async t=>{
 const o=await hazir(t);
 const bos={durum:'makbuz_yok',kaynak:'yerel',adet:0};
 o.redirect(true);
 assert.deepEqual(await zamanliPlayIadeleri(o.env),bos);
 o.sqlite.exec("INSERT INTO mobil_makbuz VALUES ('apple',1,'ios','com.vertales.app.j30',30,0,NULL),('eski',NULL,'android','com.vertales.app.j30',30,0,NULL)");
 assert.deepEqual(await zamanliPlayIadeleri(o.env),bos);
 o.redirect(false);
 assert.equal(await o.al(0),200);
 o.stale('app404');
 await assert.rejects(zamanliPlayIadeleri(o.env),/başarısız/);
 assert.equal(o.cuzdan().length,1);
 o.stale(false);
 [...o.siparisler.values()][0].state='REFUNDED';
 assert.equal((await zamanliPlayIadeleri(o.env)).kaynak,'orders.batchGet');
 assert.equal(o.cuzdan().length,2);
 assert.deepEqual(await zamanliPlayIadeleri(o.env),bos);
});
