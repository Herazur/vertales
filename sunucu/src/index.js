// Vertales Worker giriş noktası.
import { yonlendirici } from "./yonlendirici.js";
import { ozellikler, cerezleriOku } from "./cekirdek.js";
import { sha256Hex, webOturum, mobilOturum, oturumKullanicisi } from "./oturum.js";
import { zamanliPlayIadeleri, appleBildirim } from "./mobil-magaza.js";
import { mobilSayfa } from "./mobil-sayfalar.js";
import { mobilApi, mobilOnay } from "./mobil.js";
import { medyaSun } from "./medya.js";
import { bakiye } from "./veri.js";
import { hataSayfasi } from "./sayfalar/kabuk.js";
import { FANTASTIK_WEBTOON_YOLU } from "./sayfalar/bilesenler.js";
import { studioBekleyenleriKontrolEt } from "./studio-odeme.js";
import * as Creator from "./sayfalar/creator.js";
import { yeni as creatorYeni, islem as creatorIslem, panelOku, creatorTemizle } from "./creator.js";
import * as Studio from "./sayfalar/studio.js";
import { jetonSayfasi } from "./sayfalar/jeton.js";
import { kitaplik } from "./sayfalar/kitaplik.js";
import * as G from "./sayfalar/genel.js";
import * as H from "./sayfalar/hesap.js";
import * as Y from "./sayfalar/yonetim.js";
import * as O from "./sayfalar/odeme.js";
import { discordGorevi, discordSiteHatasi, DISCORD_CRON } from "./discord.js";
import { discordEtkilesimi } from "./discord-etkilesim.js";
import { discordHesabi, discordGecis } from "./discord-okur.js";
import { duyurularSayfasi, duyuruSayfasi } from "./sayfalar/duyurular.js";
import { blog, yaziSayfasi } from "./sayfalar/blog.js";

import { davetBaglantisi, gunlukGiris } from "./oduller.js";
import { odulSayfasi } from "./sayfalar/oduller.js";
import { OKUR_CRON, okurBildirimleri, pushTercihi, postaOnay, postaTercihi } from "./okur-bildirim.js";
import { trGunAnahtari } from "./yardimci.js";

import {appleWeb,appleDonus} from './apple-web.js';
import {okur,okurApi} from './web-okur.js';
import {premiumSayfa,premiumKur,premiumTara} from './premium.js';
import {storekitTest} from './storekit-test.js';
import {panelWeb,panelIslem,duyuruGonder,postaTakip} from './web-yonetim.js';
const r = yonlendirici();
r.get('/giris/apple',appleWeb);
r.post('/giris/apple',appleWeb);
r.post('/giris/apple/donus',appleDonus);
r.get('/premium',premiumSayfa);
r.post('/premium',premiumSayfa);
r.get('/okur',okur);
r.post('/api/okur/:islem',okurApi);
r.post('/posta/olay',postaTakip);
r.post('/yonetim/api/premium',Y.korumali(premiumKur,{yalnizYonetici:true,api:true}));
r.get('/yonetim/okur',Y.korumali(panelWeb,{yalnizYonetici:true}));
r.post('/yonetim/okur',Y.korumali(panelIslem,{yalnizYonetici:true}));
r.post("/odeme/app-store", appleBildirim);
r.get("/mobil/bagla", mobilOnay);
r.post("/mobil/bagla", mobilOnay);
for(const konu of ["gizlilik","hesap-sil","destek"]) r.get("/mobil/"+konu,c=>mobilSayfa(c,{konu}));
r.get("/api/mobil/v1/:islem", mobilApi);
r.post("/api/mobil/v1/:islem", mobilApi);

