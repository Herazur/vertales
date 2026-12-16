import assert from "node:assert/strict";
import { test } from "node:test";
import { ortamiKur } from "./ortam.mjs";
import { oturumAc, sifreOzeti, sha256Hex } from "../src/oturum.js";
import { okurBildirimleri } from "../src/okur-bildirim.js";

async function kur(t) {
  const o = await ortamiKur(t);
  o.sqlite.exec(`INSERT INTO seriler (id,slug,ad,yazar,durum,gun,olusturma,guncelleme)
    VALUES (1,'deneme','Deneme','Test','devam',3,1,1);
    INSERT INTO bolumler (id,seri_id,no,durum,yayin,sayfa_sayisi,olusturma)
    VALUES (1,1,1,'yayinda',1,1,1),(2,1,2,'yayinda',2,1,2),(3,1,3,'taslak',3,1,3),
      (4,1,4,'yayinda',9999999999999,1,4);
    UPDATE bolumler SET erisim='erken', fiyat=5, serbest=9999999999999 WHERE id=2;
    INSERT INTO bolum_sayfalari VALUES(1,1,'s/1/b/1/001-a.jpg',800,1280,10),(2,1,'s/1/b/2/001-b.jpg',800,1280,10);
    INSERT INTO cuzdan(kullanici_id,miktar,neden,referans,olusturma) VALUES(1,5,'bonus','ilk',1);`);
  o.token=await oturumAc(o.env,1,true);
  o.api=(path,data,token=o.token)=>o.req('/api/mobil/v1/'+path,{
    method:data?'POST':'GET',body:JSON.stringify(data),
    headers:{'content-type':'application/json',...(token?{authorization:'Bearer '+token}:{})}
  });
  o.durum=async()=> (await o.api('durum')).json();
  return o;
}
test('Sitedeki hesapla giriş, çerez ayrımı, aynı gün tek damga ve çıkış',async t=>{
  const o=await kur(t);
  o.sqlite.prepare('UPDATE kullanicilar SET sifre=? WHERE id=1').run(await sifreOzeti('kitaplık'));
  assert.equal((await o.api('giris',{eposta:'okur@example.test',sifre:'hata'},null)).status,400);
  const {token}=await (await o.api('giris',{eposta:'OKUR@example.test',sifre:'kitaplık'},null)).json();
  assert.equal(token.length,43);
  const web=await o.cerez(1);
  assert.equal((await o.get('/hesap','vt_oturum=mobil:'+token)).status,303);
  assert.equal((await o.get('/api/mobil/v1/durum',web)).status,200);
  assert.equal((await (await o.get('/api/mobil/v1/durum',web)).json()).hesap,null);
  const state=await (await o.api('durum',undefined,token)).json();
  assert.equal(state.hesap.jeton,5);
  assert.equal(state.hesap.damga,1);
  await o.get('/kitaplik',web);
  assert.equal((await o.durum()).hesap.damga,1);
  await o.api('cikis',{},token);
  assert.equal((await o.api('durum',undefined,token)).status,401);
  assert.equal((await o.get('/hesap',web)).status,200);
});
test('Tarayıcı onayı tek seferlik ve telefondaki sırra bağlı',async t=>{
  const o=await kur(t), sir='1'.repeat(64);
  const path='/mobil/bagla?kanit='+await sha256Hex(sir);
  const web=await o.cerez(1);
  assert.equal((await o.get(path)).status,303);
  const html=await (await o.post(path,{},web)).text();
  const kod=html.match(/vertales:\/\/oturum\?kod=([\w-]+)/)[1];
  assert.equal((await o.api('kod',{kod,sir:'a'.repeat(64)},null)).status,400);
  assert.equal((await o.api('kod',{kod,sir},null)).status,200);
  assert.equal((await o.api('kod',{kod,sir},null)).status,400);
});
test('Hesap silme şifre ve onay gerektirir, diğer kullanıcı korunur',async t=>{
  const o=await kur(t);
  o.sqlite.prepare('UPDATE kullanicilar SET sifre=? WHERE id=1').run(await sifreOzeti('test okuru'));
  const web=await o.cerez(1);
  await o.api('takip',{seri:1,takip:true});
  assert.equal((await o.api('hesap-sil',{sifre:'test okuru'})).status,400);
  assert.equal((await o.api('hesap-sil',{sifre:'yanlış',onay:true})).status,400);
  assert.equal((await o.api('hesap-sil',{sifre:'test okuru',onay:true})).status,200);
  assert.equal((await o.api('durum')).status,401);
  assert.equal((await o.get('/hesap',web)).status,303);
  assert.equal(o.sqlite.prepare('SELECT COUNT(*) n FROM kullanicilar').get().n,2);
  assert.equal(o.sqlite.prepare('SELECT abone_sayisi n FROM seriler').get().n,0);
});
test('Taslak ve gelecek gizli, sayfa ve medya kilitli, onaylanan fiyat bir kez düşer',async t=>{
  const o=await kur(t);
  assert.deepEqual((await o.durum()).katalog[0].bolumler.map(b=>b.id),[1,2]);
  o.env.MEDYA={get:async()=>({body:'resim',httpEtag:'dosya',writeHttpMetadata(){}})};
  const image=()=>o.req('/medya/s/1/b/2/001-b.jpg',{headers:{authorization:'Bearer '+o.token}});
  assert.equal((await image()).status,404);
  assert.equal((await o.api('sayfalar?id=2')).status,403);
  assert.equal((await o.api('sayfalar?id=3')).status,404);
  const body={bolum:2,yontem:'jeton',fiyat:5};
  assert.equal((await o.api('ac',{...body,fiyat:1})).status,409);
  assert.equal((await o.api('ac',body,null)).status,401);
  await Promise.all([o.api('ac',body),o.api('ac',body)]);
  assert.deepEqual(o.cuzdan(),[[5,'bonus'],[-5,'kilit']]);
  assert.equal((await o.api('sayfalar?id=2')).status,200);
  assert.equal((await o.api('sayfalar?id=2',undefined,null)).status,403);
  assert.equal((await image()).status,200);
  assert.equal((await o.durum()).hesap.jeton,0);
});
test('Takip tekrarında sayaç artmaz, eski konum güncel web ilerlemesini bozmaz',async t=>{
  const o=await kur(t);
  for(let i=0;i<2;i++) await o.api('takip',{seri:1,takip:true});
  assert.equal(o.sqlite.prepare('SELECT abone_sayisi n FROM seriler').get().n,1);
  const web=await o.cerez(1);
  await o.req('/api/ilerleme',{method:'POST',headers:{cookie:web,origin:o.yerel,'content-type':'application/json'},body:JSON.stringify({bolum_id:1,oran:.64})});
  assert.equal((await o.api('ilerleme',{bolum:2,konum:1,en_fazla:1,zaman:1})).status,403);
  await o.api('ilerleme',{bolum:1,konum:.2,en_fazla:.96,zaman:1});
  const state=await o.durum();
  assert.equal(state.hesap.bolum,1);
  assert.equal(state.hesap.seri,1);
  assert.equal(state.katalog[0].bolumler[0].konum,.64);
  assert.equal(state.katalog[0].bolumler[0].en_fazla,.96);
  assert.deepEqual(state.hesap.takip,[1]);
  await o.api('takip',{seri:1,takip:false});
  assert.deepEqual((await o.durum()).hesap.takip,[]);
});
test('Expo bildirimi yalnızca yeni takip edilen yayın için bir defa gider, çıkışta cihaz silinir',async t=>{
  const o=await kur(t);
  o.env.MOBIL_PUSH='1';
  await o.api('takip',{seri:1,takip:true});
  assert.equal((await o.api('bildirim',{token:'geçersiz'})).status,400);
  const token='ExponentPushToken[abcdefghijklmnop]';
  await o.api('bildirim',{token});
  assert.equal((await o.durum()).hesap.bildirim,true);
  const now=Date.now()+5000;
  o.sqlite.prepare('UPDATE bolumler SET yayin=? WHERE id=1').run(now);
  const requests=[];
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    requests.push([url,JSON.parse(init.body)]);
    return Response.json({data:[{status:'ok',id:'ticket'}]});
  });
  await okurBildirimleri(o.env,now);
  await okurBildirimleri(o.env,now+1000);
  assert.equal(requests.length,1);
  assert.equal(requests[0][1][0].to,token);
  assert.deepEqual(requests[0][1][0].data,{seri:1,bolum:1});
  await o.api('cikis',{});
  assert.equal(o.sqlite.prepare('SELECT COUNT(*) n FROM okur_kanallari').get().n,0);
});

