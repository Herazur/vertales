import {SignJWT,importPKCS8} from 'jose';
const fixed={redirect:'manual'};
async function apple(e,sandbox){
 if(!e.APP_STORE_KEY)return "missing";
 const key=await importPKCS8(e.APP_STORE_KEY.replaceAll("\\n","\n"),"ES256");
 const jwt=await new SignJWT({bid:"com.vertales.app"}).setProtectedHeader({alg:"ES256",kid:e.APP_STORE_KEY_ID,typ:"JWT"})
    .setIssuer(e.APP_STORE_ISSUER).setAudience("appstoreconnect-v1").setIssuedAt().setExpirationTime("5m").sign(key);
 const u="https://"+(sandbox?"api.storekit-sandbox":"api.storekit")+".apple.com/inApps/v1/notifications/test";
 const h={...fixed,headers:{authorization:"Bearer "+jwt}};
 const r=await fetch(u,{...h,method:'POST',signal:AbortSignal.timeout(9000)});
 const d=await r.json().catch(()=>null);
 if(!r.ok||!d?.testNotificationToken)return [r.status,Number(d?.errorCode)||null];
 await new Promise(res=>setTimeout(res,2200));
 const q=await fetch(u+"/"+encodeURIComponent(d.testNotificationToken),{...h,signal:AbortSignal.timeout(9000)});
 const b=await q.json().catch(()=>null);
 return [r.status,q.status,b?.sendAttempts?.map(x=>x.sendAttemptResult?.match(/^[A-Z_]+$/)?.[0])];
}
// Test yalnızca D1'de açıkça sıraya alındığında bir kez çalışır.
export async function storekitTest(env){
 const db=env.DB,now=Date.now();
 const r=await db.prepare("UPDATE web_gorev SET sonuc='çalışıyor',zaman=?1 WHERE ad='StoreKit' AND sonuc='bekliyor' AND zaman>?1-1800000").bind(now).run();
 if(!r.meta.changes)return;
 const [sandbox,canli]=await Promise.all([true,false].map(x=>apple(env,x).catch(()=>['hata'])));
 await db.prepare("UPDATE web_gorev SET sonuc=?,zaman=? WHERE ad='StoreKit' AND zaman=?").bind(JSON.stringify({sandbox,canli}),Date.now(),now).run();
}
