import { iadeleriDogrula, siparisKaydi } from "./play-iade.js";
import { trGunAnahtari } from './yardimci.js';
import { SignJWT, importPKCS8, decodeJwt } from "jose";
import { uygulama } from "./mobil-kimlik.js";
import { sha256Hex } from "./oturum.js";
import { json } from "./cekirdek.js";
import { PAKETLER } from "./odeme.js";

const google = "https://androidpublisher.googleapis.com/androidpublisher/v3/applications/"+uygulama+"/purchases/";
const iosAcik = e=>Boolean(e.APP_STORE_KEY && e.APP_STORE_ISSUER && e.APP_STORE_KEY_ID);
const etkin = (e,s)=>s==="android"?!!e.PLAY_PUBLISHER_JSON:s==="ios" && iosAcik(e);
const paketler=PAKETLER.map(p=>({urun:uygulama+"."+p.id,jeton:p.jeton+p.bonus}));
const ozet=(s,t)=>sha256Hex(s+":"+t);

export async function magazaBilgisi(c,id) {
  const db=c.env.DB;
  const sistemler=["android","ios"].filter(s=>etkin(c.env,s));
  if(!c.ozellik.jeton || !sistemler.length) return null;
  await db.prepare("INSERT OR IGNORE INTO mobil_alisveris VALUES (?,?)").bind(id,crypto.randomUUID()).run();
  const {kod}=await db.prepare("SELECT kod FROM mobil_alisveris WHERE kullanici_id=?").bind(id).first();
  const ilk=eIlk(c.env)&&!await db.prepare("SELECT 1 FROM cuzdan WHERE kullanici_id=? AND neden='satin_alma' LIMIT 1").bind(id).first();
  let premium;
  if(c.env.MOBIL_PREMIUM==="1"){
    const row=await db.prepare("SELECT MAX(bitis) bitis FROM mobil_premium WHERE okur=?").bind(id).first();
    const kullanildi=await db.prepare("SELECT 1 FROM mobil_gunluk WHERE okur=? AND gun=?").bind(id,trGunAnahtari(Date.now())).first();
    premium={urun:aylik,bitis:row?.bitis||0,hak:!kullanildi};
  }
  return {kod,paketler,sistemler,ilk:ilk?20:0,premium};
}
async function iste(url,options) {
  const r=await fetch(url,{...options,redirect:"manual",signal:AbortSignal.timeout(6000)});
  if(!r.ok) throw Error("Mağaza doğrulaması başarısız.");
  return r.json();
}
export async function googleYetki(service,alan) {
  const {client_email, private_key}=JSON.parse(service);
  const key=await importPKCS8(private_key,"RS256");
  const url="https://oauth2.googleapis.com/token";
  const assertion=await new SignJWT({scope:"https://www.googleapis.com/auth/"+alan}).setProtectedHeader({alg:"RS256"})
    .setAudience(url).setIssuer(client_email).setIssuedAt().setExpirationTime("30m").sign(key);
  const {access_token}=await iste(url,{method:"POST",body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion})});
  if(!access_token) throw Error("Google erişimi yok.");
  return {authorization:"Bearer "+access_token};
}
async function play(e,t) {
  const headers=await googleYetki(e.PLAY_PUBLISHER_JSON,"androidpublisher");
  const p=await iste(google+"productsv2/tokens/"+encodeURIComponent(t),{headers});
  const kalem=p.productLineItem?.[0];
  if(p.purchaseStateContext?.purchaseState!=="PURCHASED" || p.productLineItem?.length!==1 || (kalem.productOfferDetails?.quantity??1)!==1) return null;
  return {siparis:p.orderId,urun:kalem.productId,kod:p.obfuscatedExternalAccountId,test:!!p.testPurchaseContext};
}
async function apple(e,t,test,abonelik=false) {
  if(!/^\d{5,32}$/.test(t)) return null;
  const key=await importPKCS8(e.APP_STORE_KEY.replaceAll("\\n","\n"),"ES256");
  const jwt=await new SignJWT({bid:uygulama}).setProtectedHeader({alg:"ES256",kid:e.APP_STORE_KEY_ID,typ:"JWT"})
    .setIssuer(e.APP_STORE_ISSUER).setAudience("appstoreconnect-v1").setIssuedAt().setExpirationTime("5m").sign(key);
  const host=test?"api.storekit-sandbox.apple.com":"api.storekit.apple.com";
  // Yetki yalnızca Apple'ın kendi API'sinden sabit HTTPS adresine yapılan sorguyla alınır.
  const r=await iste("https://"+host+"/inApps/v1/transactions/"+t,{headers:{authorization:"Bearer "+jwt}});
  const p=decodeJwt(r.signedTransactionInfo);
  if(p.bundleId!==uygulama || p.transactionId!==t || p.type!==(abonelik?"Auto-Renewable Subscription":"Consumable") || p.quantity!==1 ||
     p.environment!==(test?"Sandbox":"Production")) return null;
  return {urun:p.productId,kod:p.appAccountToken?.toLowerCase(),iade:!!p.revocationDate,test,bitis:p.expiresDate,ana:p.originalTransactionId};
}
export async function satinAl(c,id,v) {
  const s=v.sistem,t=v.islem,e=c.env;
  const hata=(hata,d=400)=>json(c,{hata},d);
  if(!etkin(e,s)||!c.ozellik.jeton) return hata("Bu mağaza etkin değil.",503);
  const paket=paketler.find(p=>p.urun===v.urun);
  if(!paket || typeof t!=="string" || !/^[a-zA-Z0-9_.:-]{5,2048}$/.test(t)) return hata("Geçersiz işlem.");
  const db=e.DB,h=await ozet(s,t);
  const mevcut=await db.prepare("SELECT kullanici_id,urun,iade FROM mobil_makbuz WHERE ozet=?").bind(h).first();
  const ayni=m=>m && m.kullanici_id===id && m.urun===paket.urun && !m.iade;
  if(mevcut) return ayni(mevcut)?json(c,{tamam:true}):hata("İşlem kullanılamıyor.",409);
  const hesap=await db.prepare("SELECT kod FROM mobil_alisveris WHERE kullanici_id=?").bind(id).first();
  if(!hesap) return hata("Cüzdanı yenile.");
  // Deneme işlemleri yalnızca tanımlı inceleme hesaplarında kabul edilir.
  const test=(e.MAGAZA_TEST_KODLARI||"").split(",").includes(hesap.kod) ||
    (s==="android" && Date.now()<Number(e.PLAY_QA_BITIS) && e.PLAY_QA_OZET===await sha256Hex(hesap.kod));
  let cevap;
  try { cevap=s==="android"?await play(e,t):await apple(e,t,test); }
  catch {return hata("Mağaza doğrulaması bekleniyor. Cüzdandan yeniden dene.",503);}
  if(!cevap || cevap.iade || cevap.test!==test || cevap.urun!==paket.urun || hesap.kod!==cevap.kod)
    return hata("Satın alma işlemi veya hesap eşleşmedi.",409);
  const zaman=Date.now();
  const [kayit]=await db.batch([
    db.prepare(`INSERT OR IGNORE INTO mobil_makbuz
      SELECT ?1,?2,?3,?4,?5 + CASE WHEN ?7=1 AND NOT EXISTS(SELECT 1 FROM cuzdan WHERE kullanici_id=?2 AND neden='satin_alma') THEN CAST(?5/5 AS INTEGER) ELSE 0 END,?6,NULL`)
      .bind(h,id,s,paket.urun,paket.jeton,zaman,eIlk(e)?1:0),
    db.prepare("INSERT INTO cuzdan(kullanici_id,miktar,neden,referans,olusturma) SELECT kullanici_id,jeton,'satin_alma','mobil:'||ozet,olusturma FROM mobil_makbuz WHERE ozet=? AND changes()=1").bind(h),
    ...(s==="android"?siparisKaydi(db,h,cevap.siparis):[])
  ]);
  if(!kayit.meta.changes && !ayni(await db.prepare("SELECT * FROM mobil_makbuz WHERE ozet=?").bind(h).first())) return hata("İşlem daha önce kullanıldı.",409);
  return json(c,{tamam:true});
}
async function iade(db,h) {
  const t=Date.now();
  await db.batch([
    db.prepare("UPDATE mobil_makbuz SET iade=? WHERE ozet=? AND iade IS NULL").bind(t,h),
    db.prepare(`INSERT INTO cuzdan(kullanici_id,miktar,neden,referans,olusturma)
      SELECT kullanici_id,-jeton,'iade','mobil:'||ozet,? FROM mobil_makbuz
      WHERE ozet=? AND kullanici_id IS NOT NULL AND changes()=1`).bind(t,h)
  ]);
}
// Açık makbuz yoksa gece görevi Google'a gereksiz istek yapmaz.
// Doğrudan API kontrolleri ve ilk makbuzdan sonraki sorgular bundan etkilenmez.
export async function zamanliPlayIadeleri(e) {
  if(!e.PLAY_PUBLISHER_JSON) return;
  const acik=await e.DB.prepare(
    "SELECT 1 AS var FROM mobil_makbuz WHERE platform='android' AND iade IS NULL AND kullanici_id IS NOT NULL LIMIT 1"
  ).first();
  if(!acik)return {durum:"makbuz_yok",kaynak:"yerel",adet:0};
  return playIadeleri(e);
}

