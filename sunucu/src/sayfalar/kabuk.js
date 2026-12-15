// Her sayfanın ortak iskeleti: <head>, üst bar, alt bilgi, mobil sekme çubuğu.
import {avatar} from '../web-okur.js';
import { html, jsonGom } from "../html.js";
import { htmlYanit, SURUM } from "../cekirdek.js";
import { FANTASTIK_WEBTOON_YOLU, ik } from "./bilesenler.js";
import { sayfaVerisi } from "./seo.js";

export function menuOgeleri(c) {
  return [
    { yol: "/", ad: "Ana Sayfa", ikon: "ev", anahtar: "ana" },
    c.ozellik.dikeyDizi && { yol: "/diziler", ad: "Diziler", ikon: "film", anahtar: "diziler" },
    { yol: "/takvim", ad: "Takvim", ikon: "takvim", anahtar: "takvim" },
    { yol: "/kesfet", ad: "Keşfet", ikon: "pusula", anahtar: "kesfet" },
    { yol: FANTASTIK_WEBTOON_YOLU, ad: "Fantastik", ikon: "kitap", anahtar: "fantastik", ustte: true },
    { yol: "/kitaplik", ad: "Kitaplık", ikon: "kitap", anahtar: "kitaplik" },
    { yol: "/studio", ad: "Studio", ikon: "duzenle", anahtar: "studio" }
  ].filter(Boolean);
}

function logo(ad) {
  return html`<a class="logo" href="/" aria-label="${ad} ana sayfa">
    <img src="/favicon.svg" width="40" height="30" alt=""><span>${ad}</span>
  </a>`;
}

function ustBar(c) {
  const k = c.kullanici;
  const yonetebilir = k && (k.rol === "yonetici" || k.rol === "yaratici");
  return html`<header class="ust"><div class="kap">
    ${logo(c.env.SITE_ADI)}
    <nav class="menu" aria-label="Ana menü">${menuOgeleri(c).map(m => html`<a href="${m.yol}" class="${c.aktif === m.anahtar ? "aktif" : ""}" aria-current="${c.aktif === m.anahtar ? "page" : "false"}">${m.ad}</a>`)}</nav>
    <div class="ust-sag">
      <form class="arama" action="/ara" method="get" role="search">${ik("ara")}<input name="q" type="search" placeholder="Seri, yazar veya tür ara" aria-label="Ara" aria-keyshortcuts="/"><kbd aria-hidden="true">/</kbd></form>
      <a class="ikon-btn mobil-ara" href="/ara" aria-label="Ara">${ik("ara")}</a>
      ${c.ozellik.jeton && k ? html`<a class="jeton-hap" href="/jeton" aria-label="Jeton bakiyesi"><span class="elmas">◆</span>${c.bakiye ?? ""}</a>` : ""}
      <button class="ikon-btn" type="button" data-tema aria-label="Temayı değiştir">${ik(c.tema === "acik" ? "ay" : "gunes")}</button>
      ${k
        ? html`<div class="acilir" data-acilir>
            <button class="avatar" type="button" data-acilir-dugme aria-label="Hesabım" aria-expanded="false">${avatar(c.avatar,k.ad)}</button>
            <div class="acilir-menu">
              <div class="acilir-bas"><b>${k.ad}</b><span>${k.eposta}</span></div>
              <a href="/kitaplik">${ik("kitap")}Kitaplığım</a>
              ${c.ozellik.jeton ? html`<a href="/jeton">${ik("elmas")}Jetonlarım</a>` : ""}
              <a href="/creator">${ik("kitap")}Üretici paneli</a>
              <a href="/studio/taleplerim">${ik("duzenle")}Studio taleplerim</a>
              <a href="/okur">${ik("oku")}Okur Merkezi</a><a href="/hesap">${ik("kullanici")}Hesabım</a>
              ${yonetebilir ? html`<a href="/yonetim">${ik("ayar")}Yönetim paneli</a>` : ""}
              <hr><form method="post" action="/cikis"><button type="submit">${ik("cikis")}Çıkış yap</button></form>
            </div></div>`
        : html`<a class="btn btn-ana btn-kucuk" href="/giris?devam=${encodeURIComponent(c.url.pathname + c.url.search)}">${ik("kullanici")}Giriş yap</a>`}
    </div></div></header>`;
}

