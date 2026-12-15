import { ayniKaynak, bildir, formOku, yonlendir } from "./cekirdek.js";
import { gorselBoyutu, uzanti } from "./medya.js";
import { hataSayfasi } from "./sayfalar/kabuk.js";
import { slugla } from "./yardimci.js";

export const FIYATLAR = [0, 5, 10, 15, 20, 30];
export const MODELLER = { premium: "Premium + Jeton", ucretsiz: "Ücretsiz", jeton: "Sadece jeton", erken: "Erken erişim" };
export const DURUMLAR = {
  taslak: "Taslak", uretim: "Hazırlanıyor", teslim: "İncelemeni bekliyor", revizyon: "Revizyon istendi",
  onay: "Onaylandı", ozel: "Özel", basvuru: "Yayın incelemesinde", ret: "Değişiklik istendi", yayinda: "Yayında"
};
export const yonetici = c => c.kullanici?.rol === "yonetici";
const oku = (f, k) => typeof f.get(k) === "string" ? f.get(k).trim() : "";
const tam = v => /^[1-9]\d{0,8}$/.test(v) ? Number(v) : 0;
export const projeYolu = (id,inceleme=false) => (inceleme?"/yonetim":"")+"/creator/"+id;
export const incelemeMi = c => yonetici(c) && c.url.pathname.startsWith("/yonetim/creator/");
export const uretici = (c, p) => p.talep ? yonetici(c) : c.kullanici.id === p.sahip;
export const duzenler = (c, p) => uretici(c,p) && (p.talep ? ["uretim","revizyon"] : ["taslak"]).includes(p.durum);
export const gorunen = (c, p) => uretici(c,p) ? p.surum : p.teslim;
export const projeSec = `SELECT p.*, t.panel AS hedef,t.hikaye,t.notlar,t.tarz,o.kalite,o.durum AS odeme,s.slug
  FROM creator_projeler p LEFT JOIN studio_talepler t ON t.id=p.talep
  LEFT JOIN studio_siparisler o ON o.istek=t.istek AND o.kullanici_id=t.kullanici_id
  LEFT JOIN seriler s ON s.id=p.seri`;

export async function projeBul(c, id) {
  if (!c.kullanici || !tam(id)) return null;
  const p = await c.env.DB.prepare(projeSec+" WHERE p.id=?").bind(Number(id)).first();
  if (!p || (p.sahip !== c.kullanici.id && !(yonetici(c) && (p.talep || ["basvuru","yayinda"].includes(p.durum))))) return null;
  return p;
}

export const bolumler = async (db, p, surum) => (await db.prepare(`SELECT b.*,
  (SELECT COUNT(*) FROM creator_paneller a WHERE a.bolum=b.id AND a.surum=?) adet
  FROM creator_bolumler b WHERE proje=? ORDER BY no`).bind(surum,p.id).all()).results;

function geri(c, yol, mesaj) {
  if (mesaj) bildir(c, mesaj);
  return yonlendir(c, yol);
}