// Okur
r.get("/", G.anaSayfa);
r.get("/takvim", G.takvim);
r.get("/blog", blog);
r.get("/blog/:slug", yaziSayfasi);
r.get("/duyurular", duyurularSayfasi);
r.get("/duyurular/:id", duyuruSayfasi);
r.get("/kesfet", G.kesfet);
r.get(FANTASTIK_WEBTOON_YOLU, G.fantastikWebtoon);
r.get("/ara", G.ara);
r.get("/diziler", G.dizilerSayfasi);
r.get("/kitaplik", kitaplik);
r.get("/oduller", odulSayfasi);
r.post("/discord/okur", discordHesabi);
r.get("/discord/bagla", discordGecis);
r.get("/davet/:kod", davetBaglantisi);
r.post("/api/bildirim", pushTercihi);
r.get("/bildirim-onay", postaOnay);
r.post("/bildirim/eposta", postaTercihi);
r.get("/creator", Creator.panel);
r.get("/yonetim/creator", Y.korumali(Creator.yonetim, { yalnizYonetici: true }));
r.get("/yonetim/creator/:id", Y.korumali(Creator.detay, { yalnizYonetici: true }));
r.post("/yonetim/creator/:id", Y.korumali(creatorIslem, { yalnizYonetici: true }));
r.post("/creator", creatorYeni);
r.get("/creator/panel/:id", panelOku);
r.get("/creator/:id", Creator.detay);
r.post("/creator/:id", creatorIslem);
r.get("/studio", Studio.anasayfa);
r.post("/studio", Studio.talepOlustur);
r.get("/studio/odeme/:id", Studio.odemeDurumu);
r.get("/studio/taleplerim", Studio.talepler);
r.post("/studio/taleplerim/:id/sil", Studio.talepSil);
r.get("/yonetim/studio", Y.korumali(Studio.studioYonetimi, { yalnizYonetici: true }));
r.post("/yonetim/studio/:id", Y.korumali(Studio.yanitla, { yalnizYonetici: true }));
r.get("/jeton", jetonSayfasi);
r.get("/jeton/satin-al", c => O.satinAlSayfasi(c));
r.post("/jeton/satin-al", O.satinAl);
r.get("/jeton/sonuc", O.odemeSonucu);
r.post("/odeme/stripe", O.stripeBildirim);
r.get("/seri/:slug", G.seriSayfasi);
r.get("/seri/:slug/:no", G.bolumSayfasi);
r.get("/seri/:slug/:no/kilit", G.kilitDetay);
r.post("/seri/:slug/:no/ac", G.kilitAc);
r.post("/seri/:slug/:no/yorum", G.yorumYaz);
r.post("/yorum/:id/sil", G.yorumSil);
r.post("/api/begen", G.apiBegen);
r.post("/api/abone", G.apiAbone);
r.post("/api/ilerleme", G.apiIlerleme);
r.post("/api/okundu", G.apiOkundu);
r.get("/sayfa/:ad", G.metinSayfasi);
r.get("/sitemap.xml", G.siteHaritasi);
r.get("/robots.txt", G.robots);
r.get("/medya/:anahtar+", (c, { anahtar }) => medyaSun(c.istek, c.env, c.ctx, anahtar));

// Üyelik
r.get("/giris", H.girisSayfasi);
r.post("/giris", H.girisYap);
r.get("/giris/google", H.googleBaslat);
r.get("/giris/google/donus", H.googleDonus);
r.get("/giris/google/kayit", H.googleKayitSayfasi);
r.post("/giris/google/kayit", H.googleKayitOl);
r.get("/kayit", H.kayitSayfasi);
r.post("/kayit", H.kayitOl);
r.post("/cikis", H.cikis);
r.get("/sifremi-unuttum", c => H.sifremiUnuttumSayfasi(c));
r.post("/sifremi-unuttum", H.sifremiUnuttum);
r.get("/sifre-yenile", c => H.sifreYenileSayfasi(c));
r.post("/sifre-yenile", H.sifreYenile);
r.get("/hesap", c => H.hesapSayfasi(c));
r.post("/hesap/ad", H.hesapAd);
r.post("/hesap/sifre", H.hesapSifre);
r.post("/hesap/sil", H.hesapSil);
r.get("/yaratici-ol", c => Y.yaraticiOlSayfa(c));
r.post("/yaratici-ol", Y.yaraticiBasvur);

