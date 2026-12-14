import { html } from "../html.js";
import { SURUM } from "../cekirdek.js";
import { BILET_SAAT, ERKEN_FIYAT, ERKEN_SINIR } from "../erisim.js";
import { PAKETLER, satisDurumu, tutarYaz } from "../odeme.js";
import { bakiye, erkenWebtoonBolumleri, jetonGecmisi } from "../veri.js";
import { saat, tamSayi, tarihKisa, trGunAnahtari } from "../yardimci.js";
import { seriUrl, hareketAdi, ik } from "./bilesenler.js";
import { erkenErisimRafi } from "./genel.js";
import { hataSayfasi, sayfa } from "./kabuk.js";
import { devamDegeri, devamEki, ilkBonusHakki, jetonKullanimNotu, paketOzeti } from "./odeme.js";
import { jetonGorseli, paketGorseli } from "./jeton-gorsel.js";

const SAYFA_BOYU = 8;
const YONLER = { tumu: "Tümü", gelen: "Gelen", giden: "Giden" };

function cuzdanBasligi(c, toplam, devam) {
  const donus = encodeURIComponent(devam ? `/jeton?devam=${encodeURIComponent(devam)}` : "/jeton");
  return html`<header class="jc-hero">
    ${jetonGorseli()}
    <div class="jc-ozet">
      ${c.kullanici ? html`
        <h1 class="jc-etiket">Jeton bakiyen</h1>
        <p class="jc-tutar">${toplam.toLocaleString("tr-TR")} <span>jeton</span></p>
        <div class="jc-eylem">
          <a class="btn" href="/oduller">${ik("hediye")}Jeton kazan</a>
          <a class="btn btn-saydam" href="#hareketler">${ik("liste")}Hareketler</a>
        </div>` : html`
        <h1>Jeton cüzdanı</h1>
        <p>Kaydol, ilk erken erişim bölümün için <b>${ERKEN_FIYAT} jeton</b> kazan.</p>
        <div class="jc-eylem">
          <a class="btn" href="/kayit?devam=${donus}">${ik("hediye")}Kaydol</a>
          <a class="btn btn-saydam" href="/giris?devam=${donus}">Giriş yap</a>
        </div>`}
    </div>
  </header>`;
}

function paketler(devam, ilk, test, not) {
  const secenekler = PAKETLER.map(p => ({ ...p, ...paketOzeti(p, ilk) }));
  const birim = p => p.tutar / p.toplam;
  const enDusuk = Math.min(...secenekler.map(birim));
  return html`<section aria-labelledby="paketler">
    <div class="jc-bas"><h2 id="paketler">Jeton yükle</h2>
      <a href="#yardim">${ik("bilgi")}Nasıl çalışır?</a>
    </div>
    ${devam ? html`<p class="jc-not">Ödeme tamamlandığında geldiğin sayfaya döneceksin.</p>` : ""}
    ${test ? html`<div class="uyari">Test modu: gerçek ödeme alınmaz.</div>` : ""}
    ${not}
    ${ilk ? html`<p class="jc-ilk">${ik("hediye")}Paketlere %20 ilk alışveriş bonusun dahil. Bu bonusu web veya mobilde yalnızca bir kez alabilirsin.</p>` : ""}
    <div class="jc-paketler">
      ${secenekler.map((p, i) => {
        const avantaj = birim(p) === enDusuk;
        return html`<a class="jc-paket${avantaj ? " jc-avantaj" : ""}" href="/jeton/satin-al?paket=${p.id}${devamEki(devam)}">
          ${avantaj ? html`<span class="jc-rozet">En düşük birim fiyat</span>` : ""}
          ${paketGorseli(i)}
          <strong>${p.toplam} <span>jeton</span></strong>
          <span class="jc-bonus">${p.bonus || p.ek ? `${p.jeton} jeton` : "Başlangıç paketi"}${p.bonus ? html` <b>+ ${p.bonus} bonus</b>` : ""}
            ${p.ek ? html`<b>+ ${p.ek} ilk alım ödülü</b>` : ""}</span>
          <span class="jc-fiyat">${tutarYaz(p.tutar)} ${ik("sag")}</span>
          <span class="jc-birim">≈ ${tutarYaz(birim(p))} / jeton</span>
        </a>`;
      })}
    </div>
    <p class="jc-guven">${ik("kilit")}<span>Fiyatlara vergiler dahildir. Paketi seçtikten sonra siparişini inceleyip Stripe üzerinden ödeme yapabilirsin.
      <a href="/sayfa/mesafeli">Mesafeli satış sözleşmesi</a></span></p>
  </section>`;
}

