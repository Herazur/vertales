import { ozellikler } from "./cekirdek.js";
import { erisimDurumu } from "./erisim.js";
import { bolumUrl, medyaUrl, seriUrl } from "./sayfalar/bilesenler.js";
import { GUN_MS, hexRenk } from "./yardimci.js";
import { discordIstegi, discordKimligi, discordMesajiSil, discordNonce, ekipKanaliMi, etiketsiz, mesajYolu } from "./discord-api.js";
import { discordRolleriniEsitle } from "./discord-roller.js";
import { discordOkurlariEsitle } from "./discord-okur-rolleri.js";

export const DISCORD_CRON = "*/5 * * * *";
const BES_DAKIKA = 300e3;
const YONETIM = { yorum: "/yonetim/yorumlar", basvuru: "/yonetim/basvurular", satis: "/yonetim/gelir", iade: "/yonetim/gelir" };
const GUNLUK_BASLIKLARI = { yorum: "Onay bekleyen yorum", basvuru: "Yeni yaratıcı başvurusu", satis: "Jeton satışı", iade: "Jeton iadesi", hata: "Sunucu hatası" };
const ETKINLIKLER = { seri: "Yeni seri", erken: "Erken erişim", ucretsiz: "Şimdi herkese ücretsiz" };

export const discordSite = env => (env.DISCORD_SITE_URL || "https://vertales.com").replace(/\/$/, "");
const siteUrl = (env, yol) => new URL(yol, discordSite(env)).href;
const kirp = (metin, sinir) => metin?.slice(0, sinir) || undefined;
const takipcilereYayimla = (env, tur) => env.DISCORD_DUYURU_YAYIMLA !== "0" && (tur === "duyuru" || tur === "seri");

export function seriKarti(env, seri, bolum, etkinlik) {
  const gorsel = bolum?.kucuk || seri.kare || seri.kapak;
  const medyaKok = (env.MEDYA_URL || "/medya").replace(/\/$/, "");
  const baslik = bolum ? `${seri.ad} · Bölüm ${bolum.no}${bolum.ad ? `: ${bolum.ad}` : ""}` : seri.ad;
  const ucretsiz = etkinlik === "erken" && bolum.serbest ? `\nÜcretsiz erişim <t:${Math.floor(bolum.serbest / 1000)}:F>` : "";
  return {
    title: kirp(baslik, 256),
    url: siteUrl(env, bolum ? bolumUrl(seri, bolum) : seriUrl(seri)),
    description: bolum ? ucretsiz.trim() || undefined : kirp(seri.ozet, 300),
    color: parseInt(hexRenk(seri.renk).slice(1), 16),
    author: etkinlik ? { name: etkinlik === "seri" && seri.durum === "yakinda" ? "Yakında" : ETKINLIKLER[etkinlik] || "Yeni bölüm" } : undefined,
    thumbnail: { url: siteUrl(env, medyaUrl({ medyaKok }, gorsel) || "/vertales-logo.png") },
    footer: { text: `${seri.yas} · Vertales` }
  };
}

function kartMesaji(kart, rol) {
  const etiket = discordKimligi(rol);
  return { content: etiket ? `<@&${rol}>` : "", embeds: [kart], allowed_mentions: etiket ? { parse: [], roles: [rol] } : etiketsiz };
}

