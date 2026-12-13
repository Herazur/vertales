import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { ortamiKur } from "./ortam.mjs";
import { discordOkurlariEsitle } from "../src/discord-okur-rolleri.js";
import { discordRolleriniEsitle } from "../src/discord-roller.js";
import { okurRolleri } from "../src/discord-okur.js";
import { GUN_MS, trGunAnahtari } from "../src/yardimci.js";

const sunucu = "1000000000000000001", kanal = "1000000000000000002", uye = "1000000000000000003";
const seri = "1000000000000000004", baska = "1000000000000000005";
const baslangic = Date.parse("2026-12-18T10:00:00Z"); // Cuma
const yol = "/discord/okur";
async function kur(t) {
  let zaman = baslangic;
  t.mock.method(Date,"now",()=>zaman);
  const x = await ortamiKur(t);
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  Object.assign(x.env, { DISCORD_SUNUCU_ID:sunucu, DISCORD_ROL_KANALI_ID:kanal,
    DISCORD_BOT_TOKEN:"test", DISCORD_PUBLIC_KEY:publicKey.export({ type:"spki",format:"der" }).subarray(-32).toString("hex") });
  const cookie = await x.cerez(1), baskaCookie = await x.cerez(3);
  const istek = async (custom_id="vertales:okur",ek={}) => {
    const body = JSON.stringify({ type:3, guild_id:sunucu, channel_id:kanal, data:{custom_id},
      member:{user:{id:uye, username:"ornek_okur"}}, ...ek });
    const ts = String(Math.floor(zaman/1000));
    const imza = sign(null,Buffer.from(ts+body),privateKey).toString("hex");
    return (await (await x.req("/discord/etkilesim",{method:"POST",body,headers:{
      "x-signature-timestamp":ts, "x-signature-ed25519":imza
    }})).json()).data;
  };
  const kodAl = async () => {
    const r = await istek();
    assert.equal(r.flags,64);
    const url = new URL(r.components[0].components[0].url);
    assert.equal(url.origin+url.pathname,"https://vertales.com/discord/bagla");
    assert.match(url.hash,/^#[A-Za-z0-9_-]{16}$/);
    return url.hash.slice(1);
  };
  const sayfa = async (k=cookie) => (await (await x.get("/oduller",k)).text()).split('id="discord">')[1].split("</section>")[0];
  const onayAl = async () => (await sayfa()).match(/name="onay" value="([\w-]{43})"/)?.[1];
  const bagla = async () => {
    const kod = await kodAl();
    await x.post(yol,{islem:"kontrol",kod},cookie);
    const onay = await onayAl();
    assert.ok(onay);
    await x.post(yol,{islem:"onayla",onay},cookie);
    assert.match(await sayfa(),/Discord bağlı/);
  };
  return {...x,cookie,baskaCookie,istek,kodAl,bagla,sayfa,onayAl,ilerlet:ms=>{zaman+=ms}};
}

function taklit(t) {
  const roller=[{id:seri,name:"Takip",permissions:"0"}], mevcut=new Set([seri]), istekler=[];
  const durum={};
  t.mock.method(globalThis,"fetch",async (url,opt)=>{
    const p=new URL(url).pathname.slice("/api/v10".length);
    const veri=opt.body?JSON.parse(opt.body):null;
    istekler.push({p,method:opt.method,veri});
    if(p==="/guilds/"+sunucu+"/roles"){
      if(opt.method==="GET")return Response.json(roller);
      assert.equal(veri.permissions,"0");
      assert.equal(veri.mentionable,false);
      const r={...veri,id:"200000000000000000"+roller.length,managed:false};roller.push(r);
      return Response.json(r);
    }
    if(p==="/channels/"+kanal+"/messages")return Response.json({id:"3000000000000000001"});
    if(p==="/guilds/"+sunucu+"/members/"+uye){
      if(durum.yok)return Response.json({code:10007},{status:404});
      return Response.json({user:{id:uye},roles:[...mevcut]});
    }
    assert.ok(p.startsWith("/guilds/"+sunucu+"/members/"+uye+"/roles/"));
    const id=p.split("/").at(-1);
    assert.notEqual(id,seri);
    if(durum.hata)return Response.json({code:50013},{status:403});
    if(opt.method==="PUT")mevcut.add(id);
    else if(opt.method==="DELETE")mevcut.delete(id);
    else assert.fail("Beklenmeyen rol işlemi");
    return new Response(null,{status:204});
  });
  return {roller,mevcut,istekler,durum,adlar:()=>roller.filter(r=>mevcut.has(r.id)).map(r=>r.name)};
}

test("İmzalı sunucu düğmesi, tek kullanımlık kod ve ikinci hesapta onay engeli", async t=>{
  const x=await kur(t);
  for(const ek of [{guild_id:baska},{channel_id:baska},{member:{user:{id:uye,bot:true}}}]){
    const r=await x.istek("vertales:okur",ek);
    assert.equal(r.flags,64);assert.ok(!r.components);
  }
  const kod=await x.kodAl();
  assert.notEqual(x.sqlite.prepare("SELECT ozet FROM discord_okur_kodlari").get().ozet,kod);
  assert.equal((await x.post(yol,{islem:"kontrol",kod},x.cookie,"https://example.com")).status,403);
  await x.post(yol,{islem:"kontrol",kod},x.cookie);
  const onay=await x.onayAl();
  assert.ok(onay);assert.match(await x.sayfa(),/@ornek_okur/);
  await x.post(yol,{islem:"kontrol",kod},x.baskaCookie);
  await x.post(yol,{islem:"onayla",onay},x.baskaCookie);
  assert.equal(x.sqlite.prepare("SELECT COUNT(*) n FROM discord_okur_baglari").get().n,0);
  await x.post(yol,{islem:"onayla",onay},x.cookie);
  assert.equal(x.sqlite.prepare("SELECT okur FROM discord_okur_baglari").get().okur,1);
  assert.equal(x.sqlite.prepare("SELECT COUNT(*) n FROM discord_okur_kodlari").get().n,0);
  const r=await x.istek();
  assert.equal(r.flags,64);
  const cik=r.components[0].components[1].custom_id;
  await x.istek(cik,{member:{user:{id:baska}}});
  assert.match(await x.sayfa(),/Discord bağlı/);
  await x.istek(cik);
  assert.equal(x.sqlite.prepare("SELECT okur FROM discord_okur_baglari").get().okur,null);
});

test("Discord bağlantısı oturum açılışından geçer, iptal edilebilir ve 10 dakikada sona erer",async t=>{
  const x=await kur(t);
  const kod=await x.kodAl();
  const r=await x.post(yol,{islem:"kontrol",kod},"");
  assert.equal(r.headers.get("location"),"/giris?devam=%2Foduller%23discord");
  const c=r.headers.get("set-cookie");
  assert.match(c,/HttpOnly/);assert.ok(!c.includes(kod));
  assert.match(await x.sayfa(x.cookie+"; "+c.split(";")[0]),/@ornek_okur/);
  await x.post(yol,{islem:"iptal",onay:await x.onayAl()},x.cookie);
  assert.ok(!await x.onayAl());
  const eski=await x.kodAl(),son=await x.kodAl();
  await x.post(yol,{islem:"kontrol",kod:eski},x.cookie);
  assert.ok(!await x.onayAl());
  await x.post(yol,{islem:"kontrol",kod:son},x.cookie);
  const onay=await x.onayAl();
  x.ilerlet(600001);
  await x.post(yol,{islem:"onayla",onay},x.cookie);
  assert.ok(!await x.onayAl());
  assert.equal(x.sqlite.prepare("SELECT COUNT(*) n FROM discord_okur_baglari").get().n,0);
});

test("Mevcut menü ve seri rolleri korunur, tek seviye rolü ve haftalık rol otomatik yenilenir",async t=>{
  const x=await kur(t);
  await x.bagla();
  const d=taklit(t);
  await discordRolleriniEsitle(x.env,{},[]);
  const dugmeler=d.istekler.find(r=>r.p.endsWith("/messages")).veri.components[0].components;
  assert.deepEqual(dugmeler.map(r=>r.custom_id),["vertales:roller:0","vertales:okur"]);
  const esitle=()=>discordOkurlariEsitle(x.env,Date.now());
  await esitle();
  assert.deepEqual(d.adlar(),["Takip","Vertales Okuru"]);
  assert.equal(d.roller.length,6);
  x.sqlite.exec(`INSERT INTO seriler(id,slug,ad,yazar,durum,gun,olusturma,guncelleme) VALUES(1,'seri','Seri','Ad','devam',1,0,0);
    INSERT INTO bolumler(id,seri_id,no,durum,yayin,sayfa_sayisi,olusturma) VALUES(1,1,1,'yayinda',1,1,1);`);
  const oku=n=>x.sqlite.prepare("INSERT INTO okuma_gunleri VALUES(1,?,1)").run(trGunAnahtari(Date.now()-n*GUN_MS));
  for(const n of [0,2,4])oku(n);
  await esitle();
  assert.deepEqual(d.adlar(),["Takip","Vertales Okuru","Haftanın Aktif Okuru"]);
  for(const n of [1,3])oku(n);
  await esitle();
  assert.deepEqual(d.adlar(),["Takip","Düzenli Okur","Haftanın Aktif Okuru"]);
  x.ilerlet(3*GUN_MS);await esitle();
  assert.ok(d.adlar().includes("Haftanın Aktif Okuru"));
  x.ilerlet(7*GUN_MS);await esitle();
  assert.deepEqual(d.adlar(),["Takip","Düzenli Okur"]);
  assert.equal(d.roller.length,6);
  await x.post(yol,{islem:"ayir",onay:await x.onayAl()},x.cookie);
  await esitle();
  assert.deepEqual(d.adlar(),["Takip"]);
  assert.equal(x.sqlite.prepare("SELECT COUNT(*) n FROM discord_okur_baglari").get().n,0);
  assert.deepEqual(x.cuzdan(),[]);
});

test("Discord izin hatasından sonra yeniden dener, hesap silinince yalnızca okur rollerini kaldırır",async t=>{
  const x=await kur(t);await x.bagla();
  const d=taklit(t);
  d.durum.hata=true;
  await discordOkurlariEsitle(x.env,Date.now());
  assert.match(await x.sayfa(),/yeniden deneyeceğiz/);
  d.durum.hata=false;x.ilerlet(300000);
  await discordOkurlariEsitle(x.env,Date.now());
  assert.deepEqual(d.adlar(),["Takip","Vertales Okuru"]);
  x.sqlite.exec("DELETE FROM kullanicilar WHERE id=1");
  await discordOkurlariEsitle(x.env,Date.now());
  assert.deepEqual(d.adlar(),["Takip"]);
  assert.equal(x.sqlite.prepare("SELECT COUNT(*) n FROM discord_okur_baglari").get().n,0);
});

test("Seviye eşikleri ve izinli role dönüştürülmüş bir rolün güvenli biçimde reddedilmesi",async t=>{
  for(const [seviye,ad] of [[1,"okur"],[2,"duzenli"],[4,"duzenli"],[5,"kitap"],[9,"kitap"],[10,"efsane"],[100,"efsane"]]){
    assert.equal(okurRolleri({seviye}).unvan.anahtar,ad);
  }
  const x=await kur(t),d=taklit(t);
  await discordOkurlariEsitle(x.env,Date.now());
  await x.bagla();d.roller[1].permissions="8";
  await assert.rejects(discordOkurlariEsitle(x.env,Date.now()),/yetkileri/);
  assert.deepEqual(d.adlar(),["Takip"]);
});
