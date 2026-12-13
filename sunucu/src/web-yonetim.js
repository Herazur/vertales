import {premiumDurum} from './premium.js';
import {yonetimSayfasi} from './sayfalar/yonetim.js';
import {html} from './html.js';
import {formOku,bildir,yonlendir} from './cekirdek.js';
import {sha256Hex} from './oturum.js';
import {trGunAnahtari} from './yardimci.js';
import {gonder} from './okur-bildirim.js';
const yayin=`b.durum='yayinda' AND b.yayin<=?1 AND b.sayfa_sayisi>0 AND s.durum IN ('devam','tamamlandi') AND s.bicim='webtoon'`;
const tablo=(ad,rows)=>html`<section class="panel"><h2>${ad}</h2>${rows.length?html`<div class="vt-table"><table><thead><tr>${Object.keys(rows[0]).map(x=>html`<th>${x}</th>`)}</tr></thead><tbody>${rows.map(r=>html`<tr>${Object.values(r).map(x=>html`<td>${x??'—'}</td>`)}</tr>`)}</tbody></table></div>`:'Henüz kayıt yok.'}</section>`;
export async function panelWeb(c){
 const db=c.env.DB,t=Date.now(),gun=n=>trGunAnahtari(t-n*86400000);
 const q=async(s,...a)=>(await db.prepare(s).bind(...a).all()).results;
 const [ziyaret,okuma,seri,para,mobil,abonelik,kampanya,olcum,posta,bolum,duyuru,ayar,rapor]=await Promise.all([
 q('SELECT platform,COUNT(DISTINCT CASE WHEN gun=? THEN okur END) DAU,COUNT(DISTINCT okur) MAU FROM web_ziyaret WHERE gun>=? GROUP BY platform',gun(0),gun(29)),
 q('SELECT gun,COUNT(*) okur,ROUND(SUM(saniye)/60.0,1) dakika FROM okur_toplam WHERE gun>=? GROUP BY gun ORDER BY gun DESC',gun(6)),
 q(`SELECT s.ad seri,b.no bölüm,COUNT(*) okuyan,SUM(i.en_fazla>=0.95) bitiren,SUM(i.en_fazla<0.95 AND i.guncelleme<?) "7 gündür yarım" FROM ilerleme i JOIN bolumler b ON b.id=i.bolum_id JOIN seriler s ON s.id=b.seri_id GROUP BY b.id ORDER BY okuyan DESC LIMIT 50`,t-604800000),
 q("SELECT durum,COUNT(*) adet,ROUND(SUM(tutar)/100.0,2) TL FROM odemeler WHERE test=0 GROUP BY durum"),
 q(`SELECT platform,urun,COUNT(*) makbuz,COUNT(iade) iade,SUM(CASE WHEN iade IS NULL THEN jeton ELSE 0 END) "net jeton" FROM mobil_makbuz GROUP BY platform,urun`),
 q("SELECT durum,COUNT(*) adet,SUM(bitis>?) etkin,SUM(iptal) yenilemesiz FROM web_premium GROUP BY durum",t),
 q('SELECT ad,jeton,kota,COUNT(k.okur) kullanım,date(bitis/1000,"unixepoch") bitiş FROM mobil_kampanya m LEFT JOIN mobil_kod_kullanim k USING(ozet) GROUP BY m.ozet ORDER BY baslangic DESC LIMIT 40'.replace('"unixepoch"',"'unixepoch'")),
 q('SELECT sistem,surum,olay,SUM(adet) adet FROM mobil_olcum WHERE gun>=? GROUP BY sistem,surum,olay ORDER BY adet DESC LIMIT 80',gun(29)),
 q("SELECT durum,COUNT(*) adet FROM posta_durum WHERE zaman>=? GROUP BY durum",t-2592000000),
 q(`SELECT b.id,s.ad,b.no FROM bolumler b JOIN seriler s ON b.seri_id=s.id WHERE ${yayin} ORDER BY b.yayin DESC LIMIT 100`,t),
 q("SELECT d.id,d.mesaj,datetime(d.zaman/1000,'unixepoch','+3 hours') TSİ,g.durum,COUNT(g.kanal) adet,(SELECT COUNT(*) FROM web_tik k WHERE k.duyuru=d.id) açan FROM web_bildirim d LEFT JOIN web_gonderim g ON g.duyuru=d.id GROUP BY d.id,g.durum ORDER BY d.id DESC LIMIT 30"),
 db.prepare("SELECT deger FROM web_ayar WHERE ad='mobil'").first(),
 q('SELECT y.id,y.metin,COUNT(*) bildirim FROM mobil_sikayet m JOIN yorumlar y ON y.id=m.yorum WHERE m.cozum IS NULL GROUP BY y.id ORDER BY bildirim DESC LIMIT 30')]);
 const [premium,donus,akis,kontrol,son,donemler,harcama]=await Promise.all([
 premiumDurum(db),
 q(`WITH ilk AS (SELECT id,date(olusturma/1000,'unixepoch','+3 hours') bas FROM kullanicilar WHERE rol='okur' AND olusturma>?1), aralik(n) AS (VALUES(1),(7),(30))
 SELECT n gün, COUNT(*) uygun,SUM(EXISTS(SELECT 1 FROM web_ziyaret w WHERE w.okur=ilk.id AND w.gun=date(bas,'+'||n||' days'))) dönen
 FROM ilk CROSS JOIN aralik WHERE date(bas,'+'||n||' days')<?2 AND bas>=(SELECT MIN(gun) FROM web_ziyaret) GROUP BY n`,t-7776000000,gun(0)),
 q(`SELECT CAST(en_fazla*10 AS INTEGER)*10 "ilerleme %" ,COUNT(*) bölüm FROM ilerleme WHERE en_fazla<0.95 AND guncelleme<? GROUP BY 1 ORDER BY 1`,t-604800000),
 q("SELECT ad,sonuc,datetime(zaman/1000,'unixepoch','+3 hours') TSİ FROM web_gorev"),
 q("SELECT yonetici,islem,datetime(zaman/1000,'unixepoch','+3 hours') TSİ FROM web_denetim ORDER BY id DESC LIMIT 20"),
 q("SELECT durum,COUNT(*) adet,ROUND(SUM(para)/100.0,2) TL FROM web_fatura GROUP BY durum"),
 q("SELECT COUNT(*) sipariş, SUM(durum='odendi') ödenen, ROUND(100.0*SUM(durum='odendi')/COUNT(*),1) AS 'ödeme %' FROM odemeler WHERE test=0 AND olusturma>?",t-2592000000)
 ]);
 const v=JSON.parse(ayar?.deger||'{}');
 return yonetimSayfasi(c,{baslik:'Okur ve mobil',govde:html`<div class="vt">
 <p>Etkin okurlar giriş yapmış hesaplardan sayılır. Son 30 günün verileri kayıt başlangıcından itibaren görünür.</p>
 <div class="vt-grid">${tablo('Etkin hesaplar',ziyaret)}${tablo('Okuma süresi',okuma)}${tablo('Web · jeton siparişleri',para)}${tablo('Premium',abonelik)}</div>
 ${tablo('Mobil · satış ve iade',mobil)}<p>Mobil makbuzlarda satış tutarı yok. Net gelir için mağaza raporlarını kullan.</p>
 ${tablo('Okuma ve yarım bırakma',seri)}${tablo('Mobil sürümler ve hata sayaçları',olcum)}${tablo('Şifre e-postaları · 30 gün',posta)}${tablo('Bildirilen yorumlar',rapor)}
 <a href="/yonetim/yorumlar" class="vurgu">Yorumları yönet →</a>
 <section class="panel"><h2>Aylık Premium</h2><p>${premium.bolum} / 15 uygun kilitli bölüm · Stripe kurulumu ${premium.fiyat?'hazır':'bekliyor'} · Ödeme testleri ${premium.test?'tamamlandı':'bekliyor'}</p></section>
 <div class="vt-grid">${tablo('Kayıttan sonra geri dönüş · son 90 gün',donus)}${tablo('Yarım kalanlar · 7 gün',akis)}${tablo('Web satış dönüşümü · 30 gün',harcama)}${tablo('Premium faturaları',donemler)}</div>
 ${tablo('Hizmet kontrolleri',kontrol)}${tablo('Panel işlem geçmişi',son)}
 ${tablo('Kampanyalar',kampanya)}
 <form class="panel" method="post"><h2>Jeton kampanyası oluştur</h2><div class="vt-row"><input required name="ad" maxlength="60" placeholder="Kampanya adı"><input required name="kod" pattern="[a-zA-Z0-9\\-]{6,40}" placeholder="Kod · en az 6 karakter">
 ${[['jeton',10000],['kota',100000],['gün',365]].map(([x,m])=>html`<label>${x} <input required name="${x}" type="number" min="1" max="${m}"></label>`)}
 <button class="btn btn-ana" name="is" value="kampanya" data-onay="Kampanya hemen başlasın mı?">Başlat</button></div></form>
 ${tablo('Gönderim geçmişi',duyuru)}
 <form class="panel" method="post"><h2>Bölüm bildirimi</h2><p>Yalnızca seriyi takip eden ve bildirime izin veren etkin web ve mobil cihazlara iletilir.</p>
 <div class="vt-row"><select name="bolum" required>${bolum.map(b=>html`<option value="${b.id}">${b.ad} · ${b.no}</option>`)}</select><input name="mesaj" required maxlength="140" placeholder="Yeni bölüm mesajı"><label>Gönderim zamanı (TSİ) <input type="datetime-local" name="plan"></label><button class="btn btn-ana" name="is" value="gonder" data-onay="İzinli takipçilere bu bildirimi gönder?">Sıraya al</button></div></form>
 <form class="panel" method="post"><h2>Mobil uygulama</h2><div class="vt-row">${['IOS','ANDROID'].map(s=>html`<label>${s} sürüm önerisi <input name="${s}" value="${v['MOBIL_'+s+'_SURUM']||''}" placeholder="1.0.0"></label>`)}
 <label><input type="checkbox" name="bakim" ${v.MOBIL_BAKIM==='1'?'checked':''}> Bakım uyarısı</label><button class="btn btn-ikinci" name="is" value="mobil" data-onay="Mobil ayarlar kaydedilsin mi?">Kaydet</button></div></form></div>`});
}
export async function panelIslem(c){
 const f=await formOku(c),db=c.env.DB,t=Date.now(),s=k=>String(f.get(k)||'').trim(),n=k=>Number(s(k));
 const done=async m=>{
  const is=['kampanya','mobil','gonder'].includes(s('is'))?s('is'):'form';
  await db.prepare('INSERT INTO web_denetim(yonetici,islem,zaman) VALUES(?,?,?)').bind(c.yetki?.id??null,is+' · '+m,t).run();
  bildir(c,m);return yonlendir(c,'/yonetim/okur');
 };
 if(s('is')==='kampanya'){
  const kod=s('kod').toUpperCase();
  if(!/^[A-Z0-9-]{6,40}$/.test(kod)||!s('ad')||s('ad').length>60||![[n('jeton'),10000],[n('kota'),100000],[n('gün'),365]].every(([x,m])=>Number.isInteger(x)&&x>=1&&x<=m))return done('Kod veya sınırlar geçersiz.');
  const r=await db.prepare('INSERT OR IGNORE INTO mobil_kampanya VALUES(?,?,?,?,?,?)').bind(await sha256Hex(kod),s('ad'),t,t+n('gün')*86400000,n('jeton'),n('kota')).run();
  return done(r.meta.changes?'Kampanya başladı.':'Kod daha önce kullanıldı.');
 }
 if(s('is')==='gonder'&&s('mesaj')&&s('mesaj').length<=140&&Number.isSafeInteger(n('bolum'))){
  const plan=s('plan')?Date.parse(s('plan')+':00+03:00'):t;
  if(!Number.isSafeInteger(plan)||plan<t-60000||plan>t+2592000000)return done('Önümüzdeki 30 gün içinde bir saat seç.');
  const r=await db.prepare(`INSERT INTO web_bildirim(bolum,mesaj,zaman) SELECT b.id,?2,?4 FROM bolumler b JOIN seriler s ON s.id=b.seri_id WHERE ${yayin} AND b.id=?3 AND NOT EXISTS(SELECT 1 FROM web_bildirim WHERE bolum=?3 AND zaman>?1-86400000)`).bind(t,s('mesaj'),n('bolum'),Math.max(t,plan)).run();
  return done(r.meta.changes?'Bildirim sıraya alındı.':'Bölüm uygun değil veya son 24 saatte gönderildi.');
 }
 if(s('is')==='mobil'&&['IOS','ANDROID'].every(k=>!s(k)||/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(s(k)))){
  const v={MOBIL_BAKIM:f.has('bakim')?'1':'0',MOBIL_IOS_SURUM:s('IOS')||undefined,MOBIL_ANDROID_SURUM:s('ANDROID')||undefined};
  await db.prepare("INSERT OR REPLACE INTO web_ayar VALUES('mobil',?)").bind(JSON.stringify(v)).run();
  return done('Ayarlar kaydedildi.');
 }
 return done('Alanları kontrol et.');
}
export async function duyuruGonder(env){
 const db=env.DB,t=Date.now();
 const {results}=await db.prepare(`SELECT d.id,d.bolum,d.mesaj,b.no,s.slug,s.id seri_id,s.ad seri,k.id kanal,k.adres,k.anahtarlar,k.tur,k.baslangic FROM web_bildirim d JOIN bolumler b ON b.id=d.bolum JOIN seriler s ON s.id=b.seri_id JOIN abonelikler a ON a.seri_id=s.id JOIN okur_kanallari k ON k.kullanici_id=a.kullanici_id JOIN oturumlar o ON o.kimlik=k.oturum AND o.bitis>?1 WHERE ${yayin} AND k.tur='push' AND k.onay IS NULL AND MAX(k.baslangic,a.olusturma)<=d.zaman AND d.zaman<=?1 AND d.zaman>?1-86400000 AND NOT EXISTS(SELECT 1 FROM web_gonderim g WHERE g.duyuru=d.id AND g.kanal=k.id) ORDER BY d.id LIMIT 8`).bind(t).all();
 for(const x of results){
  const r=await db.prepare("INSERT OR IGNORE INTO web_gonderim SELECT ?1,?2,'sırada' WHERE EXISTS(SELECT 1 FROM okur_kanallari WHERE id=?2 AND baslangic=?3)").bind(x.id,x.kanal,x.baslangic).run();
  if(!r.meta.changes)continue;
  const durum=await gonder(env,{...x,duyuru:x.id,evre:'duyuru'+x.id}).catch(()=>'hata');
  await db.prepare('UPDATE web_gonderim SET durum=? WHERE duyuru=? AND kanal=?').bind(durum,x.id,x.kanal).run();
 }
}
export async function postaTakip(c){
 const h=c.istek.headers,id=h.get('svix-id'),ts=h.get('svix-timestamp'),key=c.env.RESEND_WEBHOOK;
 const dur=()=>new Response(null,{status:400});
 if(!key||!id||!/^\d+$/.test(ts)||Math.abs(Date.now()/1000-Number(ts))>300||Number(h.get('content-length'))>65536)return dur();
 const raw=await c.istek.text(),bytes=s=>Uint8Array.from(atob(s),ch=>ch.charCodeAt(0));
 try{
  const k=await crypto.subtle.importKey('raw',bytes(key.replace(/^whsec_/,'')),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  let ok=false;
  for(const part of (h.get('svix-signature')||'').split(' ')){
   if(part.startsWith('v1,')&&await crypto.subtle.verify('HMAC',k,bytes(part.slice(3)),new TextEncoder().encode(id+'.'+ts+'.'+raw)))ok=true;
  }
  if(!ok)return dur();
  const e=JSON.parse(raw),t=Date.parse(e.created_at);
  if(['email.delivered','email.bounced','email.failed','email.complained','email.delivery_delayed'].includes(e.type)&&Number.isFinite(t)&&typeof e.data?.email_id==='string'){
   await c.env.DB.prepare("UPDATE posta_durum SET durum=?,zaman=? WHERE kod=? AND (zaman<=? OR durum='kabul')").bind(e.type.slice(6),t,e.data.email_id,t).run();
  }
  return new Response(null,{status:204});
 }catch{return dur()}
}
