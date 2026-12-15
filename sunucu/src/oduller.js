import { profilKoleksiyonu } from "./koleksiyon.js";
import { GUN_MS, trGunAnahtari } from "./yardimci.js";
import { rastgeleJeton } from "./oturum.js";
import { yonlendir } from "./cekirdek.js";
import { erisimDurumu } from "./erisim.js";

export const DAMGA_HEDEFI = 5;
export const DAVET_ODULU = 5;
const kodDeseni = /^[\w-]{22}$/;

export async function gunlukGiris(db, id, zaman = Date.now()) {
  const gun = trGunAnahtari(zaman);
  const [, odul] = await db.batch([
    db.prepare("INSERT OR IGNORE INTO giris_gunleri (kullanici_id, gun) VALUES (?, ?)").bind(id, gun),
    db.prepare(`INSERT OR IGNORE INTO cuzdan (kullanici_id, miktar, neden, referans, olusturma)
      SELECT ?1, 1, 'bonus', ?2, ?3 WHERE changes() = 1
      AND (SELECT COUNT(*) FROM giris_gunleri WHERE kullanici_id = ?1) % ?4 = 0`)
      .bind(id, "damga:" + gun, zaman, DAMGA_HEDEFI)
  ]);
  return Boolean(odul.meta.changes);
}

export async function davetBaglantisi(c, { kod }) {
  if (c.kullanici || !c.ozellik.jeton) return yonlendir(c, "/");
  const varMi = kodDeseni.test(kod) && await c.env.DB.prepare("SELECT 1 FROM davet_kodlari WHERE kod = ?").bind(kod).first();
  if (varMi) c.ekBasliklar.push(["set-cookie", `vt_davet=${kod}; Path=/; HttpOnly; SameSite=Lax; Max-Age=604800${c.guvenli ? "; Secure" : ""}`]);
  return yonlendir(c, "/kayit");
}

// Aynı işlemde, yalnızca yeni hesap için oluşturulan karşılama hediyesinden sonra çalışır.
export function davetiBagla(c, islemler, eposta) {
  const kod = c.cerezler.vt_davet;
  if (!kodDeseni.test(kod || "")) return;
  islemler.push(c.env.DB.prepare(`INSERT OR IGNORE INTO davetler (yeni, davetci, kimlik)
    SELECT k.id, d.kullanici_id, ? FROM kullanicilar k JOIN davet_kodlari d ON d.kod = ?
    WHERE k.eposta = ? AND k.id != d.kullanici_id AND changes() = 1`)
    .bind(rastgeleJeton(), kod, eposta));
  c.ekBasliklar.push(["set-cookie", "vt_davet=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0"]);
}

export async function ilerlemeBolumu(c, bolumId, zaman) {
  const db = c.env.DB;
  const id = c.kullanici.id;
  const b = await db.prepare(`SELECT b.id, b.seri_id, s.bicim, b.yayin, b.erisim, b.serbest, b.fiyat, l.bolum_id AS acildi
    FROM bolumler b JOIN seriler s ON s.id = b.seri_id
    LEFT JOIN kilitler l ON l.bolum_id = b.id AND l.kullanici_id = ?
    WHERE b.id = ? AND b.durum = 'yayinda' AND b.yayin <= ?
    AND (s.bicim = 'dikey-dizi' OR b.sayfa_sayisi > 0)
    AND s.durum IN ('devam','tamamlandi')`).bind(id, bolumId, zaman).first();
  if (!b || (b.bicim === "dikey-dizi" && !c.ozellik.dikeyDizi)) return null;
  return erisimDurumu(b, { simdi: zaman, ozellik: c.ozellik, acildi: Boolean(b.acildi) }).acik ? b : null;
}

export async function bolumBitir(c, bolumId, zaman = Date.now(), { ilkKayit = false } = {}) {
  const b = await ilerlemeBolumu(c, bolumId, zaman);
  if (b?.bicim !== "webtoon") return false;
  const yeni = await okumaGunuKaydet(c, b.id, zaman, ilkKayit);
  if (yeni) await profilKoleksiyonu(c.env.DB, c.kullanici.id, b.seri_id);
  return yeni;
}

