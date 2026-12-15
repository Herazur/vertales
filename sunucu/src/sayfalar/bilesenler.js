// Sayfalar arasında paylaşılan arayüz parçaları.
import { html, ham } from "../html.js";
import { sayi, tarihKisa, GUN_MS, hexRenk } from "../yardimci.js";
import { erisimDurumu } from "../erisim.js";

const IKON = {
  oku: '<path d="M12 6c-3-2-6-2.5-10-1v14c4-1.5 7-1 10 1 3-2 6-2.5 10-1V5c-4-1.5-7-1-10 1Zm0 0v14"/>',
  bilgi: '<circle cx="12" cy="12" r="9.5"/><path d="M12 11v5m0-9v.1"/>',
  simsek: '<path d="m14.8 2-12 12h8L9.2 22l12-12h-8z" fill="currentColor"/>',
  ev: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  pusula: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  takvim: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  kitap: '<path d="M4 19V5a2 2 0 0 1 2-2h13v14H6a2 2 0 0 0-2 2zm0 0a2 2 0 0 0 2 2h13v-4"/>',
  film: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="m10.5 9 4 3-4 3z"/>',
  ara: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  ay: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  gunes: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  kalp: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  goz: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  zil: '<path d="M6 16v-5a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
  paylas: '<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.6M8.2 13.2l7.6 4.6"/>',
  geri: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  sag: '<path d="m9 6 6 6-6 6"/>',
  sol: '<path d="m15 6-6 6 6 6"/>',
  liste: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  kilit: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  saat: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  elmas: '<path d="M7 3h10l4 6-9 12L3 9z"/><path d="M3 9h18"/>',
  oynat: '<path d="M7 4.5v15l12.5-7.5z"/>',
  sirala: '<path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4"/>',
  yukle: '<path d="M12 15V3M7 8l5-5 5 5"/><path d="M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>',
  cikis: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  tamam: '<path d="m5 12 5 5L20 7"/>',
  yorum: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
  kapat: '<path d="M6 6l12 12M18 6 6 18"/>',
  hediye: '<rect x="3" y="8" width="18" height="13" rx="1.5"/><path d="M12 8v13M3 12.5h18M12 8S10.5 3 8 4.2 9 8 12 8zm0 0s1.5-5 4-3.8S15 8 12 8z"/>',
  ayar: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  kullanici: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  arti: '<path d="M12 5v14M5 12h14"/>',
  duzenle: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'
};
export const ik = (ad, sinif = "") => ham(`<svg class="ikon ${sinif}" viewBox="0 0 24 24" aria-hidden="true">${IKON[ad] || ""}</svg>`);

// ---- Görseller ----
export const medyaUrl = (c, anahtar) => (anahtar ? `${c.medyaKok}/${anahtar}` : "");
export const bolumDilimUrl = anahtar => `/medya/${anahtar}`;