function altBilgi(c) {
  const ad = c.env.SITE_ADI;
  return html`<footer class="alt-bilgi"><div class="kap">
    <div class="sutunlar">
      <div>${logo(ad)}<p class="slogan">${c.env.SLOGAN}</p></div>
      <div><h4>Keşfet</h4><ul>
        <li><a href="/takvim">Yayın takvimi</a></li>
        <li><a href="/kesfet?durum=tamamlandi">Tamamlanan seriler</a></li>
        <li><a href="/kesfet?sira=yeni">Yeni seriler</a></li>
        <li><a href="${FANTASTIK_WEBTOON_YOLU}">Fantastik webtoonlar</a></li>
        <li><a href="/blog">Webtoon rehberleri</a></li>
        ${c.ozellik.dikeyDizi ? html`<li><a href="/diziler">Dikey diziler</a></li>` : ""}
      </ul></div>
      <div><h4>${ad}</h4><ul>
        <li><a href="/creator">Creator Program</a></li>
        <li><a href="/studio">Vertales Studio</a></li>
        <li><a href="/sayfa/hakkimizda">Hakkımızda</a></li>
        <li><a href="${c.ozellik.yaratici ? "/yaratici-ol" : "/sayfa/yaraticilar"}">Yaratıcılar için</a></li>
        <li><button type="button" data-kur>Uygulamayı yükle</button></li>
        <li><a href="/duyurular">Duyurular</a></li>
        <li><a href="/sayfa/iletisim">İletişim</a></li>
      </ul></div>
      <div><h4>Yasal</h4><ul>
        <li><a href="/sayfa/kosullar">Kullanım koşulları</a></li>
        <li><a href="/sayfa/telif">Telif ve kullanım izni</a></li>
        <li><a href="/sayfa/kvkk">KVKK aydınlatma metni</a></li>
        <li><a href="/sayfa/cerez">Çerez politikası</a></li>
        ${c.ozellik.jeton && c.ozellik.jetonSatis ? html`<li><a href="/sayfa/mesafeli">Mesafeli satış</a></li>` : ""}
      </ul></div>
    </div>
    <div class="dip"><span>© ${new Date().getUTCFullYear()} ${ad}. Tüm hakları saklıdır.</span></div>
  </div></footer>`;
}

function altSekme(c) {
  return html`<nav class="alt-sekme" aria-label="Ana menü">${menuOgeleri(c).filter(m => !m.ustte).map(m =>
    html`<a href="${m.yol}" class="${c.aktif === m.anahtar ? "aktif" : ""}" aria-current="${c.aktif === m.anahtar ? "page" : "false"}">${ik(m.ikon)}<span>${m.ad}</span></a>`)}</nav>`;
}

