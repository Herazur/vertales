import { profilKoleksiyonu, profilTemelleri } from './koleksiyon.js';
import {bolumBitir} from './oduller.js';
import {json} from './cekirdek.js';
import {sha256Hex,webOturum,mobilOturum} from './oturum.js';
import {trGunAnahtari} from './yardimci.js';
import {html} from './html.js';

const day=(n=0)=>trGunAnahtari(Date.now()-86400000*n);
export async function oturumlar(c,id,v){
 const db=c.env.DB;
 const me=await sha256Hex((c.url.pathname.startsWith('/api/mobil/')?mobilOturum(c.istek):webOturum(c.cerezler))||'');
 if(v.kapat==='diger')await db.prepare("DELETE FROM oturumlar WHERE kullanici_id=? AND kimlik!=?").bind(id,me).run();
 else if(v.kapat&&typeof v.kapat==='string')await db.prepare("DELETE FROM oturumlar WHERE kullanici_id=? AND kimlik!=? AND kimlik IN (SELECT kimlik FROM oturum_bilgi WHERE etiket=?)").bind(id,me,v.kapat).run();
 const {results}=await db.prepare(`SELECT o.olusturma,o.bitis,o.kimlik=? benim,m.kanal,m.etiket FROM oturumlar o LEFT JOIN oturum_bilgi m USING(kimlik) WHERE kullanici_id=? AND bitis>? ORDER BY benim DESC,olusturma DESC LIMIT 40`).bind(me,id,Date.now()).all();
 return results;
}
export async function guvenlik(c){
 const liste=await oturumlar(c,c.kullanici.id,{});
 return html`<section class="panel vt"><h3>Açık oturumlar</h3>${liste.map(x=>html`<div class="vt-line"><div><b>${x.kanal||'Önceki oturum'}${x.benim?' · Bu cihaz':''}</b><br><small>${new Date(x.olusturma).toLocaleString('tr-TR',{timeZone:'Europe/Istanbul'})} TSİ</small></div>${!x.benim&&x.etiket?html`<button data-vt="oturumlar" data-kapat="${x.etiket}" data-onay="Oturum kapatılsın mı?">Kapat</button>`:''}</div>`)}
 ${liste.length>1?html`<button class="btn btn-ikinci" data-vt="oturumlar" data-kapat="diger" data-onay="Diğer tüm cihazlardan çıkılsın mı?">Diğer tüm oturumları kapat</button>`:''}</section>`;
}
export async function temizle(db,id,seri=0,bolum=0){
 if(![seri,bolum].every(n=>Number.isSafeInteger(n)&&n>=0))return false;
 await db.batch([
 db.prepare(`INSERT INTO okur_temizlik SELECT kullanici_id,bolum_id,?4 FROM ilerleme WHERE kullanici_id=?1 AND (?2=0 OR seri_id=?2) AND (?3=0 OR bolum_id=?3) ON CONFLICT(okur,bolum) DO UPDATE SET zaman=excluded.zaman`).bind(id,seri,bolum,Date.now()),
 db.prepare('DELETE FROM ilerleme WHERE kullanici_id=?1 AND (?2=0 OR seri_id=?2) AND (?3=0 OR bolum_id=?3)').bind(id,seri,bolum)]);
 return true;
}
export async function ortak(c,id,v){
 const db=c.env.DB,t=Date.now(),bad=()=>json(c,{hata:'Geçersiz okur güncellemesi.'},400);
 const list=async(sql,...params)=>(await db.prepare(sql).bind(id,...params).all()).results;
 const batch=[];
 if(v.sure){
  const {cihaz,gunler}=v.sure;
  if(typeof cihaz!=='string'||!/^[0-9a-f-]{20,48}$/.test(cihaz)||!Array.isArray(gunler)||gunler.length>31)return bad();
  for(const d of gunler){
   if(!d||typeof d.gun!=='string'||!/^\d{4}-\d\d-\d\d$/.test(d.gun)||d.gun<day(31)||d.gun>day()||!Number.isInteger(d.saniye)||d.saniye<0||d.saniye>86400)return bad();
  }
  if(gunler.length)batch.push(db.prepare(`INSERT INTO okur_dakika SELECT ?1,?2,json_extract(j.value,'$.gun'),json_extract(j.value,'$.saniye') FROM json_each(?3) j WHERE (SELECT COUNT(*) FROM okur_dakika WHERE okur=?1 AND gun=json_extract(j.value,'$.gun') AND cihaz!=?2)<20 ON CONFLICT(okur,cihaz,gun) DO UPDATE SET saniye=excluded.saniye WHERE excluded.saniye>okur_dakika.saniye`).bind(id,cihaz,JSON.stringify(gunler)));
 }
 if(v.isaret){
  if(!Array.isArray(v.isaret)||v.isaret.length>24)return bad();
  for(const x of v.isaret){
   if(!x||!Number.isSafeInteger(x.bolum)||!Number.isInteger(x.konum)||x.konum<0||x.konum>10000||!Number.isSafeInteger(x.zaman)||x.zaman<=0||typeof x.sil!=='boolean')return bad();
  }
  const sil=v.isaret.filter(x=>x.sil).map(x=>[x.bolum,x.konum,Math.min(t,x.zaman)]);
  if(sil.length){
   const rows=`WITH sil(b,k,z) AS (SELECT json_extract(value,'$[0]'),json_extract(value,'$[1]'),json_extract(value,'$[2]') FROM json_each(?2)) `;
   batch.push(db.prepare(rows+`INSERT INTO okur_silinen SELECT ?1,b,k,z FROM sil WHERE EXISTS(SELECT 1 FROM sahneler WHERE okur=?1 AND bolum=b AND konum=k AND zaman<=z) ON CONFLICT(okur,bolum,konum) DO UPDATE SET zaman=MAX(excluded.zaman,okur_silinen.zaman)`).bind(id,JSON.stringify(sil)));
   batch.push(db.prepare(rows+`DELETE FROM sahneler WHERE okur=?1 AND EXISTS(SELECT 1 FROM sil WHERE b=bolum AND k=konum AND z>=zaman)`).bind(id,JSON.stringify(sil)));
  }
  for(const x of v.isaret.filter(x=>!x.sil)){
   batch.push(db.prepare(`INSERT INTO sahneler SELECT ?1,?2,?3,?4 FROM bolumler b JOIN seriler s ON s.id=b.seri_id WHERE b.id=?2 AND b.durum='yayinda' AND s.durum IN ('devam','tamamlandi') AND b.sayfa_sayisi>0 AND b.yayin<=?5 AND (SELECT COUNT(*) FROM sahneler WHERE okur=?1)<500 AND NOT EXISTS(SELECT 1 FROM okur_silinen WHERE okur=?1 AND bolum=?2 AND konum=?3 AND zaman>=?4) ON CONFLICT(okur,bolum,konum) DO UPDATE SET zaman=MAX(sahneler.zaman,excluded.zaman)`).bind(id,x.bolum,x.konum,Math.min(t,x.zaman),t));
  }
 }
 if(v.donem){
  const {hafta,ay,hedef}=v.donem;
  if(![hafta,ay].every(x=>Number.isInteger(x)&&x>=1&&x<=10000))return bad();
  if(hedef!==undefined){
   if(!Number.isInteger(hedef)||hedef<1||hedef>50)return bad();
   batch.push(db.prepare('INSERT INTO okur_ayar(okur,hedef) VALUES(?,?) ON CONFLICT(okur) DO UPDATE SET hedef=excluded.hedef').bind(id,hedef));
  }
  batch.push(db.prepare('INSERT OR REPLACE INTO okur_tercih VALUES(?,?,?)').bind(id,hafta,ay));
 }
 if(v.tercih){
  const {hiz,sonraki,ton}=v.tercih;
  if(!Number.isInteger(hiz)||hiz<10||hiz>180||typeof sonraki!=='boolean'||![0,1,2].includes(ton))return bad();
  batch.push(db.prepare(`INSERT INTO okur_ayar(okur,veri,degisim) VALUES(?,?,?) ON CONFLICT(okur) DO UPDATE SET veri=json_patch(okur_ayar.veri,excluded.veri),degisim=excluded.degisim`).bind(id,JSON.stringify({hiz,sonraki,ton}),t));
 }
 if(batch.length)await db.batch(batch);
 const [a,p,marks,times,chapters,read]=await Promise.all([
 db.prepare('SELECT * FROM okur_ayar WHERE okur=?').bind(id).first(),
 db.prepare('SELECT hafta,ay FROM okur_tercih WHERE okur=?').bind(id).first(),
 list(`SELECT x.bolum,x.konum,b.seri_id,b.sayfa_sayisi FROM sahneler x JOIN bolumler b ON b.id=x.bolum JOIN seriler s ON s.id=b.seri_id WHERE okur=? AND b.durum='yayinda' AND b.yayin<=? AND s.durum IN ('devam','tamamlandi') ORDER BY x.zaman DESC LIMIT 500`,t),
 list('SELECT gun,saniye FROM okur_toplam WHERE okur=? AND gun>=?',day(370)),
 list('SELECT gun,bolum_id FROM okuma_gunleri WHERE kullanici_id=? AND gun>=? ORDER BY gun DESC LIMIT 1500',day(31)),
 list('SELECT bolum FROM okur_goruldu WHERE okur=? ORDER BY zaman DESC LIMIT 500')]);
 return json(c,{ayar:JSON.parse(a?.veri||'{}'),avatar:a?.avatar||'',stiller:v.stiller===true?await profilKoleksiyonu(db,id):undefined,temeller:v.stiller===true?profilTemelleri:undefined,hedef:a?.hedef||1,donem:p||{hafta:60,ay:240},marks,times,chapters,read:read.map(x=>x.bolum)});
}
export async function gecmisPanel(c){
 const db=c.env.DB,id=c.kullanici.id;
 const {results}=await db.prepare(`SELECT b.id,b.no,s.ad,s.slug,s.id seri
   FROM ilerleme i JOIN bolumler b ON b.id=i.bolum_id JOIN seriler s ON s.id=b.seri_id
   WHERE i.kullanici_id=? AND b.durum='yayinda' AND b.yayin<=? AND s.durum IN ('devam','tamamlandi')
     AND (s.bicim='dikey-dizi' OR b.sayfa_sayisi>0)
   ORDER BY i.guncelleme DESC LIMIT 100`).bind(id, Date.now()).all();
 return html`<section class="panel vt"><details><summary>Son okumaları düzenle</summary>${!results.length?'Henüz okuma geçmişin yok.':''}${results.map(b=>html`<div class="vt-line"><a href="/seri/${b.slug}/${b.no}">${b.ad} · ${b.no}</a><button data-vt="gecmis" data-bolum="${b.id}" data-onay="Bölüm geçmişten çıkarılsın mı?">Bölümü kaldır</button><button data-vt="gecmis" data-seri="${b.seri}" data-onay="Serinin okuma geçmişi silinsin mi?">Seriyi kaldır</button></div>`)}</details></section>`;
}

