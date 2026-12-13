import test from "node:test";
import assert from "node:assert/strict";
import {ortamiKur} from "./ortam.mjs";
import {epostaGonder} from "../src/eposta.js";

test("Resend · kapalı başlar, yalnız şifre postası gönderir, yönlendirme ve kota hatasında kodu iptal eder",async t=>{
 const {env,req,sqlite}=await ortamiKur(t);
 const site="https://vertales.com";
 const durum=async()=>(await (await req("/api/mobil/v1/durum",{},site)).json()).ozellik.eposta;
 const sifre=()=>req("/api/mobil/v1/sifre-talebi",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({eposta:"okur@example.test"})},site);
 env.EPOSTA_ALICI_OZET="sadece-test";
 env.RESEND_SIFRE_ANAHTARI="test-only";
 assert.equal(await durum(),false);
 env.RESEND_SIFRE_AKTIF="1";
 assert.equal(await durum(),true);
 let status=200;
 const cagrilar=[];
 t.mock.method(globalThis,"fetch",async (url,opts)=>{
  cagrilar.push([url,opts]);
  return Response.json(status===200?{id:"ok"}:{},{status});
 });
 const active=()=>sqlite.prepare("SELECT count(*) n FROM sifre_sifirlama").get().n;
 assert.equal((await sifre()).status,200);
 assert.equal(active(),1);
 const [url,opts]=cagrilar[0],b=JSON.parse(opts.body);
 assert.equal(url,"https://api.resend.com/emails");
 assert.equal(opts.redirect,"manual");
 assert.equal(opts.headers.authorization,"Bearer test-only");
 assert.match(opts.headers["idempotency-key"],/^sifre\/[0-9a-f]{64}$/);
 assert.equal(b.from,"Vertales <sifre@hesap.vertales.com>");
 assert.deepEqual(b.to,["okur@example.test"]);
 assert.equal(b.reply_to,"iletisim@vertales.com");
 assert.match(b.text,/https:\/\/vertales\.com\/sifre-yenile\?t=/);
 for(status of [307,429,500]){assert.equal((await sifre()).status,200);assert.equal(active(),1);}
 assert.equal(await epostaGonder(env,{kime:"nobody@example.test",konu:"Okur bildirimi"}),false);
 assert.equal(cagrilar.length,4);
});