export async function yeni(c) {
  if (!c.kullanici || !ayniKaynak(c)) return hataSayfasi(c,403);
  const f = await formOku(c);
  const db = c.env.DB, talep = tam(oku(f,"talep"));
  const islem = crypto.randomUUID(), zaman = Date.now();
  let kayit, adet = 1;
  if (talep) {
    if (!yonetici(c)) return hataSayfasi(c,403);
    const t = await db.prepare(`SELECT t.bolum FROM studio_talepler t JOIN studio_siparisler o
      ON o.istek=t.istek AND o.kullanici_id=t.kullanici_id WHERE t.id=? AND o.durum='odendi'`).bind(talep).first();
    if (!t) return hataSayfasi(c,404);
    adet=t.bolum;
    kayit = db.prepare(`INSERT INTO creator_projeler(sahip,talep,ad,durum,islem,zaman)
      SELECT t.kullanici_id,t.id,t.baslik,'uretim',?,? FROM studio_talepler t JOIN studio_siparisler o
      ON o.istek=t.istek AND o.kullanici_id=t.kullanici_id WHERE t.id=? AND o.durum='odendi' ON CONFLICT(talep) DO NOTHING`)
      .bind(islem,zaman,talep);
  } else {
    const ad = oku(f,"ad");
    if (!ad || ad.length>100 || f.get("hak")!=="1") return geri(c,"/creator","Eser adını ve kullanım hakkını kontrol et.");
    kayit = db.prepare("INSERT INTO creator_projeler(sahip,ad,durum,islem,zaman) VALUES(?,?,'taslak',?,?)")
      .bind(c.kullanici.id,ad,islem,zaman);
  }
  const islemler = [kayit, db.prepare(`INSERT INTO creator_bolumler(proje,no)
    SELECT p.id, j.key+1 FROM creator_projeler p, json_each(?) j WHERE p.islem=?`)
    .bind(JSON.stringify(Array(adet).fill(0)),islem)];
  if (talep) islemler.push(db.prepare(`UPDATE studio_talepler SET durum='incelemede',guncelleme=?
    WHERE durum='yeni' AND id=(SELECT talep FROM creator_projeler WHERE islem=?)`).bind(zaman,islem));
  await db.batch(islemler);
  const p = await db.prepare("SELECT id FROM creator_projeler WHERE islem=? OR talep=?").bind(islem,talep||null).first();
  return p ? yonlendir(c,projeYolu(p.id)) : hataSayfasi(c,404);
}

// Bağlantılar yalnızca hesap yetkisi ve ilgili sürüm doğrulandıktan sonra çalışır.
export async function panelOku(c, { id }) {
  if (!c.kullanici || !tam(id)) return new Response(null,{status:404});
  const a=await c.env.DB.prepare(`SELECT a.*, b.proje FROM creator_paneller a
    JOIN creator_bolumler b ON b.id=a.bolum WHERE a.id=?`).bind(Number(id)).first();
  const p=a && await projeBul(c,a.proje);
  if (!p || a.surum!==gorunen(c,p)) return new Response(null,{status:404});
  const dosya=await c.env.CREATOR.get(a.anahtar);
  if (!dosya) return new Response(null,{status:404});
  return new Response(c.istek.method==="HEAD"?null:dosya.body, {headers:{
    "content-type":a.anahtar.endsWith(".png")?"image/png":"image/jpeg",
    "cache-control":"private, no-store","x-content-type-options":"nosniff","cross-origin-resource-policy":"same-origin"
  }});
}

// Her işlem formun gördüğü adımda bir kez uygulanır. Sonraki sorgular da aynı işlem anahtarına bağlıdır.
function degistir(db,p,alanlar={},not="") {
  const token=crypto.randomUUID();
  const zaman=Date.now();
  const alan={ ...alanlar, zaman, islem:token };
  const liste=[db.prepare(`UPDATE creator_projeler SET adim=adim+1, ${Object.keys(alan).map(k=>k+"=?").join(",")}
    WHERE id=? AND adim=? AND durum=? AND (talep IS NULL OR EXISTS (
      SELECT 1 FROM studio_talepler t JOIN studio_siparisler o ON o.istek=t.istek AND o.kullanici_id=t.kullanici_id
      WHERE t.id=creator_projeler.talep AND o.durum='odendi'))`).bind(...Object.values(alan),p.id,p.adim,p.durum)];
  if (not) liste.push(db.prepare(`INSERT INTO creator_gecmis(proje,surum,islem,aciklama,zaman)
    SELECT id,?,?,?,zaman FROM creator_projeler WHERE islem=?`).bind(p.surum,alan.durum||p.durum,not,token));
  return { token, liste, async uygula() { return (await db.batch(liste))[0].meta.changes===1; } };
}