// Yönetim
r.get("/yonetim", Y.panel);
r.get("/yonetim/duyurular", Y.duyuruYonetimi);
r.post("/yonetim/duyurular", Y.duyuruOlustur);
r.post("/yonetim/duyurular/:id", Y.duyuruGuncelle);
r.get("/yonetim/gelir", Y.gelirSayfasi);
r.post("/yonetim/odeme/:id/iade", Y.odemeIade);
r.get("/yonetim/seri/yeni", Y.seriYeniSayfa);
r.post("/yonetim/seri/yeni", Y.seriOlustur);
r.get("/yonetim/seri/:id", Y.seriDuzenleSayfa);
r.post("/yonetim/seri/:id", Y.seriGuncelle);
r.get("/yonetim/seri/:id/bolum/yeni", Y.bolumYeniSayfa);
r.post("/yonetim/seri/:id/bolum/yeni", Y.bolumOlustur);
r.get("/yonetim/bolum/:id", Y.bolumDuzenleSayfa);
r.post("/yonetim/bolum/:id", Y.bolumGuncelle);
r.post("/yonetim/bolum/:id/sil", Y.bolumSil);
r.get("/yonetim/bolum/:id/onizle", Y.bolumOnizle);
r.get("/yonetim/yorumlar", Y.yorumlarSayfa);
r.post("/yonetim/yorum/:id", Y.yorumDurum);
r.get("/yonetim/kullanicilar", Y.kullanicilarSayfa);
r.post("/yonetim/kullanici/:id", Y.kullaniciIslem);
r.get("/yonetim/basvurular", Y.basvurularSayfa);
r.post("/yonetim/basvuru/:id", Y.basvuruKarar);
r.get("/yonetim/api/seri/:slug", Y.apiSeriGetir);
r.post("/yonetim/api/seri", Y.apiSeriKaydet);
r.post("/yonetim/api/seri/:id/gorsel/:tur", Y.apiSeriGorsel);
r.post("/yonetim/api/bolum", Y.apiBolumKaydet);
r.post("/yonetim/api/bolum/:id/kucuk", Y.apiBolumKucuk);
r.post("/yonetim/api/bolum/:id/sayfalar/sifirla", Y.apiSayfalarSifirla);
r.post("/yonetim/api/bolum/:id/sayfa", Y.apiSayfaYukle);

async function baglamOlustur(istek, env, ctx) {
  const url = new URL(istek.url);
  const cerezler = cerezleriOku(istek);
  const c = {
    istek, env, ctx, url,
    sorgu: url.searchParams,
    cerezler,
    ozellik: ozellikler(env),
    tema: cerezler.tema === "acik" ? "acik" : "koyu",
    medyaKok: (env.MEDYA_URL || "/medya").replace(/\/$/, ""),
    guvenli: url.protocol === "https:",
    gelistirme: ["localhost", "127.0.0.1"].includes(url.hostname),
    kullanici: null,
    aktif: "",
    ekBasliklar: []
  };
  const mobil = url.pathname.startsWith("/api/mobil/");
  c.kullanici = await oturumKullanicisi(env, mobil ? mobilOturum(istek) : webOturum(cerezler));
  if(c.kullanici){
    if(!mobil)c.sahip=(await sha256Hex('vt-offline:'+c.kullanici.id+':'+c.kullanici.hesapZamani)).slice(0,32);
    delete c.kullanici.hesapZamani;
  }
  if(c.kullanici && istek.method==='GET' && (!mobil||url.pathname.endsWith('/durum'))){
    const id=c.kullanici.id;
    ctx.waitUntil(env.DB.prepare("INSERT OR IGNORE INTO web_ziyaret VALUES(?,?,?)").bind(trGunAnahtari(Date.now()),id,mobil?'mobil':'web').run().catch(()=>{}));
    if(!mobil)c.avatar=(await env.DB.prepare("SELECT avatar FROM okur_ayar WHERE okur=?").bind(id).first())?.avatar;
  }
  if (mobil) return c;
  if (c.kullanici && c.ozellik.jeton && istek.method === "GET" && !url.pathname.startsWith("/creator/panel/")) {
    const zaman = Date.now();
    if (c.kullanici.son_damga !== trGunAnahtari(zaman) && !url.pathname.startsWith("/yonetim") &&
        !url.pathname.startsWith("/api/") && !url.pathname.startsWith("/giris") && !istek.headers.get("sec-purpose")?.includes("prefetch")) {
      c.damgaOdulu = await gunlukGiris(env.DB, c.kullanici.id, zaman);
    }
    c.bakiye = await bakiye(env, c.kullanici.id);
  }
  return c;
}

