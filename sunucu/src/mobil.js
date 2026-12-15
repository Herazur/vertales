import { creatorErisim } from "./creator-erisim.js";
import {temizle,ilerle} from './ortak.js';
import {okurIslem} from './web-okur.js';
import { silinebilir,gunlukAc } from './premium.js';
import { sifrePostasiAcik, sinirliPosta } from "./sifre-postasi.js";
import { ayniKaynak, json, jsonOku, yonlendir } from "./cekirdek.js";
import { appleIptal, appleHazir, mobilKayit, silmeKimligi } from "./mobil-kimlik.js";
import {profil} from './mobil-profil.js';
import { topluluk } from "./mobil-topluluk.js";
import {indirim,topluAc,kodKullan} from './mobil-kampanya.js';
import { magazaBilgisi, satinAl,premium } from "./mobil-magaza.js";
import { sifreTalebi, hesapOlustur, girisDogrula } from "./sayfalar/hesap.js";
import { bolumKilidiAc } from "./sayfalar/genel.js";
import { sayfa } from "./sayfalar/kabuk.js";
import { html } from "./html.js";
import { erisimDurumu } from "./erisim.js";
import { gunlukGiris, DAMGA_HEDEFI, okurOzeti, bolumBitir } from "./oduller.js";
import { sha256Hex, rastgeleJeton, oturumAc, mobilOturum, oturumKapat } from "./oturum.js";
import { trGunAnahtari } from "./yardimci.js";
import { bakiye, aboneOlunanlar, bolumSayfalari, cuzdanHareketleri, seriler } from "./veri.js";
import { expoAdresi } from "./mobil-bildirim.js";

const hata = (c, metin, durum = 400) => json(c, { hata: metin }, durum);
const kodDeseni = /^[\w-]{43}$/;
const kanitDeseni = /^[a-f0-9]{64}$/;

// Uygulamada üretilen sır cihaza özeldir. Tarayıcıya yalnızca SHA-256 özeti gider.
export async function mobilOnay(c) {
  const kanit = c.sorgu.get("kanit");
  if (!kanitDeseni.test(kanit || "")) return hata(c, "Geçersiz bağlantı.");
  const yol = "/mobil/bagla?kanit=" + kanit;
  if (!c.kullanici) return yonlendir(c, "/giris?devam=" + encodeURIComponent(yol));
  if (c.istek.method !== "POST") {
    return sayfa(c, { baslik: "Vertales mobil", robots: "noindex", govde: html`
      <div class="kap"><div class="form-kart">
        <h1>Uygulamada devam et</h1>
        <p class="form-alt">${c.kullanici.ad} olarak Vertales uygulamasına giriş yapacaksın. Yalnızca kendi cihazında başlattığın girişi onayla.</p>
        <form method="post" action="${yol}"><button class="btn btn-ana btn-tam" type="submit">Girişi onayla</button></form>
      </div></div>` });
  }
  if (!ayniKaynak(c)) return hata(c, "İstek doğrulanamadı.", 403);
  const kod = rastgeleJeton();
  await c.env.DB.prepare("INSERT INTO mobil_kodlar VALUES (?,?,?,?)")
    .bind(await sha256Hex(kod), kanit, c.kullanici.id, Date.now() + 120000).run();
  // Tarayıcının form-action kısıtlamasına takılmamak için ayrı bir sayfada sabit uygulama bağlantısı.
  c.ekBasliklar.push(["cache-control", "no-store"]);
  return sayfa(c, { baslik: "Giriş onaylandı", robots: "noindex", govde: html`
    <div class="kap"><div class="form-kart"><h1>Giriş onaylandı</h1>
      <a class="btn btn-ana btn-tam" href="vertales://oturum?kod=${kod}">Vertales’e dön</a>
    </div></div>` });
}

