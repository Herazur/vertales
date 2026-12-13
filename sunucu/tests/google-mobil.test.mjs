import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPair, exportJWK, SignJWT } from "jose";
import {ortamiKur} from "./ortam.mjs";
import {silmeKimligi} from "../src/mobil-kimlik.js";

test("Google · gerçek RS256 imzası, kayıt izni, tekrar, eski kimlik ve sahte imzayı reddetme",async t=>{
 const {env,req,sqlite}=await ortamiKur(t);
 const {privateKey,publicKey}=await generateKeyPair("RS256");
 const {privateKey:other}=await generateKeyPair("RS256");
 const jwk={...await exportJWK(publicKey),alg:"RS256",kid:"google-test",use:"sig"};
 env.GOOGLE_CLIENT_ID="web.google.example";
 env.GOOGLE_CLIENT_SECRET="test-secret";
 const codes=new Map();
 t.mock.method(globalThis,"fetch",async (url,options)=>{
   if(String(url)==="https://oauth2.googleapis.com/token"){
     assert.equal(options.method,"POST");
     assert.equal(options.redirect,"manual");
     const body=options.body,code=body.get("code");
     assert.equal(body.get("client_id"),env.GOOGLE_CLIENT_ID);
     assert.equal(body.get("client_secret"),env.GOOGLE_CLIENT_SECRET);
     assert.equal(body.get("redirect_uri"),"");
     const id_token=codes.get(code);
     codes.delete(code);
     return id_token?Response.json({id_token,access_token:"private-access",refresh_token:"private-refresh"}):Response.json({error:"invalid_grant"},{status:400});
   }
   assert.equal(String(url),"https://www.googleapis.com/oauth2/v3/certs");
   assert.equal(options.redirect,"manual");
   return Response.json({keys:[jwk]});
 });
 const sign=(age=1,key=privateKey,aud=env.GOOGLE_CLIENT_ID)=>new SignJWT({
  email:"brandnew@example.test",email_verified:true
 }).setProtectedHeader({kid:jwk.kid,alg:"RS256"}).setSubject("mobile-google-user")
 .setAudience(aud).setIssuer("https://accounts.google.com")
 .setIssuedAt(Math.floor(Date.now()/1000)-age).setJti(crypto.randomUUID()).setExpirationTime("1h").sign(key);
 const login=(idToken,onay=false)=>req("/api/mobil/v1/kimlik",{method:"POST",
   headers:{"content-type":"application/json"},body:JSON.stringify({tur:"google",idToken,onay})});
 const token=await sign();
 assert.equal((await login(token)).status,400);
 const count=()=>sqlite.prepare("SELECT count(*) n FROM mobil_kimlikler").get().n;
 assert.equal(count(),0);
 const first=await login(token,true);
 assert.equal(first.status,200);const {id}=await first.json();
 assert.ok(id);assert.equal(count(),1);
 const tekrar=await login(token);
 assert.equal(tekrar.status,409);assert.match((await tekrar.json()).hata,/Google ile yeniden/);
 assert.equal(await silmeKimligi({env,kullanici:{id}},{tur:"google",idToken:token}),false);
 assert.equal((await login(await sign(900))).status,409);
 assert.equal((await login(await sign(1,other))).status,400);
 assert.equal((await login(await sign(1,privateKey,"other"))).status,400);
 assert.equal((await login(await sign(-900))).status,400);
 assert.equal(count(),1);
 const fresh=await sign();
 const iki=await Promise.all([login(fresh),login(fresh)]);
 assert.deepEqual(iki.map(r=>r.status).sort(),[200,409]);
 assert.equal(count(),2);
 const native=(serverAuthCode,idToken)=>req("/api/mobil/v1/kimlik",{method:"POST",
   headers:{"content-type":"application/json"},body:JSON.stringify({tur:"google",serverAuthCode,idToken})});
 for(const code of ["4/first-code","4/next-code"]){
   codes.set(code,await sign());
   const response=await native(code);
   assert.equal(response.status,200);
   const session=await response.json();
   assert.equal(session.id,id);
   assert.doesNotMatch(JSON.stringify(session),/private-|id_token|refresh_token/);
 }
 assert.equal((await native("4/first-code",await sign())).status,400);
 codes.set("4/bad-code",await sign(1,other));
 assert.equal((await native("4/bad-code")).status,400);
 assert.equal(count(),4);
});