// govdeSinifi: "okuma" ya da "izleme" olunca üst bar, alt bilgi ve sekme çubuğu gizlenir.
export function sayfa(c, { baslik, aciklama = "", govde, govdeSinifi = "", kanonik = "", ogGorsel = "", jsonld = null, ustler = [], robots = "", durum = 200, ekBas = "" }) {
  const site = c.env.SITE_ADI;
  const tamBaslik = baslik ? `${baslik} · ${site}` : `${site} · ${c.env.SLOGAN}`;
  const aciklamaMetni = aciklama || "Webtoon ve dikey hikâyeler. Her hafta yeni bölüm.";
  const kanonikUrl = kanonik ? new URL(kanonik, c.url.origin).href : "";
  const ogUrl = ogGorsel && !ogGorsel.startsWith("data:") ? new URL(ogGorsel, c.url.origin).href : "";
  const olcumKimligi = c.env.GA4_OLCUM_KIMLIGI || "";
  const genel = durum === 200 && Boolean(kanonikUrl) && !robots.includes("noindex");
  const veri = genel && sayfaVerisi(c, { url: kanonikUrl, baslik, aciklama: aciklamaMetni, gorsel: ogUrl, icerik: jsonld, ustler });
  const webAnalitik = c.guvenli && !c.gelistirme && genel;
  const analitik = webAnalitik && /^G-[A-Z0-9]+$/.test(olcumKimligi);
  let bildirim = c.damgaOdulu ? "5 damga tamamlandı. 1 jeton kazandın!" : "";
  if (c.cerezler.vt_bildirim) {
    bildirim = c.cerezler.vt_bildirim;
    c.ekBasliklar.push(["set-cookie", "vt_bildirim=; Path=/; Max-Age=0; SameSite=Lax"]);
  }
  const govdeHtml = html`<!doctype html>
<html lang="tr" data-theme="${c.tema === "acik" ? "light" : "dark"}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${tamBaslik}</title>
<meta name="description" content="${aciklamaMetni}">
${c.url.pathname === "/" && c.env.GOOGLE_SITE_DOGRULAMA ? html`<meta name="google-site-verification" content="${c.env.GOOGLE_SITE_DOGRULAMA}">` : ""}
${robots || genel ? html`<meta name="robots" content="${robots || "max-image-preview:large"}">` : ""}
${kanonikUrl ? html`<link rel="canonical" href="${kanonikUrl}">` : ""}
<meta property="og:site_name" content="${site}">
<meta property="og:title" content="${baslik || site}">
<meta property="og:description" content="${aciklamaMetni}">
<meta property="og:locale" content="tr_TR">
<meta property="og:type" content="${jsonld?.["@type"] === "BlogPosting" ? "article" : "website"}">
${kanonikUrl ? html`<meta property="og:url" content="${kanonikUrl}">` : ""}
${ogUrl ? html`<meta property="og:image" content="${ogUrl}"><meta name="twitter:card" content="summary_large_image">` : ""}
<meta name="theme-color" content="${c.tema === "acik" ? "#f6f5fa" : "#0b0a10"}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon.png" type="image/png" sizes="96x96">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="preload" href="/fontlar/plus-jakarta-sans-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/site.css?v=${SURUM}">
<link rel="stylesheet" href="/css/okuma.css?v=${SURUM}">
${["/okur", "/oduller"].includes(c.url.pathname) ? html`<link rel="stylesheet" href="/css/merkez.css?v=${SURUM}">` : ""}
${veri ? html`<script type="application/ld+json">${jsonGom(veri)}</script>` : ""}
${ekBas}
</head>
<body data-vt-sahip="${c.sahip||''}" class="${govdeSinifi}" data-giris="${c.kullanici ? "1" : "0"}">
<a class="atla" href="#icerik">İçeriğe geç</a>
${ustBar(c)}
<main id="icerik" tabindex="-1">${govde}</main>
${altBilgi(c)}
${altSekme(c)}
${analitik ? html`<section class="cerez-tercihi" data-analitik="${olcumKimligi}" aria-labelledby="cerez-tercihi-baslik" hidden>
  <h2 id="cerez-tercihi-baslik">Analitik çerezleri</h2>
  <p>Sayfa ziyaretlerini ve okuma etkileşimlerini Google Analytics ile ölçmemize izin verebilirsin. <a href="/sayfa/cerez">Çerez politikası</a></p>
  <div class="cerez-eylemler">
    <button class="btn btn-ikinci btn-kucuk" type="button" data-analitik-secim="reddet">Reddet</button>
    <button class="btn btn-ikinci btn-kucuk" type="button" data-analitik-secim="izin">İzin ver</button>
  </div>
</section>` : ""}
${bildirim ? html`<div class="bildirim" role="status" data-bildirim>${bildirim}</div>` : ""}
<dialog class="liste-dialog kur-dialog" data-kur-dialog aria-labelledby="kur-bas">
  <div class="modal-bas"><h2 id="kur-bas">Vertales’i yükle</h2><button class="ikon-btn" type="button" data-kur-kapat aria-label="Kapat">${ik("kapat")}</button></div>
  <p data-kur-yardim></p>
</dialog>
<script src="/js/site.js?v=${SURUM}" defer></script>
<script src="/js/merkez.js?v=${SURUM}" defer></script>
<script src="/js/okur.js?v=${SURUM}" defer></script>
</body>
</html>`;
  return htmlYanit(c, govdeHtml, durum, { analitik, webAnalitik });
}

export function hataSayfasi(c, durum = 404) {
  const baslik = durum === 404 ? "Sayfa bulunamadı" : durum === 403 ? "Bu sayfaya erişimin yok" : "Bir şeyler ters gitti";
  const metin = durum === 404 ? "Aradığın seri kaldırılmış ya da bağlantı hatalı olabilir." : durum === 403 ? "Bu sayfa için yetkin yok." : "Lütfen biraz sonra tekrar dene.";
  return sayfa(c, {
    baslik, robots: "noindex", durum,
    govde: html`<div class="kap"><div class="bos">${ik("pusula")}<b>${baslik}</b><p>${metin}</p><a class="btn btn-ana" href="/">Ana sayfaya dön</a></div></div>`
  });
}