const limit = 16 * 1024 * 1024;
async function yukle(c,p,b,f,don) {
  const db=c.env.DB;
  const panel=tam(oku(f,"panel"));
  const dosyalar=f.getAll("gorsel").filter(x=>x?.size);
  if (!dosyalar.length || dosyalar.length>30 || (panel && dosyalar.length!==1) ||
      dosyalar.reduce((n,x)=>n+x.size,0)>32*1024*1024 || (!panel && b.adet+dosyalar.length>200))
    return don("Bir seferde en çok 30 dosya ve 32 MB, bölüm başına en çok 200 panel yükleyebilirsin.");
  const eski=panel && await db.prepare("SELECT * FROM creator_paneller WHERE id=? AND bolum=? AND surum=?")
    .bind(panel,b.id,p.surum).first();
  if (panel && !eski) return hataSayfasi(c,404);
  const son=await db.prepare("SELECT COALESCE(MAX(sira),0) n FROM creator_paneller WHERE bolum=? AND surum=?").bind(b.id,p.surum).first();
  const yeni=[];
  for (const dosya of dosyalar) {
    const bytes=new Uint8Array(await dosya.arrayBuffer());
    const g=gorselBoyutu(bytes);
    if (bytes.length>limit || !g?.genislik || !g.yukseklik || g.genislik>10000 || g.yukseklik>20000 ||
        g.genislik*g.yukseklik>85000000 || (g.tur==="png" && (bytes[12]!==73 || bytes[13]!==72 || bytes[14]!==68 || bytes[15]!==82)))
      return don("JPEG veya PNG yükle. Tek dosya en fazla 16 MB olabilir.");
    yeni.push({ bytes, ...g, key:crypto.randomUUID()+"."+uzanti(g.tur) });
  }
  const is=degistir(db,p);
  const yazilan=[];
  try {
    for (const [i,g] of yeni.entries()) {
      await c.env.CREATOR.put(g.key,g.bytes);
      yazilan.push(g.key);
      is.liste.push(db.prepare(`INSERT INTO creator_paneller(bolum,surum,sira,anahtar,genislik,yukseklik,boyut)
        SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM creator_projeler WHERE islem=?)
        ON CONFLICT(bolum,surum,sira) DO UPDATE SET anahtar=excluded.anahtar,genislik=excluded.genislik,
        yukseklik=excluded.yukseklik,boyut=excluded.boyut`).bind(b.id,p.surum,eski?.sira || son.n+i+1,g.key,g.genislik,g.yukseklik,g.bytes.length,is.token));
    }
    if (await is.uygula()) {
      yazilan.length=0;
      if (eski) await artikSil(c,eski.anahtar);
      return don(eski?"Panel değiştirildi.":"Paneller kaydedildi.");
    }
    return don("Sayfa değişmiş. Güncel sırayı kontrol et.");
  } finally {
    for(const key of yazilan) await artikSil(c,key);
  }
}

async function artikSil(c,key) {
  if (await c.env.DB.prepare("SELECT 1 FROM creator_paneller WHERE anahtar=? LIMIT 1").bind(key).first()) return;
  await c.env.CREATOR.delete(key);
  await c.env.DB.prepare("DELETE FROM creator_silinecek WHERE anahtar=?").bind(key).run();
}

export async function creatorTemizle(env) {
  if (!env.CREATOR) return;
  const { results }=await env.DB.prepare(`SELECT s.anahtar FROM creator_silinecek s
    WHERE NOT EXISTS(SELECT 1 FROM creator_paneller p WHERE p.anahtar=s.anahtar) LIMIT 500`).all();
  if (!results.length) return;
  const anahtarlar=results.map(r=>r.anahtar);
  await env.CREATOR.delete(anahtarlar);
  await env.DB.prepare("DELETE FROM creator_silinecek WHERE anahtar IN (SELECT value FROM json_each(?))")
    .bind(JSON.stringify(anahtarlar)).run();
}

