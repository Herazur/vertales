import {deneme} from './deneme.js';
import {okurRolleriAcik} from './discord-okur.js';
import {ilerle,ortak,temizle,oturumlar,gecmisPanel} from './ortak.js';
import {html} from './html.js';
import {ik,kapakUrl} from './sayfalar/bilesenler.js';
import {okumaOzeti,devamBilgisi,merkezBasligi,devamKarti,gunlukKart,takvim,hedefKarti} from './sayfalar/okur-merkezi.js';
import {sayfa} from './sayfalar/kabuk.js';
import {ayniKaynak,json,jsonOku,yonlendir} from './cekirdek.js';
import {trGunAnahtari} from './yardimci.js';
import {gunlukAc} from './premium.js';
import {kodKullan,topluAc,indirim} from './mobil-kampanya.js';
import {topluluk} from './mobil-topluluk.js';
import {profil} from './mobil-profil.js';

const all=async(db,sql,...args)=>(await db.prepare(sql).bind(...args).all()).results;
const uygun="s.durum IN ('devam','tamamlandi') AND s.bicim='webtoon'";
const gorunur=`${uygun} AND b.durum='yayinda' AND b.yayin<=?2 AND b.sayfa_sayisi>0`;
const mesajlar=`SELECT b.id,b.no,b.yayin,s.ad,s.slug,g.zaman FROM abonelikler a JOIN seriler s ON s.id=a.seri_id JOIN bolumler b ON b.seri_id=s.id LEFT JOIN okur_goruldu g ON g.bolum=b.id AND g.okur=a.kullanici_id WHERE a.kullanici_id=?1 AND ${gorunur} AND b.yayin>=a.olusturma`;
const simgeler=['🌙','🌊','🦊','🌿','🐈','🪐'];
export function avatar(s,ad){
 return s?.startsWith('data:image/jpeg;base64,')?html`<img class="vt-pic" src="${s}" alt="">`:simgeler.includes(s)?s:ad.charAt(0).toLocaleUpperCase('tr');
}
export async function okurApi(c,{islem}){
 const id=c.kullanici?.id;
 if(!id||!ayniKaynak(c)||!c.istek.headers.get('content-type')?.startsWith('application/json'))return json(c,{hata:'Oturumunu kontrol et.'},403);
 if(Number(c.istek.headers.get('content-length'))>35000)return json(c,{hata:'Dosya çok büyük.'},413);
 return okurIslem(c,id,islem,await jsonOku(c)||{});
}
export async function okurIslem(c,id,islem,v){
 const db=c.env.DB,t=Date.now(),gun=trGunAnahtari(t);
 const hata=(hata='Seçimini kontrol et.')=>json(c,{hata},400);
 if(!id)return hata();
 const run=(sql,...args)=>db.prepare(sql).bind(...args).run();
 const a=await db.prepare('SELECT * FROM okur_ayar WHERE okur=?').bind(id).first();
 switch(islem){
 case 'yillik':case 'hediye':return deneme(c,id,islem,v);
 case 'promo':return kodKullan(c,id,v);
 case 'seri-ac':return topluAc(c,id,v);
 case 'hak':return gunlukAc(c,id,v.bolum);
 case 'profil':case 'puan':return profil(c,id,islem,v);
 case 'gizle':await run('DELETE FROM okur_profil WHERE okur=?',id);break;
 case 'engelle':case 'sikayet':case 'engel-kaldir':
  if(islem!=='engel-kaldir'&&!Number.isSafeInteger(v.bolum))return hata();
  return topluluk(c,id,islem,v.bolum,v);
 case 'gecmis':if(!await temizle(db,id,v.seri,v.bolum))return hata();break;
 case 'oturumlar':return json(c,{oturumlar:await oturumlar(c,id,v)});
 case 'hedefler':return ortak(c,id,{donem:v});
 case 'esitle':return ortak(c,id,v);
 case 'yorum':case 'yorum-begen':{
  if(!Number.isSafeInteger(v.bolum)||!await db.prepare(`SELECT 1 FROM bolumler b JOIN seriler s ON s.id=b.seri_id WHERE b.id=?1 AND ${gorunur} AND (b.erisim='ucretsiz' OR (b.erisim='erken' AND b.serbest<=?2) OR EXISTS(SELECT 1 FROM kilitler WHERE kullanici_id=?3 AND bolum_id=b.id))`).bind(v.bolum,t,id).first())return hata();
  return topluluk(c,id,islem,v.bolum,v)
 }
 case 'offline':{
  if(!c.sahip||v.sahip!==c.sahip||!Number.isSafeInteger(v.bolum))return hata();
  const b=await db.prepare(`SELECT b.id,b.seri_id FROM bolumler b JOIN seriler s ON b.seri_id=s.id WHERE b.id=?1 AND ${gorunur} AND (b.erisim='ucretsiz' OR (b.erisim='erken' AND b.serbest<=?2))`).bind(v.bolum,t).first();
  return b?ilerle(c,id,b,v):json(c,{hata:'Bölüm çevrimdışı kullanılamıyor.'},403);
 }
 case 'tik':
  if(!Number.isSafeInteger(v.duyuru))return hata();
  await run(`INSERT OR IGNORE INTO web_tik SELECT ?1,?2 WHERE EXISTS(SELECT 1 FROM web_gonderim g JOIN okur_kanallari k ON k.id=g.kanal WHERE g.duyuru=?1 AND k.kullanici_id=?2)`,v.duyuru,id);break;
 case 'gor':
  if(!Number.isSafeInteger(v.bolum))return hata();
  await run(`INSERT OR IGNORE INTO okur_goruldu SELECT ?1,id,?2 FROM (${mesajlar}) WHERE (?3=0 OR id=?3) AND yayin<=?4`,id,t,v.bolum,Number.isSafeInteger(v.once)?Math.min(t,v.once):t);break;
 case 'sure':
  await run(`INSERT INTO okur_sure VALUES(?,?,30,?) ON CONFLICT(okur,gun) DO UPDATE SET saniye=saniye+30,son=excluded.son WHERE son<=excluded.son-29000 AND saniye<86400`,id,gun,t);break;
 case 'sahne':case 'kaldir':
  if(!Number.isSafeInteger(v.bolum)||!Number.isInteger(v.konum)||v.konum<0||v.konum>10000)return hata();
  if(islem==='kaldir')return ortak(c,id,{isaret:[{bolum:v.bolum,konum:v.konum,zaman:t,sil:true}]});
  else if(!(await run(`INSERT OR REPLACE INTO sahneler SELECT ?1,?3,?4,?2 FROM bolumler b JOIN seriler s ON s.id=b.seri_id WHERE b.id=?3 AND ${gorunur} AND (SELECT count(*) FROM sahneler WHERE okur=?1)<500`,id,t,v.bolum,v.konum)).meta.changes)return hata('Bölüm bulunamadı veya 500 kayıt sınırına ulaştın.');
  break;
 case 'ayarlar':return json(c,{ayar:JSON.parse(a?.veri||'{}'),hedef:a?.hedef||1,sahneler:await all(db,'SELECT bolum,konum,zaman FROM sahneler WHERE okur=? ORDER BY zaman DESC',id)});
 case 'ayar':{
  const {isik,hiz,zoom,sonraki}=v;
  if(![isik,hiz,zoom].every(Number.isInteger)||isik<30||isik>120||hiz<10||hiz>180||zoom<70||zoom>200||typeof sonraki!=='boolean')return hata();
  await run(`INSERT INTO okur_ayar(okur,veri,degisim) VALUES(?,?,?) ON CONFLICT(okur) DO UPDATE SET veri=json_patch(okur_ayar.veri,excluded.veri),degisim=excluded.degisim`,id,JSON.stringify({isik,hiz,zoom,sonraki,ton:[0,1,2].includes(v.ton)?v.ton:undefined}),t);break;}
 case 'hedef':
  if(!Number.isInteger(v.hedef)||v.hedef<1||v.hedef>50)return hata();
  await run('INSERT INTO okur_ayar(okur,hedef) VALUES(?,?) ON CONFLICT(okur) DO UPDATE SET hedef=excluded.hedef',id,v.hedef);break;
 case 'avatar':{
  const s=v.avatar;
  if(typeof s!=='string'||s.length>28000||!(s===''||simgeler.includes(s)||/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(s)))return hata();
  await run('INSERT INTO okur_ayar(okur,avatar) VALUES(?,?) ON CONFLICT(okur) DO UPDATE SET avatar=excluded.avatar',id,s);break;}
 default:return hata();
 }
 return json(c,{tamam:true});
}
export function toplu(c,s,liste,acik){
 const oran=indirim(c.env),t=Date.now();
 if(!oran||!c.ozellik.jeton||!c.kullanici||s.bicim!=='webtoon')return '';
 const bs=liste.filter(b=>b.yayin<=t&&b.sayfa_sayisi>0&&b.fiyat>0&&!acik.has(b.id)&&(['ucretli','bekle'].includes(b.erisim)||b.erisim==='erken'&&b.serbest>t));
 if(bs.length<2)return '';
 const toplam=bs.reduce((a,b)=>a+b.fiyat,0),fiyat=Math.ceil(toplam*(100-oran)/100);
 return html`<section class="panel vt-row"><b>${bs.length} kilitli bölüm · %${oran} indirim</b><del>${toplam} ◆</del><button class="btn btn-ana" data-vt="seri-ac" data-seri="${s.id}" data-bolumler="${bs.map(b=>b.id).join(',')}" data-fiyat="${fiyat}" data-onay="${bs.length} bölüm için ${fiyat} jeton harcansın mı?">${fiyat} ◆ ile tümünü aç</button></section>`;
}
export async function cuzdanim(c){
 const id=c.kullanici?.id;
 if(!id)return '';
 const ilk=c.env.MOBIL_ILK_BONUS==='1'&&!await c.env.DB.prepare("SELECT 1 FROM cuzdan WHERE kullanici_id=? AND neden='satin_alma' LIMIT 1").bind(id).first();
 return html`<div class="panel vt"><div class="vt-row"><a class="vurgu" href="/premium">Vertales Premium →</a>${ilk?html`<b>İlk jeton alışverişinde %20 ek jeton · tüm platformlarda bir kez</b>`:''}</div>
 ${c.env.MOBIL_PROMO==='1'?html`<form class="vt-row" data-api="promo"><input aria-label="Kampanya kodu" name="kod" placeholder="Kampanya kodu" required minlength="6" maxlength="40"><button class="btn btn-ikinci">Kodu kullan</button></form>`:''}</div>`;
}
const yol=b=>'/seri/'+b.slug+'/'+b.no;
export async function okur(c){
 const id=c.kullanici?.id;
 if(!id)return yonlendir(c,'/giris?devam=/okur');
 const db=c.env.DB,t=Date.now();
 const q=(sql,...args)=>all(db,sql,id,...args);
 const [o,devam,gecmis,p,bildirim,sahneler,engel,seri,profiller,prem]=await Promise.all([
 okumaOzeti(c,t),devamBilgisi(c,t),gecmisPanel(c),
 db.prepare('SELECT * FROM okur_profil WHERE okur=?').bind(id).first(),
 q(mesajlar+' ORDER BY b.yayin DESC LIMIT 80',t),
 q(`SELECT x.*,b.no,s.ad,s.slug FROM sahneler x JOIN bolumler b ON b.id=x.bolum JOIN seriler s ON s.id=b.seri_id WHERE x.okur=?1 AND ${gorunur} ORDER BY x.zaman DESC`,t),
 q('SELECT k.id,k.ad FROM mobil_engel e JOIN kullanicilar k ON k.id=e.engel WHERE e.okur=?'),
 q(`SELECT s.id,s.ad,s.slug,s.kapak,s.renk,s.turler,EXISTS(SELECT 1 FROM ilerleme WHERE kullanici_id=?1 AND seri_id=s.id) okundu FROM seriler s WHERE ${uygun} AND EXISTS(SELECT 1 FROM bolumler b WHERE b.seri_id=s.id AND b.durum='yayinda' AND b.yayin<=?2 AND b.sayfa_sayisi>0) ORDER BY s.id DESC LIMIT 200`,t),
 q(`SELECT rumuz,liste FROM okur_profil p WHERE liste!='[]' AND okur!=?1 AND NOT EXISTS(SELECT 1 FROM mobil_engel WHERE (okur=?1 AND engel=p.okur) OR (engel=?1 AND okur=p.okur)) ORDER BY zaman DESC LIMIT 20`),
 db.prepare("SELECT 1 FROM web_premium WHERE okur=? AND durum='active' AND bitis>?").bind(id,t).first()]);
 const sen=JSON.parse(p?.liste||'[]');
 const turler=s=>{try{return JSON.parse(s.turler)}catch{return []}},ilgi=new Set(seri.filter(s=>s.okundu).flatMap(turler));
 const puan=s=>turler(s).filter(t=>ilgi.has(t)).length;
 const oner=seri.filter(s=>!s.okundu).sort((a,b)=>puan(b)-puan(a)).slice(0,4);
 const bag=s=>html`<a class="vt-tag" href="/seri/${s.slug}">${s.ad} ↗</a>`;
 const okunmadi=bildirim.filter(b=>!b.zaman).length;
 return sayfa(c,{baslik:'Okur Merkezi',robots:'noindex',govde:html`<div class="kap okur-merkez">
   ${merkezBasligi(o)}
   <div class="om-izgara">
     ${devamKarti(devam)}${gunlukKart(o)}
     ${takvim(o)}${hedefKarti(o)}
   </div>
   <nav class="om-kisa" aria-label="Okur kısayolları">
     <a href="#bildirim">${ik("zil")}Bildirimler <b>${okunmadi}</b></a>
     <a href="#sahneler">${ik("kalp")}Sahneler</a>
     <a href="/offline">${ik("yukle")}İndirilenler</a>
     <a href="/kitaplik">${ik("kitap")}Kitaplık</a>
     <a href="#profil">${ik("kullanici")}Profilim</a>
     ${okurRolleriAcik(c.env)?html`<a href="/oduller#discord">${ik("yorum")}Discord</a>`:''}
   </nav>
   ${oner.length?html`<section class="panel om-oneri">
     <div class="om-satir"><h2>${ilgi.size?'Okuduklarına göre':'Keşfet'}</h2><a class="om-link" href="/kesfet">Tüm seriler ${ik("sag")}</a></div>
     <div>${oner.map(s=>html`<a href="/seri/${s.slug}"><img loading="lazy" src="${kapakUrl(c,s)}" alt=""><span>${s.ad}</span></a>`)}</div>
   </section>`:''}
   <div class="om-izgara om-alt">
     <section class="panel" id="bildirim">
       <div class="om-satir"><h2>Yeni bölümler · ${okunmadi}</h2><a class="om-link" href="/oduller#bildirimler">${ik("ayar")}Bildirim ayarları</a></div>
       ${okunmadi?html`<button class="om-link" data-vt="gor" data-bolum="0">Tüm bildirimleri okundu işaretle</button>`:''}
       ${bildirim.length?html`<div class="om-liste">${bildirim.map(b=>html`<div class="om-satir">
         <a href="${yol(b)}">${b.zaman?'':'● '}${b.ad} · Bölüm ${b.no}</a>
         ${b.zaman?html`<small>Bildirim okundu</small>`:html`<button class="om-link" data-vt="gor" data-bolum="${b.id}">Bildirimi okundu işaretle</button>`}
       </div>`)}</div>`:html`<p>Takip ettiğin serilerin yeni bölümleri burada görünecek.</p>`}
     </section>
     <section class="panel" id="sahneler"><h2>Favori sahnelerim</h2>
       ${sahneler.length?html`<div class="om-liste">${sahneler.map(b=>html`<div class="om-satir">
         <a href="${yol(b)}?sahne=${b.konum}">${b.ad} · Bölüm ${b.no} · %${Math.round(b.konum/100)}</a>
         <button class="om-link" data-vt="kaldir" data-bolum="${b.bolum}" data-konum="${b.konum}">Kaldır</button>
       </div>`)}</div>`:html`<p>Okuyucudaki Aa menüsünden favori sahnelerini kaydedebilirsin.</p>`}
     </section>
   </div>
   ${gecmis}
   <section class="panel vt" id="profil">
   <div class="vt-row"><span class="avatar">${avatar(c.avatar,c.kullanici.ad)}</span><h2>${c.kullanici.ad}</h2>
   ${prem?html`<a class="vt-tag" href="/premium">★ Premium</a>`:''}</div><p>Avatarı yalnızca sen görürsün. Herkese açık listende yalnızca rumuzun ve seçtiğin seriler yer alır.</p>
 <div class="vt-row">${[...simgeler,''].map(s=>html`<button class="vt-tag" data-vt="avatar" data-avatar="${s}">${s||'Sıfırla'}</button>`)}<label class="vt-tag om-yukle">${ik("yukle")}Fotoğraf yükle <input class="sr" type="file" accept="image/jpeg,image/png,image/webp" data-resim></label></div>
 <form data-api="profil"><label>Rumuz <input name="rumuz" maxlength="20" required placeholder="okur_01" value="${p?.rumuz||''}"></label>
 <div class="vt-row">${seri.map(s=>html`<label><input type="checkbox" name="liste" value="${s.id}" ${sen.includes(s.id)?'checked':''}> ${s.ad}</label>`)}</div>
 <button class="btn btn-ana">Listeyi okurlarla paylaş</button> ${p?html`<button type="button" class="btn" data-vt="gizle">Paylaşımı kaldır</button>`:''}</form>
 ${engel.map(k=>html`<div class="vt-line">${k.ad}<button data-vt="engel-kaldir" data-okur="${k.id}">Engeli kaldır</button></div>`)}</section>
 ${profiller.length?html`<section class="panel vt"><h2>Okurların önerileri</h2>${profiller.map(p=>html`<div class="vt-row"><b>@${p.rumuz}</b>${seri.filter(s=>JSON.parse(p.liste).includes(s.id)).map(bag)}</div>`)}</section>`:''}
 </div>`});
}
