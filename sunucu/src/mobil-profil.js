import {json} from './cekirdek.js';
export async function profil(c,id,islem,v){
 const db=c.env.DB;
 const hata=(hata,d=400)=>json(c,{hata},d);
 if(!id)return hata('Giriş gerekli.',401);
 if(islem==='listeler'){
   const {results}=await db.prepare(`SELECT p.rumuz,p.liste FROM okur_profil p
     WHERE p.liste!='[]' AND NOT EXISTS(SELECT 1 FROM mobil_engel WHERE (okur=?1 AND engel=p.okur) OR (engel=?1 AND okur=p.okur))
     ORDER BY p.zaman DESC LIMIT 50`).bind(id).all();
   return json(c,{listeler:results.map(p=>({...p,liste:JSON.parse(p.liste)}))});
 }
 if(islem==='puan'){
   if(!Number.isSafeInteger(v.puan)||v.puan<1||v.puan>5||!Number.isSafeInteger(v.seri))return hata('1 ile 5 arasında bir puan seç.');
   const k=await db.prepare(`INSERT INTO seri_puan SELECT ?1,?2,?3 WHERE EXISTS(
    SELECT 1 FROM ilerleme i JOIN bolumler b ON i.bolum_id=b.id WHERE i.kullanici_id=?2 AND b.seri_id=?1 AND b.durum='yayinda' AND i.en_fazla>=0.1)
    ON CONFLICT(seri,okur) DO UPDATE SET puan=excluded.puan`).bind(v.seri,id,v.puan).run();
   if(!k.meta.changes)return hata('Önce bu seriden bir bölüm okumaya başla.',403);
 }else if(islem==='liste-engelle'){
   if(typeof v.rumuz!=='string')return hata('Okur seç.');
   await db.prepare("INSERT OR IGNORE INTO mobil_engel SELECT ?1,okur FROM okur_profil WHERE rumuz=?2 AND okur!=?1").bind(id,v.rumuz).run();
 }else{
   const {rumuz,liste}=v;
   if(typeof rumuz!=='string'||!/^[a-zA-Z][a-zA-Z0-9_]{2,19}$/.test(rumuz)||/^(admin|vertales|moderator|destek)/i.test(rumuz))return hata('3-20 karakter, Latin harfleri, rakam ve alt çizgi kullan.');
   if(!Array.isArray(liste)||liste.length>30||!liste.every(Number.isSafeInteger))return hata('En fazla 30 seri seç.');
   const ids=[...new Set(liste)];
   if(ids.length){
     const {n}=await db.prepare("SELECT COUNT(*) n FROM seriler WHERE bicim='webtoon' AND durum IN ('devam','tamamlandi') AND id IN ("+ids.map(()=>'?').join(',')+")").bind(...ids).first();
     if(n!==ids.length)return hata('Listeyi güncelle.');
   }
   const result=await db.prepare(`INSERT OR IGNORE INTO okur_profil SELECT ?1,?2,?3,?4 WHERE NOT EXISTS(SELECT 1 FROM okur_profil WHERE rumuz=?2 AND okur!=?1)
     ON CONFLICT(okur) DO UPDATE SET rumuz=excluded.rumuz,liste=excluded.liste,zaman=excluded.zaman`).bind(id,rumuz,JSON.stringify(ids),Date.now()).run();
   if(!result.meta.changes)return hata('Bu kullanıcı adı alınmış.',409);
 }
 return json(c,{tamam:true});
}