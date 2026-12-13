import { createRemoteJWKSet, importPKCS8, jwtVerify, SignJWT, EncryptJWT, jwtDecrypt } from "jose";
import { denemeAsildi, denemeKaydet, sha256Hex, sifreOzeti } from "./oturum.js";

const apple = "https://appleid.apple.com";
const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const appleKeys = createRemoteJWKSet(new URL(apple + "/auth/keys"));
export const uygulama = "com.vertales.app";
const ip = c => c.istek.headers.get("cf-connecting-ip") || "yerel";
export const appleHazir = env => !!(env.APPLE_TEAM_ID && env.APPLE_LOGIN_KEY_ID && env.APPLE_LOGIN_KEY && env.APPLE_TOKEN_KEY);
export const kasa = env => crypto.subtle.digest("SHA-256", new TextEncoder().encode(env.APPLE_TOKEN_KEY)).then(x => new Uint8Array(x));

export async function appleIslem(env, yol, parametre, client=uygulama) {
  const anahtar = await importPKCS8(env.APPLE_LOGIN_KEY.replaceAll("\\n","\n"), "ES256");
  const client_secret = await new SignJWT({}).setProtectedHeader({alg:"ES256",kid:env.APPLE_LOGIN_KEY_ID})
    .setSubject(client).setIssuer(env.APPLE_TEAM_ID).setAudience(apple).setIssuedAt().setExpirationTime("5m").sign(anahtar);
  const r = await fetch(apple + "/auth/" + yol, {method:"POST",redirect:"manual",signal:AbortSignal.timeout(7000),
    body:new URLSearchParams({client_id:client,client_secret,...parametre})});
  if (!r.ok) throw Error("Apple bağlantısı kurulamadı");
  return yol === "token" ? r.json() : true;
}
export async function appleIptal(env,id) {
  const kayit = await env.DB.prepare("SELECT apple_yetki FROM kullanicilar WHERE id=?").bind(id).first();
  if (!kayit?.apple_yetki) return true;
  try {
    if (!appleHazir(env)) return false;
    const {payload} = await jwtDecrypt(kayit.apple_yetki, await kasa(env));
    return await appleIslem(env,"revoke",{token:payload.token,token_type_hint:"refresh_token"},payload.client||uygulama);
  } catch {return false;}
}
// Eski uygulamalarda önbellekteki kimliği yeniden kullanma.
const yeniOnay=()=>({durum:409,hata:"Google doğrulamasının süresi doldu. Google ile yeniden giriş yap."});

// Native SDK'nın tek kullanımlık kodunu sunucuda değiştir.
// Google erişim ve yenileme belirteçlerini kaydetme veya istemciye iletme.
async function googleKod(env,code) {
  if(!env.GOOGLE_CLIENT_SECRET || typeof code!=="string" || !/^[!-~]{8,2048}$/.test(code)) return null;
  const r=await fetch("https://oauth2.googleapis.com/token", {
    method:"POST",redirect:"manual",signal:AbortSignal.timeout(8000),
    body:new URLSearchParams({code,client_id:env.GOOGLE_CLIENT_ID,
      client_secret:env.GOOGLE_CLIENT_SECRET,redirect_uri:"",grant_type:"authorization_code"})
  });
  if(!r.ok) return null;
  return (await r.json()).id_token;
}
async function kimligiKullan(env,k) {
  if(!k.google)return true;
  const r=await env.DB.prepare("INSERT OR IGNORE INTO mobil_kimlikler VALUES (?,?)")
    .bind(k.google.ozet,k.google.bitis).run();
  return r.meta.changes===1;
}
async function kimlik(c,v) {
  const {env} = c;
  let p, yetki=null, google=null;
  if (v.tur==="apple" && appleHazir(env) && typeof v.kod==="string" && v.kod.length<=2048 && /^[\w-]{32,64}$/.test(v.nonce)) {
    const sonuc=await appleIslem(env,"token",{code:v.kod,grant_type:"authorization_code"});
    const {payload}=await jwtVerify(sonuc.id_token,appleKeys,{issuer:apple,audience:uygulama,algorithms:["RS256"],requiredClaims:["exp","iat"]});
    if(payload.nonce!==v.nonce || !sonuc.refresh_token) return null;
    p=payload;
    yetki=await new EncryptJWT({token:sonuc.refresh_token}).setProtectedHeader({alg:"dir",enc:"A256GCM"}).encrypt(await kasa(env));
  } else if(v.tur==="google" && env.GOOGLE_CLIENT_ID ) {
    const idToken=v.serverAuthCode===undefined ? v.idToken : await googleKod(env,v.serverAuthCode);
    if(typeof idToken!=="string" || !idToken || idToken.length>8192)return null;
    const {payload}=await jwtVerify(idToken,googleKeys,{issuer:["https://accounts.google.com","accounts.google.com"],
      audience:env.GOOGLE_CLIENT_ID,algorithms:["RS256"],requiredClaims:["exp","iat"]});
    p=payload;
    const simdi=Date.now()/1000;
    if(!Number.isInteger(p.iat) || p.iat>simdi+60 || p.iat>=p.exp)return null;
    if(p.iat<simdi-600)return {yenile:true};
    google={ozet:await sha256Hex(idToken),bitis:p.exp*1000};
  }
  if(!p || !p.sub || typeof p.sub!=="string" || p.sub.length>255) return null;
  const eposta=[true,"true"].includes(p.email_verified) && typeof p.email==="string" ? p.email.trim().toLowerCase() : "";
  return {sub:p.sub,eposta,yetki,google};
}

