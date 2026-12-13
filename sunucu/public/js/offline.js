(()=>{
const main=document.querySelector('main');
const el=(tag,text,p=main)=>{const x=document.createElement(tag);x.textContent=text;p.append(x);return x};
const key=new URL(location.href).searchParams.get('oku')||location.pathname;
const db=indexedDB.open('vt-offline',1);
db.onupgradeneeded=()=>db.result.createObjectStore('bolum',{keyPath:'path'});
db.onerror=()=>el('p','Bu tarayıcıda indirilenler açılamadı.');
db.onsuccess=()=>{
 const store=()=>db.result.transaction('bolum','readwrite').objectStore('bolum');
 const q=store().get(key);
 q.onsuccess=()=>{
  if(q.result){
   document.title=q.result.title;
   for(const [i,blob] of q.result.blobs.entries()){
    const im=el('img','');im.alt='Sayfa '+(i+1);im.loading=i<3?'eager':'lazy';im.src=URL.createObjectURL(blob);
   }
   const {sahip,bolum,blobs}=q.result;
   try{
    if(sahip&&bolum&&localStorage.getItem('vt-son-hesap')===sahip){
     const k='vt-ilerle:'+sahip+':'+bolum;
     const old=JSON.parse(localStorage.getItem(k)||'null');
     let max=old?.en_fazla||0,moved=false,timer;
     function save(){
      if(!moved||localStorage.getItem('vt-son-hesap')!==sahip)return;
      const konum=Math.max(0,Math.min(1,scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight)));
      max=Math.max(max,konum);
      localStorage.setItem(k,JSON.stringify({sahip,bolum,zaman:Date.now(),konum,en_fazla:max}));
     }
     if(old?.konum>0)main.querySelectorAll('img')[Math.min(blobs.length-1,Math.floor(old.konum*blobs.length))]?.scrollIntoView();
     addEventListener('scroll',()=>{moved=true;clearTimeout(timer);timer=setTimeout(save,350)},{passive:true});
     addEventListener('pagehide',save);
     el('small','Konumun bağlantı kurulduğunda aynı hesapla eşitlenir.');
    }
   }catch{}
   el('a','İndirilenlere dön').href='/offline';return;
  }
  const s=el('section','');el('h1','İndirilenler',s);
  el('small','Bu cihazda saklanan ücretsiz bölümler. Aynı tarayıcıyı kullanan herkes okuyabilir.',s);
  const r=store().openCursor();let n=0,bytes=0;const total=el('p','',s);
  r.onsuccess=()=>{
   const cursor=r.result;
   if(!cursor){if(n)el('button','Tüm indirmeleri sil',s).onclick=()=>{if(confirm('Bu tarayıcıdaki tüm bölüm kopyaları silinsin mi?'))store().clear().onsuccess=()=>location.reload()};if(!n)el('p','Okuyucuda Aa menüsünden ücretsiz bölüm indir. Çevrimdışıyken buradan okuyabilirsin.',s);return}
   const x=cursor.value,row=el('article','',s);n++;
   el('a',x.title,row).href='/offline?oku='+encodeURIComponent(x.path);
   el('button','Sil',row).onclick=()=>{if(confirm('Bu kopya cihazdan silinsin mi?'))store().delete(x.path).onsuccess=()=>location.reload()};
   bytes+=x.blobs.reduce((sum,b)=>sum+b.size,0);
   total.textContent=n+' bölüm · '+(bytes/1048576).toFixed(1)+' MB';
   cursor.continue();
  };
 };
};
})();