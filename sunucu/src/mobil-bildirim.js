import { importPKCS8,SignJWT } from "jose";
import { googleYetki } from "./mobil-magaza.js";
const apns=/^ExpApns:([a-f0-9]{64,256})$/i;
let appleAuth;
async function appleGonder(env,is,title,body){
  if(!env.APNS_KEY || !env.APPLE_TEAM_ID) return "tekrar";
  if(!appleAuth||appleAuth.son<Date.now()){
    const key=await importPKCS8(env.APNS_KEY.replaceAll("\\n","\n"),"ES256");
    const jwt=await new SignJWT({}).setProtectedHeader({alg:"ES256",kid:env.APNS_KEY_ID}).setIssuer(env.APPLE_TEAM_ID).setIssuedAt().sign(key);
    appleAuth={jwt,son:Date.now()+2400000};
  }
  const token=is.adres.slice(8);
  const r=await fetch("https://api.push.apple.com/3/device/"+token,{method:"POST",redirect:"manual",signal:AbortSignal.timeout(8000),
    headers:{authorization:"bearer "+appleAuth.jwt,"apns-topic":"com.vertales.app","apns-push-type":"alert","apns-priority":"10","content-type":"application/json"},
    body:JSON.stringify({aps:{alert:{title,body},sound:"default"},seri:is.seri_id,bolum:is.bolum,duyuru:is.duyuru})});
  if(r.ok)return "tamam";
  if(r.status===403)appleAuth=null;
  const data=await r.json().catch(()=>null);
  return r.status===410 || data?.reason==="BadDeviceToken"?"sil":"tekrar";
}
const fcm = /^ExpFcm:([\w:-]{60,600})$/;
export const expoAdresi = adres => typeof adres === "string" && (apns.test(adres)||fcm.test(adres)||/^Expo(?:nent)?PushToken\[[\w-]{10,160}\]$/.test(adres));

let auth;
async function androidGonder(env,is,title,message){
  if(!env.FCM_SENDER_JSON) return "tekrar";
  if(!auth || auth.bitis<Date.now()){
    const h=await googleYetki(env.FCM_SENDER_JSON,"firebase.messaging");
    auth={h,bitis:Date.now()+45*60000};
  }
  const token=is.adres.slice(7);
  const payload={message:{token,notification:{title,body:message},android:{priority:"HIGH",ttl:"86400s",notification:{channel_id:"bolumler"}},
    data:{title,message,channelId:"bolumler",sound:"default",body:JSON.stringify({seri:is.seri_id,bolum:is.bolum,duyuru:is.duyuru})}}};
  const r=await fetch("https://fcm.googleapis.com/v1/projects/vertales-login/messages:send",{
    method:"POST",headers:{...auth.h,"content-type":"application/json"},body:JSON.stringify(payload),
    signal:AbortSignal.timeout(8000),redirect:"manual"
  });
  if(r.ok) return "tamam";
  if(r.status===401) auth=null;
  const hata=await r.json().catch(()=>null);
  return hata?.error?.details?.some(x=>x.errorCode==="UNREGISTERED")?"sil":"tekrar";
}

async function expo(env, yol, veri) {
  const headers = { "content-type": "application/json", accept: "application/json" };
  if (env.EXPO_ACCESS_TOKEN) headers.authorization = "Bearer " + env.EXPO_ACCESS_TOKEN;
  const yanit = await fetch("https://exp.host/--/api/v2/push/" + yol, {
    method: "POST", headers, body: JSON.stringify(veri), signal: AbortSignal.timeout(8000), redirect:"manual"
  });
  if (!yanit.ok) throw new Error("Expo " + yanit.status);
  return (await yanit.json()).data;
}

export async function expoGonder(env, is, title, body) {
  if (apns.test(is.adres)) return appleGonder(env,is,title,body);
  if (fcm.test(is.adres)) return androidGonder(env,is,title,body);
  const veri = await expo(env, "send", [{
    to: is.adres, title, body, ttl: 86400, sound: "default", channelId: "bolumler",
    data: { seri: is.seri_id, bolum: is.bolum, duyuru:is.duyuru }
  }]);
  const sonuc = veri?.[0];
  if (sonuc?.details?.error === "DeviceNotRegistered") return "sil";
  if (sonuc?.status !== "ok" || !sonuc.id) return "tekrar";
  await env.DB.prepare("UPDATE okur_iletileri SET expo_bilet=?, kontrol=? WHERE kanal=? AND bolum_id=? AND tur=?")
    .bind(sonuc.id, Date.now() + 900000, is.kanal, is.bolum, is.evre).run();
  return "tamam";
}

export async function expoKontrol(env, simdi) {
  const db = env.DB;
  const { results } = await db.prepare(`SELECT i.kanal, i.expo_bilet, i.kontrol, k.baslangic FROM okur_iletileri i
    JOIN okur_kanallari k ON k.id=i.kanal WHERE i.expo_bilet IS NOT NULL AND kontrol<=? ORDER BY kontrol LIMIT 30`).bind(simdi).all();
  if (!results.length) return;
  const durum = await expo(env,"getReceipts",{ ids: results.map(r => r.expo_bilet) });
  const islemler = [];
  for (const r of results) {
    const sonuc = durum?.[r.expo_bilet];
    if (sonuc?.details?.error === "DeviceNotRegistered" && r.baslangic < r.kontrol - 900000) {
      islemler.push(db.prepare("DELETE FROM okur_kanallari WHERE id=? AND baslangic=?").bind(r.kanal, r.baslangic));
    } else if (sonuc || simdi - r.kontrol > 86400000) {
      islemler.push(db.prepare("UPDATE okur_iletileri SET expo_bilet=NULL,kontrol=NULL WHERE expo_bilet=?").bind(r.expo_bilet));
    }
  }
  if (islemler.length) await db.batch(islemler);
}