function ekSecenekler(promo) {
  return html`<div class="jc-ek">
    ${promo ? html`<form data-api="promo" class="jc-kod">
      <label for="kampanya">${ik("hediye")}Kampanya kodu</label>
      <input id="kampanya" name="kod" placeholder="Kodunu gir" required minlength="6" maxlength="40" autocapitalize="characters" autocomplete="off">
      <button class="btn btn-ikinci">Kodu kullan</button>
    </form>` : ""}
    <a href="/premium">${ik("simsek")}Vertales Premium ${ik("sag")}</a>
  </div>`;
}

function hesapHareketleri(hareketler, yon, no, devam) {
  const yol = (secim, sayi) => `/jeton?yon=${secim}&sayfa=${sayi}${devamEki(devam)}#hareketler`;
  const sonraki = hareketler.length > SAYFA_BOYU;
  return html`<section id="hareketler" aria-labelledby="islemler">
    <div class="jc-bas"><h2 id="islemler">Jeton hareketleri</h2>
      <nav aria-label="İşlem türü">${Object.entries(YONLER).map(([id, ad]) => html`
        <a href="${yol(id, 1)}" aria-current="${yon === id ? "page" : "false"}">${ad}</a>`)}
      </nav>
    </div>
    ${hareketler.length ? html`<ul class="jc-liste">
      ${hareketler.slice(0, SAYFA_BOYU).map(h => {
        const arti = h.miktar > 0;
        const toplu = h.neden === "kilit" && h.referans?.startsWith("seri:");
        return html`<li class="${arti ? "jc-arti" : "jc-eksi"}">
          <span class="jc-isaret">${ik(h.neden === "bonus" ? "hediye" : h.neden === "kilit" ? "kitap" : "elmas")}</span>
          <div><b>${toplu ? "Toplu bölüm açma" : hareketAdi(h)}</b>
            ${h.slug ? html`<a href="${seriUrl(h)}">${h.ad} · Bölüm ${h.no}</a>` : ""}
            <time datetime="${new Date(h.olusturma).toISOString()}">${tarihKisa(h.olusturma)} ${trGunAnahtari(h.olusturma).slice(0, 4)} · ${saat(h.olusturma)}</time>
          </div>
          <strong>${arti ? "+" : ""}${h.miktar.toLocaleString("tr-TR")} <span>jeton</span></strong>
        </li>`;
      })}
    </ul>` : html`<div class="jc-bos">
      ${no > 1 ? "Bu sayfada işlem yok." : yon === "tumu" ? "Henüz jeton hareketin yok." :
        yon === "gelen" ? "Henüz jeton almadın." : "Henüz jeton harcamadın."}
      ${no > 1 ? html`<a class="vurgu" href="${yol(yon, 1)}">İlk sayfaya dön</a>` : ""}
    </div>`}
    ${no > 1 || sonraki ? html`<nav class="sayfalama" aria-label="Hareket sayfaları">
      ${no > 1 ? html`<a class="btn btn-ikinci btn-kucuk" href="${yol(yon, no - 1)}">Önceki</a>` : ""}
      <span>Sayfa ${no}</span>
      ${sonraki ? html`<a class="btn btn-ikinci btn-kucuk" href="${yol(yon, no + 1)}">Sonraki</a>` : ""}
    </nav>` : ""}
  </section>`;
}

