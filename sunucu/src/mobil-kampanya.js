import { creatorErisim } from "./creator-erisim.js";
import {sha256Hex} from './oturum.js';
import {json} from './cekirdek.js';
export const indirim=e=>{
 const n=Number(e.MOBIL_SERI_INDIRIM);
 return Number.isInteger(n)&&n>0&&n<=90?n:0;
};
export async function kodKullan(c,id,v){
 const db=c.env.DB,t=Date.now(),saat=Math.floor(t/3600000);
 if(!c.ozellik.jeton||c.env.MOBIL_PROMO!=="1")return json(c,{hata:"Kampanya kapalı."},404);
 const kod=String(v.kod||'').trim().toUpperCase();
 if(!/^[A-Z0-9-]{6,40}$/.test(kod))return json(c,{hata:"Kodu kontrol et."},400);
 const say=await db.prepare(`INSERT INTO mobil_kod_deneme VALUES(?,?,1)
 ON CONFLICT(okur,saat) DO UPDATE SET adet=adet+1 WHERE adet<8`).bind(id,saat).run();
 if(!say.meta.changes)return json(c,{hata:"Kod deneme sınırına ulaştın."},429);
 const h=await sha256Hex(kod);
 const [,result]=await db.batch([
  db.prepare(`INSERT OR IGNORE INTO mobil_kod_kullanim SELECT ozet,?1,?2 FROM mobil_kampanya
   WHERE ozet=?3 AND baslangic<=?2 AND bitis>?2 AND kota>(SELECT COUNT(*) FROM mobil_kod_kullanim WHERE ozet=?3)`).bind(id,t,h),
  db.prepare(`INSERT INTO cuzdan(kullanici_id,miktar,neden,referans,olusturma)
   SELECT ?1,jeton,'bonus','promo:'||ozet,?2 FROM mobil_kampanya WHERE ozet=?3 AND changes()=1`).bind(id,t,h),
  db.prepare("DELETE FROM mobil_kod_deneme WHERE okur=? AND saat<?").bind(id,saat)
 ]);
 return result.meta.changes?json(c,{tamam:true}):json(c,{hata:"Kod geçersiz, tükenmiş veya zaten kullanılmış."},409);
}
export async function topluAc(c,id,v){
 const db=c.env.DB,t=Date.now(),oran=indirim(c.env);
 const hata=()=>json(c,{hata:"Seri, fiyat veya bakiye değişti. Tekrar kontrol et."},409);
 if(!c.ozellik.jeton||!oran||!Number.isSafeInteger(v.seri)||!Number.isSafeInteger(v.fiyat)||v.fiyat<1||
    !Array.isArray(v.bolumler)||v.bolumler.length<2||!v.bolumler.every(Number.isSafeInteger))return hata();
 // Hem fiyat hem kilitler aynı D1 işlemi içindeki güncel verilere göre belirlenir.
 const set=`SELECT b.id,b.fiyat FROM bolumler b JOIN seriler s ON s.id=b.seri_id
   WHERE b.seri_id=?2 AND s.bicim='webtoon' AND s.durum IN ('devam','tamamlandi')
   AND b.yayin<=?3 AND b.durum='yayinda' AND b.sayfa_sayisi>0 AND b.fiyat>0
   AND (b.erisim IN ('ucretli','bekle') OR (b.erisim='erken' AND b.serbest>?3))
   AND NOT ${creatorErisim("b.id","?1","?3")}
   AND NOT EXISTS (SELECT 1 FROM kilitler WHERE kullanici_id=?1 AND bolum_id=b.id) ORDER BY b.id`;
 const ref="seri:"+crypto.randomUUID();
 const [para,ac]=await db.batch([
  db.prepare(`INSERT INTO cuzdan(kullanici_id,miktar,neden,referans,olusturma)
    SELECT ?1,-?4,'kilit',?5,?3 FROM (SELECT COUNT(*) adet,group_concat(id,',') ids,SUM(fiyat) toplam FROM (${set}))
    WHERE adet>=2 AND ids=?6 AND CAST((toplam*(100-?7)+99)/100 AS INTEGER)=?4
    AND (SELECT COALESCE(SUM(miktar),0) FROM cuzdan WHERE kullanici_id=?1)>=?4`)
    .bind(id,v.seri,t,v.fiyat,ref,[...v.bolumler].sort((a,b)=>a-b).join(','),oran),
  db.prepare(`INSERT INTO kilitler SELECT ?1,id,'jeton',?3 FROM (${set}) WHERE changes()=1`).bind(id,v.seri,t)
 ]);
 return para.meta.changes&&ac.meta.changes?json(c,{tamam:true}):hata();
}
