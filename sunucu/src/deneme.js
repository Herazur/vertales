import {json} from './cekirdek.js';
import {stripe,stripeTestModu,PAKETLER} from './odeme.js';

// Sadece yerel geliştirme veritabanı ve test anahtarıyla çalışır.
export async function deneme(c,id,islem,v){
 const {env,url}=c,db=env.DB;
 const hata=(status=400)=>json(c,{hata:'Test işlemi yapılamadı.'},status);
 if(!c.gelistirme||!['localhost','127.0.0.1'].includes(url.hostname)||env.WEB_LAB!=='1'||stripeTestModu(env)!==true)return hata(404);
 const {kod,alici,adet}=v;
 if(typeof kod!=='string'||!/^[a-z0-9-]{16,48}$/i.test(kod))return hata();
 if(islem==='yillik'){
  const link=url.origin+'/premium';
  const x=await stripe(env,'/checkout/sessions',{tekrar:'lab-'+id+'-'+kod,govde:{
   mode:'subscription',currency:'try',client_reference_id:'qa-'+id,subscription_data:{metadata:{vt_lab:'yillik'}},
   line_items:[{quantity:1,price_data:{product_data:{name:'Vertales Premium · Yıllık (Test)'},unit_amount:99990,currency:'try',recurring:{interval:'year'}}}],
   success_url:link+'?deneme=1',cancel_url:link
  }});
  if(x.livemode!==false||!x.id?.startsWith('cs_test_')||x.amount_total!==99990||x.currency!=='try'||!x.url?.startsWith('https://checkout.stripe.com/'))return hata(502);
  return json(c,{odeme:x.url});
 }
 if(islem!=='hediye'||!Number.isSafeInteger(alici)||alici===id||!Number.isSafeInteger(adet)||adet<1||adet>10000)return hata();
 // Sadece doğrulanmış test siparişlerinin ana jetonları. Tüm harcamalar önce bu bakiyeden düşülür.
 const ana=PAKETLER.map(p=>"WHEN '"+p.id+"' THEN "+p.jeton).join(' ');
 const ref='qa-hediye:'+id+':'+kod,t=Date.now();
 const [r]=await db.batch([
 db.prepare(`INSERT INTO cuzdan(kullanici_id,miktar,neden,referans,olusturma)
 SELECT ?1,-?2,'duzeltme',?3,?4 WHERE EXISTS(SELECT 1 FROM kullanicilar WHERE id=?5 AND rol='okur')
 AND NOT EXISTS(SELECT 1 FROM cuzdan WHERE kullanici_id=?1 AND referans=?3)
 AND ?2<=(SELECT SUM(miktar) FROM cuzdan WHERE kullanici_id=?1)
 AND ?2<=(SELECT SUM(CASE WHEN miktar<0 THEN miktar WHEN c.neden='satin_alma' AND o.test=1 AND o.durum='odendi' THEN MIN(miktar,CASE o.paket ${ana} ELSE 0 END) ELSE 0 END)
 FROM cuzdan c LEFT JOIN odemeler o ON c.referans='odeme:'||o.id AND o.kullanici_id=c.kullanici_id WHERE c.kullanici_id=?1)`).bind(id,adet,ref,t,alici),
 db.prepare("INSERT INTO cuzdan(kullanici_id,miktar,neden,referans,olusturma) SELECT ?,?,'duzeltme',?,? WHERE changes()=1").bind(alici,adet,ref,t)]);
 return r.meta.changes?json(c,{tamam:true}):hata(409);
}
