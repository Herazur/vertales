import { createRemoteJWKSet, jwtVerify, EncryptJWT, jwtDecrypt } from 'jose';
import { appleHazir, appleIslem, kasa } from './mobil-kimlik.js';
import { sha256Hex, sifreDogrula, denemeKaydet, webOturum, rastgeleJeton, oturumAc, oturumCerezi, denemeAsildi } from './oturum.js';
import { yonlendir, bildir, guvenliDevam, ayniKaynak, formOku } from './cekirdek.js';
import { hesapOlustur } from './sayfalar/hesap.js';
import { sayfa } from './sayfalar/kabuk.js';
import { html } from './html.js';
const apple='https://appleid.apple.com', redirect_uri='https://vertales.com/giris/apple/donus';
const jwks=createRemoteJWKSet(new URL(apple+'/auth/keys'));
const ready=c=>appleHazir(c.env)&&c.env.APPLE_WEB_ID==='com.vertales.web'&&c.url.origin==='https://vertales.com';
export const appleButton=(c,devam)=>ready(c)?html`<a class="btn btn-tam vt-apple" href="/giris/apple?devam=${encodeURIComponent(devam)}">Apple ile giriş yap</a>`:'';
const cookie=(c,s)=>c.ekBasliklar.push(['set-cookie','__Host-vt_apple='+s+'; Path=/; Secure; HttpOnly; SameSite=None; Max-Age='+(s?600:0)]);
export const appleBagla=c=>ready(c)&&c.kullanici?.rol==='okur'?html`<details><summary>Apple hesabını bağla</summary><form action="/giris/apple?bagla=1" method="post" class="form"><p>Apple ile giriş için önce mevcut Vertales şifreni doğrula.</p><label>Şifren <input type="password" autocomplete="current-password" required name="sifre" maxlength="200"></label><button class="btn btn-ikinci">Apple hesabını bağla</button></form></details>`:'';
export async function appleWeb(c){
 if(!ready(c))return new Response(null,{status:404});
 const bagla=c.sorgu.get('bagla')==='1';
 let hedef;
 if(bagla){
  if(!c.kullanici||c.kullanici.rol!=='okur'||c.istek.method!=='POST'||!ayniKaynak(c))return yonlendir(c,'/hesap');
  const id=c.kullanici.id,key='apple-bagla:'+id;
  const pw=String((await formOku(c)).get('sifre')||'');
  const k=await c.env.DB.prepare('SELECT sifre FROM kullanicilar WHERE id=? AND apple_sub IS NULL').bind(id).first();
  if(!k?.sifre||!pw||pw.length>200||await denemeAsildi(c.env,key)||!await sifreDogrula(pw,k.sifre)){
   await denemeKaydet(c.env,key);bildir(c,'Şifre doğrulanamadı. Daha sonra tekrar dene.');return yonlendir(c,'/hesap');
  }
  hedef={id,oturum:await sha256Hex(webOturum(c.cerezler))};
 }else if(c.kullanici)return yonlendir(c,'/hesap');
 const devam=guvenliDevam(c.sorgu.get('devam')||'/kitaplik');
 if(c.istek.method==='GET')return sayfa(c,{baslik:'Apple ile giriş',robots:'noindex',govde:html`<div class="kap vt-narrow"><div class="panel"><h1>Apple ile devam et</h1><p>İlk kez giriş yapıyorsan onayından sonra yeni bir okur hesabı açılır.</p><form method="post"><label class="onay"><input type="checkbox" name="onay" required><span><a class="vurgu" href="/sayfa/kosullar">Kullanım koşullarını</a> kabul ediyorum. <a href="/sayfa/kvkk" class="vurgu">Aydınlatma metnini</a> okudum.</span></label><button class="btn vt-apple btn-tam">Apple ile devam et</button></form></div></div>`});
 if(!bagla&&(!ayniKaynak(c)||!(await formOku(c)).has('onay')))return yonlendir(c,'/giris');
 const nonce=rastgeleJeton(),state=rastgeleJeton();
 cookie(c,await new EncryptJWT({nonce,state,devam,hedef}).setProtectedHeader({alg:'dir',enc:'A256GCM'}).setAudience('apple-web').setExpirationTime('10m').encrypt(await kasa(c.env)));
 return yonlendir(c,apple+'/auth/authorize?'+new URLSearchParams({client_id:c.env.APPLE_WEB_ID,redirect_uri,response_type:'code',response_mode:'form_post',scope:'email',nonce,state}));
}
export async function tazeApple(c){
 try{
  const {payload}=await jwtDecrypt(c.cerezler['__Host-vt_fresh'],await kasa(c.env),{audience:'apple-password'});
  return payload.oturum===await sha256Hex(c.cerezler.vt_oturum||'')&&payload.id===c.kullanici.id;
 }catch{return false}
}
export async function appleDonus(c){
 const back=msg=>{bildir(c,msg);return yonlendir(c,'/giris')};
 cookie(c,'');
 if(!ready(c)||!c.cerezler['__Host-vt_apple'])return back('Apple girişini yeniden başlat.');
 try{
  const key=await kasa(c.env),f=await formOku(c),client=c.env.APPLE_WEB_ID;
  const {payload:x}=await jwtDecrypt(c.cerezler['__Host-vt_apple'],key,{audience:'apple-web'});
  const code=f.get('code');
  if(x.state!==f.get('state')||typeof code!=='string'||!code||code.length>2048)throw Error();
  const data=await appleIslem(c.env,'token',{code,grant_type:'authorization_code',redirect_uri},client);
  const {payload:p}=await jwtVerify(data.id_token,jwks,{issuer:apple,audience:client,algorithms:['RS256'],requiredClaims:['exp','iat','sub'],maxTokenAge:600});
  if(!p.sub||!data.refresh_token||x.nonce!==p.nonce)throw Error();
  const appleYetki=await new EncryptJWT({token:data.refresh_token,client}).setProtectedHeader({alg:'dir',enc:'A256GCM'}).encrypt(key);
  const db=c.env.DB;
  if(x.hedef){
   const r=await db.prepare(`UPDATE kullanicilar SET apple_sub=?1,apple_yetki=?2 WHERE id=?3 AND rol='okur' AND apple_sub IS NULL AND EXISTS(SELECT 1 FROM oturumlar WHERE kullanici_id=?3 AND kimlik=?4 AND bitis>?5) AND NOT EXISTS(SELECT 1 FROM kullanicilar WHERE apple_sub=?1)`).bind(p.sub,appleYetki,x.hedef.id,x.hedef.oturum,Date.now()).run();
   bildir(c,r.meta.changes?'Apple hesabın bağlandı.':'Apple hesabı bağlanamadı. Mevcut hesaplar korunuyor.');
   return yonlendir(c,'/hesap');
  }
  let k=await db.prepare('SELECT id FROM kullanicilar WHERE apple_sub=?').bind(p.sub).first();
  if(!k){
    const eposta=String(p.email||'').trim().toLowerCase();
    if(![true,'true'].includes(p.email_verified)||!/^[^\s@]+@[^\s@]+$/.test(eposta)||eposta.length>120||eposta===c.env.YONETICI_EPOSTA?.toLowerCase()||await denemeAsildi(c.env,'kayit:'+(c.istek.headers.get('cf-connecting-ip')||'yerel')))throw Error();
    k=await hesapOlustur(c,{eposta,ad:'Okur',rol:'okur',appleSub:p.sub,appleYetki});
    if(!k)return back('Bu adres zaten kayıtlı. Mevcut giriş yöntemini kullan.');
  }else await db.prepare('UPDATE kullanicilar SET apple_yetki=? WHERE id=?').bind(appleYetki,k.id).run();
  const oturum=await oturumAc(c.env,k.id);
  c.ekBasliklar.push(['set-cookie',oturumCerezi(oturum,true)]);
  const fresh=await new EncryptJWT({oturum:await sha256Hex(oturum),id:k.id}).setProtectedHeader({alg:'dir',enc:'A256GCM'}).setAudience('apple-password').setExpirationTime('10m').encrypt(key);
  c.ekBasliklar.push(['set-cookie','__Host-vt_fresh='+fresh+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=600']);
  return yonlendir(c,guvenliDevam(x.devam));
 }catch{return back('Apple ile giriş tamamlanamadı. Yeniden dene.')}
}