async function giris(c, veri, islem) {
  let id;
  if(islem==="kayit" || islem==="kimlik") {
    if ((islem==="kimlik")!==["apple","google"].includes(veri.tur)) return hata(c,"Geçersiz giriş türü.");
    const sonuc=await mobilKayit(c,veri,hesapOlustur);
    if(!sonuc.id) return hata(c,sonuc.hata,sonuc.durum??400);
    id=sonuc.id;
  } else if (islem === "giris") {
    const eposta = String(veri.eposta || "").trim().toLowerCase();
    const sifre = String(veri.sifre || "");
    if (!eposta || !sifre || eposta.length > 120 || sifre.length > 200) return hata(c, "E-posta ve şifreni kontrol et.");
    const sonuc = await girisDogrula(c, eposta, sifre);
    if (!sonuc.id) return hata(c, sonuc.hata);
    id = sonuc.id;
  } else if (kodDeseni.test(veri.kod) && kanitDeseni.test(veri.sir)) {
    const kayit = await c.env.DB.prepare("DELETE FROM mobil_kodlar WHERE ozet=? AND kanit=? AND bitis>? RETURNING kullanici_id")
      .bind(await sha256Hex(veri.kod), await sha256Hex(veri.sir), Date.now()).first();
    id = kayit?.kullanici_id;
  }
  if (!id) return hata(c, "Bağlantının süresi doldu. Yeniden giriş yap.");
  // Silinen hesabın sayısal kimliği tekrar kullanılsa da eski indirmelere ulaşılmasın.
  const kayit = await c.env.DB.prepare("SELECT olusturma FROM kullanicilar WHERE id=?").bind(id).first();
  if (!kayit) return hata(c,"Hesap bulunamadı.",401);
  return json(c, { token: await oturumAc(c.env, id, true), id, scope: id + "-" + kayit.olusturma });
}

const bolumSec = `SELECT b.id,b.seri_id,b.no,b.ad,b.kucuk,b.yayin,b.erisim,b.serbest,b.fiyat,b.sayfa_sayisi,
  CASE WHEN k.bolum_id IS NOT NULL OR ${creatorErisim("b.id","?1","?2")} THEN b.id END AS acildi, i.konum, i.en_fazla, i.guncelleme
  FROM bolumler b JOIN seriler s ON s.id=b.seri_id
  LEFT JOIN kilitler k ON k.kullanici_id=?1 AND k.bolum_id=b.id
  LEFT JOIN ilerleme i ON i.kullanici_id=?1 AND i.bolum_id=b.id
  WHERE s.bicim='webtoon' AND s.durum IN ('devam','tamamlandi') AND b.durum='yayinda'
    AND b.sayfa_sayisi>0 AND b.yayin<=?2`;
const erisim = (c,b) => erisimDurumu(b, { ozellik: c.ozellik, acildi: Boolean(b.acildi) });