function olaylariHazirla(env, ozellik, seriler, bolumler, duyurular, kayitlar, simdi) {
  const olaylar = [];
  const seriHaritasi = new Map(seriler.map(seri => [seri.id, seri]));
  for (const seri of seriler) {
    olaylar.push({ olay: `seri:${seri.id}:${seri.olusturma}`, tur: "seri", kanal: env.DISCORD_DUYURU_KANALI_ID,
      icerik: kartMesaji(seriKarti(env, seri, null, "seri"), env.DISCORD_DUYURU_ROL_ID) });
  }
  for (const bolum of bolumler) {
    const seri = seriHaritasi.get(bolum.seri_id);
    if (!seri || bolum.yayin > simdi || !(seri.bicim === "webtoon" ? bolum.sayfa_sayisi > 0 : bolum.video_url)) continue;
    const erisim = erisimDurumu(bolum, { simdi, ozellik });
    if (erisim.tur === "yakinda" || erisim.tur === "kapali") continue;
    const kimlik = `${bolum.id}:${bolum.olusturma}`;
    const ilk = kayitlar.get(`bolum:${kimlik}`);
    const ucretsiz = erisim.tur === "ucretsiz" && (ilk?.tur === "erken" || (bolum.erisim === "erken" && bolum.serbest > bolum.yayin));
    const bolumOlayi = (onEk, tur) => ({ olay: `${onEk}:${kimlik}`, tur, kanal: env.DISCORD_BOLUM_KANALI_ID,
      icerik: kartMesaji(seriKarti(env, seri, bolum, tur), seri.discord_rol_id) });
    if (!ucretsiz || ilk?.mesaj_id || ilk?.atlandi) {
      olaylar.push(bolumOlayi("bolum", erisim.tur === "erken" || ucretsiz ? "erken" : "bolum"));
    }
    if (ucretsiz) olaylar.push(bolumOlayi("ucretsiz", "ucretsiz"));
  }
  for (const duyuru of duyurular) {
    olaylar.push({ olay: `duyuru:${duyuru.id}`, tur: "duyuru", kanal: env.DISCORD_DUYURU_KANALI_ID,
      icerik: kartMesaji({ title: duyuru.baslik, description: duyuru.metin, color: 0x8b5cff,
        url: siteUrl(env, `/duyurular/${duyuru.id}`), timestamp: new Date(duyuru.yayin).toISOString() }, env.DISCORD_DUYURU_ROL_ID) });
  }
  return olaylar;
}

async function gunlukOlaylari(env, baslangic, simdi) {
  if (!discordKimligi(env.DISCORD_GUNLUK_KANALI_ID)) return [];
  const altSinir = Math.max(simdi - 7 * GUN_MS, baslangic);
  const { results } = await env.DB.prepare(`
    SELECT 'yorum:' || id || ':' || olusturma AS olay, 'yorum' AS tur, NULL AS ayrinti FROM yorumlar WHERE onay_bekliyor = 1 AND olusturma > ?1
    UNION ALL SELECT 'basvuru:' || id || ':' || olusturma, 'basvuru', NULL FROM basvurular WHERE durum = 'yeni' AND olusturma > ?1
    UNION ALL SELECT 'satis:' || id, 'satis', jeton || ' jeton' FROM odemeler WHERE test = 0 AND odeme_zamani > ?1
    UNION ALL SELECT 'iade:' || id, 'iade', jeton || ' jeton' FROM odemeler WHERE test = 0 AND iade_zamani > ?1 AND durum = 'iade'
    UNION ALL SELECT 'hata:' || zaman, 'hata', adet || ' sunucu hatası (5 dakikalık aralık)' FROM discord_site_hatalari
       WHERE zaman + 300000 > ?1 AND zaman + 300000 <= ?2
  `).bind(altSinir, simdi).all();
  return results.map(o => ({ ...o, kanal: env.DISCORD_GUNLUK_KANALI_ID,
    icerik: kartMesaji({ title: GUNLUK_BASLIKLARI[o.tur], description: o.ayrinti || undefined,
      url: YONETIM[o.tur] ? siteUrl(env, YONETIM[o.tur]) : undefined, color: 0x8b5cff }) }));
}

export async function discordSiteHatasi(env, simdi = Date.now()) {
  if (!env.DISCORD_BOT_TOKEN || !discordKimligi(env.DISCORD_GUNLUK_KANALI_ID)) return;
  const zaman = Math.floor(simdi / BES_DAKIKA) * BES_DAKIKA;
  await env.DB.prepare(`INSERT INTO discord_site_hatalari (zaman) VALUES (?)
    ON CONFLICT (zaman) DO UPDATE SET adet = adet + 1`).bind(zaman).run();
}

