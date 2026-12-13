(()=>{
'use strict';
const $=s=>document.querySelector(s),login=document.body.dataset.giris==='1';
const msg=s=>{
 let b=$('.vt-toast');
 if(!b){b=document.createElement('div');b.className='vt-toast';b.setAttribute('role','status');document.body.append(b)}
 b.textContent=s;b.hidden=false;clearTimeout(b.timer);b.timer=setTimeout(()=>b.hidden=true,4200);
};
async function post(k,v={}){
 const r=await fetch('/api/okur/'+k,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(v)});
 const data=await r.json().catch(()=>({}));
 if(!r.ok)throw Error(data.hata||'İşlem tamamlanamadı.');
 return data;
}
async function act(el,k,v){
 if(el.disabled)return;el.disabled=true;
 try{
  await post(k,v);
  if(k==='hedefler'){
   if(location.hash==='#hedefler')history.replaceState(null,'',location.pathname+location.search);
   try{sessionStorage.setItem('vt-hedef-kayit','1')}catch{}
  }
  location.reload();
 }catch(e){msg(e instanceof TypeError?'Bağlantı kurulamadı. Tekrar dene.':e.message);el.disabled=false}
}
if($('#hedefler'))try{
 if(sessionStorage.getItem('vt-hedef-kayit')){
  sessionStorage.removeItem('vt-hedef-kayit');
  msg('Okuma hedeflerin kaydedildi.');
 }
}catch{}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-vt],[data-onay]');
 if(!b)return;
 if(b.dataset.onay&&!confirm(b.dataset.onay)){e.preventDefault();return}
 if(!b.dataset.vt)return;
 e.preventDefault();
 const {vt,...v}=b.dataset;
 for(const key of ['bolum','fiyat','seri','konum','yorum','okur'])if(key in v)v[key]=Number(v[key]);
 if('begen' in v)v.begen=v.begen==='1';
 if(v.bolumler)v.bolumler=v.bolumler.split(',').map(Number);
 act(b,vt,v);
});
document.addEventListener('submit',e=>{
 const f=e.target,k=f.dataset.api;
 if(!k)return;
 e.preventDefault();
 const data=new FormData(f),v=Object.fromEntries(data);
 if(k==='puan'){v.puan=Number(v.puan);v.seri=Number(v.seri)}
 if(k==='yorum'){v.bolum=Number(v.bolum);v.spoiler=data.has('spoiler');v.onay=data.has('onay');v.yanit=v.yanit?Number(v.yanit):null}
 if(k==='profil')v.liste=data.getAll('liste').map(Number);
 if(k==='hedefler'){v.hafta=Number(v.hafta);v.ay=Number(v.ay);if(data.has('hedef'))v.hedef=Number(v.hedef)}
 if(k==='hedef')v.hedef=Number(v.hedef);
 act(f.querySelector('button'),k,v);
});
$('[data-resim]')?.addEventListener('change',async e=>{
 const f=e.target.files[0];if(!f)return;
 try{
  if(!/^image\/(jpeg|png|webp)$/.test(f.type)||f.size>5000000)throw Error();
  const a=await createImageBitmap(f),d=Math.min(a.width,a.height),c=document.createElement('canvas');c.width=c.height=96;
  c.getContext('2d').drawImage(a,(a.width-d)/2,(a.height-d)/2,d,d,0,0,96,96);a.close();
  act(e.target,'avatar',{avatar:c.toDataURL('image/jpeg',.82)});
 }catch{msg('5 MB altında bir JPG, PNG veya WebP seç.')}
});
document.addEventListener('click',async e=>{
 const reply=e.target.closest('[data-yanit],[data-yanit-iptal]');
 if(reply){
  const f=$('[data-api="yorum"]'),n=reply.dataset.yanit||'';
  f.elements.yanit.value=n;
  f.elements.metin.placeholder=n?'#'+n+' için yanıtın':'Yorumunu yaz';
  f.querySelector('[data-yanit-iptal]').hidden=!n;f.elements.metin.focus();
 }
 if(e.target.closest('[data-paylas]')){
  const url=location.origin+location.pathname;
  try{if(navigator.share)await navigator.share({title:document.title,url});else{await navigator.clipboard.writeText(url);msg('Bağlantı kopyalandı.')}}catch(e){if(e.name!=='AbortError')msg('Paylaşım açılamadı.')}
 }
});
const sahip=document.body.dataset.vtSahip||'';
const duyuru=Number(new URL(location.href).searchParams.get('duyuru'));
if(login&&duyuru)post('tik',{duyuru}).catch(()=>{});
async function aktar(){
 if(!sahip)return;
 try{
  const prefix='vt-ilerle:'+sahip+':';
  for(const key of Object.keys(localStorage).filter(k=>k.startsWith(prefix)).slice(0,25)){
   const raw=localStorage.getItem(key),v=JSON.parse(raw);
   if(v?.sahip!==sahip)continue;
   try{await post('offline',v);if(localStorage.getItem(key)===raw)localStorage.removeItem(key)}catch{}
  }
 }catch{}
}
try{localStorage.setItem('vt-son-hesap',sahip)}catch{}
void aktar();addEventListener('online',aktar);
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
const read=$('[data-okuyucu]'),open=$('[data-ayar-ac]'),pages=$('[data-sayfalar]');
if(!read||!open||!pages)return;
const bolum=Number(read.dataset.bolum),end=()=>Math.max(1,pages.offsetTop+pages.offsetHeight-innerHeight);
const pos=()=>Math.max(0,Math.min(1,scrollY/end()));
const prefs={ton:0,isik:100,hiz:40,zoom:100,sonraki:false};
const dialog=document.createElement('dialog');
dialog.className='vt-ayar vt';dialog.setAttribute('aria-label','Okuma ayarları');
dialog.innerHTML=`<div class="vt-line"><h2>Okuma ayarları</h2><button aria-label="Kapat" data-bitir>✕</button></div>
${[['isik','Parlaklık',30,120],['zoom','Yakınlaştırma',70,200],['hiz','Kaydırma hızı',10,180]].map(([key,label,min,max])=>`<label>${label} <output id="v-${key}"></output><input type="range" name="${key}" min="${min}" max="${max}" step="5"></label>`).join('')}
<label>Okuma tonu <select name="ton"><option value="0">Doğal</option><option value="1">Sıcak</option><option value="2">Gece</option></select></label><label><input type="checkbox" name="sonraki"> Sonraki açık bölüme otomatik geç</label>
<div class="vt-row"><button class="btn btn-ana" data-oto>Otomatik kaydır</button><button class="btn btn-ikinci" data-ekran>Tam ekran</button>
<button class="btn btn-ikinci" data-odak>Odak modu</button>${login?'<button class="btn btn-ikinci" data-sakla>Sahneyi kaydet</button>':''}
${open.dataset.indir==='1'&&'indexedDB' in window&&'serviceWorker' in navigator?'<button class="btn btn-ikinci" data-indir-b>Çevrimdışı kaydet</button>':''}</div>
<a class="vurgu" href="/offline">İndirilenler →</a><p>${login?'Tercihlerin hesabına kaydedilir.':'Tercihlerin bu cihazda saklanır.'}</p>`;
document.body.append(dialog);
const d=s=>dialog.querySelector(s);
let changed=false,anim=0,last=0,rest=0,active=Date.now(),next=0,interacted=false;
function apply(){
 const p=pos();
 pages.style.filter='brightness('+prefs.isik+'%)'+(prefs.ton===1?' sepia(.25)':prefs.ton===2?' brightness(.7)':'');
 pages.style.width='min('+prefs.zoom+'vw,'+(8*prefs.zoom)+'px)';
 pages.style.maxWidth='none';
 read.style.overflowX='auto';
 for(const key of Object.keys(prefs)){
  const el=d('[name="'+key+'"]');
  if(key==='sonraki'){el.checked=prefs[key];continue}
  el.value=prefs[key];if(key==='ton')continue;d('#v-'+key).textContent=prefs[key]+(key==='hiz'?' px/sn':'%');
 }
 if(p>0&&p<1)scrollTo({top:p*end(),behavior:'instant'});
}
const scene=new URL(location.href).searchParams.get('sahne');
async function load(){
 try{
  const data=login?(await post('ayarlar')).ayar:JSON.parse(localStorage.getItem('vt-ayar')||'{}');
  if(!changed){for(const k of Object.keys(prefs))if(typeof data[k]===typeof prefs[k])prefs[k]=data[k];apply()}
 }catch{}
 if(!interacted&&scene!==null&&/^\d{1,5}$/.test(scene)&&Number(scene)<=10000)requestAnimationFrame(()=>scrollTo({top:Number(scene)/10000*end(),behavior:'instant'}));
}
load();
dialog.addEventListener('input',e=>{
 const key=e.target.name;
 if(!(key in prefs))return;
 changed=true;prefs[key]=key==='sonraki'?e.target.checked:Number(e.target.value);apply();
});
dialog.addEventListener('close',()=>{
 if(!changed)return;
 if(login)post('ayar',prefs).catch(()=>msg('Ayarların eşitlenemedi.'));
 else try{localStorage.setItem('vt-ayar',JSON.stringify(prefs))}catch{}
});
function stop(){cancelAnimationFrame(anim);anim=last=0;d('[data-oto]').textContent='Otomatik kaydır';}
function move(t){
 if(document.hidden||dialog.open||pos()>=1){stop();return}
 rest+=Math.min(80,t-(last||t))*prefs.hiz/1000;last=t;
 if(rest>=1){scrollBy({top:Math.floor(rest),behavior:'instant'});rest%=1}
 anim=requestAnimationFrame(move);
}
function cancel(){active=Date.now();interacted=true;stop();clearTimeout(next);next=0}
for(const name of ['wheel','pointerdown','keydown','touchstart'])addEventListener(name,cancel,{passive:true});
document.addEventListener('visibilitychange',cancel);
open.onclick=()=>{apply();dialog.showModal()};
d('[data-bitir]').onclick=()=>dialog.close();
d('[data-oto]').onclick=()=>{dialog.close();anim=requestAnimationFrame(move);msg('Duraklatmak için ekrana dokun.')};
d('[data-odak]').onclick=()=>{dialog.close();read.classList.add('sakli');msg('Menü için sayfaya dokun.')};
if(!document.fullscreenEnabled)d('[data-ekran]').hidden=true;
d('[data-ekran]').onclick=async()=>{dialog.close();try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{msg('Tam ekran desteklenmiyor.')}};
if(login){
 d('[data-sakla]').onclick=async()=>{dialog.close();try{await post('sahne',{bolum,konum:Math.round(pos()*10000)});msg('Okur merkezine kaydedildi.')}catch(e){msg(e.message)}};
 setInterval(()=>{if(!document.hidden&&!dialog.open&&(anim||Date.now()-active<60000)&&scrollY<end())post('sure').catch(()=>{})},30000);
}
addEventListener('scroll',()=>{
 if(pos()<.998){clearTimeout(next);next=0;return}
 if(!next&&scrollY<=end()+50&&prefs.sonraki&&open.dataset.sonraki&&interacted&&!dialog.open){
  msg('Sonraki bölüm 5 saniye içinde açılacak. İptal için dokun.');
  next=setTimeout(()=>{if(!document.hidden&&pos()>=.998&&!dialog.open)location.assign(open.dataset.sonraki)},5000);
 }
},{passive:true});
async function indir(e){
 const b=e.currentTarget;b.disabled=true;dialog.close();
 try{
  const images=Array.from(pages.querySelectorAll('img')),blobs=[];
  if(!images.length||!navigator.serviceWorker.controller&&!await navigator.serviceWorker.getRegistration())throw Error();
  await navigator.serviceWorker.ready;
  for(const im of images){
   const u=new URL(im.src);if(u.origin!==location.origin||!u.pathname.startsWith('/medya/'))throw Error();
   const res=await fetch(u,{redirect:'error'});
   if(!res.ok||!res.headers.get('content-type')?.startsWith('image/'))throw Error();
   blobs.push(await res.blob());msg('Kaydediliyor · '+blobs.length+' / '+images.length);
  }
  await new Promise((resolve,reject)=>{
   const r=indexedDB.open('vt-offline',1);r.onupgradeneeded=()=>r.result.createObjectStore('bolum',{keyPath:'path'});r.onerror=reject;
   r.onsuccess=()=>{const db=r.result,tx=db.transaction('bolum','readwrite');
    tx.objectStore('bolum').put({path:location.pathname,title:document.title,blobs,time:Date.now(),bolum,sahip});
    tx.oncomplete=()=>{db.close();resolve()};tx.onabort=reject;
   };
  });
  msg('İndirilenlere kaydedildi.');
 }catch{msg('İndirilemedi. Bağlantını ve boş alanı kontrol et.')}finally{b.disabled=false}
}
d('[data-indir-b]')?.addEventListener('click',indir);
})();
