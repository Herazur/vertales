import { uygulama } from "./mobil-kimlik.js";
import { sha256Hex } from "./oturum.js";

const api="https://androidpublisher.googleapis.com/androidpublisher/v3/applications/"+uygulama+"/";
const sorun=()=>new Error("Google Play iade doğrulaması başarısız.");
const log=(kod,adet)=>console.warn(JSON.stringify({olay:"play_iade",kod,adet}));

// Yalnız Google'ın ProductPurchaseV2 cevabından alınan kimliği makbuzla aynı işlemde kaydet.
export function siparisKaydi(db,ozet,orderId) {
  if(typeof orderId!=="string" || !/^[A-Za-z0-9._:-]{1,120}$/.test(orderId)) return [];
  return [db.prepare("INSERT OR IGNORE INTO play_siparis (ozet,siparis) SELECT ?,? WHERE changes()=1").bind(ozet,orderId)];
}
async function getir(yol,headers) {
  const r=await fetch(api+yol,{headers,redirect:"manual",signal:AbortSignal.timeout(8000)});
  if(r.ok)return r.json();
  const d=await r.json().catch(()=>null);
  const err=sorun();
  err.uygulamaYok=r.status===404 && (d?.error?.errors?.[0]?.reason ?? d?.error?.reason)==="applicationNotFound";
  err.http=r.status;
  throw err;
}
async function yedek(db,headers,iade) {
  // Her gece ilk olarak en uzun süredir denetlenmeyenleri al. Eksik kayıt sessizce geçilmez.
  const eksik=await db.prepare(`SELECT COUNT(*) AS n FROM mobil_makbuz m LEFT JOIN play_siparis p ON m.ozet=p.ozet
    WHERE m.platform='android' AND m.iade IS NULL AND m.kullanici_id IS NOT NULL AND p.ozet IS NULL`).first();
  const {results}=await db.prepare(`SELECT p.siparis,p.ozet,m.urun FROM play_siparis p JOIN mobil_makbuz m ON m.ozet=p.ozet
    WHERE m.platform='android' AND m.iade IS NULL AND m.kullanici_id IS NOT NULL ORDER BY p.kontrol,p.ozet LIMIT 201`).all();
  let dogru=0,hata=eksik.n;
  if(!results.length && !hata) return {durum:"makbuz_yok",kaynak:"applicationNotFound",adet:0};
  for(let i=0;i<Math.min(200,results.length);i+=25) {
    const grup=results.slice(i,i+25);
    const q=new URLSearchParams({fields:"orders(orderId,purchaseToken,state,lineItems(productId))"});
    for(const row of grup) q.append("orderIds",row.siparis);
    let orders;
    try {({orders}=await getir("orders:batchGet?"+q,headers));}
    catch(err){
      log("orders_"+(err.http||"baglanti"),grup.length);
      if(err.uygulamaYok || err.http===401 || err.http===403 || err.http===429)throw sorun();
    }
    const guncel=[];
    for(const row of grup){
      try{
        const eslesen=orders?.filter(o=>o.orderId===row.siparis);
        const o=eslesen?.[0];
        if(eslesen?.length!==1 || o.lineItems?.length!==1 || o.lineItems[0].productId!==row.urun ||
          !o.purchaseToken || await sha256Hex("android:"+o.purchaseToken)!==row.ozet) throw sorun();
        if(o.state==="REFUNDED")await iade(db,row.ozet);
        else if(!["PROCESSED","PENDING_REFUND"].includes(o.state))throw sorun();
        dogru++;
      }catch{hata++;}
      guncel.push(db.prepare("UPDATE play_siparis SET kontrol=? WHERE ozet=?").bind(Date.now(),row.ozet));
    }
    await db.batch(guncel);
  }
  if(results.length>200)log("sirada_kalan_var",200);
  if(hata){log("eksik_dogrulama",hata);throw sorun();}
  return {durum:"yedek",kaynak:"orders.batchGet",adet:dogru};
}

export async function iadeleriDogrula(db,headers,iade){
  let next="",hata=0,adet=0;
  const seen=new Set();
  do {
    let r;
    try {r=await getir("purchases/voidedpurchases?maxResults=1000"+(next?"&token="+encodeURIComponent(next):""),headers);}
    catch(err) {
      if(!err.uygulamaYok || next)throw err;
      log("applicationNotFound",0);
      return yedek(db,headers,iade);
    }
    for(const p of r.voidedPurchases||[]) {
      if(!p.purchaseToken){hata++;continue;}
      try{await iade(db,await sha256Hex("android:"+p.purchaseToken));adet++;}
      catch{hata++;}
    }
    next=r.tokenPagination?.nextPageToken;
    if(next && seen.has(next))throw Error("İade sayfalaması tekrarladı.");
    seen.add(next);
  }while(next);
  if(hata)throw sorun();
  return {durum:"tamam",kaynak:"voidedpurchases",adet};
}