// Eski istemciler yalnızca en yüksek oranı gönderebilir. Bu veri ilk bitirmeyi
// doğrular, sonraki günlerde yeni bir okuma yapıldığını göstermez.
async function okumaGunuKaydet(c, bolumId, zaman, ilkKayit) {
  const db = c.env.DB, id = c.kullanici.id;
  const islemler = [db.prepare(`INSERT OR IGNORE INTO okuma_gunleri (kullanici_id, gun, bolum_id)
    SELECT ?1, ?2, ?3 WHERE ?4=0 OR NOT EXISTS (
      SELECT 1 FROM okuma_gunleri WHERE kullanici_id=?1 AND bolum_id=?3)`)
    .bind(id, trGunAnahtari(zaman), bolumId, Number(ilkKayit))];
  if (c.ozellik.jeton) {
    islemler.push(
      db.prepare(`UPDATE davetler SET odul_zamani = ?1 WHERE yeni = ?2 AND odul_zamani IS NULL AND changes() = 1
        AND EXISTS (SELECT 1 FROM okuma_gunleri WHERE kullanici_id = ?2 AND gun != ?3 AND bolum_id != ?4)`)
        .bind(zaman, id, trGunAnahtari(zaman), bolumId),
      db.prepare(`INSERT INTO cuzdan (kullanici_id, miktar, neden, referans, olusturma)
        SELECT davetci, ?, 'bonus', 'davet:' || kimlik, odul_zamani FROM davetler WHERE yeni = ? AND changes() = 1`)
        .bind(DAVET_ODULU, id)
    );
  }
  const [sonuc] = await db.batch(islemler);
  return Boolean(sonuc.meta.changes);
}

export function seriHesapla(gunler, zaman = Date.now()) {
  let son, seri = 0, rekor = 0;
  for (const gun of gunler) {
    const tarih = Date.parse(gun);
    seri = tarih - son === GUN_MS ? seri + 1 : 1;
    rekor = Math.max(rekor, seri);
    son = tarih;
  }
  const bugun = Date.parse(trGunAnahtari(zaman));
  return { seri: bugun - son <= GUN_MS ? seri : 0, rekor, bugun: bugun === son };
}

export async function okurOzeti(c, okuma) {
  const db = c.env.DB;
  const id = c.kullanici.id;
  if (c.ozellik.jeton) await db.prepare("INSERT OR IGNORE INTO davet_kodlari (kullanici_id, kod) VALUES (?, ?)")
    .bind(id, rastgeleJeton().slice(0, 22)).run();
  const [ozet, gunler] = await Promise.all([
    db.prepare(`SELECT
      (SELECT kod FROM davet_kodlari WHERE kullanici_id = ?1) kod,
      (SELECT COUNT(*) FROM giris_gunleri WHERE kullanici_id = ?1) damga,
      (SELECT COUNT(*) FROM davetler WHERE davetci = ?1 AND odul_zamani IS NOT NULL) davet,
      (SELECT COUNT(*) FROM davetler WHERE davetci = ?1 AND odul_zamani IS NULL) bekleyen,
      (SELECT COUNT(DISTINCT bolum_id) FROM okuma_gunleri WHERE kullanici_id = ?1) bolum,
      (SELECT COUNT(*) FROM abonelikler WHERE kullanici_id = ?1) abonelik,
      (SELECT COUNT(*) FROM okur_kanallari WHERE kullanici_id = ?1 AND tur = 'push') cihaz,
      (SELECT onay IS NULL FROM okur_kanallari WHERE kullanici_id = ?1 AND tur = 'eposta') posta`).bind(id).first(),
    okuma ? null : db.prepare("SELECT DISTINCT gun FROM okuma_gunleri WHERE kullanici_id = ? ORDER BY gun").bind(id).all()
  ]);
  return { ...ozet, ...(okuma || seriHesapla(gunler.results.map(r => r.gun))) };
}