// Süresi dolmuş oturumlar, sıfırlama bağlantıları ve 1 günden eski giriş denemeleri
async function temizle(env) {
  await studioBekleyenleriKontrolEt(env);
  const simdi = Date.now();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM studio_siparisler WHERE durum IN ('bekliyor','iptal') AND olusturma < ? AND oturum IS NULL").bind(simdi - 864e5),
    env.DB.prepare("UPDATE studio_siparisler SET taslak=NULL WHERE durum='iptal' AND taslak IS NOT NULL AND olusturma < ?").bind(simdi - 864e5),
    env.DB.prepare("DELETE FROM oturumlar WHERE bitis < ?").bind(simdi),
    env.DB.prepare("DELETE FROM mobil_kimlikler WHERE bitis < ?").bind(simdi),
    env.DB.prepare("DELETE FROM mobil_kodlar WHERE bitis < ?").bind(simdi),
    env.DB.prepare("DELETE FROM sifre_sifirlama WHERE bitis < ?").bind(simdi),
    env.DB.prepare("DELETE FROM giris_denemeleri WHERE zaman < ?").bind(simdi - 864e5),
    env.DB.prepare("DELETE FROM google_islemleri WHERE bitis < ?").bind(simdi),
    env.DB.prepare("DELETE FROM discord_site_hatalari WHERE zaman < ?").bind(simdi - 7 * 864e5)
  ]);
  await creatorTemizle(env);
}

export default {
  async fetch(istek, env, ctx) {
    const url = new URL(istek.url);
    // www → çıplak alan adı
    if (url.hostname.startsWith("www.")) {
      url.hostname = url.hostname.slice(4);
      return Response.redirect(url.href, 301);
    }
    if (url.pathname === "/discord/etkilesim") return discordEtkilesimi(istek, env, ctx);
    const bulunan = r.bul(istek.method, url.pathname);
    if (!bulunan) {
      if (istek.method !== "GET" && istek.method !== "HEAD") return new Response("İzin verilmeyen yöntem", { status: 405 });
      return hataSayfasi(await baglamOlustur(istek, env, ctx), 404);
    }
    // Medya istekleri genel sayfa bağlamına ihtiyaç duymaz. Dilim erişimi medya işleyicisinde denetlenir.
    if (url.pathname.startsWith("/medya/")) return bulunan.isleyici({ istek, env, ctx }, bulunan.params);
    // Gece görevi (cron) kurulamasa da kayıtlar birikmesin: her ~500 istekte bir, yanıttan sonra temizle
    if (Math.random() < 0.002) {
      ctx.waitUntil(temizle(env).catch(hata => console.error(JSON.stringify({ olay: "temizlik_hatasi", hata: String(hata) }))));
    }
    let c;
    try {
      c = await baglamOlustur(istek, env, ctx);
      return await bulunan.isleyici(c, bulunan.params);
    } catch (hata) {
      console.error(JSON.stringify({ olay: "beklenmeyen_hata", yol: url.pathname, yontem: istek.method, hata: String(hata?.stack || hata) }));
      ctx.waitUntil(discordSiteHatasi(env).catch(() => console.warn(JSON.stringify({ olay: "discord_site_hatasi_kaydedilemedi" }))));
      if (!c) return new Response("Sunucu hatası", { status: 500 });
      return url.pathname.startsWith("/api/") || url.pathname.startsWith("/yonetim/api/")
        ? new Response(JSON.stringify({ hata: "sunucu hatası" }), { status: 500, headers: { "content-type": "application/json" } })
        : hataSayfasi(c, 500);
    }
  },

  async scheduled(olay, env) {
    if (olay.cron === DISCORD_CRON) await discordGorevi(env, olay.scheduledTime);
    else if (olay.cron === OKUR_CRON) await Promise.all([okurBildirimleri(env, olay.scheduledTime),premiumTara(env),duyuruGonder(env),storekitTest(env)]);
    else if (olay.cron === "17 0 * * *") await Promise.all([temizle(env),zamanliPlayIadeleri(env)]);
  }
};
