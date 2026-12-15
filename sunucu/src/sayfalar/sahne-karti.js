import { encode } from "uqr";
import { html } from "../html.js";
import { htmlYanit, json, SURUM } from "../cekirdek.js";
import { sahneKartlari } from "../veri.js";
import { bolumDilimUrl, bolumUrl, ik } from "./bilesenler.js";

const gecerli = id => /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id));

// Web ve uygulama, kartı açarken izinleri sunucudan yeniden alır.
export async function kartVerisi(c, { id }) {
  const liste = gecerli(id) ? await sahneKartlari(c.env, Number(id)) : [];
  if (!liste.length) return json(c, { hata: "Bu bölümde paylaşıma açık sahne yok." }, 404);
  const { ad, yazar, slug, no } = liste[0];
  const url = c.url.origin + bolumUrl({ slug }, { no });
  const qr = encode(url, { ecc: "M", border: 4 }).data.map(row => row.map(Number).join(""));
  return json(c, {
    ad, yazar, no, url, qr,
    sahneler: liste.map(p => ({ sira: p.sira, src: bolumDilimUrl(p.anahtar) }))
  });
}

export const kartStili = html`<link rel="stylesheet" href="/css/sahne-karti.css?v=${SURUM}">`;

export function kartAraci(id, mobil = false) {
  return html`<section class="sk" data-kart="${id}" aria-labelledby="sk-baslik">
    <header><div><h2 id="sk-baslik">Sahne kartı</h2><p>Hikâye · 1080 × 1920</p></div>
      ${mobil ? "" : html`<button class="ikon-btn" data-kapat aria-label="Kapat">${ik("kapat")}</button>`}
    </header>
    <div class="sk-sahne">
      <button class="ikon-btn" data-geri aria-label="Önceki sahne" hidden>${ik("sol")}</button>
      <img data-onizle alt="Sahne kartı önizlemesi" hidden>
      <button class="ikon-btn" data-ileri aria-label="Sonraki sahne" hidden>${ik("sag")}</button>
    </div>
    <p data-durum role="status">Sahneler yükleniyor…</p>
    <button data-yenile class="btn btn-ikinci" hidden>Tekrar dene</button>
    <div class="sk-islem">
      <button data-gonder class="btn btn-ana" hidden>${ik("paylas")} Kartı paylaş</button>
      <a data-png class="btn btn-ikinci" hidden><span class="sk-indir">${ik("yukle")}</span> PNG indir</a>
    </div>
    <div class="sk-bag" data-linkler hidden>
      <button data-link-paylas hidden>Bağlantıyı paylaş</button>
      <button data-bag>Bağlantıyı kopyala</button>
    </div>
    <input data-adres aria-label="Bölüm bağlantısı" readonly hidden>
  </section>
  <script defer src="/js/sahne-karti.js?v=${SURUM}-3"></script>`;
}

// Uygulama içi tarayıcı için okuma ilerlemesini değiştirmeyen bağımsız görünüm.
export function kartSayfasi(c, { id }) {
  if (!gecerli(id)) return htmlYanit(c, "Bölüm bulunamadı.", 404);
  return htmlYanit(c, html`<!doctype html>
    <html lang="tr"><head><meta charset="utf-8"><meta name="robots" content="noindex">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Sahne kartı · Vertales</title>
    <link rel="stylesheet" href="/css/site.css?v=${SURUM}">${kartStili}</head>
    <body class="sk-mobil">${kartAraci(id, true)}</body></html>`);
}