test("Mobil yorum incelemesi, bildirme, çift yönlü engel, beğeni ve geçmiş",async t=>{
 const o=await kur(t);o.env.OZELLIK_YORUM='1';
 const b={bolum:1}, t3=await oturumAc(o.env,3,true);
 const thread=async(token=o.token)=>(await o.api('topluluk?id=1',undefined,token)).json();
 for(let i=0;i<2;i++) await o.api("begen",{...b,begen:true});
 assert.equal((await thread()).begeni,1);
 assert.equal((await o.api("yorum",{...b,metin:"deneme"})).status,400);
 assert.equal((await o.api("yorum",{...b,metin:"deneme",onay:true})).status,200);
 assert.equal((await thread()).yorumlar.length,0);
 const a=await o.cerez(2);
 await o.post("/yonetim/yorum/1",{durum:"yayinda"},a);
 assert.equal((await thread(t3)).yorumlar.length,1);
 assert.equal((await o.api("topluluk?id=2")).status,403);
 await o.api("engelle",{...b,yorum:1},t3);
 assert.equal((await thread(t3)).yorumlar.length,0);
 await o.api("engel-kaldir",{okur:1},t3);
 assert.equal((await thread(t3)).yorumlar.length,1);
 await o.api("sikayet",{...b,yorum:1},t3);
 assert.match(await (await o.get('/yonetim/yorumlar',a)).text(),/1 şikâyet/);
 assert.equal((await thread(t3)).yorumlar.length,0);
 await o.api("ilerleme",{...b,konum:1,en_fazla:1,zaman:1});
 await o.api("gecmis-sil",{seri:1});
 const r=await o.durum();
 assert.equal(r.katalog[0].bolumler[0].konum,null);assert.equal(r.hesap.bolum,1);
 for(const page of ["gizlilik","destek","hesap-sil"]) assert.equal((await o.get('/mobil/'+page)).status,200);
});