function yayinAyar(f,b) {
  const ad=oku(f,"ad"+b.no);
  const model=oku(f,"model"+b.no);
  const fiyat=oku(f,"fiyat"+b.no);
  const gun=model==="erken"?tam(oku(f,"gun"+b.no)):7;
  if (ad.length>100 || !Object.hasOwn(MODELLER,model) || !FIYATLAR.map(String).includes(fiyat) ||
      (model==="ucretsiz")!==(fiyat==="0") || !gun || gun>365) return null;
  return { no:b.no,ad,model,fiyat:Number(fiyat),gun };
}

function yayimla(db,p,is,yas) {
  const slug=(slugla(p.ad).slice(0,65)||"eser")+"-"+is.token.slice(0,12);
  is.liste.push(
    db.prepare(`INSERT INTO seriler(slug,ad,yazar,ozet,yas,durum,uretim,olusturma,guncelleme)
      SELECT ?,ad,imza,ozet,?,'devam',CASE WHEN talep IS NULL THEN '' ELSE 'Vertales Studio · Yapay zekâ destekli üretim' END,zaman,zaman
      FROM creator_projeler WHERE islem=?`).bind(slug,yas,is.token),
    db.prepare("UPDATE creator_projeler SET seri=(SELECT id FROM seriler WHERE slug=?) WHERE islem=?").bind(slug,is.token),
    db.prepare(`INSERT INTO bolumler(seri_id,no,ad,durum,yayin,erisim,fiyat,serbest,sayfa_sayisi,olusturma)
      SELECT p.seri,b.no,b.ad,'yayinda',p.zaman,
        CASE b.model WHEN 'ucretsiz' THEN 'ucretsiz' WHEN 'erken' THEN 'erken' ELSE 'ucretli' END,b.fiyat,
        CASE WHEN b.model='erken' THEN p.zaman+b.gun*86400000 END,
        (SELECT COUNT(*) FROM creator_paneller a WHERE a.bolum=b.id AND a.surum=p.teslim),p.zaman
      FROM creator_bolumler b JOIN creator_projeler p ON p.id=b.proje WHERE p.islem=?`).bind(is.token),
    db.prepare(`UPDATE creator_bolumler AS b SET yayin_id=(SELECT k.id FROM bolumler k JOIN creator_projeler p
      ON p.seri=k.seri_id WHERE p.islem=? AND b.no=k.no) WHERE proje=(SELECT id FROM creator_projeler WHERE islem=?)`)
      .bind(is.token,is.token),
    db.prepare(`INSERT INTO bolum_sayfalari(bolum_id,sira,anahtar,genislik,yukseklik,boyut)
      SELECT yayin_id,rn,printf('s/%d/b/%d/%03d-creator-%s',seri,yayin_id,rn,anahtar),genislik,yukseklik,boyut
      FROM (SELECT b.yayin_id,p.seri,a.*,ROW_NUMBER() OVER(PARTITION BY a.bolum ORDER BY a.sira) rn
        FROM creator_paneller a JOIN creator_bolumler b ON b.id=a.bolum
        JOIN creator_projeler p ON p.id=b.proje AND p.teslim=a.surum WHERE p.islem=?)`).bind(is.token)
  );
}