async function durum(c, id) {
  const simdi = Date.now(), db = c.env.DB;
  if (id && c.ozellik.jeton && c.kullanici.son_damga !== trGunAnahtari(simdi)) await gunlukGiris(db, id, simdi);
  const [liste, bolumler,plan] = await Promise.all([
    seriler(c.env, { dikeyDizi: false }, simdi),
    db.prepare(bolumSec + " ORDER BY b.no").bind(id, simdi).all(),
    db.prepare("SELECT seri_id, MIN(yayin) tarih FROM bolumler WHERE durum='yayinda' AND yayin>? GROUP BY seri_id").bind(simdi).all()
  ]);
  const katalog = liste.map(({id, slug, ad, yazar, turler, ozet, aciklama, yas, gun, kapak, afis, kare, one_cikan, okunma}) =>
    ({ id, slug, sonraki:plan.results.find(p=>p.seri_id===id)?.tarih,ad, yazar, turler, ozet, aciklama, yas, gun, kapak, afis, kare, one_cikan, okunma, bolumler: [] }));
  if(c.env.MOBIL_SOSYAL==="1"){
    const puanlar=await db.prepare("SELECT seri,ROUND(AVG(puan),1) ortalama,COUNT(*) adet,MAX(CASE WHEN okur=? THEN puan END) benim FROM seri_puan GROUP BY seri").bind(id).all();
    for(const s of katalog)s.puan=puanlar.results.find(p=>p.seri===s.id);
  }
  const harita = new Map(katalog.map(s => [s.id, s]));
  for (const b of bolumler.results) {
    const izin = erisim(c,b);
    if (["kapali","yakinda"].includes(izin.tur)) continue;
    const {id, no, ad, kucuk, yayin, konum, en_fazla, guncelleme, acildi} = b;
    harita.get(b.seri_id)?.bolumler.push({id, no, ad, kucuk, yayin, izin, konum, en_fazla, guncelleme, acildi: !!acildi});
  }
  let hesap = null;
  if (id) {
    const [ozet, jeton, hareket, takip, bildirim] = await Promise.all([
      okurOzeti(c), bakiye(c.env, id), cuzdanHareketleri(c.env, id), aboneOlunanlar(c.env, id),
      db.prepare("SELECT 1 FROM okur_kanallari WHERE oturum=? AND tur='push' AND adres LIKE 'Exp%'")
        .bind(await sha256Hex(mobilOturum(c.istek))).first()
    ]);
    const { seri, rekor, bugun, bolum, damga, davet, bekleyen, kod } = ozet;
    const saglayici = await db.prepare("SELECT sifre!='' AS sifre, google_sub IS NOT NULL AS google, apple_sub IS NOT NULL AS apple FROM kullanicilar WHERE id=?").bind(id).first();
    const p=c.env.MOBIL_SOSYAL==="1"?await db.prepare("SELECT rumuz,liste FROM okur_profil WHERE okur=?").bind(id).first():null;
    const webHak=await db.prepare("SELECT bitis,NOT EXISTS(SELECT 1 FROM mobil_gunluk WHERE okur=?1 AND gun=?2) hak FROM web_premium WHERE okur=?1 AND bitis>?3 AND durum='active'").bind(id,trGunAnahtari(simdi),simdi).first();
    hesap = { webHak, profil:p?{rumuz:p.rumuz,liste:JSON.parse(p.liste)}:null,id, davet, bekleyen, kod, saglayici, magaza:await magazaBilgisi(c,id), ad: c.kullanici.ad, jeton, takip, seri, rekor, bugun, bolum, damga, hedef: DAMGA_HEDEFI,
      hareket: hareket.map(({ miktar, neden, olusturma }) => ({ miktar, neden, olusturma })), bildirim: !!bildirim };
  }
  return json(c, { servis:{bakim:c.env.MOBIL_BAKIM==="1",ios:c.env.MOBIL_IOS_SURUM,android:c.env.MOBIL_ANDROID_SURUM},katalog: katalog.filter(s => s.bolumler.length), hesap, zaman: simdi, ozellik:{esitle:true,promo:c.env.MOBIL_PROMO==="1"&&c.ozellik.jeton,indirim:c.ozellik.jeton?indirim(c.env):0,sosyal:c.env.MOBIL_SOSYAL==="1",eposta:sifrePostasiAcik(c.env)&&!sinirliPosta(c.env),apns:!!(c.env.APNS_KEY&&c.env.APNS_KEY_ID&&c.env.APPLE_TEAM_ID),apple:appleHazir(c.env),google:c.env.MOBIL_GOOGLE==="1"?c.env.GOOGLE_CLIENT_ID:null,kayit:!c.env.TURNSTILE_SECRET,yorum:c.ozellik.yorum} });
}

async function takipEt(c, id, veri) {
  const db = c.env.DB;
  if (typeof veri.takip !== "boolean" || !Number.isSafeInteger(veri.seri)) return hata(c,"Geçersiz seri.");
  const ekle = db.prepare(`INSERT OR IGNORE INTO abonelikler (kullanici_id,seri_id,olusturma)
    SELECT ?,id,? FROM seriler WHERE id=? AND durum IN ('devam','tamamlandi') AND bicim='webtoon'`)
    .bind(id,Date.now(),veri.seri);
  await db.batch([
    veri.takip ? ekle : db.prepare("DELETE FROM abonelikler WHERE kullanici_id=? AND seri_id=?").bind(id,veri.seri),
    db.prepare("UPDATE seriler SET abone_sayisi=MAX(0,abone_sayisi+?) WHERE id=? AND changes()=1")
      .bind(veri.takip ? 1 : -1,veri.seri)
  ]);
  return json(c, { tamam: true });
}