function jetonYardimi(bekle) {
  return html`<section class="jc-sss" id="yardim">
    <h2>Sık sorulan sorular</h2>
    <details><summary>Jetonlarla hangi bölümleri açabilirim?</summary>
      <p>Ücretli bölümlerin fiyatını seri sayfasında görebilirsin. Ücretsiz bölümler için hesap veya jeton gerekmez.</p>
    </details>
    <details><summary>Erken erişim nasıl çalışır?</summary>
      <p>Seri başına en fazla ${ERKEN_SINIR} bölümü, bölüm başına ${ERKEN_FIYAT} jetonla erkenden okuyabilirsin. İstersen bölümün ücretsiz olacağı tarihi bekleyebilirsin.</p>
    </details>
    ${bekle ? html`<details><summary>Ücretsiz bilet ne zaman yenilenir?</summary>
      <p>Bekle, ücretsiz oku özelliği olan serilerde her ${BILET_SAAT} saatte bir bölüm için bilet kullanabilirsin.</p>
    </details>` : ""}
    <details><summary>Açtığım bölümü tekrar okumak için jeton gerekir mi?</summary>
      <p>Hayır. Aynı hesapla giriş yaparak açtığın bölümü tekrar ücretsiz okuyabilirsin.</p>
    </details>
    <details><summary>Ödeme yaptım, jetonlarımı göremiyorum. Ne yapmalıyım?</summary>
      <p>Ödeme onaylandığında jetonlar satın aldığın hesaba eklenir. Doğru hesapta olduğunu kontrol edip sayfayı yenile. Jetonlar hâlâ görünmüyorsa tekrar ödeme yapmadan <a class="vurgu" href="/sayfa/iletisim">destek ekibine ulaş</a>.</p>
    </details>
  </section>`;
}

export async function jetonSayfasi(c) {
  if (!c.ozellik.jeton) return hataSayfasi(c, 404);
  const id = c.kullanici?.id;
  const satis = satisDurumu(c.env, c.ozellik, c);
  const devam = devamDegeri(c.sorgu.get("devam"));
  const yon = Object.hasOwn(YONLER, c.sorgu.get("yon")) ? c.sorgu.get("yon") : "tumu";
  const no = Math.max(1, Math.min(1_000_000, tamSayi(c.sorgu.get("sayfa"), 1)));
  const [toplam, hareketler, erken, ilk, not] = await Promise.all([
    id ? c.bakiye ?? bakiye(c.env, id) : 0,
    id ? jetonGecmisi(c.env, c.ozellik, id, yon, SAYFA_BOYU + 1, (no - 1) * SAYFA_BOYU) : [],
    erkenWebtoonBolumleri(c.env, Date.now(), id, 12),
    satis.acik && ilkBonusHakki(c),
    satis.acik ? jetonKullanimNotu(c) : ""
  ]);
  return sayfa(c, {
    baslik: "Jeton cüzdanı", robots: "noindex",
    ekBas: html`<link rel="stylesheet" href="/css/jeton.css?v=${SURUM}">`,
    govde: html`<div class="kap jeton-cuzdani">
      ${cuzdanBasligi(c, toplam, devam)}
      ${satis.acik ? paketler(devam, ilk, satis.test, not)
        : html`<section class="panel"><h2>Jeton edinme</h2><p>Jeton satışı şu anda kapalı. Hediye jetonlar doğrudan hesabına eklenir.</p></section>`}
      ${id ? ekSecenekler(c.env.MOBIL_PROMO === "1") : ""}
      ${id ? hesapHareketleri(hareketler, yon, no, devam) : ""}
      ${erkenErisimRafi(c, erken)}
      ${jetonYardimi(c.ozellik.bekle)}
    </div>`
  });
}