export async function islem(c,{id}) {
  if (!ayniKaynak(c) || !c.kullanici) return hataSayfasi(c,403);
  const p=await projeBul(c,id);
  if (!p) return hataSayfasi(c,404);
  if (Number(c.istek.headers.get("content-length"))>33*1024*1024) return hataSayfasi(c,413);
  const f=await formOku(c);
  const kod=oku(f,"islem"), not=oku(f,"not"), db=c.env.DB;
  const sahip=c.kullanici.id===p.sahip, admin=yonetici(c);
  const no=tam(oku(f,"bolum"))||1;
  const inceleme=incelemeMi(c);
  if (inceleme && !["ret","yayimla"].includes(kod)) return hataSayfasi(c,403);
  const don=mesaj=>geri(c,projeYolu(p.id,inceleme)+"?bolum="+no,mesaj);
  if (String(p.adim)!==f.get("adim")) return don("Proje değişmiş. Son sürümü kontrol et.");
  if (not.length>1500) return don("Notun en fazla 1.500 karakter olabilir.");
  if (p.talep && p.odeme!=="odendi") return don("Siparişin ödeme durumu işlem için uygun değil.");
  const bs=await bolumler(db,p,p.surum);
  const b=bs.find(x=>x.no===no);
  if (!b) return hataSayfasi(c,404);
  const dolu=bs.length && bs.every(x=>x.adet>0);
  let is;
  if (kod==="yukle" && duzenler(c,p)) return yukle(c,p,b,f,don);
  if (kod==="sil" && duzenler(c,p)) {
    const a=await db.prepare("SELECT * FROM creator_paneller WHERE id=? AND bolum=? AND surum=?")
      .bind(tam(oku(f,"panel")),b.id,p.surum).first();
    if (!a || f.get("onay")!=="1") return don("Paneli silmek için onay ver.");
    is=degistir(db,p);
    is.liste.push(db.prepare("DELETE FROM creator_paneller WHERE id=? AND EXISTS (SELECT 1 FROM creator_projeler WHERE islem=?)").bind(a.id,is.token));
    if (await is.uygula()) await artikSil(c,a.anahtar);
    else return don("Proje değişmiş. Güncel sırayı kontrol et.");
    return don("Panel listesi güncellendi.");
  } else if (kod==="bolum" && duzenler(c,p) && !p.talep && bs.length<100 && dolu) {
    is=degistir(db,p);
    is.liste.push(db.prepare("INSERT INTO creator_bolumler(proje,no) SELECT id,? FROM creator_projeler WHERE islem=?")
      .bind(bs.length+1,is.token));
    if (await is.uygula()) return yonlendir(c,projeYolu(p.id)+"?bolum="+(bs.length+1));
    return don("Proje değişmiş.");
  } else if (kod==="bos-bolum-sil" && duzenler(c,p) && !p.talep && !b.adet && no>1 && bs.length===no) {
    is=degistir(db,p);
    is.liste.push(db.prepare("DELETE FROM creator_bolumler WHERE id=? AND proje=(SELECT id FROM creator_projeler WHERE islem=?)")
      .bind(b.id,is.token));
    if (await is.uygula()) return yonlendir(c,projeYolu(p.id)+"?bolum="+(no-1));
    return don("Proje değişmiş.");
  } else if (kod==="teslim" && p.talep && duzenler(c,p)) {
    if (!dolu || (p.surum===1 && bs.some(x=>x.adet!==p.hedef))) return don("İlk teslimde her bölümün siparişteki panel sayısını tamamla. Revizyonda bölüm boş kalamaz.");
    if (f.get("onay")!=="1") return don("Kalite kontrolünü onayla.");
    is=degistir(db,p,{ durum:"teslim",teslim:p.surum },not||"Kalite kontrolü tamamlandı. Eser özel olarak teslim edildi.");
    is.liste.push(db.prepare(`UPDATE studio_talepler SET durum='yanitlandi',guncelleme=?,
      yanit=CASE WHEN yanit='' THEN 'Özel teslimatını üretici panelinden inceleyebilirsin.' ELSE yanit END
      WHERE id=(SELECT talep FROM creator_projeler WHERE islem=?)`).bind(Date.now(),is.token));
  } else if (kod==="revizyon" && sahip && p.talep && ["teslim","ret"].includes(p.durum)) {
    const a=await db.prepare("SELECT id FROM creator_paneller WHERE bolum=? AND surum=? ORDER BY sira").bind(b.id,p.teslim).all();
    const sira=a.results.findIndex(x=>x.id===tam(oku(f,"panel")))+1;
    const tur=oku(f,"tur");
    if (!sira || !["sil","degistir"].includes(tur) || !not) return don("Paneli, işlem türünü ve değişiklik notunu belirt.");
    is=degistir(db,p,{ durum:"revizyon",surum:p.surum+1 },
      `Bölüm ${no}, panel ${sira} · ${tur==="sil"?"Silme":"Değişiklik"} talebi — ${not}`);
    is.liste.push(db.prepare(`INSERT INTO creator_paneller(bolum,surum,sira,anahtar,genislik,yukseklik,boyut)
      SELECT a.bolum,p.surum,a.sira,a.anahtar,a.genislik,a.yukseklik,a.boyut FROM creator_paneller a
      JOIN creator_bolumler b ON b.id=a.bolum JOIN creator_projeler p ON p.id=b.proje
      WHERE p.islem=? AND a.surum=p.teslim`).bind(is.token));
  } else if (kod==="onay" && sahip && ["teslim","taslak"].includes(p.durum)) {
    if (!dolu || f.get("onay")!=="1") return don("Her bölüme panel ekle ve son sürümü onayla.");
    is=degistir(db,p,{durum:"onay",teslim:p.surum},"Son sürüm eser sahibi tarafından onaylandı.");
  } else if (kod==="ozel" && sahip && ["onay","ret","basvuru"].includes(p.durum)) {
    is=degistir(db,p,{durum:"ozel"},"Eser özel olarak saklandı.");
  } else if (kod==="duzenle" && sahip && !p.talep && ["onay","ozel","ret"].includes(p.durum)) {
    is=degistir(db,p,{durum:"taslak",teslim:0},"Eser yeniden düzenlemeye açıldı.");
  } else if (kod==="basvuru" && sahip && ["onay","ozel","ret"].includes(p.durum)) {
    const imza=oku(f,"imza"),ozet=oku(f,"ozet");
    const ayarlar=bs.map(x=>yayinAyar(f,x));
    if (f.get("onay")!=="1" || !imza || imza.length>60 || !ozet || ozet.length>1000 || !dolu || ayarlar.some(x=>!x))
      return don("Yayın bilgilerini kontrol et. Ücretsiz bölümlerde 0, diğer modellerde 5, 10, 15, 20 veya 30 jeton seç.");
    is=degistir(db,p,{durum:"basvuru",imza,ozet},"Yayın başvurusu yöneticiye gönderildi.");
    is.liste.push(db.prepare(`UPDATE creator_bolumler AS b SET (ad,model,fiyat,gun)=(
      SELECT json_extract(j.value,'$.ad'),json_extract(j.value,'$.model'),json_extract(j.value,'$.fiyat'),json_extract(j.value,'$.gun')
      FROM json_each(?) j WHERE json_extract(j.value,'$.no')=b.no)
      WHERE proje=(SELECT id FROM creator_projeler WHERE islem=?)`).bind(JSON.stringify(ayarlar),is.token));
  } else if (kod==="ret" && admin && (!sahip || inceleme) && p.durum==="basvuru" && not) {
    is=degistir(db,p,{durum:"ret"},not);
    return geri(c,"/yonetim/creator",await is.uygula()?"Değişiklik isteği eser sahibine iletildi.":"Başvuru değişmiş. Listeyi kontrol et.");
  } else if (kod==="yayimla" && admin && (!sahip || inceleme) && p.durum==="basvuru" && dolu && p.surum===p.teslim) {
    const yas=oku(f,"yas");
    if (f.get("onay")!=="1" || !["7+","13+","16+","18+"].includes(yas)) return don("Yaş grubunu seçip yayın onayı ver.");
    is=degistir(db,p,{durum:"yayinda"},"Yönetici onayıyla yayımlandı.");
    yayimla(db,p,is,yas);
  } else return hataSayfasi(c,403);
  return don(await is.uygula() ? "Proje güncellendi." : "Bu işlem daha önce yapılmış veya proje değişmiş.");
}
