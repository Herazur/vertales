import {stripe,satisDurumu,siparisNo} from './odeme.js';
import {html} from './html.js';
import {json,ayniKaynak,formOku,yonlendir,bildir} from './cekirdek.js';
import {sayfa} from './sayfalar/kabuk.js';
import {trGunAnahtari} from './yardimci.js';

const fiyat='price_1UmHTiABnkLoT19Is9E5ScOK';
const api=(env,yol,p={})=>stripe(env,yol,{...p,surum:'2026-11-18.endive'});
const kayit=(env,id)=>env.DB.prepare('SELECT * FROM web_premium WHERE okur=?').bind(id).first();
const durum=p=>p?.durum==='active'&&p.bitis>Date.now();
const kapali=p=>!p||['expired','canceled','incomplete_expired'].includes(p.durum);
export const silinebilir=async(env,id)=>{
 const p=await kayit(env,id);
 return kapali(p)||!!p.iptal;
};
const uygun=`SELECT 1 FROM bolumler b JOIN seriler s ON s.id=b.seri_id WHERE NOT EXISTS(SELECT 1 FROM creator_bolumler WHERE yayin_id=b.id) AND s.durum IN ('devam','tamamlandi') AND s.bicim='webtoon' AND b.yayin<=?1 AND b.durum='yayinda' AND b.sayfa_sayisi>0 AND b.fiyat>0 AND (b.erisim IN ('ucretli','bekle') OR (b.erisim='erken' AND b.serbest>?1))`;
export async function premiumDurum(db,id=0){
 const r=await db.prepare(`SELECT (SELECT COUNT(*) FROM (${uygun})) bolum,
 EXISTS(SELECT 1 FROM web_ayar WHERE ad='premium' AND deger=?2) fiyat,
 EXISTS(SELECT 1 FROM web_ayar WHERE ad='premium_test' AND deger=?2) test,
 EXISTS(SELECT 1 FROM mobil_premium WHERE okur=?3 AND bitis>?1) mobil`).bind(Date.now(),fiyat,id).first();
 return {...r,hazir:Boolean(r.fiyat&&r.test&&r.bolum>=15&&!r.mobil)};
}
const hazir=async c=>satisDurumu(c.env,c.ozellik,c).acik&&(await premiumDurum(c.env.DB,c.kullanici?.id)).hazir;
function checkout(env,kod){
 const metadata={vt_premium:kod};
 return api(env,'/checkout/sessions',{tekrar:'vt-p-'+kod,govde:{
  mode:'subscription',line_items:[{price:fiyat,quantity:1}],locale:'tr',currency:'try',
  integration_identifier:'vertales_web_'+kod.slice(0,8).replace(/[0-9]/g,n=>String.fromCharCode(103+Number(n))),
  client_reference_id:kod,metadata,subscription_data:{metadata},
  success_url:'https://vertales.com/premium?sonuc=1',cancel_url:'https://vertales.com/premium'
 }});
}
export async function premiumKur(c){
 if(!c.yetki.anahtar||!satisDurumu(c.env,c.ozellik,c).acik||c.gelistirme)return json(c,{hata:'Satış ayarları'},403);
 let adim='fiyat';
 try{
  const f=await api(c.env,'/prices/'+fiyat+'?expand[]=product');
  if(!f.active||!f.product?.active||f.product.name!=='Vertales Premium'||!f.livemode||f.currency!=='try'||f.unit_amount!==9999||f.recurring?.interval!=='month'||f.recurring.interval_count!==1)throw Error();
  adim='abonelik';await api(c.env,'/subscriptions?price='+fiyat+'&limit=1');
  adim='oturum';const s=await checkout(c.env,siparisNo());
  adim='kapat';const son=await api(c.env,'/checkout/sessions/'+s.id+'/expire',{govde:{}});
  if(son.status!=='expired'||s.mode!=='subscription'||!s.livemode||s.amount_total!==9999||s.currency!=='try'||!s.url?.startsWith('https://checkout.stripe.com/'))throw Error();
  if(c.istek.headers.get('x-vertales-events')==='verified')await c.env.DB.prepare("INSERT OR REPLACE INTO web_ayar VALUES('premium',?)").bind(fiyat).run();
  return json(c,{dogrulandi:true,kapatildi:true,satis:await hazir(c)});
 }catch(e){return json(c,{adim,hata:String(e.message).match(/^Stripe HTTP \d+/)?.[0]||'Doğrulanamadı'},502)}
}
async function yenile(env,p){
 if(!p||kapali(p))return p;
 let ab=p.abonelik;
 if(!ab){
  if(!p.oturum){
   if(p.zaman<Date.now()-120000){
    await env.DB.prepare("UPDATE web_premium SET durum='expired' WHERE kod=? AND oturum IS NULL AND durum='pending'").bind(p.kod).run();
    return kayit(env,p.okur);
   }
   return p;
  }
  const s=await api(env,'/checkout/sessions/'+p.oturum);
  if(s.mode!=='subscription'||s.client_reference_id!==p.kod||s.metadata?.vt_premium!==p.kod||!s.livemode)throw Error('Oturum eşleşmedi');
  if(s.status==='expired'){
   await env.DB.prepare("UPDATE web_premium SET durum='expired' WHERE kod=? AND abonelik IS NULL").bind(p.kod).run();
   return kayit(env,p.okur);
  }
  if(!s.subscription)return {...p,url:s.url};
  ab=s.subscription;
 }
 const sub=await api(env,'/subscriptions/'+encodeURIComponent(ab)+'?expand[]=latest_invoice');
 const line=sub.items?.data?.[0], inv=sub.latest_invoice;
 if(sub.id!==ab||!sub.livemode||sub.metadata?.vt_premium!==p.kod||line?.price?.id!==fiyat||line.quantity!==1||sub.items.data.length!==1)throw Error('Abonelik eşleşmedi');
 let gecerli=sub.status==='active'&&inv?.status==='paid'&&inv.amount_paid>=9999&&inv.currency==='try';
 if(gecerli){
  const pays=await api(env,'/invoice_payments?invoice='+encodeURIComponent(inv.id)+'&status=paid&expand[]=data.payment.payment_intent');
  const pi=pays.data.find(x=>x.payment?.payment_intent?.status==='succeeded')?.payment.payment_intent;
  const ch=pi?.latest_charge&&await api(env,'/charges/'+encodeURIComponent(pi.latest_charge));
  gecerli=!!ch?.paid&&!ch.refunded&&!ch.disputed&&ch.amount-ch.amount_refunded>=9999;
 }
 if(inv?.id&&inv.currency==='try'&&Number.isSafeInteger(inv.amount_paid)&&Number.isSafeInteger(inv.created)){
  const status=inv.status==='paid'&&!gecerli&&sub.status==='active'?'inceleme':inv.status;
  await env.DB.prepare('INSERT INTO web_fatura VALUES(?,?,?,?,?) ON CONFLICT(kod) DO UPDATE SET durum=excluded.durum,para=excluded.para WHERE okur=excluded.okur').bind(inv.id,p.okur,inv.created*1000,inv.amount_paid,status).run();
 }
 const son=gecerli?Number(line.current_period_end||sub.current_period_end)*1000:0;
 await env.DB.prepare('UPDATE web_premium SET abonelik=?,durum=?,bitis=?,iptal=?,kontrol=? WHERE kod=?')
 .bind(ab,sub.status,son||0,Number(!!sub.cancel_at_period_end||sub.status==='canceled'),Date.now(),p.kod).run();
 return kayit(env,p.okur);
}
export async function premiumOlay(env,olay){
 const o=olay.data?.object;
 if(!o)return false;
 const kod=o.metadata?.vt_premium||o.parent?.subscription_details?.metadata?.vt_premium||o.subscription_details?.metadata?.vt_premium;
 if(!kod)return false;
 const p=await env.DB.prepare('SELECT * FROM web_premium WHERE kod=?').bind(kod).first();
 if(p)await yenile(env,p);
 return true;
}
export async function premiumTara(env){
 const {results}=await env.DB.prepare(`SELECT * FROM web_premium WHERE durum NOT IN ('expired','canceled','incomplete_expired') AND kontrol<? AND oturum IS NOT NULL ORDER BY kontrol LIMIT 5`).bind(Date.now()-3600000).all();
 for(const p of results){
  try{await yenile(env,p)}catch{console.warn('Premium denetimi bekliyor')}
  await env.DB.prepare('UPDATE web_premium SET kontrol=? WHERE kod=?').bind(Date.now(),p.kod).run();
 }
}
export async function gunlukAc(c,id,b){
 const env=c.env,t=Date.now(),gun=trGunAnahtari(t);
 if(!Number.isSafeInteger(b)||!c.ozellik.jeton||!durum(await yenile(env,await kayit(env,id))))return json(c,{hata:'Etkin Premium üyeliği gerekli.'},403);
 const [r]=await env.DB.batch([
 env.DB.prepare(`INSERT OR IGNORE INTO mobil_gunluk SELECT ?2,?3,?4,?1 WHERE EXISTS(${uygun} AND b.id=?4)
 AND NOT EXISTS(SELECT 1 FROM kilitler WHERE kullanici_id=?2 AND bolum_id=?4)
 AND EXISTS(SELECT 1 FROM web_premium WHERE okur=?2 AND durum='active' AND bitis>?1)`).bind(t,id,gun,b),
 env.DB.prepare("INSERT INTO kilitler SELECT ?,?,'abonelik',? WHERE changes()=1").bind(id,b,t)]);
 return r.meta.changes?json(c,{tamam:true}):json(c,{hata:'Günlük hakkın kullanılmış veya bölüm uygun değil.'},409);
}
export async function premiumSecenek(c,b){
 const eser = await c.env.DB.prepare("SELECT model FROM creator_bolumler WHERE yayin_id=?").bind(b.id).first();
 if (eser) return eser.model === "jeton" ? html`<p>Bu bölüm sadece jetonla açılır.</p>` :
   html`<a class="secenek" href="/premium">Aktif Premium üyeliğinle oku</a>`;
 if(!c.kullanici)return '';
 const p=await kayit(c.env,c.kullanici.id);
 if(!durum(p))return await hazir(c)?html`<a class="secenek" href="/premium">Premium ile günde bir bölüm aç</a>`:'';
 if(await c.env.DB.prepare('SELECT 1 FROM mobil_gunluk WHERE okur=? AND gun=?').bind(p.okur,trGunAnahtari(Date.now())).first())return '';
 return html`<button class="secenek" type="button" data-vt="hak" data-bolum="${b.id}">Günlük Premium hakkınla aç</button>`;
}
export async function premiumSayfa(c){
 const id=c.kullanici?.id,env=c.env,db=env.DB;
 let p=id?await kayit(env,id):null;
 const acik=await hazir(c),geri=msg=>{if(msg)bildir(c,msg);return yonlendir(c,'/premium')};
 if(c.istek.method==='POST'){
  if(!id||!ayniKaynak(c))return json(c,{hata:'Giriş gerekli'},403);
  const f=await formOku(c);
  try{
   p=await yenile(env,p);
   if(!kapali(p)){
    if(f.has('iptal')){
     if(p.abonelik)await api(env,'/subscriptions/'+p.abonelik,{govde:{cancel_at_period_end:true}});
     else if(p.oturum)await api(env,'/checkout/sessions/'+p.oturum+'/expire',{govde:{}});
     else return geri('İşlem hazırlanıyor.');
     await yenile(env,p);return geri('İptal isteğin işlendi.');
    }
    if(p.url?.startsWith('https://checkout.stripe.com/'))return yonlendir(c,p.url);
    return geri();
   }
   if(!acik||!f.has('onay'))return geri('Satış koşullarını kontrol et.');
   const kod=siparisNo();
   const r=await db.prepare(`INSERT INTO web_premium(okur,kod,durum,zaman) VALUES(?,?,'pending',?) ON CONFLICT(okur) DO UPDATE SET kod=excluded.kod,durum='pending',zaman=excluded.zaman,oturum=NULL,abonelik=NULL,iptal=0,bitis=0 WHERE durum IN ('expired','canceled','incomplete_expired')`).bind(id,kod,Date.now()).run();
   if(!r.meta.changes)return geri();
   const s=await checkout(env,kod);
   if(!s.livemode||s.amount_total!==9999||s.currency!=='try'||!s.url?.startsWith('https://checkout.stripe.com/'))throw Error();
   if(!(await db.prepare("UPDATE web_premium SET oturum=? WHERE kod=? AND durum='pending'").bind(s.id,kod).run()).meta.changes)throw Error();
   return yonlendir(c,s.url);
  }catch{return geri('Stripe işlemi tamamlanamadı. Durumu tekrar kontrol et.')}
 }
 let uyari='';
 if(p&&!kapali(p))try{p=await yenile(env,p)}catch{uyari='Güncel duruma erişilemedi. Son doğrulanan durum gösteriliyor.'}
 const faturalar=id?(await db.prepare('SELECT donem,para,durum FROM web_fatura WHERE okur=? ORDER BY donem DESC LIMIT 24').bind(id).all()).results:[];
 return sayfa(c,{baslik:'Vertales Premium',robots:'noindex',govde:html`<div class="kap dar dikey-bosluk vt">
 <a href="/jeton" class="vurgu">Jeton cüzdanı</a>
 <section class="panel vt-hero"><small>VERTALES PREMIUM</small><h1>Her gün bir bölüm</h1><p>Erken erişim, bekle veya jetonla açılan uygun bir bölümü her gün jeton harcamadan aç. Açtığın bölüm hesabında kalır. Günlük hak Türkiye saatiyle gece yarısı yenilenir ve birikmez.</p><p>Creator serilerinde Premium + Jeton ve erken erişim bölümlerini üyeliğin boyunca günlük hakkını harcamadan okuyabilirsin. Sadece jeton seçilen bölümler bu kapsamın dışındadır.</p><h2>99,99 TL / ay</h2><p>Vergiler dahil. İptal edene kadar her ay otomatik yenilenir. Buradan yenilemeyi durdurduğunda erişimin ödenen dönem sonunda biter.</p>
 ${uyari}${['unpaid','past_due'].includes(p?.durum)?html`<p>Yenileme ödemesi tamamlanmadı. Ödeme bağlantısı için Stripe e-postanı kontrol et veya <a class="vurgu" href="mailto:iletisim@vertales.com">destek al</a>.</p>`:''}${!kapali(p)?html`<h3>${durum(p)?'Premium · '+new Date(p.bitis).toLocaleDateString('tr-TR',{timeZone:'Europe/Istanbul'})+' tarihine kadar etkin':'Ödeme doğrulaması bekleniyor'}</h3>
 ${p.iptal?'Yenileme kapalı':html`<form method="post">${p.url?html`<button class="btn btn-ana">Ödemeye dön</button>`:''}<button class="btn" name="iptal" data-onay="İptal işlemini onaylıyor musun?">${p.abonelik?'Dönem sonunda iptal et':'Ödemeyi kapat'}</button></form>`}`:!acik?html`<strong>Henüz satışta değil</strong>`:!id?html`<a class="btn btn-ana" href="/giris?devam=/premium">Giriş yap</a>`:html`<form method="post"><label><input type="checkbox" required name="onay"> <a class="vurgu" href="/sayfa/mesafeli">Satış koşullarını</a>, hizmetin hemen başlamasını ve aylık otomatik ödemeyi kabul ediyorum.</label><button class="btn btn-ana">99,99 TL öde ve abone ol</button></form>`}</section>${faturalar.length?html`<section class="panel"><h2>Ödeme geçmişi</h2>${faturalar.map(f=>html`<div class="vt-line"><span>${new Date(f.donem).toLocaleDateString('tr-TR',{timeZone:'Europe/Istanbul'})}</span><b>${(f.para/100).toLocaleString('tr-TR',{style:'currency',currency:'TRY'})}</b> ${({paid:'Ödendi',open:'Bekliyor',void:'İptal',uncollectible:'Ödenemedi'})[f.durum]||'İnceleniyor'}</div>`)}</section>`:''}</div>`});
}
