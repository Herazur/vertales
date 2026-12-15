import { profilUnvani } from "./koleksiyon.js";
import { json } from "./cekirdek.js";
export async function topluluk(c,id,islem,b,v) {
  const db=c.env.DB, simdi=Date.now();
  const hata=(hata,durum=400)=>json(c,{hata},durum);
  if(!id) return hata("Önce giriş yap.",401);
  if(islem==="engeller"){
    const {results}=await db.prepare("SELECT k.id,k.ad FROM mobil_engel e JOIN kullanicilar k ON k.id=e.engel WHERE e.okur=?").bind(id).all();
    return json(c,{engeller:results});
  }
  if(islem==="engel-kaldir"){
    if(!Number.isSafeInteger(v.okur)) return hata("Geçersiz okur.");
    await db.prepare("DELETE FROM mobil_engel WHERE okur=? AND engel=?").bind(id,v.okur).run();
  } else if(islem==="topluluk"){
    const beg=await db.prepare("SELECT begeni, EXISTS(SELECT 1 FROM begeniler WHERE kullanici_id=?1 AND bolum_id=?2) AS begendi FROM bolumler WHERE id=?2").bind(id,b).first();
    const yorumlar=c.ozellik.yorum ? (await db.prepare(`SELECT y.id,y.metin,y.olusturma,y.yanit,y.spoiler,COALESCE((SELECT '@'||rumuz FROM okur_profil WHERE okur=k.id),k.ad) ad,
      (SELECT COUNT(*) FROM yorum_kalp WHERE yorum=y.id) kalp,
      EXISTS(SELECT 1 FROM yorum_kalp WHERE yorum=y.id AND okur=?1) sevdim,y.kullanici_id=?1 AS benim, CASE WHEN json_extract(pa.veri,'$.yorumStili')=1 THEN json_extract(pa.veri,'$.karakter') END karakter,
      CASE WHEN json_extract(pa.veri,'$.yorumStili')=1 THEN json_extract(pa.veri,'$.cerceve') END cerceve
      FROM yorumlar y JOIN kullanicilar k ON k.id=y.kullanici_id LEFT JOIN okur_ayar pa ON pa.okur=k.id WHERE y.bolum_id=?2 AND y.durum='yayinda'
      AND NOT EXISTS (SELECT 1 FROM mobil_engel WHERE (okur=?1 AND engel=k.id) OR (engel=?1 AND okur=k.id))
      AND NOT EXISTS (SELECT 1 FROM mobil_sikayet WHERE okur=?1 AND yorum=y.id)
      ORDER BY y.olusturma DESC LIMIT 100`).bind(id,b).all()).results : [];
    if(c.sorgu.get("spoiler")!=="1")for(const y of yorumlar)if(y.spoiler)y.metin="Sürprizbozan içerik gizlendi.";
    for (const y of yorumlar) if (profilUnvani(y.cerceve)) y.unvan = profilUnvani(y.cerceve);
    return json(c,{...beg,yorumlar});
  } else if(islem==="begen"){
    if(typeof v.begen!=="boolean") return hata("Geçersiz beğeni.");
    await db.batch([v.begen ? db.prepare("INSERT OR IGNORE INTO begeniler VALUES (?,?,?)").bind(id,b,simdi) :
      db.prepare("DELETE FROM begeniler WHERE kullanici_id=? AND bolum_id=?").bind(id,b),
      db.prepare("UPDATE bolumler SET begeni=MAX(0,begeni+?) WHERE id=? AND changes()=1").bind(v.begen?1:-1,b)]);
  } else if(islem==="yorum"){
    if(!c.ozellik.yorum || v.onay!==true) return hata("Yorum kurallarını kabul etmelisin.");
    const metin=typeof v.metin==="string"?v.metin.trim():"";
    if(!metin || metin.length>500 || /https?:|www\.|[\u0000-\u0008\u202A-\u202E]/i.test(metin)) return hata("Bağlantı içermeyen, en fazla 500 karakterlik bir yorum yaz.");
    const yanit=v.yanit??null;
    if(yanit!==null&&(!Number.isSafeInteger(yanit)||!await gorunur(db,id,b,yanit)))return hata("Bu yorum yanıtlanamıyor.");
    // Mobil yorumlar mevcut yönetim panelinde inceleme sonrasında yayımlanır.
    const r=await db.prepare(`INSERT INTO yorumlar (bolum_id,kullanici_id,metin,olusturma,durum,onay_bekliyor,yanit,spoiler)
      SELECT ?1,?2,?3,?4,'gizli',1,?5,?6 WHERE NOT EXISTS(SELECT 1 FROM yorumlar WHERE kullanici_id=?2 AND olusturma>?4-20000)`)
      .bind(b,id,metin,simdi,yanit,v.spoiler===true?1:0).run();
    if(!r.meta.changes) return hata("İki yorum arasında 20 saniye bekle.",429);
  } else {
    if(!Number.isSafeInteger(v.yorum)) return hata("Yorumu seç.");
    if(islem==="yorum-begen"){
      if(!c.ozellik.yorum||typeof v.begen!=="boolean"||!await gorunur(db,id,b,v.yorum))return hata("Yorum bulunamadı.",404);
      await db.prepare(v.begen?"INSERT OR IGNORE INTO yorum_kalp VALUES (?,?)":"DELETE FROM yorum_kalp WHERE yorum=? AND okur=?").bind(v.yorum,id).run();
    }
    if(islem==="yorum-sil") await db.prepare("DELETE FROM yorumlar WHERE id=? AND bolum_id=? AND kullanici_id=?").bind(v.yorum,b,id).run();
    if(islem==="engelle") await db.prepare("INSERT OR IGNORE INTO mobil_engel SELECT ?1,kullanici_id FROM yorumlar WHERE id=?2 AND bolum_id=?3 AND kullanici_id!=?1 AND durum='yayinda'").bind(id,v.yorum,b).run();
    if(islem==="sikayet") await db.prepare("INSERT OR IGNORE INTO mobil_sikayet(yorum,okur,zaman) SELECT id,?1,?2 FROM yorumlar WHERE id=?3 AND bolum_id=?4 AND kullanici_id!=?1 AND durum='yayinda'").bind(id,simdi,v.yorum,b).run();
  }
  return json(c,{tamam:true});
}

function gorunur(db,id,b,y){
 return db.prepare(`SELECT 1 FROM yorumlar y WHERE y.id=?1 AND y.bolum_id=?2 AND y.durum='yayinda'
  AND NOT EXISTS(SELECT 1 FROM mobil_engel WHERE (okur=?3 AND engel=y.kullanici_id) OR (engel=?3 AND okur=y.kullanici_id))
  AND NOT EXISTS(SELECT 1 FROM mobil_sikayet WHERE yorum=?1 AND okur=?3)`).bind(y,b,id).first();
}