export async function playIadeleri(e) {
  if(!e.PLAY_PUBLISHER_JSON) return;
  const headers=await googleYetki(e.PLAY_PUBLISHER_JSON,"androidpublisher");
  return iadeleriDogrula(e.DB,headers,iade);
}
export async function appleBildirim(c) {
  const e=c.env;
  if(!iosAcik(e)) return new Response(null,{status:503});
  if(Number(c.istek.headers.get("content-length"))>65536) return new Response(null,{status:413});
  let t,test;
  try {
    // Bildirim ve içindeki JWS güvenilmez. Sadece daha önce kaydedilen işlem için Apple'a yeniden sor.
    const p=decodeJwt((await c.istek.json()).signedPayload);
    if(p.notificationType!=="REFUND" || p.data?.bundleId!==uygulama) return new Response(null,{status:204});
    t=decodeJwt(p.data.signedTransactionInfo).transactionId;
    test=p.data.environment==="Sandbox";
    if(typeof t!=="string" || !/^\d{5,32}$/.test(t)) throw Error();
  } catch {return new Response(null,{status:400});}
  const h=await ozet("ios",t);
  const eski=await e.DB.prepare("SELECT urun FROM mobil_makbuz WHERE ozet=? AND iade IS NULL").bind(h).first();
  if(eski){
    const p=await apple(e,t,test);
    if(!p?.iade || p.urun!==eski.urun) return new Response(null,{status:503});
    await iade(e.DB,h);
  }
  return new Response(null,{status:204});
}