export async function ilerle(c,id,b,veri) {
  const { konum, en_fazla, zaman } = veri;
  if (![konum, en_fazla].every(v => Number.isFinite(v) && v >= 0 && v <= 1) || !Number.isSafeInteger(zaman) || zaman <= 0)
    return json(c,{hata:"Okuma konumu geçersiz."},400);
  if(await c.env.DB.prepare('SELECT 1 FROM okur_temizlik WHERE okur=? AND bolum=? AND zaman>=?').bind(id,b.id,zaman).first())return json(c,{tamam:true});
  // Eski çevrimdışı kayıtlar daha yeni web konumunu geriye taşımasın.
  await c.env.DB.prepare(`INSERT INTO ilerleme (kullanici_id,bolum_id,seri_id,konum,en_fazla,guncelleme)
    VALUES (?,?,?,?,?,?) ON CONFLICT (kullanici_id,bolum_id) DO UPDATE SET
    konum = CASE WHEN excluded.guncelleme >= guncelleme THEN excluded.konum ELSE konum END,
    en_fazla = MAX(en_fazla,excluded.en_fazla), guncelleme = MAX(guncelleme,excluded.guncelleme)`)
    .bind(id,b.id,b.seri_id,konum,Math.max(en_fazla,konum),Math.min(zaman,Date.now())).run();
  if (Math.max(konum,en_fazla) >= 0.95) {
    const simdi = Date.now();
    const ilkKayit = konum < .95 || trGunAnahtari(Math.min(zaman, simdi)) !== trGunAnahtari(simdi);
    await bolumBitir(c, b.id, simdi, { ilkKayit });
  }
  return json(c, { tamam: true });
}