test('Mobil şifre yenilemede gönderim kapalıyken başarı gösterilmez',async t=>{
  const o=await kur(t);
  assert.equal((await o.api('sifre-talebi',{eposta:'okur@example.test'},null)).status,503);
  assert.equal(o.sqlite.prepare("SELECT COUNT(*) n FROM sifre_sifirlama").get().n,0);
  o.env.EPOSTA={send:async()=>{}};
  assert.equal((await o.api('sifre-talebi',{eposta:'x'},null)).status,400);
  for(const eposta of ['okur@example.test','yok@example.test'])
    assert.deepEqual(await (await o.api('sifre-talebi',{eposta},null)).json(),{tamam:true});
  assert.equal(o.sqlite.prepare("SELECT COUNT(*) n FROM sifre_sifirlama").get().n,1);
});

test('Okur profili isteğe bağlıdır, puan için okumak gerekir, yanıtlar denetlenir',async t=>{
 const o=await kur(t);
 assert.equal((await o.api('profil',{rumuz:'test',liste:[]})).status,404);
 o.env.MOBIL_SOSYAL='1';o.env.OZELLIK_YORUM='1';
 assert.equal((await o.api('profil',{rumuz:'admin',liste:[]})).status,400);
 assert.equal((await o.api('profil',{rumuz:'Test_01',liste:[1]})).status,200);
 assert.deepEqual((await (await o.api('listeler')).json()).listeler,[{rumuz:'Test_01',liste:[1]}]);
 assert.equal((await o.api('puan',{seri:1,puan:4})).status,403);
 await o.api('ilerleme',{bolum:1,konum:.5,en_fazla:.5,zaman:Date.now()});
 for(const puan of [3,5])assert.equal((await o.api('puan',{seri:1,puan})).status,200);
 assert.equal((await o.durum()).katalog[0].puan.ortalama,5);
 o.sqlite.exec("INSERT INTO yorumlar(id,kullanici_id,bolum_id,metin,olusturma) VALUES (1,1,1,'Test',1)");
 const v={bolum:1,metin:'Yanıt',onay:true,spoiler:true};
 assert.equal((await o.api('yorum',{...v,yanit:9})).status,400);
 assert.equal((await o.api('yorum',{...v,yanit:1})).status,200);
 assert.equal(o.sqlite.prepare("SELECT COUNT(*) n FROM yorumlar WHERE spoiler=1 AND yanit=1 AND durum='gizli'").get().n,1);
 for(let i=0;i<2;i++)assert.equal((await o.api('yorum-begen',{bolum:1,yorum:1,begen:true})).status,200);
 assert.equal(o.sqlite.prepare('SELECT COUNT(*) n FROM yorum_kalp').get().n,1);
});
test('Kod kotası, tekil kullanım, indirim tutarı ve çift harcama',async t=>{
 const o=await kur(t);
 o.env.MOBIL_PROMO='1';o.env.MOBIL_SERI_INDIRIM='20';
 o.sqlite.prepare("INSERT INTO mobil_kampanya VALUES(?,'Deneme',1,?,10,1)").run(await sha256Hex("TEST-0001"),Date.now()+60000);
 assert.equal((await o.api('promo',{kod:'test-0001'})).status,200);
 assert.equal((await o.api('promo',{kod:'TEST-0001'})).status,409);
 o.sqlite.exec("UPDATE bolumler SET durum='yayinda',erisim='ucretli',fiyat=5 WHERE id=3");
 const v={seri:1,bolumler:[2,3],fiyat:8};
 assert.equal((await o.api('seri-ac',{...v,fiyat:1})).status,409);
 assert.equal((await o.api('seri-ac',{...v,bolumler:[2,4]})).status,409);
 const r=await Promise.all([o.api('seri-ac',v),o.api('seri-ac',v)]);
 assert.deepEqual(r.map(x=>x.status).sort(),[200,409]);
 assert.equal(o.sqlite.prepare("SELECT COUNT(*) n FROM kilitler WHERE kullanici_id=1").get().n,2);
 assert.equal(o.sqlite.prepare("SELECT SUM(miktar) n FROM cuzdan WHERE kullanici_id=1").get().n,7);
});

test('Mobil toplu okundu işlemi takip öncesi arşivi kapsar, daha sonra yayımlanan bölüm korunur', async t => {
  const o = await kur(t);
  await o.api('takip', { seri: 1, takip: true });
  const read = async () => (await (await o.api('esitle', {})).json()).read.sort();
  await o.api('gor', { bolum: 0, once: 2 });
  assert.deepEqual(await read(), []);
  await o.api('gor', { bolum: 0, once: 1, arsiv: true });
  assert.deepEqual(await read(), [1]);
  await o.api('gor', { bolum: 0, once: 2, arsiv: true });
  assert.deepEqual(await read(), [1, 2]);
  await o.api('gor', { bolum: 0, once: 2, arsiv: true });
  assert.deepEqual(await read(), [1, 2]);
});