async function bildirimiIsle(env, { aday, kayit }, simdi) {
  const db = env.DB;
  const olay = aday?.olay ?? kayit.olay;
  const tur = aday?.tur ?? kayit.tur;
  const surum = kayit?.surum ?? 0;
  let mesaj = kayit?.mesaj_id;
  let kanal = kayit?.kanal_id;
  try {
    if (!aday) {
      await discordMesajiSil(env, kanal, mesaj);
      await db.prepare(`UPDATE discord_bildirimleri SET mesaj_id = NULL, kanal_id = NULL, icerik = NULL, yayimlandi = 0,
        surum = surum + 1, tekrar = 0, deneme = 0 WHERE olay = ?`).bind(olay).run();
      return false;
    }
    const icerik = JSON.stringify(aday.icerik);
    if (mesaj && kayit.icerik !== icerik) {
      try {
        await discordIstegi(env, mesajYolu(kanal, mesaj), "PATCH", { ...aday.icerik, allowed_mentions: etiketsiz });
      } catch (hata) {
        if (hata.durum !== 404) throw hata;
        await db.prepare("UPDATE discord_bildirimleri SET atlandi = 1, mesaj_id = NULL WHERE olay = ?").bind(olay).run();
        return false;
      }
    } else if (!mesaj) {
      kanal = aday.kanal;
      const sonuc = await discordIstegi(env, mesajYolu(kanal), "POST", {
        ...aday.icerik, nonce: await discordNonce(`${olay}:${surum}`), enforce_nonce: true
      });
      mesaj = sonuc.id;
    }
    if (!kayit?.mesaj_id || kayit.icerik !== icerik) {
      await db.prepare(`INSERT INTO discord_bildirimleri (olay, tur, kanal_id, mesaj_id, icerik, surum) VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT (olay) DO UPDATE SET tur = excluded.tur, kanal_id = excluded.kanal_id, mesaj_id = excluded.mesaj_id,
        icerik = excluded.icerik, tekrar = 0, deneme = 0`).bind(olay, tur, kanal, mesaj, icerik, surum).run();
    }
    if (takipcilereYayimla(env, tur) && !kayit?.yayimlandi) {
      try { await discordIstegi(env, `${mesajYolu(kanal, mesaj)}/crosspost`, "POST"); }
      catch (hata) { if (hata.kod !== 40033) throw hata; }
      await db.prepare("UPDATE discord_bildirimleri SET yayimlandi = 1, tekrar = 0, deneme = 0 WHERE olay = ?").bind(olay).run();
    }
    return false;
  } catch (hata) {
    const deneme = (kayit?.deneme ?? 0) + 1;
    const gecikme = hata.durum === 429 ? hata.bekleme : Math.min(1800e3, 2 ** deneme * 30e3);
    await db.prepare(`INSERT INTO discord_bildirimleri (olay, tur, deneme, tekrar) VALUES (?, ?, ?, ?)
      ON CONFLICT (olay) DO UPDATE SET deneme = excluded.deneme, tekrar = excluded.tekrar`)
      .bind(olay, tur, deneme, simdi + gecikme).run();
    console.warn(JSON.stringify({ olay: "discord_bildirim_hatasi", tur, durum: hata.durum || "baglanti" }));
    return hata.durum === 429;
  }
}