const eIlk=e=>e.MOBIL_ILK_BONUS==="1";
const aylik=uygulama+".premium.monthly";
export async function premium(c,id,v,bolum){
 const {sistem:s,islem:t}=v,e=c.env,db=e.DB;
 const hata=(hata,status=409)=>json(c,{hata},status);
 if(!c.ozellik.jeton||e.MOBIL_PREMIUM!=="1"||!etkin(e,s))return hata("Premium kapalı.",404);
 if(typeof t!=="string"||!/^[a-zA-Z0-9_.:-]{5,2048}$/.test(t)||v.urun!==aylik)return hata("Üyelik bilgisi geçersiz.");
 const hesap=await db.prepare("SELECT kod FROM mobil_alisveris WHERE kullanici_id=?").bind(id).first();
 if(!hesap)return hata("Önce cüzdanını yenile.");
 const test=(e.MAGAZA_TEST_KODLARI||"").split(",").includes(hesap.kod);
 let p;
 try{
   if(s==="android"){
    const headers=await googleYetki(e.PLAY_PUBLISHER_JSON,"androidpublisher");
    const r=await iste(google+"subscriptionsv2/tokens/"+encodeURIComponent(t),{headers});
    const line=r.lineItems?.find(x=>x.productId===aylik);
    if(!line||!["SUBSCRIPTION_STATE_ACTIVE","SUBSCRIPTION_STATE_IN_GRACE_PERIOD","SUBSCRIPTION_STATE_CANCELED"].includes(r.subscriptionState))return hata("Aktif abonelik bulunamadı.");
    p={test:!!r.testPurchase,urun:line.productId,kod:r.externalAccountIdentifiers?.obfuscatedExternalAccountId,
       bitis:Date.parse(line.expiryTime),ana:t};
   }else p=await apple(e,t,test,true);
 }catch{return hata("Üyelik doğrulanamadı. Yeniden dene.",503)}
 const now=Date.now();
 if(!p||p.urun!==aylik||!p.ana||p.kod!==hesap.kod||p.test!==test||p.iade||!Number.isSafeInteger(p.bitis)||p.bitis<=now)
   return hata("Bu hesapta geçerli Premium üyeliği bulunamadı.");
 const h=await ozet(s,p.ana);
 const r=await db.prepare(`INSERT INTO mobil_premium VALUES(?,?,?,?,?) ON CONFLICT(ozet)
    DO UPDATE SET bitis=MAX(bitis,excluded.bitis),kontrol=excluded.kontrol WHERE okur=excluded.okur`).bind(h,id,s,p.bitis,now).run();
 if(!r.meta.changes)return hata("Üyelik başka bir hesaba bağlı.");
 if(bolum){
   const [,opened]=await db.batch([
    db.prepare(`INSERT OR IGNORE INTO mobil_gunluk SELECT ?1,?2,?3,?4 WHERE NOT EXISTS
       (SELECT 1 FROM kilitler WHERE kullanici_id=?1 AND bolum_id=?3)`).bind(id,trGunAnahtari(now),bolum,now),
    db.prepare("INSERT INTO kilitler SELECT ?,?,'abonelik',? WHERE changes()=1").bind(id,bolum,now)
   ]);
   if(!opened.meta.changes)return hata("Bugünkü hak kullanılmış veya bölüm zaten açık.");
 }
 return json(c,{tamam:true,bitis:p.bitis});
}