async function bildirim(c, id, token) {
  const db = c.env.DB, oturum = await sha256Hex(mobilOturum(c.istek));
  if (token !== null && !expoAdresi(token)) return hata(c, "Bildirim anahtarı geçersiz.");
  const sil = db.prepare("DELETE FROM okur_kanallari WHERE oturum=? AND adres LIKE 'Exp%'").bind(oturum);
  if (token === null) await sil.run();
  else {
    const [,ekle] = await db.batch([sil, db.prepare(`INSERT INTO okur_kanallari (kullanici_id,tur,adres,oturum,baslangic)
      SELECT ?1,'push',?2,?3,?4 WHERE (SELECT COUNT(*) FROM okur_kanallari WHERE kullanici_id=?1 AND tur='push' AND adres!=?2)<10
      ON CONFLICT(adres) DO UPDATE SET kullanici_id=excluded.kullanici_id,oturum=excluded.oturum,baslangic=excluded.baslangic`)
      .bind(id,token,oturum,Date.now())]);
    if (!ekle.meta.changes) return hata(c, "Bildirim cihaz sınırına ulaştın.",429);
  }
  return json(c, { tamam: true });
}

export async function mobilApi(c,{ islem }) {
  const id = c.kullanici?.id ?? null;
  const get = c.istek.method === "GET";
  if (get !== ["durum","sayfalar","topluluk","engeller","listeler"].includes(islem) || (!get && !c.istek.headers.get("content-type")?.startsWith("application/json")))
    return hata(c,"Geçersiz istek.",405);
  if (Number(c.istek.headers.get("content-length"))>(islem==='avatar'?32000:16384)) return hata(c,"İstek çok büyük.",413);
  const veri = get ? {} : await jsonOku(c) || {};
  if(islem==="olcum") {
    const {olay,sistem,surum}=veri;
    if(!["acilis","bolum","indirme","yavas_acilis","yavas_bolum","kesinti","ekran_hatasi","baglanti_hatasi"].includes(olay) || !["android","ios"].includes(sistem) || !/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(surum)) return hata(c,"Geçersiz ölçüm.");
    await c.env.DB.prepare("INSERT INTO mobil_olcum(gun,sistem,surum,olay) VALUES (?,?,?,?) ON CONFLICT DO UPDATE SET adet=adet+1").bind(trGunAnahtari(Date.now()),sistem,surum,olay).run();
    return json(c,{tamam:true});
  }
  if(islem==="sifre-talebi"){
    if(!sifrePostasiAcik(c.env)) return hata(c,"E-posta hizmeti hazır değil. Destek ekibine yaz.",503);
    const mail=String(veri.eposta||"").trim().toLowerCase();
    if(mail.length>120||!/^\S+@\S+\.\S+$/.test(mail)) return hata(c,"E-posta adresini kontrol et.");
    const status=await sifreTalebi(c,mail);
    if(status===200 && sinirliPosta(c.env))return hata(c,"Otomatik gönderim sınırlı. E-posta gelmezse destek ekibine yaz.",503);
    return status===200?json(c,{tamam:true}):hata(c,"Daha sonra tekrar dene.",status);
  }
  if (["giris","kod","kayit","kimlik"].includes(islem)) return giris(c,veri,islem);
  if (!id && (c.istek.headers.has("authorization") || !get)) return hata(c,"Tekrar giriş yap.",401);
  if (islem === "durum") {
    const config=await c.env.DB.prepare("SELECT deger FROM web_ayar WHERE ad='mobil'").first();
    if(config)c.env={...c.env,...JSON.parse(config.deger)};
    return durum(c,id);
  }
  if(id&&['tik','esitle','oturumlar','avatar','ayarlar','ayar','sahne','kaldir','hedef','sure','gor'].includes(islem))return okurIslem(c,id,islem,veri);
  if (islem === "hesap-sil") {
    if(veri.onay!==true) return hata(c,"Silme onayı gerekli.");
    if (veri.tur==="apple" || veri.tur==="google") {
      if(!await silmeKimligi(c,veri)) return hata(c,"Aynı hesapla doğrula.");
    } else {
      if(typeof veri.sifre!=="string" || !veri.sifre || veri.sifre.length>200) return hata(c,"Şifre gerekli.");
      const kontrol = await girisDogrula(c,c.kullanici.eposta,veri.sifre);
      if (kontrol.id !== id) return hata(c,kontrol.hata || "Şifre doğrulanamadı.");
    }
    if (!await silinebilir(c.env,id)) return hata(c,"Önce vertales.com/premium üzerinden yenilemeyi veya açık ödeme oturumunu iptal et.",409);
    if (!await appleIptal(c.env,id)) return hata(c,"Apple erişimi kaldırılamadı. Tekrar dene.",503);
    const db = c.env.DB;
    await db.batch([
      db.prepare("UPDATE seriler SET abone_sayisi=MAX(0,abone_sayisi-1) WHERE id IN (SELECT seri_id FROM abonelikler WHERE kullanici_id=?)").bind(id),
      db.prepare("DELETE FROM kullanicilar WHERE id=?").bind(id)
    ]);
    return json(c,{ tamam:true });
  }
  if (islem === "cikis") {
    await oturumKapat(c.env,mobilOturum(c.istek));
    return json(c,{ tamam: true });
  }
  if(["profil","listeler","liste-engelle","puan"].includes(islem))return c.env.MOBIL_SOSYAL==="1"?profil(c,id,islem,veri):hata(c,"Bu özellik kapalı.",404);
  if(islem==="premium")return premium(c,id,veri);
  if(islem==="seri-ac")return topluAc(c,id,veri);
  if(islem==="promo")return kodKullan(c,id,veri);
  if (islem==="satin-al") return satinAl(c,id,veri);
  if (islem==="gecmis-sil") {
    if(!Number.isSafeInteger(veri.seri) || veri.seri<0) return hata(c,"Seri seç.");
    await temizle(c.env.DB,id,veri.seri);
    return json(c,{tamam:true});
  }
  if(islem==="engeller" || islem==="engel-kaldir") return topluluk(c,id,islem,null,veri);
  if (islem === "takip") return takipEt(c,id,veri);
  if (islem === "bildirim") return bildirim(c,id,veri.token);
  const bolum = get ? Number(c.sorgu.get("id")) : veri.bolum;
  if (!Number.isSafeInteger(bolum)) return hata(c,"Bölüm seçilmedi.");
  const bul = () => c.env.DB.prepare(bolumSec + " AND b.id=?3").bind(id,Date.now(),bolum).first();
  const b = await bul();
  if (!b) return hata(c,"Bölüm yayında değil.",404);
  const e = erisim(c,b);
  if (islem === "ac") {
    if (e.acik) return json(c,{ tamam:true });
    if (["premium","web-premium"].includes(veri.yontem) &&
        await c.env.DB.prepare("SELECT 1 FROM creator_bolumler WHERE yayin_id=?").bind(b.id).first())
      return hata(c,"Bu bölüm günlük Premium hakkıyla açılamaz.",403);
    if(veri.yontem==="web-premium")return gunlukAc(c,id,b.id);
    if(veri.yontem==="premium")return premium(c,id,veri,b.id);
    if (!["jeton","bilet"].includes(veri.yontem) || (veri.yontem === "jeton" && veri.fiyat !== e.fiyat))
      return hata(c,"Bölüm fiyatını yeniden kontrol et.",409);
    const s = await c.env.DB.prepare("SELECT id,slug,bicim FROM seriler WHERE id=?").bind(b.seri_id).first();
    await bolumKilidiAc({ ...c, ekBasliklar: [] },s,b,e,veri.yontem);
    if (!(await bul())?.acildi) return hata(c,veri.yontem === "bilet" ? "Biletin henüz hazır değil." : "Bölüm açılamadı. Bakiyeni kontrol et.",409);
    return json(c,{ tamam:true });
  }
  if (!e.acik) return hata(c,"Bu bölüm kilitli.",403);
  if (["topluluk","begen","yorum-begen","yorum","yorum-sil","sikayet","engelle"].includes(islem)) return topluluk(c,id,islem,bolum,veri);
  if (islem === "ilerleme") return ilerle(c,id,b,veri);
  if (islem !== "sayfalar") return hata(c,"İstek bulunamadı.",404);
  const sayfalar = await bolumSayfalari(c.env,b.id);
  if (sayfalar.length !== b.sayfa_sayisi) return hata(c,"Bölüm güncelleniyor.",409);
  return json(c,{ sayfalar });
}