// Görseli henüz yüklenmemiş seri için renkli yer tutucu kapak
export function yerTutucuKapak(seri) {
  const renk = hexRenk(seri.renk);
  const harf = (seri.ad || "?").trim().charAt(0).toLocaleUpperCase("tr");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 900"><defs><linearGradient id="a" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="${renk}"/><stop offset="1" stop-color="#0b0a10"/></linearGradient></defs><rect width="600" height="900" fill="url(#a)"/><text x="300" y="520" font-family="sans-serif" font-size="320" font-weight="800" fill="#fff" fill-opacity=".85" text-anchor="middle">${harf.replace(/[<&>"']/g, "")}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
export const kapakUrl = (c, s) => medyaUrl(c, s.kapak) || yerTutucuKapak(s);
export const kareUrl = (c, s) => medyaUrl(c, s.kare) || kapakUrl(c, s);
export const afisUrl = (c, s) => medyaUrl(c, s.afis) || kapakUrl(c, s);
export const bolumKucukUrl = (c, s, b) => medyaUrl(c, b.kucuk) || kareUrl(c, s);

export const dikeyMi = s => s.bicim === "dikey-dizi";
export const FANTASTIK_WEBTOON_YOLU = "/webtoon/fantastik";
export const seriUrl = s => `/seri/${s.slug}`;
export const bolumUrl = (s, b) => `/seri/${s.slug}/${b.no}`;

const HAREKET_ADLARI = { satin_alma: "Satın alma", kilit: "Bölüm açma", bonus: "Hediye jeton", iade: "İade", duzeltme: "Bakiye düzeltmesi" };
export function hareketAdi(h) {
  if (h.neden === "duzeltme" && h.referans?.startsWith("studio:")) return "Vertales Studio · Üretim";
  if(h.neden==='satin_alma'||h.neden==='iade')return (h.platform==='ios'?'App Store':h.platform==='android'?'Google Play':'Web')+' · '+(h.neden==='iade'?'İade':'Jeton satın alımı');
  if(h.referans?.startsWith('promo:'))return 'Kampanya';
  if (h.neden === "bonus") {
    if (h.referans === "hosgeldin") return "Hoş geldin hediyesi";
    if (h.referans?.startsWith("davet:")) return "Davet ödülü";
    if (h.referans?.startsWith("damga:")) return "Günlük giriş ödülü";
  }
  return HAREKET_ADLARI[h.neden];
}

// ---- Rozetler ve kartlar ----
export function seriRozetleri(s, simdi = Date.now()) {
  const r = [];
  if (s.durum === "yakinda") r.push(html`<span class="rozet rozet-yakinda">Yakında</span>`);
  else if (s.durum === "devam" && s.son_yayin && simdi - s.son_yayin < 3 * GUN_MS) r.push(html`<span class="rozet rozet-up">Yeni bölüm</span>`);
  else if (s.ilk_yayin && simdi - s.ilk_yayin < 21 * GUN_MS) r.push(html`<span class="rozet rozet-yeni">Yeni</span>`);
  if (s.durum === "tamamlandi") r.push(html`<span class="rozet rozet-bitti">Tamamlandı</span>`);
  if (dikeyMi(s)) r.push(html`<span class="rozet rozet-dizi">▶ Dizi</span>`);
  return r;
}

export function kart(c, s) {
  return html`<a class="kart${dikeyMi(s) ? " dikey" : ""}" href="${seriUrl(s)}">
    <div class="kart-kapak"><img src="${kapakUrl(c, s)}" alt="" loading="lazy" decoding="async">
      <div class="kart-rozet">${seriRozetleri(s)}</div>
      ${s.orijinal ? html`<div class="kart-alt-rozet"><span class="rozet rozet-orj">${c.env.SITE_ADI} Orijinal</span></div>` : ""}
    </div>
    <div class="kart-ad">${s.ad}</div>
    <div class="kart-tur">${s.turler.slice(0, 2).join(" · ")}</div>
  </a>`;
}

export function sira(c, s, i, ek = "") {
  return html`<a class="sira" href="${seriUrl(s)}">
    <span class="no">${i + 1}</span><img src="${kareUrl(c, s)}" alt="" loading="lazy">
    <div class="sira-metin"><b>${s.ad}</b><span>${s.turler.slice(0, 2).join(" · ")}</span></div>
    <span class="sayi">${ek}</span></a>`;
}

export function miniSira(c, s) {
  return html`<a class="sira mini" href="${seriUrl(s)}"><img src="${kareUrl(c, s)}" alt="" loading="lazy">
    <div class="sira-metin"><b>${s.ad}</b><span>${s.turler.slice(0, 2).join(" · ")}</span></div>${ik("sag")}</a>`;
}

export function aboneButon(s, abone, sinif = "btn-ikinci") {
  return html`<button class="btn ${sinif}${abone ? " secili" : ""}" type="button" data-abone="${s.id}">${ik(abone ? "tamam" : "zil")}<span>${abone ? "Abonesin" : "Abone ol"}</span></button>`;
}

export function bolumBasligi(baslik, alt = "", link = "", ikon = "") {
  return html`<div class="bolum-bas"><div><h2>${ikon ? ik(ikon) : ""}${baslik}</h2>${alt ? html`<p>${alt}</p>` : ""}</div>${link ? html`<a class="tumu" href="${link}">Tümü${ik("sag")}</a>` : ""}</div>`;
}

export const bosDurum = (ikon, baslik, metin, eylem = "") =>
  html`<div class="bos">${ik(ikon)}<b>${baslik}</b>${metin ? html`<p>${metin}</p>` : ""}${eylem}</div>`;

// ---- Erişim etiketleri ----
export function erisimEtiketi(c, e, okundu = false) {
  if (okundu && e.acik) return html`<span class="erisim okundu">${ik("tamam")}Okundu</span>`;
  const para = "◆";
  switch (e.tur) {
    case "acildi": return html`<span class="erisim acildi">${ik("tamam")}Açıldı</span>`;
    case "yakinda": return html`<span class="erisim yakinda">${ik("saat")}${tarihKisa(e.zaman)}</span>`;
    case "erken": return html`<span class="erisim erken">${ik("elmas")}${para} ${e.fiyat} · Erken erişim</span>`;
    case "bekle": return html`<span class="erisim bekle">${ik("saat")}Bekle, ücretsiz oku</span>`;
    case "ucretli": return html`<span class="erisim ucretli">${ik("kilit")}${para} ${e.fiyat}</span>`;
    case "kapali": return html`<span class="erisim yakinda">${ik("kilit")}Kapalı</span>`;
    default: return "";
  }
}

export function bolumErisimi(c, b, acilanlar) {
  return erisimDurumu(b, { ozellik: c.ozellik, acildi: acilanlar?.has(b.id) });
}

export function bolumSatiri(c, s, b, { acilanlar, ilerleme }) {
  const e = bolumErisimi(c, b, acilanlar);
  const i = ilerleme?.get(b.id);
  const oran = i?.en_fazla || 0;
  const okundu = oran >= 0.95;
  const kilitli = !e.acik;
  const up = e.acik && Date.now() - b.yayin < 3 * GUN_MS && s.durum === "devam";
  return html`<a class="bolum-satir${kilitli ? " kilitli" : ""}${okundu ? " okundu" : ""}" href="${bolumUrl(s, b)}"${!c.kullanici && e.acik ? html` data-ilerleme="${b.id}"` : ""}>
    <div class="kucuk"><img src="${bolumKucukUrl(c, s, b)}" alt="" loading="lazy">${kilitli ? html`<span class="kilit-ikon">${ik(e.tur === "yakinda" ? "saat" : "kilit")}</span>` : ""}</div>
    <div class="satir-metin">
      ${b.ad ? html`<div class="b-no">Bölüm ${b.no}</div><div class="b-ad">${b.ad}</div>` : html`<div class="b-ad">Bölüm ${b.no}</div>`}
      <div class="b-alt"><time datetime="${new Date(b.yayin).toISOString()}">${tarihKisa(b.yayin)}</time>${b.begeni ? html`<span>♥ ${sayi(b.begeni)}</span>` : ""}${up ? html`<span class="rozet rozet-up">Yeni</span>` : ""}</div>
      ${oran > 0.02 && !okundu ? html`<div class="ilerleme"><i style="width:${Math.round(oran * 100)}%"></i></div>` : ""}
    </div>
    <div class="satir-erisim">${erisimEtiketi(c, e, okundu) || ik("sag")}</div>
  </a>`;
}

export function sayfalama(temelUrl, sayfa, varMi) {
  if (sayfa <= 1 && !varMi) return "";
  const ayrac = temelUrl.includes("?") ? "&" : "?";
  return html`<div class="sayfalama">
    ${sayfa > 1 ? html`<a class="btn btn-ikinci btn-kucuk" href="${temelUrl}${ayrac}sayfa=${sayfa - 1}">${ik("sol")}Önceki</a>` : ""}
    <span>Sayfa ${sayfa}</span>
    ${varMi ? html`<a class="btn btn-ikinci btn-kucuk" href="${temelUrl}${ayrac}sayfa=${sayfa + 1}">Sonraki${ik("sag")}</a>` : ""}
  </div>`;
}
