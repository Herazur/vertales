import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ortamiKur} from './ortam.mjs';
import {siparisOlustur,oturumuIsle,odemeGeriAl,PAKETLER} from '../src/odeme.js';
import {duyuruGonder} from '../src/web-yonetim.js';
import {createHmac} from 'node:crypto';
async function setup(t){
 const x=await ortamiKur(t),cookie=await x.cerez(1),admin=await x.cerez(2);
 Object.assign(x.env,{MOBIL_PROMO:'1',MOBIL_ILK_BONUS:'1',MOBIL_SERI_INDIRIM:'10',OZELLIK_YORUM:'1'});
 x.sqlite.exec(`INSERT INTO seriler(id,slug,ad,yazar,durum,gun,one_cikan,olusturma,guncelleme) VALUES(1,'oku','Seri','Ad','devam',5,1,0,0);
 INSERT INTO bolumler (id,seri_id,no,durum,yayin,erisim,fiyat,sayfa_sayisi,olusturma) VALUES (1,1,1,'yayinda',10,'ucretsiz',0,1,0),(2,1,2,'yayinda',10,'ucretli',5,1,0),(3,1,3,'yayinda',10,'ucretli',5,1,0);
 INSERT INTO abonelikler VALUES(1,1,0);`);
 const api=(k,v={},c=cookie)=>x.req('/api/okur/'+k,{method:'POST',headers:{'content-type':'application/json',origin:x.yerel,cookie:c},body:JSON.stringify(v)});
 return {...x,cookie,admin,api};
}
test('web ve yönetim ekranları ile okur yetkisi',async t=>{
 const x=await setup(t);
 for(const path of ['/okur','/jeton','/premium','/kitaplik','/hesap','/seri/oku','/seri/oku/1','/seri/oku/2','/yonetim/okur']){
  const r=await x.get(path,path.includes('yonetim')?x.admin:x.cookie);
  assert.equal(r.status,200,path);
  const h=await r.text();assert.ok(h.includes('merkez.js'));
  if(path==='/seri/oku')assert.match(h,/data-fiyat="9"/);
  if(path==='/seri/oku/1')assert.match(h,/data-ayar-ac/);
 }
 assert.equal((await x.get('/yonetim/okur',x.cookie)).status,403);
 assert.equal((await x.api('gecmis',{},'')).status,403);
 assert.equal((await x.req('/api/okur/gecmis',{method:'POST',headers:{cookie:x.cookie,origin:'https://example.com'}})).status,403);
 await duyuruGonder(x.env);
});
test('hesaba özel sahne, tercih, süre, profil, bildirim',async t=>{
 const x=await setup(t);
 for(const [k,v] of Object.entries({ayar:{isik:95,hiz:50,zoom:120,sonraki:true},hedef:{hedef:7},sahne:{bolum:1,konum:3090},sure:{},gor:{bolum:0},profil:{rumuz:'okur1',liste:[1]},avatar:{avatar:'🌊'}}))assert.equal((await x.api(k,v)).status,200,k);
 const d=await (await x.api('ayarlar')).json();assert.equal(d.sahneler.length,1);assert.equal(d.ayar.zoom,120);assert.equal(d.hedef,7);
 assert.equal((await (await x.api('ayarlar',{},await x.cerez(3))).json()).sahneler.length,0);
 assert.equal((await x.api('avatar',{avatar:'<script>'})).status,400);
 assert.equal((await x.api('hedef',{hedef:70})).status,400);
 await x.api('sure');
 assert.equal(x.sqlite.prepare('SELECT saniye FROM okur_sure').get().saniye,30);
 assert.equal(x.sqlite.prepare('SELECT count(*) n FROM okur_goruldu').get().n,3);
 assert.match(await (await x.get('/okur',x.cookie)).text(),/sahne=3090/);
});
test('kampanya tek kullanımlık ve %10 toplu fiyat sunucuda hesaplanır',async t=>{
 const x=await setup(t);
 assert.equal((await x.post('/yonetim/okur',{is:'kampanya',ad:'Test',kod:'OKUR-01',jeton:10,kota:1,gün:2},x.admin)).status,303);
 assert.equal((await x.api('promo',{kod:'okur-01'})).status,200);
 assert.equal((await x.api('promo',{kod:'okur-01'})).status,409);
 const v={seri:1,bolumler:[3,2],fiyat:9};
 assert.equal((await x.api('seri-ac',{...v,fiyat:1})).status,409);
 assert.equal((await x.api('seri-ac',v)).status,200);
 assert.equal((await x.api('seri-ac',v)).status,409);
 assert.equal(x.sqlite.prepare('SELECT COUNT(*) n FROM kilitler').get().n,2);
 assert.equal(x.sqlite.prepare('SELECT SUM(miktar) n FROM cuzdan').get().n,1);
});
test('Stripe tekrarlanan sipariş, ilk alım %20 ve iade tutarı',async t=>{
 const x=await setup(t);
 for(const n of [1,2]){
  const id=String(n).repeat(24),pi='pi_TEST'+n;
  await siparisOlustur(x.env,{id,kullanici:{id:1,eposta:'okur@example.test'},paket:PAKETLER[1],devam:'',test:true});
  const s={id:'cs_test_order'+n,client_reference_id:id,metadata:{siparis:id},payment_intent:pi,status:'complete',payment_status:'paid',currency:'try',livemode:false,mode:'payment',amount_total:14999};
  await oturumuIsle(x.env,s);await oturumuIsle(x.env,s);
  if(n===1)await odemeGeriAl(x.env,x.siparis(id),pi,'iade');
 }
 assert.deepEqual(x.cuzdan().map(a=>a[0]),[132,-132,110]);
});
test('Premium sunucudan doğrulanır, günde tek hak, iptal ve iade',async t=>{
 const x=await setup(t),bitis=Math.floor(Date.now()/1000)+80000;
 let refunded=false,cancel=false;
 x.sqlite.exec("INSERT INTO web_premium(okur,kod,abonelik,durum,zaman) VALUES(1,'k','sub_fake','active',1)");
 t.mock.method(globalThis,'fetch',async(url,o)=>{
  if(o.method==='POST'&&o.body.includes('cancel_at_period_end=true'))cancel=true;
  const obj=url.includes('/invoice_payments')?{data:[{payment:{payment_intent:{status:'succeeded',latest_charge:'ch_test'}}}]}:url.includes('/charges/')?{paid:true,refunded,amount:9999,amount_refunded:refunded?9999:0}:{id:'sub_fake',metadata:{vt_premium:'k'},livemode:true,status:'active',cancel_at_period_end:cancel,items:{data:[{price:{id:'price_1UmHTiABnkLoT19Is9E5ScOK'},quantity:1,current_period_end:bitis}]},latest_invoice:{id:'in_test',status:'paid',currency:'try',amount_paid:9999}};
  return Response.json(obj)
 });
 assert.equal((await x.api('hak',{bolum:1})).status,409);
 assert.equal((await x.api('hak',{bolum:2})).status,200);
 assert.equal((await x.api('hak',{bolum:3})).status,409);
 await x.post('/premium',{iptal:1},x.cookie);assert.equal(cancel,true);
 assert.equal(x.sqlite.prepare('SELECT bitis FROM web_premium').get().bitis,bitis*1000);
 refunded=true;assert.equal((await x.api('hak',{bolum:3})).status,403);
});
test('Apple web yönlendirmesi ve sahte geri dönüş',async t=>{
 const x=await setup(t),origin='https://vertales.com';
 Object.assign(x.env,{APPLE_WEB_ID:'com.vertales.web',APPLE_TEAM_ID:'t',APPLE_LOGIN_KEY_ID:'a',APPLE_LOGIN_KEY:'b',APPLE_TOKEN_KEY:'c'});
 const apple=(path,v,cookie='')=>x.req('/giris/apple'+path,{method:'POST',headers:{cookie,origin},body:new URLSearchParams(v)},origin);
 const r=await apple('',{onay:'on'});
 assert.equal(new URL(r.headers.get('location')).searchParams.get('client_id'),'com.vertales.web');
 const cookie=r.headers.get('set-cookie').split(';')[0];
 const fake=await apple('/donus',{state:'x',code:'xx'},cookie);
 assert.equal(fake.headers.get('location'),'/giris');
});
test('Resend imzasız bildirim reddi ve teslim kaydı',async t=>{
 const x=await setup(t);x.env.RESEND_WEBHOOK='whsec_'+btoa('secret');
 x.sqlite.exec("INSERT INTO posta_durum VALUES ('mail','kabul',0)");
 const ts=Math.floor(Date.now()/1000),body=JSON.stringify({type:'email.delivered',created_at:new Date().toISOString(),data:{email_id:'mail'}});
 const h=createHmac('sha256','secret').update('msg.'+ts+'.'+body).digest('base64');
 const go=s=>x.req('/posta/olay',{method:'POST',headers:{'svix-id':'msg','svix-timestamp':String(ts),'svix-signature':'v1,'+s},body});
 assert.equal((await go('aaaa')).status,400);
 assert.equal((await go(h)).status,204);
 assert.equal(x.sqlite.prepare('SELECT durum FROM posta_durum').get().durum,'delivered');
});
import {premiumDurum} from '../src/premium.js';
import {trGunAnahtari} from '../src/yardimci.js';
import {oturumAc} from '../src/oturum.js';
test('14 ve 15 kilitli bölüm sınırı ile bağımsız ödeme onayı',async t=>{
 const x=await setup(t),db=x.env.DB;
 x.sqlite.exec("INSERT INTO web_ayar VALUES('premium','price_1UmHTiABnkLoT19Is9E5ScOK')");
 for(let n=4;n<=16;n++)x.sqlite.prepare("INSERT INTO bolumler (id,seri_id,no,durum,yayin,erisim,fiyat,sayfa_sayisi,olusturma) VALUES (?,1,?,'yayinda',1,'ucretli',10,2,0)").run(n,n);
 assert.equal((await premiumDurum(db)).bolum,15);
 assert.equal((await premiumDurum(db)).hazir,false);
 x.sqlite.exec("INSERT INTO web_ayar SELECT 'premium_test',deger FROM web_ayar WHERE ad='premium'");
 assert.equal((await premiumDurum(db)).hazir,true);
 x.sqlite.exec("UPDATE bolumler SET erisim='ucretsiz' WHERE id=16");
 assert.equal((await premiumDurum(db)).hazir,false);
});
test('Mobil tekrar gönderimde dakika çift yazılmaz, silinen sahne geri dönmez, oturum ayrımı',async t=>{
 const x=await setup(t),gun=trGunAnahtari(Date.now()),token=await oturumAc(x.env,1,true);
 const mob=(islem,v)=>x.req('/api/mobil/v1/'+islem,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+token},body:JSON.stringify(v)});
 const data={isaret:[{bolum:1,konum:200,zaman:Date.now()-500,sil:false}],sure:{cihaz:'a'.repeat(32),gunler:[{gun,saniye:120}]},donem:{ay:400,hafta:80},tercih:{ton:1,hiz:80,sonraki:true}};
 for(let i=0;i<2;i++)assert.equal((await mob('esitle',data)).status,200);
 await x.api('sure');
 const r=await (await x.api('esitle')).json();
 assert.equal(r.times[0].saniye,150);assert.equal(r.marks.length,1);assert.equal(r.ayar.ton,1);assert.equal(r.donem.hafta,80);
 await x.api('kaldir',{bolum:1,konum:200});
 assert.equal((await (await mob('esitle',data)).json()).marks.length,0);
 const ses=(await (await x.api('oturumlar')).json()).oturumlar.find(x=>x.kanal==='Mobil');
 assert.ok(ses&&!ses.benim);await x.api('oturumlar',{kapat:ses.etiket});
 assert.equal((await mob('esitle',{})).status,401);
 assert.equal((await x.api('esitle')).status,200);
});
test('Çevrimdışı konum hesap ayrımı ve temizleme',async t=>{
 const x=await setup(t),html=await (await x.get('/hesap',x.cookie)).text();
 const sahip=html.match(/data-vt-sahip="([0-9a-f]{32})"/)[1];
 const v={sahip,bolum:1,zaman:Date.now()-3000,konum:0.5,en_fazla:0.6};
 assert.equal((await x.api('offline',v,x.admin)).status,400);
 assert.equal((await x.api('offline',{...v,bolum:2})).status,403);
 assert.equal((await x.api('offline',v)).status,200);
 assert.equal(x.sqlite.prepare("SELECT konum FROM ilerleme").get().konum,0.5);
 await x.api('gecmis',{bolum:1});await x.api('offline',v);
 assert.equal(x.sqlite.prepare("SELECT COUNT(*) n FROM ilerleme").get().n,0);
});
test('Yıllık ödeme test anahtarı, 999,90 TL ve canlı kapısı',async t=>{
 const x=await setup(t),v={kod:'test-siparis-123456'};
 assert.equal((await x.api('yillik',v)).status,404);
 x.env.WEB_LAB='1';x.env.STRIPE_SECRET_KEY='sk_live_dummy';
 assert.equal((await x.api('yillik',v)).status,404);
 x.env.STRIPE_SECRET_KEY='sk_test_dummy';
 t.mock.method(globalThis,'fetch',async(url,o)=>{
  const p=new URLSearchParams(o.body);
  assert.equal(p.get('line_items[0][price_data][unit_amount]'),'99990');
  assert.equal(p.get('line_items[0][price_data][recurring][interval]'),'year');
  return Response.json({livemode:false,id:'cs_test_1',currency:'try',amount_total:99990,url:'https://checkout.stripe.com/test'});
 });
 assert.equal((await x.api('yillik',v)).status,200);
});
test('Hediye için 132 jetonun yalnızca 100 ana jetonu, tek aktarım',async t=>{
 const x=await setup(t),v={kod:'hediye-deneme-123456',alici:3,adet:100},id='5'.repeat(24);
 assert.equal((await x.api('hediye',v)).status,404);
 x.env.WEB_LAB='1';
 await siparisOlustur(x.env,{id,kullanici:{id:1,eposta:'okur@example.test'},paket:PAKETLER[1],devam:'',test:true});
 await oturumuIsle(x.env,{id:'cs_test_qa1',client_reference_id:id,metadata:{siparis:id},payment_intent:'pi_testQA1',status:'complete',payment_status:'paid',currency:'try',livemode:false,mode:'payment',amount_total:14999});
 assert.equal((await x.api('hediye',{...v,adet:101})).status,409);
 assert.equal((await x.api('hediye',v)).status,200);
 assert.equal((await x.api('hediye',v)).status,409);
 assert.equal((await x.api('hediye',{...v,kod:v.kod+'x',adet:1})).status,409);
 assert.equal(x.sqlite.prepare('SELECT SUM(miktar) n FROM cuzdan WHERE kullanici_id=3').get().n,100);
 assert.equal(x.sqlite.prepare('SELECT SUM(miktar) n FROM cuzdan WHERE kullanici_id=1').get().n,32);
});
test('Yorum gizlilik, sürprizbozan, oy, beğeni ve moderasyon',async t=>{
 const x=await setup(t);
 assert.equal((await x.api('puan',{seri:1,puan:4})).status,403);
 assert.equal((await x.api('yorum',{bolum:1,onay:true,metin:'Sürpriz',spoiler:true})).status,200);
 assert.equal(x.sqlite.prepare('SELECT onay_bekliyor FROM yorumlar').get().onay_bekliyor,1);
 x.sqlite.exec("UPDATE yorumlar SET durum='yayinda',onay_bekliyor=0");
 assert.equal((await x.api('yorum-begen',{bolum:1,yorum:1,begen:true},x.admin)).status,200);
 const h=await (await x.get('/seri/oku/1',x.cookie)).text();
 assert.match(h,/Sürprizbozan içeriği göster/);
 assert.equal((await x.api('yorum',{bolum:1,yanit:1,onay:true,metin:'Yanıt'},x.admin)).status,200);
});