export async function mobilKayit(c,v,hesapOlustur) {
  const db=c.env.DB;
  const kimlikli=v.tur==="apple" || v.tur==="google";
  const ad=String(v.ad||"").trim().replace(/\s+/g," ");
  let eposta=String(v.eposta||"").trim().toLowerCase(), k;
  if (kimlikli) {
    const sinir="mobil-kimlik:"+ip(c);
    if(await denemeAsildi(c.env,sinir)) return {hata:"Biraz bekleyip yeniden dene."};
    try {k=await kimlik(c,v);} catch(err) {
      if(v.tur==="google" && err?.code==="ERR_JWT_EXPIRED")return yeniOnay();
      k=null;
    }
    if(k?.yenile)return yeniOnay();
    if(!k) {
      await denemeKaydet(c.env,sinir);
      return {hata:"Kimliğin doğrulanamadı. Yeniden giriş yap."};
    }
    const kolon=v.tur==="apple"?"apple_sub":"google_sub";
    const kayit=await db.prepare("SELECT id FROM kullanicilar WHERE "+kolon+"=?").bind(k.sub).first();
    if(kayit){
      if(!await kimligiKullan(c.env,k))return yeniOnay();
      if(k.yetki) await db.prepare("UPDATE kullanicilar SET apple_yetki=? WHERE id=?").bind(k.yetki,kayit.id).run();
      return kayit;
    }
    eposta=k.eposta;
    if (await db.prepare("SELECT 1 FROM kullanicilar WHERE eposta=?").bind(eposta).first())
      return {hata:"Bu adres zaten kayıtlı. Önce mevcut giriş yöntemini kullan."};
  } else if(c.env.TURNSTILE_SECRET) return {hata:"Kaydı tarayıcıdan tamamla."};
  if(v.onay!==true) return {hata:"İlk kayıt için kullanım koşullarını onayla."};
  if(!/^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(eposta) || eposta.length>120 || eposta===c.env.YONETICI_EPOSTA?.trim().toLowerCase())
    return {hata:"Bu e-posta adresiyle kayıt yapılamıyor."};
  if(!kimlikli && (ad.length<2 || ad.length>40 || typeof v.sifre!=="string" || v.sifre.length<8 || v.sifre.length>200))
    return {hata:"Ad 2–40, şifre 8–200 karakter olmalı."};
  if(await denemeAsildi(c.env,"kayit:"+ip(c))) return {hata:"Kayıt sınırına ulaştın. Biraz bekle."};
  if(k && !await kimligiKullan(c.env,k))return yeniOnay();
  const hesap=await hesapOlustur({...c,ekBasliklar:[],cerezler:{}},{eposta,ad:kimlikli?"Okur":ad,
    sifre:kimlikli?"":await sifreOzeti(v.sifre),rol:"okur",sub:v.tur==="google"?k.sub:null,
    appleSub:v.tur==="apple"?k.sub:null,appleYetki:k?.yetki||null});
  return hesap||{hata:"Hesap oluşturulamadı. Daha önce kaydolduysan giriş yap."};
}

export async function silmeKimligi(c,v) {
  const k=await kimlik(c,v).catch(()=>null);
  if(!k || k.yenile || !await kimligiKullan(c.env,k)) return false;
  const kolon=v.tur==="apple"?"apple_sub":"google_sub";
  return !!await c.env.DB.prepare("SELECT 1 FROM kullanicilar WHERE id=? AND "+kolon+"=?").bind(c.kullanici.id,k.sub).first();
}