export async function discordGorevi(env, simdi = Date.now()) {
  if (!env.DISCORD_BOT_TOKEN || !discordKimligi(env.DISCORD_DUYURU_KANALI_ID) || !discordKimligi(env.DISCORD_BOLUM_KANALI_ID)) return;
  const db = env.DB;
  const kilitBitis = Date.now() + 240e3;
  const ayar = await db.prepare("UPDATE discord_ayarlar SET kilit = ?1 WHERE id = 1 AND kilit <= ?2 RETURNING *")
    .bind(kilitBitis, Date.now()).first();
  if (!ayar) return;
  try {
    const ozellik = ozellikler(env);
    const [seriSonucu, bolumSonucu, duyuruSonucu, bildirimSonucu] = await db.batch([
      db.prepare(`SELECT id, slug, ad, bicim, yas, durum, ozet, renk, kapak, kare, olusturma, discord_rol_id FROM seriler
        WHERE durum != 'taslak' AND (bicim = 'webtoon' OR ? = 1) ORDER BY id`).bind(Number(ozellik.dikeyDizi)),
      db.prepare(`SELECT id, seri_id, no, ad, yayin, erisim, fiyat, serbest, kucuk, sayfa_sayisi, video_url, olusturma
        FROM bolumler WHERE durum = 'yayinda' AND yayin <= ? ORDER BY yayin, id`).bind(simdi),
      db.prepare("SELECT id, baslik, metin, yayin FROM duyurular WHERE kaldirildi IS NULL AND yayin <= ? ORDER BY yayin, id").bind(simdi),
      db.prepare("SELECT olay, tur, kanal_id, mesaj_id, icerik, atlandi, yayimlandi, surum, deneme, tekrar FROM discord_bildirimleri")
    ]);
    try { await discordRolleriniEsitle(env, ayar, seriSonucu.results); }
    catch (hata) { console.warn(JSON.stringify({ olay: "discord_rol_esitleme_hatasi", durum: hata.durum || "baglanti", neden: hata.name })); }
    try { await discordOkurlariEsitle(env, simdi); }
    catch (hata) { console.warn(JSON.stringify({ olay: "discord_okur_esitleme_hatasi", durum: hata.durum || "yapilandirma" })); }
    const kayitlar = new Map(bildirimSonucu.results.map(k => [k.olay, k]));
    const olaylar = olaylariHazirla(env, ozellik, seriSonucu.results, bolumSonucu.results, duyuruSonucu.results, kayitlar, simdi);
    if (ayar.baslangic === null) {
      await db.batch([
        db.prepare(`INSERT OR IGNORE INTO discord_bildirimleri (olay, tur, atlandi)
          SELECT json_extract(value, '$.olay'), json_extract(value, '$.tur'), 1 FROM json_each(?)`)
          .bind(JSON.stringify(olaylar.map(({ olay, tur }) => ({ olay, tur })))),
        db.prepare("UPDATE discord_ayarlar SET baslangic = ? WHERE id = 1").bind(simdi)
      ]);
      return;
    }
    const adaylar = new Map(olaylar.map(o => [o.olay, o]));
    const silecekler = bildirimSonucu.results.filter(k => k.mesaj_id && !k.atlandi && !adaylar.has(k.olay) && !(k.tur in GUNLUK_BASLIKLARI));
    const gunluk = (await gunlukOlaylari(env, ayar.baslangic, simdi)).filter(o => !kayitlar.get(o.olay)?.mesaj_id);
    if (gunluk.length && discordKimligi(env.DISCORD_SUNUCU_ID)) {
      try {
        const kanal = await discordIstegi(env, `/channels/${env.DISCORD_GUNLUK_KANALI_ID}`);
        if (ekipKanaliMi(kanal, env.DISCORD_SUNUCU_ID)) olaylar.push(...gunluk);
        else console.warn(JSON.stringify({ olay: "discord_gunluk_kanali_ozel_degil" }));
      } catch (hata) { console.warn(JSON.stringify({ olay: "discord_gunluk_kanali_dogrulanamadi", durum: hata.durum || "baglanti" })); }
    }
    const isler = silecekler.map(kayit => ({ kayit }));
    for (const aday of olaylar) {
      const kayit = kayitlar.get(aday.olay);
      if (kayit?.atlandi || !discordKimligi(aday.kanal)) continue;
      if (kayit?.mesaj_id && kayit.icerik === JSON.stringify(aday.icerik) && (!takipcilereYayimla(env, aday.tur) || kayit.yayimlandi)) continue;
      isler.push({ aday, kayit });
    }
    for (const is of isler.filter(is => (is.kayit?.tekrar ?? 0) <= simdi).slice(0, 10)) {
      if (await bildirimiIsle(env, is, simdi)) break;
    }
  } finally {
    await db.prepare("UPDATE discord_ayarlar SET kilit = 0 WHERE id = 1 AND kilit = ?").bind(kilitBitis).run();
  }
}
