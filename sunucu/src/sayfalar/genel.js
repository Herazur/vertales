// Okurun gördüğü sayfalar ve okuma/etkileşim uçları.
import {toplu,cuzdanim} from '../web-okur.js';
import {premiumSecenek} from '../premium.js';
import { html, ham, kac } from "../html.js";
import { bolumBitir, ilerlemeBolumu } from "../oduller.js";
import { listeVerisi, seriVerisi } from "./seo.js";
import { yaziKartlari, yazilar } from "./blog.js";
import { sayfa, hataSayfasi } from "./kabuk.js";
import {
  ik, kart, sayfalama, sira, miniSira, aboneButon, bolumBasligi, bosDurum, erisimEtiketi, bolumSatiri, bolumErisimi,
  kapakUrl, kareUrl, afisUrl, bolumKucukUrl, bolumDilimUrl, medyaUrl, dikeyMi, seriUrl, bolumUrl,
  FANTASTIK_WEBTOON_YOLU, hareketAdi
} from "./bilesenler.js";
import { json, yonlendir, bildir, formOku, jsonOku, ayniKaynak, guvenliDevam } from "../cekirdek.js";
import { BILET_SAAT, ERKEN_FIYAT, ERKEN_SINIR, erisimDurumu } from "../erisim.js";
import * as V from "../veri.js";
import { METINLER } from "./metinler.js";
import { jetonKullanimNotu, paketKartlari } from "./odeme.js";
import { satisDurumu } from "../odeme.js";
import {
  GUNLER, GUN_KISA, GUN_MS, TUR_RENK, sayi, tarihKisa, tarihUzun, saat, kalan, onceSure, trGun, trGunAnahtari, aramaMetni, tamSayi, guvenliUrl
} from "../yardimci.js";


const fantastikWebtoonMu = s => !dikeyMi(s) && s.turler.includes("Fantastik");
const seriListesi = (c, liste) => listeVerisi(c, liste.map(s => ({ ad: s.ad, yol: seriUrl(s) })));
const fantastikNotlar = new Map([
  ["son-boss-emekli-olmak-istiyor", "Zindan komedisi. Son Boss Zarkhul’un tek emeklilik şartı yenilmek. 612 yıl sonra bu ihtimali bir tavanın ucunda buluyor."],
  ["cehennemin-insan-kaynaklari-muduru", "Ofis hicvi. İK uzmanı Selin, cehennemdeki toplu istifaları durdurabilirse kendi sicilini sildirecek."],
  ["kahraman-her-oldugunde", "Zaman döngüsü. Kahraman Aurel her öldüğünde dünya başa sarıyor ve hikâyesini yazan Maren’in ömründen bir yıl gidiyor."]
]);

// Listede gösterilecek bölümler: yayındakiler ve sıradaki ilk "yakında" bölüm
function gorunurBolumler(c, bolumler, simdi = Date.now()) {
  const sonuc = [];
  let gelecek = false;
  for (const b of bolumler) {
    const e = erisimDurumu(b, { simdi, ozellik: c.ozellik });
    if (e.tur !== "yakinda") sonuc.push(b);
    else if (!gelecek) { sonuc.push(b); gelecek = true; }
  }
  return sonuc;
}

// Seride kaldığı yer: en son güncellenen ilerleme; bitmişse sıradaki açık bölüm
function devamHedefi(c, bolumler, ilerleme) {
  let son = null;
  for (const i of ilerleme.values()) if (!son || i.guncelleme > son.guncelleme) son = i;
  if (!son) return null;
  const sira = bolumler.findIndex(b => b.id === son.bolum_id);
  if (sira < 0) return null;
  const b = bolumler[sira];
  if (son.en_fazla >= 0.95) {
    const sonraki = bolumler[sira + 1];
    if (sonraki && erisimDurumu(sonraki, { ozellik: c.ozellik }).tur !== "yakinda") return { b: sonraki, oran: 0, yeni: true };
    return { b, oran: 1, bitti: true };
  }
  return { b, oran: son.en_fazla };
}

async function devamListesi(c, liste) {
  if (!c.kullanici) return [];
  const satirlar = await V.sonOkunanlar(c.env, c.kullanici.id, 12);
  const seriHarita = new Map(liste.map(s => [s.id, s]));
  const sonuc = [];
  for (const r of satirlar) {
    const s = seriHarita.get(r.seri_id);
    if (!s) continue;
    const bolumler = await V.seriBolumleri(c.env, s.id);
    const h = devamHedefi(c, bolumler, new Map([[r.bolum_id, r]]));
    if (h) sonuc.push({ s, ...h });
  }
  return sonuc;
}

function devamKart(c, { s, b, oran, yeni, bitti }) {
  const fiil = dikeyMi(s) ? "izlendi" : "okundu";
  const alt = yeni ? `Sıradaki: Bölüm ${b.no}` : bitti ? `Bölüm ${b.no} · yeni bölümü bekliyor` : `Bölüm ${b.no} · %${Math.round(oran * 100)} ${fiil}`;
  return html`<a class="devam" href="${bolumUrl(s, b)}"><img src="${kareUrl(c, s)}" alt="" loading="lazy">
    <div><b>${s.ad}</b><span>${alt}</span><div class="ilerleme"><i style="width:${Math.round((yeni || bitti ? 1 : oran) * 100)}%"></i></div></div></a>`;
}

function gunPanelleri(c, liste, secili, { tamTakvim = false } = {}) {
  const simdi = Date.now();
  const bugun = trGun(simdi);
  const gunTarihi = k => tarihKisa(simdi + ((Number(k) - bugun + 7) % 7) * GUN_MS);
  const anahtarlar = tamTakvim ? ["1", "2", "3", "4", "5", "6", "0"]
    : Array.from({ length: 7 }, (_, i) => String((bugun + i) % 7));
  if (tamTakvim) anahtarlar.push("bitti", "yakinda");
  secili = String(secili);
  if (!anahtarlar.includes(secili)) secili = String(bugun);
  const ad = k => (k === "bitti" ? "Biten" : k === "yakinda" ? "Yakında" : GUN_KISA[k]);
  const gunListesi = k => {
    if (k === "bitti") return liste.filter(s => s.durum === "tamamlandi");
    if (k === "yakinda") return liste.filter(s => s.durum === "yakinda");
    return liste.filter(s => s.durum === "devam" && s.gun === Number(k));
  };
  const program = new Map(anahtarlar.map(k => [k, gunListesi(k)]));
  const sec = k => program.get(k);
  return html`<div class="gunler" role="tablist" aria-label="Yayın günleri">${anahtarlar.map(k => html`
      <button type="button" role="tab" id="gun-${k}" aria-controls="yayin-${k}" data-gun="${k}"
        ${GUNLER[k] ? html`aria-description="${GUNLER[k]}${tamTakvim ? "" : " " + gunTarihi(k)}"` : ""}
        aria-current="${k === String(bugun) ? "date" : "false"}" class="${sec(k).length ? "yayin-var" : ""}"
        aria-selected="${String(k === secili)}" tabindex="${k === secili ? 0 : -1}">${ad(k)}${tamTakvim ? "" : html` <b>${gunTarihi(k).split(" ")[0]}</b>`}</button>`)}
    </div>
    ${anahtarlar.map(k => {
      const l = sec(k);
      const sonraki = !l.length && GUNLER[k]
        ? Array.from({ length: 6 }, (_, i) => String((Number(k) + i + 1) % 7)).find(g => sec(g).length)
        : null;
      const baslik = k === "bitti" ? "Tamamlanan seriler" : k === "yakinda" ? "Yakında başlayacak seriler" : GUNLER[k];
      const bos = k === "bitti" ? "Henüz tamamlanan seri yok." : k === "yakinda" ? "Şu anda duyurulan yeni seri yok." : "Bu gün için planlanan yayın yok.";
      return html`<div class="gun-panel" id="yayin-${k}" role="tabpanel" aria-labelledby="gun-${k}" tabindex="0" data-gun-panel="${k}"${k === secili ? "" : ham(" hidden")}>
        ${sonraki ? html`<button class="gun-atla" data-sonraki-gun="${sonraki}" type="button">
          ${k === String(bugun) ? "Bugün yayın yok" : baslik + " günü yayın yok"}<span>Sırada ${GUNLER[sonraki]}${ik("sag")}</span>
        </button><div class="takvim-listesi">${sec(sonraki).map(s => miniSira(c, s))}</div>` : html`
          <h3 class="gun-baslik">${baslik}${k === String(bugun) ? html`<span>Bugün</span>` : ""}</h3>
          ${l.length ? html`<div class="takvim-listesi">${l.map(s => miniSira(c, s))}</div>` : html`<p class="takvim-bos">${bos}</p>`}`}</div>`;
    })}`;
}

// Küçük kataloglarda kapak ile hikâyeyi birlikte göster.
function tanitimKartlari(c, seriler, takvim = false) {
  return html`<div class="tanitimlar">${seriler.map(s => html`
    <a class="tanitim" href="${seriUrl(s)}">
      <div class="kart-kapak"><img src="${kapakUrl(c, s)}" loading="lazy" alt=""></div>
      <div class="tanitim-metin">
        <span>${takvim ? html`${ik("takvim")}${GUNLER[s.gun]}` : s.durum === "yakinda" ? "Yakında" : s.turler.slice(0, 2).join(" · ")}</span>
        <h3>${s.ad}</h3>
        <p>${s.ozet}</p>
        <b>Seriye göz at${ik("sag")}</b>
      </div>
    </a>`)}</div>`;
}

function erkenErisimRafi(c, bolumler) {
  if (!bolumler.length) return "";
  const not = !c.kullanici ? `Kaydol, ${ERKEN_FIYAT} hediye jetonla bir bölümü erkenden oku.` : "Hemen oku veya ücretsiz yayın tarihini bekle.";
  return html`<section class="bolum">${bolumBasligi("Erken erişim", not, "", "elmas")}
    <div class="yeni-bolumler">${bolumler.map(b => yeniBolumKarti(c, { ...b, ad: b.seri_adi }, b, true))}</div></section>`;
}

function yeniBolumKarti(c, s, b, seriAdiGoster) {
  return html`<a class="yeni-bolum" href="${bolumUrl(s, b)}">
    <div class="yeni-bolum-gorsel">
      <img src="${bolumKucukUrl(c, s, b)}" alt="" loading="lazy" decoding="async">
      <span class="yeni-bolum-no">Bölüm ${b.no}</span>
      <span class="yeni-bolum-oku">${ik(b.serbest ? "kilit" : "oku")}</span>
    </div>
    <div class="yeni-bolum-bilgi">
      <b>${seriAdiGoster || !b.ad ? s.ad : b.ad}</b>
      ${seriAdiGoster && b.ad ? html`<span>${b.ad}</span>` : ""}
      ${b.serbest ? html`<time datetime="${new Date(b.serbest).toISOString()}">◆ ${b.fiyat} · ${tarihKisa(b.serbest)} ücretsiz</time>`
        : html`<time datetime="${new Date(b.yayin).toISOString()}">${ik("saat")}${tarihKisa(b.yayin)}</time>`}
    </div>
  </a>`;
}

// Özel başlık dizgisi yalnızca adı değişmemiş orijinal kapaklarda kullanılır.
const kapakBasliklari = new Map([
  ["Son Boss Emekli Olmak İstiyor", ["Son Boss", "Emekli Olmak İstiyor", "taht"]],
  ["Kahraman Her Öldüğünde", ["Kahraman", "Her Öldüğünde", "kum"]],
  ["Cehennemin İnsan Kaynakları Müdürü", ["Cehennemin", "İnsan Kaynakları Müdürü", "ates"]]
]);

const devamVerisi = bolumler => html` data-devam="${JSON.stringify(bolumler.map(b => [b.id, b.no]))}"`;

function vitrinSerisi(c, s, i, bolumler, abone) {
  const dizgi = s.orijinal && kapakBasliklari.get(s.ad);
  const stil = dizgi?.[2] || "";
  const gorsel = stil === "taht" ? "/son-boss-taht.webp" : afisUrl(c, s);
  const baslik = dizgi ? html`<span>${dizgi[0]}</span> <span>${dizgi[1]}</span>` : s.ad;
  const dikey = dikeyMi(s);
  const yayinda = s.durum === "yakinda" ? [] : bolumler.filter(b => bolumErisimi(c, b).tur !== "yakinda");
  const h = devamHedefi(c, yayinda, bolumler.filter(b => b.bolum_id));
  const hedef = h?.b || yayinda[0];
  const metin = h ? `Devam et · Bölüm ${hedef.no}` : dikey ? "İzlemeye başla" : "İlk bölümü oku";
  return html`<article class="vitrin-seri ${stil}" data-slayt${i ? ham(" hidden") : ""}>
    <div class="vitrin-arka"><img src="${gorsel}" alt="" fetchpriority="${i ? "low" : "high"}" loading="${i ? "lazy" : "eager"}"></div>
    <div class="kap">
      <div class="vitrin-metin">
        <div class="vitrin-ust">
          <span class="vitrin-orijinal">${s.orijinal ? c.env.SITE_ADI + " Orijinal" : "Öne çıkan"}</span>
          ${s.durum === "yakinda" ? html`<span class="rozet rozet-yakinda">Yakında</span>` : ""}
        </div>
        <h2 class="vitrin-ad">${baslik}</h2>
        <div class="bilgi">
          ${s.turler.slice(0, 3).map(t => html`<a href="${t === "Fantastik" && !dikey ? FANTASTIK_WEBTOON_YOLU : `/kesfet?tur=${encodeURIComponent(t)}`}">${t}</a>`)}
          ${s.yas ? html`<span class="yas">${s.yas}</span>` : ""}
          ${yayinda.length ? html`<span class="adet">${ik("liste")}${yayinda.length} bölüm</span>` : ""}
        </div>
        ${s.ozet ? html`<p class="ozet">${s.ozet}</p>` : ""}
        <div class="eylem">
          ${hedef ? html`<a class="btn btn-ana" href="${bolumUrl(s, hedef)}"${!c.kullanici && !dikey ? devamVerisi(yayinda) : ""}>${ik(dikey ? "oynat" : "oku")}<span>${metin}</span></a>` : ""}
          <a class="btn ${hedef ? "btn-saydam" : "btn-ana"}" href="${seriUrl(s)}">${ik("bilgi")}Seri detayları</a>
          ${c.kullanici ? aboneButon(s, abone, "btn-saydam") : ""}
        </div>
      </div>
    </div>
  </article>`;
}

function vitrin(c, secim, bolumler, abonelikler) {
  return html`<section class="vitrin" aria-label="Öne çıkan seriler">
    <div aria-live="polite">${secim.map((s, i) => vitrinSerisi(c, s, i, bolumler.filter(b => b.seri_id === s.id), abonelikler.includes(s.id)))}</div>
    ${secim.length > 1 ? html`<div class="kap vitrin-gez" hidden>
      <div class="vitrin-sec" role="group" aria-label="Seri seç">
        <button type="button" data-adim="-1" aria-label="Önceki seri">${ik("sol")}</button>
        ${secim.map((s, i) => html`<button type="button" data-sec="${i}" aria-label="${s.ad}" aria-pressed="${String(i === 0)}">
          <img src="${kareUrl(c, s)}" alt="" width="56" height="56" fetchpriority="low">
        </button>`)}
        <button type="button" data-adim="1" aria-label="Sonraki seri">${ik("sag")}</button>
      </div>
    </div>` : ""}
  </section>`;
}

// ---------- Ana sayfa ----------
export async function anaSayfa(c) {
  c.aktif = "ana";
  const baslik = "Türkçe Webtoon Oku · Orijinal Seriler ve Yeni Bölümler";
  const aciklama = "Zindan komedisinden zaman döngülerine, orijinal Türkçe webtoonları keşfet. İlk bölümleri ücretsiz oku, yeni bölümlerin yayın günlerini takip et.";
  const simdi = Date.now();
  const liste = await V.seriler(c.env, c.ozellik, simdi);
  if (!liste.length) {
    return sayfa(c, {
      baslik, aciklama,
      kanonik: "/",
      govde: html`<div class="kap">${bosDurum("kitap", "Çok yakında", "İlk seriler hazırlanıyor. Kısa süre sonra burada olacak.",
        c.kullanici?.rol === "yonetici" ? html`<a class="btn btn-ana" href="/yonetim/seri/yeni">İlk seriyi ekle</a>` : "")}</div>`
    });
  }
  const one = liste.find(s => s.one_cikan && s.durum !== "taslak") || liste.find(s => s.durum !== "yakinda") || liste[0];
  const webtoonlar = liste.filter(s => !dikeyMi(s));
  const digerleri = liste.filter(s => s.id !== one.id && (s.one_cikan || (s.afis && s.durum !== "yakinda")))
    .sort((a, b) => Number(b.one_cikan) - Number(a.one_cikan));
  const secim = [one, ...digerleri.slice(0, 2)];
  const [bolumler, abonelikler, devamlar, bolumAdaylari, haftalik, erken] = await Promise.all([
    V.vitrinBolumleri(c.env, secim.map(s => s.id), c.kullanici?.id),
    c.kullanici ? V.aboneOlunanlar(c.env, c.kullanici.id) : [],
    devamListesi(c, liste),
    V.sonWebtoonBolumleri(c.env, simdi),
    webtoonlar.length >= 3 ? V.haftalikOkunma(c.env, simdi) : new Map(),
    c.ozellik.jeton ? V.erkenWebtoonBolumleri(c.env, simdi, c.kullanici?.id) : []
  ]);
  const seriler = new Map(liste.map(s => [s.id, s]));
  const sonBolumler = bolumAdaylari.filter(b => seriler.has(b.seri_id));
  const populer = webtoonlar.filter(s => s.durum !== "yakinda")
    .sort((a, b) => (haftalik.get(b.id) || 0) - (haftalik.get(a.id) || 0) || b.okunma - a.okunma).slice(0, 10);
  const yeniler = webtoonlar.filter(s => s.id !== one.id)
    .sort((a, b) => (b.ilk_yayin ?? Infinity) - (a.ilk_yayin ?? Infinity)).slice(0, 12);
  const biten = webtoonlar.filter(s => s.durum === "tamamlandi");
  const diziler = liste.filter(dikeyMi);
  const turler = [...new Set(liste.flatMap(s => s.turler))];

  return sayfa(c, {
    baslik, aciklama,
    kanonik: "/",
    ogGorsel: medyaUrl(c, one.afis || one.kapak),
    jsonld: seriListesi(c, secim),
    ekBas: one.orijinal && kapakBasliklari.has(one.ad) ? html`<link rel="preload" href="/fontlar/bangers.woff2" as="font" type="font/woff2" crossorigin>` : "",
    govde: html`
      <h1 class="sr">Türkçe webtoon oku · ${c.env.SITE_ADI}</h1>
      ${vitrin(c, secim, bolumler, abonelikler)}
      <div class="kap ana-govde">
        ${devamlar.length ? html`<section class="bolum">${bolumBasligi("Kaldığın yerden devam et", "", "/kitaplik")}<div class="raf devam-raf">${devamlar.map(d => devamKart(c, d))}</div></section>` : ""}
        <div class="ana-yayinlar">
          ${sonBolumler.length ? html`<section class="son-bolumler" aria-label="Son bölümler">
            ${bolumBasligi("Son bölümler", "", webtoonlar.length === 1 ? seriUrl(webtoonlar[0]) : bolumYolu, "simsek")}
            <div class="yeni-bolumler">${sonBolumler.map(b => yeniBolumKarti(c, seriler.get(b.seri_id), b, webtoonlar.length > 1))}</div>
          </section>` : ""}
          <section class="takvim-karti">
            ${bolumBasligi("Yayın takvimi", "", "/takvim", "takvim")}
            <div class="hafta">${gunPanelleri(c, liste, trGun(simdi))}</div>
          </section>
        </div>
        ${diziler.length ? html`<section class="bolum">${bolumBasligi("Dikey diziler", "Bölüm başı 1-2 dakika. Kaydır, sıradakine geç.", "/diziler")}<div class="raf">${diziler.map(s => kart(c, s))}</div></section>` : ""}
        ${populer.length >= 3 && populer.some(s => haftalik.get(s.id)) ? html`<section class="bolum">${bolumBasligi("Haftanın en çok okunanları", "", "/kesfet?sira=populer")}<div class="sira-liste iki-kolon-sira siralama">${populer.map((s, i) => sira(c, s, i, haftalik.get(s.id) ? html`${ik("goz")}${sayi(haftalik.get(s.id))}` : ""))}</div></section>` : ""}
        ${yeniler.length ? html`<section class="bolum">${bolumBasligi("Yeni ve yakında", "", "/kesfet?sira=yeni")}${yeniler.length <= 3 ? tanitimKartlari(c, yeniler) : html`<div class="raf">${yeniler.map(s => kart(c, s))}</div>`}</section>` : ""}
        ${erkenErisimRafi(c, erken)}
        ${biten.length ? html`<section class="bolum">${bolumBasligi("Bir oturuşta bitir", "Tamamlanmış seriler", "/kesfet?durum=tamamlandi")}<div class="raf">${biten.map(s => kart(c, s))}</div></section>` : ""}
        ${turler.length ? html`<section class="bolum">${bolumBasligi("Türler")}<div class="tur-izgara">${turler.map(t => html`<a class="tur-kutu" style="--c:${TUR_RENK[t] || "#8b5cff"}" href="${t === "Fantastik" && webtoonlar.some(fantastikWebtoonMu) ? FANTASTIK_WEBTOON_YOLU : `/kesfet?tur=${encodeURIComponent(t)}`}">${t}</a>`)}</div></section>` : ""}
        <section class="bolum">${bolumBasligi("Webtoon rehberleri", "", "/blog", "kitap")}${yaziKartlari()}</section>
      </div>`
  });
}

// ---------- Takvim, keşfet, arama ----------
export async function takvim(c) {
  c.aktif = "takvim";
  const liste = await V.seriler(c.env, c.ozellik);
  const haftalik = liste.filter(s => s.durum === "devam" && GUNLER[s.gun])
    .sort((a, b) => (a.gun || 7) - (b.gun || 7));
  const secili = c.sorgu.get("gun") ?? String(trGun(Date.now()));
  return sayfa(c, {
    baslik: "Haftalık Webtoon Yayın Takvimi", kanonik: "/takvim",
    aciklama: "Hangi Türkçe webtoon hangi gün yayımlanıyor? Haftalık takvimden yeni bölümleri, devam eden serileri ve yakında başlayacak hikâyeleri takip et.",
    jsonld: haftalik.length ? seriListesi(c, haftalik) : null,
    ogGorsel: haftalik.length ? afisUrl(c, haftalik[0]) : "",
    govde: html`<div class="kap"><div class="sayfa-bas"><h1>Yayın takvimi</h1><p>Yeni bölümleri gün gün takip et.</p></div>
      <div class="takvim-karti tam-takvim">${gunPanelleri(c, liste, secili, { tamTakvim: true })}</div>
      ${haftalik.length ? html`<section class="bolum">${bolumBasligi("Haftalık program")}${tanitimKartlari(c, haftalik, true)}</section>` : ""}</div>`
  });
}

const bolumYolu = "/kesfet?sekme=bolumler";

function kesfetSekmeleri(bolumler) {
  return html`<nav class="sekmeler" aria-label="Keşfet">
    <a class="${bolumler ? "" : "aktif"}" href="/kesfet" aria-current="${bolumler ? "false" : "page"}">Seriler</a>
    <a class="${bolumler ? "aktif" : ""}" href="${bolumYolu}" aria-current="${bolumler ? "page" : "false"}">Son bölümler</a>
  </nav>`;
}

async function sonBolumlerSayfasi(c, liste) {
  const seri = new Map(liste.map(s => [s.id, s]));
  const no = Math.min(10000, Math.max(1, tamSayi(c.sorgu.get("sayfa"), 1)));
  const sinir = 12;
  const sonuc = await V.sonWebtoonBolumleri(c.env, Date.now(), sinir + 1, (no - 1) * sinir);
  const bolumler = sonuc.slice(0, sinir).filter(b => seri.has(b.seri_id));
  if (no > 1 && !bolumler.length) return hataSayfasi(c, 404);
  return sayfa(c, {
    baslik: "Yeni Webtoon Bölümleri" + (no > 1 ? ` · Sayfa ${no}` : ""), kanonik: no > 1 ? `${bolumYolu}&sayfa=${no}` : bolumYolu,
    aciklama: "Vertales’te ücretsiz okuyabileceğin Türkçe webtoon bölümlerini yayın sırasıyla incele. Son eklenen bölümden doğrudan okumaya başla." + (no > 1 ? ` Sayfa ${no}.` : ""),
    ustler: [["Keşfet", "/kesfet"]], robots: bolumler.length ? "" : "noindex",
    ogGorsel: bolumler.length ? bolumKucukUrl(c, seri.get(bolumler[0].seri_id), bolumler[0]) : "",
    jsonld: listeVerisi(c, bolumler.map(b => ({ ad: `${seri.get(b.seri_id).ad} · Bölüm ${b.no}`, yol: bolumUrl(seri.get(b.seri_id), b) }))),
    govde: html`<div class="kap kesfet-sayfa">
      <div class="sayfa-bas"><h1>Yeni webtoon bölümleri</h1><p>Ücretsiz okuyabileceğin son bölümler</p></div>
      ${kesfetSekmeleri(true)}
      ${bolumler.length ? html`<div class="bolum-arsivi">${bolumler.map(b => yeniBolumKarti(c, seri.get(b.seri_id), b, true))}</div>`
        : bosDurum("oku", "Bu sayfada bölüm yok", "", html`<a href="/kesfet" class="btn btn-ikinci">Serileri keşfet</a>`)}
      ${sayfalama(bolumYolu, no, sonuc.length > sinir)}
    </div>`
  });
}

export async function kesfet(c) {
  c.aktif = "kesfet";
  const q = c.sorgu;
  const tur = q.get("tur") || "", durum = q.get("durum") || "", siralama = q.get("sira") || "populer", bicim = q.get("bicim") || "";
  const hepsi = await V.seriler(c.env, c.ozellik);
  if (q.get("sekme") === "bolumler") return sonBolumlerSayfasi(c, hepsi);
  let l = hepsi;
  if (tur) l = l.filter(s => s.turler.includes(tur));
  if (durum) l = l.filter(s => s.durum === durum);
  if (bicim) l = l.filter(s => s.bicim === bicim);
  const siralayici = {
    populer: (a, b) => b.okunma - a.okunma,
    yeni: (a, b) => (b.ilk_yayin ?? Infinity) - (a.ilk_yayin ?? Infinity),
    az: (a, b) => a.ad.localeCompare(b.ad, "tr")
  }[siralama] || (() => 0);
  l = [...l].sort(siralayici);
  const link = (k, v) => {
    const p = new URLSearchParams();
    for (const ad of ["tur", "durum", "bicim", "sira"]) if (q.get(ad)) p.set(ad, q.get(ad));
    if (v) p.set(k, v); else p.delete(k);
    const t = p.toString();
    return `/kesfet${t ? `?${t}` : ""}`;
  };
  const cip = (k, v, ad, aktif) => html`<a class="cip${aktif ? " aktif" : ""}" aria-current="${String(aktif)}" href="${link(k, v)}">${ad}</a>`;
  const turler = [...new Set(hepsi.flatMap(s => s.turler))];
  return sayfa(c, {
    baslik: tur && turler.includes(tur) ? `${tur} serileri` : "Türkçe Webtoon Serilerini Keşfet",
    kanonik: tur || durum || bicim || !l.length ? "" : "/kesfet",
    robots: tur || durum || bicim || !l.length ? "noindex, follow" : "",
    aciklama: "Fantastik, komedi, romantik ve aksiyon webtoonlarını türe ve yayın durumuna göre filtrele. Yeni çıkan ya da en çok okunan Türkçe serileri bul.",
    ogGorsel: l.length ? afisUrl(c, l[0]) : "", jsonld: seriListesi(c, l),
    govde: html`<div class="kap kesfet-sayfa">
      <div class="sayfa-bas"><h1>Keşfet</h1><p>${l.length} seri${hepsi.some(fantastikWebtoonMu) ? html` · <a class="vurgu" href="${FANTASTIK_WEBTOON_YOLU}">Fantastik webtoon oku</a>` : ""}</p></div>
      ${kesfetSekmeleri(false)}
      <div class="kesfet-icerik">
        <div class="filtreler">
          <div class="filtre-bas">${ik("ayar")}Filtreler${tur || durum || bicim || siralama !== "populer" ? html`<a href="/kesfet">Temizle</a>` : ""}</div>
          ${turler.length ? html`<div class="cipler" role="group" aria-label="Tür">${cip("tur", "", "Tüm türler", !tur)}${turler.map(t => cip("tur", t, t, tur === t))}</div>` : ""}
          <div class="cipler" role="group" aria-label="Yayın durumu">
            ${cip("durum", "", "Hepsi", !durum)}${cip("durum", "devam", "Devam eden", durum === "devam")}${cip("durum", "tamamlandi", "Tamamlanan", durum === "tamamlandi")}${cip("durum", "yakinda", "Yakında", durum === "yakinda")}
          </div>
          <div class="cipler" role="group" aria-label="Sıralama">
            ${cip("sira", "populer", "Popüler", siralama === "populer")}${cip("sira", "yeni", "Yeni", siralama === "yeni")}${cip("sira", "az", "A-Z", siralama === "az")}
          </div>
          ${c.ozellik.dikeyDizi ? html`<div class="cipler" role="group" aria-label="Biçim">${cip("bicim", "", "Tüm biçimler", !bicim)}${cip("bicim", "webtoon", "Webtoon", bicim === "webtoon")}${cip("bicim", "dikey-dizi", "Dikey dizi", bicim === "dikey-dizi")}</div>` : ""}
        </div>
        ${l.length ? html`<div class="izgara kesfet-izgara">${l.map(s => kart(c, s))}</div>` : bosDurum("pusula", "Bu filtreye uyan seri yok", "", html`<a class="btn btn-ikinci" href="/kesfet">Filtreleri temizle</a>`)}
      </div>
    </div>`
  });
}

export async function fantastikWebtoon(c) {
  c.aktif = "fantastik";
  const simdi = Date.now();
  const seriler = (await V.seriler(c.env, c.ozellik, simdi)).filter(fantastikWebtoonMu);
  if (!seriler.length) return hataSayfasi(c, 404);

  const ilkBolumler = await V.ilkWebtoonBolumleri(c.env);
  const baslik = "Türkçe Fantastik Webtoon Oku";
  const aciklama = "Zindan komedisinden zaman döngülerine, Vertales’in Türkçe fantastik webtoonlarını keşfet ve ücretsiz bölümlerden okumaya başla.";
  return sayfa(c, {
    baslik, aciklama, kanonik: FANTASTIK_WEBTOON_YOLU,
    ustler: [["Keşfet", "/kesfet"]], jsonld: seriListesi(c, seriler),
    ogGorsel: medyaUrl(c, seriler[0].afis || seriler[0].kapak),
    govde: html`<div class="kap fantastik-sayfa">
      <header class="sayfa-bas">
        <h1>${baslik}</h1>
        <p>Zindan komedisi, cehennemde ofis hayatı ve zaman döngüleri. Hikâyeni seç, ilk bölümden okumaya başla.</p>
      </header>
      <div class="fantastik-liste">${seriler.map(s => {
        const ilk = ilkBolumler.get(s.id);
        const ucretsiz = ilk && erisimDurumu(ilk, { simdi, ozellik: c.ozellik }).acik;
        return html`<article class="fantastik-kart">
          <a class="kart-kapak" href="${seriUrl(s)}" aria-label="${s.ad} seri sayfası">
            <img src="${kapakUrl(c, s)}" alt="" loading="lazy" decoding="async">
          </a>
          <div class="fantastik-metin">
            <p class="kart-tur">${s.turler.join(" · ")}</p>
            <h2><a href="${seriUrl(s)}">${s.ad}</a></h2>
            <p>${fantastikNotlar.get(s.slug) || s.ozet || s.aciklama}</p>
            ${ucretsiz
              ? html`<a class="btn btn-ana btn-kucuk" href="${bolumUrl(s, ilk)}">İlk bölümü ücretsiz oku</a>`
              : html`<a class="btn btn-ikinci btn-kucuk" href="${seriUrl(s)}">Seriyi incele</a>`}
          </div>
        </article>`;
      })}</div>
      <p class="rehber-davet">Hangisini seçeceğine karar veremediysen <a href="/blog/webtoon-onerileri">5 Türkçe webtoon önerisine</a> göz at.</p>
    </div>`
  });
}

export async function ara(c) {
  const sorgu = (c.sorgu.get("q") || "").trim().slice(0, 80);
  const k = aramaMetni(sorgu);
  const liste = await V.seriler(c.env, c.ozellik);
  const sonuc = k ? liste.filter(s => aramaMetni([s.ad, s.yazar, s.ozet, ...s.turler].join(" ")).includes(k)) : [];
  const turler = [...new Set(liste.flatMap(s => s.turler))];
  return sayfa(c, {
    baslik: sorgu ? `"${sorgu}" araması` : "Ara", robots: "noindex",
    govde: html`<div class="kap">
      <div class="sayfa-bas"><h1>Ara</h1></div>
      <form class="satir-form genis" action="/ara" method="get" role="search"><input name="q" type="search" value="${sorgu}" placeholder="Seri, yazar veya tür" aria-label="Ara" ${sorgu ? "" : ham("autofocus")}><button class="btn btn-ana btn-kucuk" type="submit">Ara</button></form>
      ${!sorgu ? html`<div class="cipler" style="margin-top:12px">${turler.map(t => html`<a class="cip" href="/kesfet?tur=${encodeURIComponent(t)}">${t}</a>`)}</div>`
        : sonuc.length ? html`<p class="sonuc-sayisi">"${sorgu}" için ${sonuc.length} sonuç</p>${sonuc.length <= 3 ? tanitimKartlari(c, sonuc) : html`<div class="izgara">${sonuc.map(s => kart(c, s))}</div>`}`
        : bosDurum("ara", `"${sorgu}" bulunamadı`, "Başka bir kelime dene ya da türlere göz at.", html`<a class="btn btn-ikinci" href="/kesfet">Serileri keşfet</a>`)}
    </div>`
  });
}

// ---------- Seri sayfası ----------
export async function seriSayfasi(c, { slug }) {
  const s = await V.seriSluglaGetir(c.env, slug, c.ozellik);
  if (!s) return hataSayfasi(c, 404);
  const dikey = dikeyMi(s);
  const tumu = await V.seriBolumleri(c.env, s.id);
  const bolumler = gorunurBolumler(c, tumu);
  const k = c.kullanici;
  const puan=await c.env.DB.prepare("SELECT ROUND(AVG(puan),1) ort,COUNT(*) adet,MAX(CASE WHEN okur=? THEN puan END) benim FROM seri_puan WHERE seri=?").bind(k?.id||0,s.id).first();
  const [abone, acilanlar, ilerleme] = k
    ? await Promise.all([V.aboneMi(c.env, k.id, s.id), V.acilanBolumler(c.env, k.id, s.id), V.seriIlerlemesi(c.env, k.id, s.id)])
    : [false, new Set(), new Map()];
  const sekme = c.sorgu.get("sekme") === "hakkinda" ? "hakkinda" : "bolumler";
  const eskidenYeniye = dikey || c.sorgu.get("sira") === "eski";
  const h = devamHedefi(c, tumu, ilerleme);
  const ilk = bolumler.find(b => erisimDurumu(b, { ozellik: c.ozellik }).tur !== "yakinda");
  const yakinda = bolumler.find(b => erisimDurumu(b, { ozellik: c.ozellik }).tur === "yakinda");

  let ana;
  if (h) ana = html`<a class="btn btn-ana" href="${bolumUrl(s, h.b)}">${ik(dikey ? "oynat" : "oku")}${dikey ? "İzlemeye devam" : "Devam et"} · Bölüm ${h.b.no}</a>`;
  else if (ilk) {
    const hedefler = !k && !dikey ? bolumler.filter(b => bolumErisimi(c, b).tur !== "yakinda") : null;
    ana = html`<a class="btn btn-ana" href="${bolumUrl(s, ilk)}"${hedefler ? devamVerisi(hedefler) : ""}>${ik(dikey ? "oynat" : "oku")}<span>${dikey ? "İzlemeye başla" : "İlk bölümü oku"}</span></a>`;
  } else ana = html`<button class="btn btn-ana" disabled>${ik("saat")}${yakinda ? `İlk bölüm ${tarihKisa(erisimDurumu(yakinda, { ozellik: c.ozellik }).zaman)}` : "Yakında"}</button>`;

  const liste = eskidenYeniye ? bolumler : [...bolumler].reverse();
  const bolumHtml = dikey
    ? html`<div class="kutu-izgara">${liste.map(b => {
        const e = bolumErisimi(c, b, acilanlar);
        const izlendi = (ilerleme.get(b.id)?.en_fazla || 0) >= 0.95;
        return html`<a class="kutu${e.acik ? "" : " kilitli"}${izlendi ? " izlendi" : ""}" href="${bolumUrl(s, b)}">${b.no}</a>`;
      })}</div>`
    : bolumler.length
      ? html`<div class="liste-ust"><span>${bolumler.filter(b => erisimDurumu(b, { ozellik: c.ozellik }).tur !== "yakinda").length} bölüm</span>
          <a href="${seriUrl(s)}?sira=${eskidenYeniye ? "yeni" : "eski"}">${ik("sirala")}${eskidenYeniye ? "En yeni önce" : "En eski önce"}</a></div>
          <div class="vt vt-row"><b>★ ${puan.adet?puan.ort+' / 5 · '+puan.adet+' oy':'İlk oyu ver'}</b>${k?html`<form class="vt-row" data-api="puan"><input type="hidden" name="seri" value="${s.id}"><label>Puanın <select name="puan" required>${[5,4,3,2,1].map(n=>html`<option value="${n}" ${puan.benim===n?'selected':''}>${n}</option>`)}</select></label><button class="btn btn-ikinci btn-kucuk">Puanla</button></form>`:''}<button class="btn btn-ikinci btn-kucuk" data-paylas>Seriyi paylaş</button></div>
          ${toplu(c,s,tumu,acilanlar)}<div class="bolum-liste">${liste.map(b => bolumSatiri(c, s, b, { acilanlar, ilerleme }))}</div>`
      : bosDurum("saat", "Bölümler yolda", "İlk bölüm yayınlanınca burada görünecek. Abone ol, kaçırma.");

  const tumSeriler = await V.seriler(c.env, c.ozellik);
  const kaynak = s.uyarlama_id ? tumSeriler.find(x => x.id === s.uyarlama_id) : null;
  const uyarlama = tumSeriler.find(x => x.uyarlama_id === s.id);
  const benzer = tumSeriler.filter(x => x.id !== s.id && x.bicim === s.bicim && x.turler.some(t => s.turler.includes(t))).slice(0, 5);
  const durumMetni = { devam: s.gun != null ? `Devam ediyor · her ${GUNLER[s.gun]}` : "Devam ediyor", tamamlandi: "Tamamlandı", yakinda: "Yakında" }[s.durum];
  const yanGovde = benzer.length || (sekme === "bolumler" && s.aciklama && s.aciklama !== s.ozet);

  const hakkinda = html`<div class="hakkinda">
    <div><h2>Hikâye</h2><p class="cok-satir">${s.aciklama || s.ozet}</p></div>
    <dl class="tablo-bilgi">
      <dt>Yazar</dt><dd>${s.yazar}</dd>
      <dt>Biçim</dt><dd>${dikey ? "Dikey dizi (video)" : "Webtoon (dikey kaydırma)"}</dd>
      <dt>Tür</dt><dd>${s.turler.join(", ")}</dd>
      <dt>Yaş sınırı</dt><dd>${s.yas}</dd>
      <dt>Durum</dt><dd>${durumMetni}</dd>
      ${s.uretim ? html`<dt>Üretim</dt><dd>${s.uretim}</dd>` : ""}
      ${kaynak ? html`<dt>Uyarlandığı eser</dt><dd><a class="vurgu" href="${seriUrl(kaynak)}">${kaynak.ad}</a></dd>` : ""}
      ${uyarlama ? html`<dt>Dizi uyarlaması</dt><dd><a class="vurgu" href="${seriUrl(uyarlama)}">${uyarlama.ad}</a></dd>` : ""}
    </dl></div>`;

  return sayfa(c, {
    baslik: dikey ? s.ad : `${s.ad} · Webtoon Oku`,
    aciklama: s.ozet || s.aciklama, kanonik: seriUrl(s), ogGorsel: medyaUrl(c, s.afis || s.kapak),
    jsonld: seriVerisi(c, s), ustler: [["Keşfet", "/kesfet"]],
    govde: html`
      <div class="kap seri-sayfa">
      <section class="seri-bas${s.afis ? " afisli" : ""}" aria-labelledby="seri-baslik">
        <div class="arka"><img src="${afisUrl(c, s)}" alt=""></div>
        <div class="seri-bas-icerik">
          <div class="seri-kapak${dikey ? " dikey" : ""}"><img src="${kapakUrl(c, s)}" alt="${s.ad} seri kapağı" fetchpriority="high"></div>
          <div class="seri-bilgi">
            <div class="vitrin-ust">${s.orijinal ? html`<span class="vitrin-orijinal">${c.env.SITE_ADI} Orijinal</span>` : ""}<span class="rozet rozet-yas">${s.yas}</span>${dikey ? html`<span class="rozet rozet-dizi">▶ Dikey dizi</span>` : ""}</div>
            <h1 id="seri-baslik">${s.ad}</h1>
            <div class="yazar">${s.yazar}</div>
            ${s.ozet ? html`<p class="seri-ozet">${s.ozet}</p>` : ""}
            <div class="seri-turler">${s.turler.map(t => html`<a href="${t === "Fantastik" && !dikey ? FANTASTIK_WEBTOON_YOLU : `/kesfet?tur=${encodeURIComponent(t)}`}">${t}</a>`)}</div>
            <div class="istatistik">
              ${s.bolum_sayisi ? html`<span>${ik("liste")}${s.bolum_sayisi} bölüm</span>` : ""}
              ${s.okunma ? html`<span>${ik("goz")}${sayi(s.okunma)} ${dikey ? "izlenme" : "okunma"}</span>` : ""}
              <span>${ik("zil")}<span data-abone-sayi="${s.id}">${sayi(s.abone_sayisi)}</span> abone</span>
            </div>
            ${s.durum === "devam" && s.gun != null ? html`<div class="takvim-not">${ik("takvim")}Her ${GUNLER[s.gun]} yeni bölüm</div>` : ""}
            <div class="seri-eylem">${ana}${aboneButon(s, abone, "btn-saydam")}<button class="btn btn-saydam btn-ikon" type="button" data-paylas aria-label="Paylaş">${ik("paylas")}</button></div>
          </div>
        </div>
      </section>
      <div class="seri-govde${yanGovde ? " yanli" : ""}">
        <div>
          <nav class="sekmeler" aria-label="Seri bilgileri">
            <a href="${seriUrl(s)}" class="${sekme === "bolumler" ? "aktif" : ""}" aria-current="${sekme === "bolumler" ? "page" : "false"}">Bölümler</a>
            <a href="${seriUrl(s)}?sekme=hakkinda" class="${sekme === "hakkinda" ? "aktif" : ""}" aria-current="${sekme === "hakkinda" ? "page" : "false"}">Hakkında</a>
          </nav>
          ${sekme === "hakkinda" ? hakkinda : bolumHtml}
        </div>
        ${yanGovde ? html`<aside class="yan seri-yan">
          ${sekme === "bolumler" && s.aciklama && s.aciklama !== s.ozet ? html`<div><h2 class="yan-baslik">Hikâye</h2><p class="cok-satir">${s.aciklama}</p></div>` : ""}
          ${benzer.length ? html`<div><h2 class="yan-baslik">Benzer seriler</h2><div class="sira-liste">${benzer.map(x => miniSira(c, x))}</div></div>` : ""}
        </aside>` : ""}
      </div></div>`
  });
}

// ---------- Bölüm: okuyucu, dizi oynatıcı ya da kilit sayfası ----------
function bolumAciklamasi(s, b) {
  const ad = b.ad ? ` – ${b.ad}` : "";
  return b.aciklama || `${s.ad}, bölüm ${b.no}${ad}. ${dikeyMi(s) ? "Bölümü izle." : "Webtoon bölümünü oku."}`;
}

export async function bolumSayfasi(c, { slug, no }) {
  if (!/^\d+$/.test(no)) return hataSayfasi(c, 404);
  const s = await V.seriSluglaGetir(c.env, slug, c.ozellik);
  if (!s) return hataSayfasi(c, 404);
  const tumu = await V.seriBolumleri(c.env, s.id);
  const b = tumu.find(x => x.no === tamSayi(no, -1));
  if (!b) return hataSayfasi(c, 404);
  if (String(b.no) !== no) return yonlendir(c, bolumUrl(s, b), 301);
  const k = c.kullanici;
  const acilanlar = k ? await V.acilanBolumler(c.env, k.id, s.id) : new Set();
  const e = bolumErisimi(c, b, acilanlar);
  const bolumler = gorunurBolumler(c, tumu);

  if (e.tur === "yakinda" || (!e.acik && !dikeyMi(s))) return kilitSayfasi(c, s, b, e);
  if (dikeyMi(s)) return oynatici(c, s, b, e, bolumler, acilanlar);
  return okuyucu(c, s, b, bolumler, acilanlar, {});
}

async function kilitSayfasi(c, s, b, e) {
  const k = c.kullanici;
  const [bakiye, bilet, abone] = k
    ? await Promise.all([V.bakiye(c.env, k.id), V.biletZamani(c.env, k.id, s.id), V.aboneMi(c.env, k.id, s.id)])
    : [0, 0, false];
  const girisLink = `/giris?devam=${encodeURIComponent(bolumUrl(s, b))}`;
  const secenekler = [];
  if (e.tur === "yakinda") {
    secenekler.push(html`<div class="secenek bilgi"><span class="simge">${ik("saat")}</span><span><b>${tarihUzun(e.zaman)}, ${saat(e.zaman)}</b><span>Bu bölüm o gün yayında. Abone olursan kitaplığında görünür.</span></span></div>`);
  }
  if (e.tur === "erken") {
    secenekler.push(html`<div class="secenek bilgi"><span class="simge">${ik("saat")}</span><span><b>Beklersen ücretsiz</b><span>${tarihUzun(e.zaman)} günü saat ${saat(e.zaman)} itibarıyla ücretsiz (Türkiye saati)</span></span></div>`);
  }
  if (e.tur === "bekle") {
    const hazir = Date.now() >= bilet;
    secenekler.push(k
      ? html`<form method="post" action="${bolumUrl(s, b)}/ac"><input type="hidden" name="yontem" value="bilet">
          <button class="secenek" type="submit"${hazir ? "" : ham(" disabled")}><span class="simge">${ik("saat")}</span>
          <span><b>${hazir ? "Ücretsiz bileti kullan" : "Ücretsiz bilet hazırlanıyor"}</b><span>${hazir ? `Bu seride her ${BILET_SAAT} saatte bir bölüm ücretsiz` : `Hazır olmasına ${kalan(bilet - Date.now())} var`}</span></span>
          <span class="erisim bekle">Ücretsiz</span></button></form>`
      : html`<a class="secenek" href="${girisLink}"><span class="simge">${ik("saat")}</span><span><b>Bekle, ücretsiz oku</b><span>Ücretsiz bilet için giriş yap</span></span><span></span></a>`);
  }
  if (e.tur === "erken" && !b.sayfa_sayisi) {
    secenekler.push(html`<div class="secenek bilgi"><span class="simge">${ik("saat")}</span><span><b>Bölüm hazırlanıyor</b><span>Görseller hazır olduğunda erken erişim başlayacak.</span></span></div>`);
  } else if (["erken", "bekle", "ucretli"].includes(e.tur) && c.ozellik.jeton && e.fiyat > 0) {
    if (!k && e.tur === "erken" && e.fiyat === ERKEN_FIYAT) {
      secenekler.push(html`<a class="secenek" href="/kayit?devam=${encodeURIComponent(bolumUrl(s, b))}"><span class="simge">${ik("hediye")}</span><span><b>Kaydol, ${ERKEN_FIYAT} jeton kazan</b><span>Yeni üyelik hediyenle bu bölümü açabilirsin.</span></span><span class="erisim erken">Kaydol</span></a>`);
    }
    secenekler.push(await premiumSecenek(c,b));
    const yeter = bakiye >= e.fiyat;
    secenekler.push(!k
      ? html`<a class="secenek" href="${girisLink}"><span class="simge">${ik("elmas")}</span><span><b>Jetonla hemen aç</b><span>Giriş yapman gerekiyor</span></span><span class="erisim erken">◆ ${e.fiyat}</span></a>`
      : yeter
        ? html`<form method="post" action="${bolumUrl(s, b)}/ac"><input type="hidden" name="yontem" value="jeton">
            <button class="secenek" type="submit"><span class="simge">${ik("elmas")}</span><span><b>${e.fiyat} jetonla hemen aç</b><span>Bakiyen: ${bakiye} ◆</span></span><span class="erisim erken">◆ ${e.fiyat}</span></button></form>`
        : html`<a class="secenek" href="/jeton?devam=${encodeURIComponent(bolumUrl(s, b))}"><span class="simge">${ik("elmas")}</span><span><b>Jeton yetmiyor</b><span>Bakiyen: ${bakiye} ◆ · gereken: ${e.fiyat} ◆</span></span><span class="erisim erken">Cüzdan</span></a>`);
  }
  if (e.tur === "kapali") {
    secenekler.push(html`<div class="secenek bilgi"><span class="simge">${ik("kilit")}</span><span><b>Bu bölüm şu an açılamıyor</b><span>Yakında yeniden açılacak.</span></span></div>`);
  }
  const baslik = e.tur === "yakinda" ? `Bölüm ${b.no} yakında` : e.tur === "erken" ? `Bölüm ${b.no} erken erişimde` : `Bölüm ${b.no} kilitli`;
  return sayfa(c, {
    baslik: `${s.ad} · Bölüm ${b.no}`, robots: "noindex",
    govde: html`<section class="seri-bas kilit-bas">
        <div class="arka"><img src="${kapakUrl(c, s)}" alt=""></div>
        <div class="kap kilit-kap">
          <img class="kilit-kucuk" src="${bolumKucukUrl(c, s, b)}" alt="">
          <div class="kilit-metin">
            <a class="geri-link" href="${seriUrl(s)}">${ik("geri")}${s.ad}</a>
            <h1>${baslik}</h1>
            ${b.ad ? html`<p class="kilit-ad">${b.ad}</p>` : ""}
            <div class="secenekler">${secenekler}</div>
            ${e.tur === "yakinda" ? html`<div class="seri-eylem">${aboneButon(s, abone, "btn-saydam")}</div>` : ""}
          </div>
        </div>
      </section>`
  });
}

function geriSayim(s, b, sonraki, erisim, simdi = Date.now()) {
  const sayac = (baslik, zaman, yol) => html`<div class="geri-sayim">${ik("saat")}<div>
    <span>${baslik}</span><time datetime="${new Date(zaman).toISOString()}" data-sayac="${zaman}" data-simdi="${simdi}">${kalan(zaman - simdi)}</time>
    <a href="${yol}" hidden>${sonraki ? "Bölüme git" : "Yayın takvimine bak"}</a></div></div>`;
  if (sonraki) {
    if (!["yakinda", "erken"].includes(erisim.tur)) return "";
    const etiket = erisim.tur === "erken" ? "Ücretsiz yayına" : "Bölümün yayınına";
    return sayac(`${etiket} kalan süre · ${tarihKisa(erisim.zaman)}, ${saat(erisim.zaman)} TSİ`, erisim.zaman, bolumUrl(s, sonraki));
  }
  if (s.durum !== "devam" || s.gun == null) return "";
  const gun = (s.gun - trGun(simdi) + 7) % 7;
  if (!gun && trGunAnahtari(b.yayin) !== trGunAnahtari(simdi)) return html`<p class="kucuk-not">Bugün yayın günü. Bölüm saati henüz belli değil.</p>`;
  const gece = Date.parse(trGunAnahtari(simdi) + "T00:00:00+03:00") + (gun || 7) * GUN_MS;
  return sayac("Yayın gününe kalan süre · Saat henüz belli değil", gece, seriUrl(s));
}

export async function okuyucu(c, s, b, bolumler, acilanlar, { onizleme = false }) {
  const sayfalar = await V.bolumSayfalari(c.env, b.id);
  const k = c.kullanici;
  const i = bolumler.findIndex(x => x.id === b.id);
  const onceki = i > 0 ? bolumler[i - 1] : null;
  const sonraki = i >= 0 ? bolumler[i + 1] : null;
  const sonrakiE = sonraki ? bolumErisimi(c, sonraki, acilanlar) : null;
  const [begendi, abone, ilerleme, yorumListesi, yorumAdet] = await Promise.all([
    k ? V.begendiMi(c.env, k.id, b.id) : false,
    k ? V.aboneMi(c.env, k.id, s.id) : false,
    k ? V.seriIlerlemesi(c.env, k.id, s.id) : new Map(),
    c.ozellik.yorum && !onizleme ? V.yorumlar(c.env, b.id,50,k?.id||0) : [],
    c.ozellik.yorum && !onizleme ? V.yorumSayisi(c.env, b.id) : 0
  ]);
  const konum = ilerleme.get(b.id)?.konum || 0;
  const kenar = (h, ikon, etiket, kisa) => {
    const icerik = html`${ikon === "sol" ? ik(ikon) : ""}<span>${kisa}</span>${ikon === "sag" ? ik(ikon) : ""}`;
    return h && bolumErisimi(c, h, acilanlar).tur !== "yakinda"
      ? html`<a class="ok-yon" href="${bolumUrl(s, h)}" aria-label="${etiket}">${icerik}</a>`
      : html`<button class="ok-yon" type="button" disabled aria-label="${etiket}">${icerik}</button>`;
  };

  let siradaki;
  if (sonraki && sonrakiE.tur === "yakinda") {
    siradaki = html`<div class="siradaki pasif"><img src="${bolumKucukUrl(c, s, sonraki)}" alt=""><div><small>Sıradaki bölüm</small><b>Bölüm ${sonraki.no}${sonraki.ad ? ` · ${sonraki.ad}` : ""}</b><span class="erisim yakinda">${ik("saat")}${tarihUzun(sonrakiE.zaman)}</span></div></div>`;
  } else if (sonraki) {
    siradaki = html`<a class="siradaki" href="${bolumUrl(s, sonraki)}"><img src="${bolumKucukUrl(c, s, sonraki)}" alt=""><div><small>Sıradaki bölüm</small><b>Bölüm ${sonraki.no}${sonraki.ad ? ` · ${sonraki.ad}` : ""}</b>${erisimEtiketi(c, sonrakiE) || html`<span class="erisim ucretsiz">Ücretsiz</span>`}</div></a>`;
  } else {
    siradaki = html`<div class="siradaki pasif tek"><div><small>${s.durum === "tamamlandi" ? "Seri tamamlandı" : "Şimdilik bu kadar"}</small><b>${s.durum === "tamamlandi" ? "Sonuna kadar okudun!" : s.gun != null ? `Yeni bölüm her ${GUNLER[s.gun]}` : "Yeni bölüm yolda"}</b></div></div>`;
  }

  const listeDialog = html`<dialog class="liste-dialog" id="ok-bolum-listesi" aria-labelledby="ok-liste-baslik" data-bolum-listesi>
    <div class="modal-bas"><div><h2 id="ok-liste-baslik">Bölümler</h2><p>${s.ad}</p></div><button class="ikon-btn" type="button" data-kapat aria-label="Kapat">${ik("kapat")}</button></div>
    <div class="liste-modal">${bolumler.map(x => html`<a href="${bolumUrl(s, x)}" class="${x.id === b.id ? "su-an" : ""}" aria-current="${x.id === b.id ? "page" : "false"}"><span>Bölüm ${x.no}${x.ad ? ` · ${x.ad}` : ""}</span>${erisimEtiketi(c, bolumErisimi(c, x, acilanlar), (ilerleme.get(x.id)?.en_fazla || 0) >= 0.95)}</a>`)}</div>
  </dialog>`;

  const yorumHtml = c.ozellik.yorum && !onizleme ? html`<div class="yorumlar" id="yorumlar">
      <h3>Yorumlar <small>${sayi(yorumAdet)}</small></h3>
      ${k ? html`<form class="vt vt-row" data-api="yorum" method="post" action="${bolumUrl(s, b)}/yorum"><input name="bolum" type="hidden" value="${b.id}"><input name="yanit" type="hidden"><button type="button" data-yanit-iptal hidden>Yanıtı iptal et</button>
          <input name="metin" maxlength="500" required autocomplete="off" placeholder="Yorumunu yaz (sürprizi bozma!)" aria-label="Yorum"><label><input type="checkbox" name="spoiler"> Sürprizbozan</label><label><input type="checkbox" required name="onay"> Yorum kurallarını kabul ediyorum</label>
          <button class="btn btn-ana btn-kucuk" type="submit">Gönder</button></form>`
        : html`<a class="satir-form giris-uyari" href="/giris?devam=${encodeURIComponent(bolumUrl(s, b) + "#yorumlar")}">Yorum yazmak için giriş yap</a>`}
      ${yorumListesi.length ? yorumListesi.map(y => html`<div class="yorum" id="yorum-${y.id}"><span class="avatar">${y.ad.charAt(0).toLocaleUpperCase("tr")}</span><div>
          <b>${y.ad}${k?.id === y.kullanici_id ? html`<em>sen</em>` : ""}</b>${y.yanit?html`<a href="#yorum-${y.yanit}"> · #${y.yanit} için yanıt</a>`:''}${y.spoiler?html`<details><summary>Sürprizbozan içeriği göster</summary><p>${y.metin}</p></details>`:html`<p>${y.metin}</p>`}
          ${k?html`<div class="vt-row"><button data-vt="yorum-begen" data-bolum="${b.id}" data-yorum="${y.id}" data-begen="${Number(!y.begendim)}">${y.begendim?'♥':'♡'} ${y.kalp}</button><button data-yanit="${y.id}">Yanıtla</button></div>`:''}
          <div class="y-alt"><span>${onceSure(y.olusturma)}</span>${k&&k.id!==y.kullanici_id?html`<button data-vt="sikayet" data-bolum="${b.id}" data-yorum="${y.id}" data-onay="Bu yorumu incelemeye gönderip gizlemek istiyor musun?">Bildir</button><button data-vt="engelle" data-bolum="${b.id}" data-yorum="${y.id}" data-onay="Bu okuru engellemek istiyor musun?">Engelle</button>`:''}
            ${k && (k.id === y.kullanici_id || k.rol === "yonetici") ? html`<form method="post" action="/yorum/${y.id}/sil"><input type="hidden" name="devam" value="${bolumUrl(s, b)}#yorumlar"><button type="submit">Sil</button></form>` : ""}
          </div></div></div>`) : html`<p class="yorum-bos">İlk yorumu sen yaz.</p>`}
    </div>` : "";

  const genel = !onizleme && sayfalar.length > 0 && erisimDurumu(b, { ozellik: c.ozellik }).acik;
  const baslik = `${s.ad} · Bölüm ${b.no}${b.ad ? ` · ${b.ad}` : ""}`;
  const aciklama = bolumAciklamasi(s, b);
  const seri = seriVerisi(c, s);
  return sayfa(c, {
    baslik, aciklama, kanonik: genel ? bolumUrl(s, b) : "", ogGorsel: medyaUrl(c, b.kucuk || s.kare || s.kapak),
    robots: genel ? "" : "noindex", ustler: [["Keşfet", "/kesfet"], [s.ad, seriUrl(s)]],
    jsonld: genel ? {
      "@type": "ComicStory", name: baslik, description: aciklama, inLanguage: "tr",
      url: c.url.origin + bolumUrl(s, b), isPartOf: seri, author: seri.author, isAccessibleForFree: true,
      datePublished: new Date(b.yayin).toISOString(),
      image: c.url.origin + bolumDilimUrl(sayfalar[0].anahtar)
    } : null,
    govdeSinifi: "okuma",
    govde: html`<div class="okuyucu" data-okuyucu data-bolum="${b.id}" data-seri="${s.id}" data-konum="${konum}"${onizleme ? ham(" data-onizleme") : ""}>
      <div class="ok-cubuk" data-ok-cubuk aria-hidden="true"></div>
      <header class="ok-ust"><div class="kap">
        <a class="ikon-btn" href="${onizleme ? `/yonetim/bolum/${b.id}` : seriUrl(s)}" aria-label="${onizleme ? "Yönetime dön" : "Seriye dön"}">${ik("geri")}</a>
        <h1 class="ok-baslik"><b>${onizleme ? "Önizleme · " : ""}${s.ad}</b><span>Bölüm ${b.no}${b.ad ? ` · ${b.ad}` : ""}</span></h1>
        ${onizleme?'':html`<button class="ikon-btn" data-ayar-ac aria-label="Okuma ayarları" data-sonraki="${sonraki&&sonrakiE.acik?bolumUrl(s,sonraki):''}" data-indir="${b.erisim==='ucretsiz'||b.erisim==='erken'&&b.serbest<=Date.now()?1:0}">Aa</button>`}<span class="ok-yuzde" data-ok-yuzde aria-hidden="true">%0</span>
        <button class="ikon-btn" type="button" data-paylas aria-label="Paylaş">${ik("paylas")}</button>
      </div></header>
      <div class="sayfalar" data-sayfalar>
        ${b.aciklama ? html`<p class="ok-aciklama">${b.aciklama}</p>` : ""}
        ${sayfalar.length
        ? sayfalar.map((p, n) => html`<img src="${bolumDilimUrl(p.anahtar)}" width="${p.genislik}" height="${p.yukseklik}" alt="${s.ad}, Bölüm ${b.no}, görsel ${n + 1}/${sayfalar.length}" loading="${n < 3 ? "eager" : "lazy"}" decoding="async">`)
        : html`<div class="bos">${ik("kitap")}<b>Bu bölümün görselleri henüz yüklenmedi</b></div>`}</div>
      <section class="ok-son">
        <div class="ok-son-kart">
          <h2>Bölüm ${b.no} bitti</h2>
          <div class="ok-son-eylem">
            <button class="btn btn-ikinci begen-btn${begendi ? " secili" : ""}" type="button" data-begen="${b.id}">${ik("kalp")}<span data-begen-sayi>${sayi(b.begeni)}</span></button>
            ${aboneButon(s, abone)}
          </div>
          ${siradaki}
          ${onizleme ? "" : geriSayim(s, b, sonraki, sonrakiE)}
          ${onizleme ? "" : html`<a href="${k ? "/oduller#bildirimler" : "/giris?devam=/oduller"}" class="vurgu okur-bag">${ik("zil")}Bildirimler ve okuma serim</a>`}
          ${genel ? html`<p class="kucuk-not"><a class="vurgu" href="${seriUrl(s)}">${s.ad} · Tüm bölümler</a>
            ${!sonraki || !sonrakiE.acik ? html` · <a class="vurgu" href="/blog/webtoon-onerileri">Yeni bir webtoon seç</a>` : ""}</p>` : ""}
          ${onizleme ? "" : html`<p class="kucuk-not">${s.orijinal && s.yazar ? `© ${s.yazar}. ` : ""}Yasal istisnalar saklıdır. Yeniden yayımlamak için yazılı izin gerekir. <a class="vurgu" href="/sayfa/telif">Telif ve kullanım izni</a></p>`}
        </div>
        ${yorumHtml}
      </section>
      <nav class="ok-alt" aria-label="Bölüm gezintisi"><div class="kap">
        ${kenar(onceki, "sol", "Önceki bölüm", "Önceki")}
        <button class="orta" type="button" data-liste-ac aria-label="Bölüm listesi, Bölüm ${b.no}" aria-haspopup="dialog" aria-controls="ok-bolum-listesi">${ik("liste")}Bölüm ${b.no}</button>
        <button class="ikon-btn${begendi ? " secili" : ""}" type="button" data-begen="${b.id}" aria-label="Beğen">${ik("kalp")}</button>
        ${kenar(sonraki, "sag", "Sonraki bölüm", "Sonraki")}
      </div></nav>
      ${listeDialog}
    </div>`
  });
}

function oynatici(c, s, b, e, bolumler, acilanlar) {
  const i = bolumler.findIndex(x => x.id === b.id);
  const onceki = i > 0 ? bolumler[i - 1] : null;
  const sonraki = bolumler[i + 1] && bolumErisimi(c, bolumler[i + 1], acilanlar).tur !== "yakinda" ? bolumler[i + 1] : null;
  const ucretsizSayi = bolumler.filter(x => x.erisim === "ucretsiz").length;
  const video = guvenliUrl(b.video_url);
  return sayfa(c, {
    baslik: `${s.ad} · Bölüm ${b.no}`, aciklama: bolumAciklamasi(s, b), kanonik: bolumUrl(s, b), govdeSinifi: "izleme",
    robots: video && erisimDurumu(b, { ozellik: c.ozellik }).acik ? "" : "noindex",
    ustler: [[s.ad, seriUrl(s)]],
    govde: html`<div class="oynatici" data-oynatici data-bolum="${b.id}" data-onceki="${onceki ? bolumUrl(s, onceki) : ""}" data-sonraki="${sonraki ? bolumUrl(s, sonraki) : ""}" data-sure="${b.video_sure || 90}">
      <div class="bulanik"><img src="${kapakUrl(c, s)}" alt=""></div>
      <div class="ekran">
        ${e.acik && video ? html`<video data-video src="${video}" poster="${kapakUrl(c, s)}" playsinline preload="metadata"></video>` : html`<img class="poster" src="${kapakUrl(c, s)}" alt="">`}
        ${e.acik ? html`<div class="yer-tutucu" data-yer-tutucu><button class="oynat" type="button" data-oynat aria-label="Oynat">${ik("oynat", "dolu")}</button><b>Bölüm ${b.no}</b>${video ? "" : html`<small>Bu bölümün videosu henüz eklenmedi.</small>`}</div>` : ""}
        <div class="ekran-ust"><a class="ikon-btn" href="${seriUrl(s)}" aria-label="Seriye dön">${ik("geri")}</a><b>${s.ad}</b></div>
        <div class="ekran-sag">
          <button type="button" data-begen="${b.id}"><span class="yuvarlak">${ik("kalp")}</span><span data-begen-sayi>${sayi(b.begeni)}</span></button>
          <button type="button" data-liste-ac><span class="yuvarlak">${ik("liste")}</span><span>Bölümler</span></button>
          <button type="button" data-paylas><span class="yuvarlak">${ik("paylas")}</span><span>Paylaş</span></button>
        </div>
        <div class="ekran-alt"><b>Bölüm ${b.no} / ${bolumler.length}</b><p>${s.ozet}</p></div>
        <div class="ekran-cubuk"><i data-iz-cubuk></i></div>
        ${e.acik ? "" : html`<div class="ekran-kilit"><span class="oynat">${ik("kilit")}</span><b>Bölüm ${b.no} kilitli</b>
          <small>İlk ${ucretsizSayi} bölüm ücretsiz. Devam etmek için kilidi aç.</small>
          <a class="btn btn-ana" href="${bolumUrl(s, b)}/kilit">${ik("elmas")}Kilidi aç</a></div>`}
      </div>
      <dialog class="liste-dialog" data-bolum-listesi>
        <div class="modal-bas"><div><h3>Bölümler</h3><p>${s.ad}</p></div><button class="ikon-btn" type="button" data-kapat aria-label="Kapat">${ik("kapat")}</button></div>
        <div class="liste-modal">${bolumler.map(x => html`<a href="${bolumUrl(s, x)}" class="${x.id === b.id ? "su-an" : ""}"><span>Bölüm ${x.no}</span>${erisimEtiketi(c, bolumErisimi(c, x, acilanlar))}</a>`)}</div>
      </dialog>
    </div>`
  });
}

// Dikey dizide kilit katmanındaki "Kilidi aç" düğmesi buraya gelir
export async function kilitDetay(c, { slug, no }) {
  const s = await V.seriSluglaGetir(c.env, slug, c.ozellik);
  if (!s) return hataSayfasi(c, 404);
  const b = (await V.seriBolumleri(c.env, s.id)).find(x => x.no === tamSayi(no, -1));
  if (!b) return hataSayfasi(c, 404);
  const acilanlar = c.kullanici ? await V.acilanBolumler(c.env, c.kullanici.id, s.id) : new Set();
  const e = bolumErisimi(c, b, acilanlar);
  if (e.acik) return yonlendir(c, bolumUrl(s, b));
  return kilitSayfasi(c, s, b, e);
}

// POST /seri/:slug/:no/ac — jeton ya da bekle biletiyle kilit açma
export async function kilitAc(c, { slug, no }) {
  if (!ayniKaynak(c)) return hataSayfasi(c, 403);
  const s = await V.seriSluglaGetir(c.env, slug, c.ozellik);
  const b = s ? (await V.seriBolumleri(c.env, s.id)).find(x => x.no === tamSayi(no, -1)) : null;
  if (!b) return hataSayfasi(c, 404);
  if (!c.kullanici) return yonlendir(c, `/giris?devam=${encodeURIComponent(bolumUrl(s, b))}`);
  const kid = c.kullanici.id;
  const e = bolumErisimi(c, b, await V.acilanBolumler(c.env, kid, s.id));
  if (e.acik) return yonlendir(c, bolumUrl(s, b));
  const yontem = (await formOku(c)).get("yontem");
  return bolumKilidiAc(c, s, b, e, yontem);
}

export async function bolumKilidiAc(c, s, b, e, yontem) {
  const kid = c.kullanici.id;
  const simdi = Date.now();
  const db = c.env.DB;

  if (yontem === "bilet" && e.tur === "bekle") {
    const [kilit] = await db.batch([
      db.prepare(`INSERT INTO kilitler (kullanici_id, bolum_id, yontem, olusturma) SELECT ?1, ?2, 'bilet', ?3
                  WHERE COALESCE((SELECT hazir FROM bekle_biletleri WHERE kullanici_id = ?1 AND seri_id = ?4), 0) <= ?3
                  ON CONFLICT DO NOTHING`).bind(kid, b.id, simdi, s.id),
      db.prepare(`INSERT INTO bekle_biletleri (kullanici_id, seri_id, hazir) SELECT ?1, ?2, ?3 WHERE changes() = 1
                  ON CONFLICT (kullanici_id, seri_id) DO UPDATE SET hazir = excluded.hazir`).bind(kid, s.id, simdi + BILET_SAAT * 36e5)
    ]);
    if (!kilit.meta.changes) {
      if (!(await V.acilanBolumler(c.env, kid, s.id)).has(b.id)) bildir(c, "Ücretsiz bilet henüz hazır değil");
      return yonlendir(c, bolumUrl(s, b));
    }
    bildir(c, `Ücretsiz bilet kullanıldı. Sıradaki bilet ${BILET_SAAT} saat sonra.`);
    return yonlendir(c, bolumUrl(s, b));
  }

  if (yontem === "jeton" && c.ozellik.jeton && ["erken", "bekle", "ucretli"].includes(e.tur) && e.fiyat > 0) {
    const [kilit] = await db.batch([
      db.prepare(`INSERT INTO kilitler (kullanici_id, bolum_id, yontem, olusturma) SELECT ?1, ?2, 'jeton', ?3
                  WHERE (SELECT COALESCE(SUM(miktar), 0) FROM cuzdan WHERE kullanici_id = ?1) >= ?4
                    AND EXISTS (SELECT 1 FROM bolumler WHERE id = ?2 AND durum = 'yayinda' AND yayin <= ?3 AND fiyat = ?4
                      AND (erisim IN ('ucretli', 'bekle') OR (erisim = 'erken' AND serbest > ?3 AND (sayfa_sayisi > 0 OR ?5 = 1))))
                  ON CONFLICT DO NOTHING`).bind(kid, b.id, simdi, e.fiyat, Number(dikeyMi(s))),
      db.prepare(`INSERT INTO cuzdan (kullanici_id, miktar, neden, referans, olusturma) SELECT ?1, ?2, 'kilit', ?3, ?4 WHERE changes() = 1`)
        .bind(kid, -e.fiyat, `bolum:${b.id}`, simdi)
    ]);
    if (!kilit.meta.changes) {
      if ((await V.acilanBolumler(c.env, kid, s.id)).has(b.id)) return yonlendir(c, bolumUrl(s, b));
      if (await V.bakiye(c.env, kid) < e.fiyat) bildir(c, "Jeton bakiyen yetmiyor");
      return yonlendir(c, bolumUrl(s, b));
    }
    bildir(c, `${e.fiyat} jeton harcandı. İyi okumalar!`);
    return yonlendir(c, bolumUrl(s, b));
  }
  return yonlendir(c, bolumUrl(s, b));
}

// ---------- Yorumlar ----------
export async function yorumYaz(c, { slug, no }) {
  if (!ayniKaynak(c) || !c.ozellik.yorum) return hataSayfasi(c, 403);
  const s = await V.seriSluglaGetir(c.env, slug, c.ozellik);
  const b = s ? (await V.seriBolumleri(c.env, s.id)).find(x => x.no === tamSayi(no, -1)) : null;
  if (!b) return hataSayfasi(c, 404);
  const geri = `${bolumUrl(s, b)}#yorumlar`;
  if (!c.kullanici) return yonlendir(c, `/giris?devam=${encodeURIComponent(geri)}`);
  const metin = String((await formOku(c)).get("metin") || "").trim().slice(0, 500);
  if (!metin) return yonlendir(c, geri);
  const son = await c.env.DB.prepare("SELECT MAX(olusturma) AS t FROM yorumlar WHERE kullanici_id = ?").bind(c.kullanici.id).first();
  if (son?.t && Date.now() - son.t < 20e3) { bildir(c, "Biraz yavaş: iki yorum arasında 20 saniye bekle"); return yonlendir(c, geri); }
  const onay = c.ozellik.yorumOnay;
  await c.env.DB.prepare("INSERT INTO yorumlar (bolum_id, kullanici_id, metin, olusturma, durum, onay_bekliyor) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(b.id, c.kullanici.id, metin, Date.now(), onay ? "gizli" : "yayinda", Number(onay)).run();
  bildir(c, onay ? "Yorumun onay bekliyor" : "Yorumun yayında");
  return yonlendir(c, geri);
}

export async function yorumSil(c, { id }) {
  if (!ayniKaynak(c) || !c.kullanici) return hataSayfasi(c, 403);
  const form = await formOku(c);
  const yorum = await c.env.DB.prepare("SELECT kullanici_id FROM yorumlar WHERE id = ?").bind(tamSayi(id)).first();
  if (yorum && (yorum.kullanici_id === c.kullanici.id || c.kullanici.rol === "yonetici")) {
    await c.env.DB.prepare("UPDATE yorumlar SET durum = 'gizli', onay_bekliyor = 0 WHERE id = ?").bind(tamSayi(id)).run();
    bildir(c, "Yorum silindi");
  }
  return yonlendir(c, guvenliDevam(form.get("devam")));
}

// ---------- Etkileşim uçları (site.js çağırır) ----------
async function yayindakiBolum(c, id) {
  return c.env.DB.prepare("SELECT id, seri_id FROM bolumler WHERE id = ? AND durum = 'yayinda' AND yayin <= ?").bind(tamSayi(id), Date.now()).first();
}

export async function apiBegen(c) {
  if (!ayniKaynak(c)) return json(c, { hata: "yasak" }, 403);
  if (!c.kullanici) return json(c, { giris: true }, 401);
  const { bolum_id } = await jsonOku(c);
  const b = await yayindakiBolum(c, bolum_id);
  if (!b) return json(c, { hata: "bulunamadi" }, 404);
  const db = c.env.DB, kid = c.kullanici.id;
  const ekle = await db.prepare("INSERT INTO begeniler (kullanici_id, bolum_id, olusturma) VALUES (?, ?, ?) ON CONFLICT DO NOTHING").bind(kid, b.id, Date.now()).run();
  if (ekle.meta.changes) await db.prepare("UPDATE bolumler SET begeni = begeni + 1 WHERE id = ?").bind(b.id).run();
  else await db.batch([
    db.prepare("DELETE FROM begeniler WHERE kullanici_id = ? AND bolum_id = ?").bind(kid, b.id),
    db.prepare("UPDATE bolumler SET begeni = MAX(0, begeni - 1) WHERE id = ?").bind(b.id)
  ]);
  const r = await db.prepare("SELECT begeni FROM bolumler WHERE id = ?").bind(b.id).first();
  return json(c, { begendi: Boolean(ekle.meta.changes), sayi: sayi(r.begeni) });
}

export async function apiAbone(c) {
  if (!ayniKaynak(c)) return json(c, { hata: "yasak" }, 403);
  if (!c.kullanici) return json(c, { giris: true }, 401);
  const { seri_id } = await jsonOku(c);
  const s = await c.env.DB.prepare("SELECT id FROM seriler WHERE id = ? AND durum != 'taslak'").bind(tamSayi(seri_id)).first();
  if (!s) return json(c, { hata: "bulunamadi" }, 404);
  const db = c.env.DB, kid = c.kullanici.id;
  const ekle = await db.prepare("INSERT INTO abonelikler (kullanici_id, seri_id, olusturma) VALUES (?, ?, ?) ON CONFLICT DO NOTHING").bind(kid, s.id, Date.now()).run();
  if (ekle.meta.changes) await db.prepare("UPDATE seriler SET abone_sayisi = abone_sayisi + 1 WHERE id = ?").bind(s.id).run();
  else await db.batch([
    db.prepare("DELETE FROM abonelikler WHERE kullanici_id = ? AND seri_id = ?").bind(kid, s.id),
    db.prepare("UPDATE seriler SET abone_sayisi = MAX(0, abone_sayisi - 1) WHERE id = ?").bind(s.id)
  ]);
  const r = await db.prepare("SELECT abone_sayisi FROM seriler WHERE id = ?").bind(s.id).first();
  return json(c, { abone: Boolean(ekle.meta.changes), sayi: sayi(r.abone_sayisi) });
}

export async function apiIlerleme(c) {
  if (!ayniKaynak(c)) return json(c, { hata: "yasak" }, 403);
  if (!c.kullanici) return json(c, { tamam: false });
  const { bolum_id, oran, en_fazla } = await jsonOku(c) || {};
  const o = oran, zaman = Date.now();
  if (![o, en_fazla ?? o].every(n => Number.isFinite(n) && n >= 0 && n <= 1))
    return json(c, { tamam: false, bitirdi: false }, 400);
  const enFazla = Math.max(o, en_fazla ?? o);
  const b = await ilerlemeBolumu(c, tamSayi(bolum_id), zaman);
  if (!b) return json(c, { tamam: false, bitirdi: false });
  await c.env.DB.prepare(
    `INSERT INTO ilerleme (kullanici_id, bolum_id, seri_id, konum, en_fazla, guncelleme)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6)
     ON CONFLICT (kullanici_id, bolum_id) DO UPDATE SET
       konum = CASE WHEN excluded.guncelleme >= guncelleme THEN excluded.konum ELSE konum END,
       en_fazla = MAX(en_fazla, excluded.en_fazla), guncelleme = MAX(guncelleme, excluded.guncelleme)`
  ).bind(c.kullanici.id, b.id, b.seri_id, o, enFazla, zaman).run();
  const bitirdi = enFazla >= 0.95 && b.bicim === "webtoon" && await bolumBitir(c, b.id, zaman);
  return json(c, { tamam: true, bitirdi });
}

export async function apiOkundu(c) {
  if (!ayniKaynak(c)) return json(c, { hata: "yasak" }, 403);
  const { bolum_id } = await jsonOku(c);
  const b = await yayindakiBolum(c, bolum_id);
  if (!b) return json(c, { tamam: false });
  const db = c.env.DB;
  await db.batch([
    db.prepare("UPDATE bolumler SET okunma = okunma + 1 WHERE id = ?").bind(b.id),
    db.prepare("UPDATE seriler SET okunma = okunma + 1 WHERE id = ?").bind(b.seri_id),
    db.prepare("INSERT INTO gunluk_okunma (seri_id, gun, adet) VALUES (?, ?, 1) ON CONFLICT (seri_id, gun) DO UPDATE SET adet = adet + 1")
      .bind(b.seri_id, trGunAnahtari(Date.now()))
  ]);
  return json(c, { tamam: true });
}

// ---------- Kitaplık, jeton, diziler ----------
export async function kitaplik(c) {
  c.aktif = "kitaplik";
  if (!c.kullanici) return yonlendir(c, "/giris?devam=/kitaplik");
  const sekme = ["devam", "abone", "acilan"].includes(c.sorgu.get("sekme")) ? c.sorgu.get("sekme") : "devam";
  const liste = await V.seriler(c.env, c.ozellik);
  const harita = new Map(liste.map(s => [s.id, s]));
  let icerik;
  if (sekme === "abone") {
    const l = (await V.aboneOlunanlar(c.env, c.kullanici.id)).map(id => harita.get(id)).filter(Boolean);
    icerik = l.length ? html`<div class="izgara">${l.map(s => kart(c, s))}</div>`
      : bosDurum("zil", "Henüz abonelik yok", "Sevdiğin serilere abone ol, burada toplansın.", html`<a class="btn btn-ana" href="/kesfet">Seri keşfet</a>`);
  } else if (sekme === "acilan") {
    const { results } = await c.env.DB.prepare(
      `SELECT b.*, k.olusturma AS acilis FROM kilitler k JOIN bolumler b ON b.id = k.bolum_id WHERE k.kullanici_id = ? ORDER BY k.olusturma DESC LIMIT 100`
    ).bind(c.kullanici.id).all();
    const satirlar = results.filter(b => harita.has(b.seri_id));
    icerik = satirlar.length ? html`<div class="bolum-liste">${satirlar.map(b => {
        const s = harita.get(b.seri_id);
        return html`<a class="bolum-satir" href="${bolumUrl(s, b)}"><div class="kucuk"><img src="${bolumKucukUrl(c, s, b)}" alt="" loading="lazy"></div>
          <div class="satir-metin"><div class="b-no">${s.ad}</div><div class="b-ad">Bölüm ${b.no}</div><div class="b-alt"><span>${tarihKisa(b.acilis)} tarihinde açıldı</span></div></div><div></div></a>`;
      })}</div>`
      : bosDurum("kilit", "Kilidini açtığın bölüm yok", "Jeton veya biletle açtığın bölümler burada listelenir.");
  } else {
    const devamlar = await devamListesi(c, liste);
    icerik = devamlar.length ? html`<div class="devam-izgara">${devamlar.map(d => devamKart(c, d))}</div>`
      : bosDurum("kitap", "Okumaya başla", "Okuduğun seriler burada, kaldığın yerle birlikte durur.", html`<a class="btn btn-ana" href="/">Ana sayfaya dön</a>`);
  }
  const sk = (id, ad) => html`<a href="/kitaplik?sekme=${id}" class="${sekme === id ? "aktif" : ""}">${ad}</a>`;
  return sayfa(c, {
    baslik: "Kitaplık", robots: "noindex",
    govde: html`<div class="kap"><div class="sayfa-bas"><h1>Kitaplık</h1><p><a href="/oduller" class="vurgu okur-bag">${ik("hediye")}Okuma serim, ödüller ve bildirimler</a></p></div>
      <div class="sekmeler">${sk("devam", "Devam ettiklerim")}${sk("abone", "Aboneliklerim")}${c.ozellik.jeton || c.ozellik.bekle ? sk("acilan", "Kilidi açılanlar") : ""}</div>
      <div class="vt-row"><a class="vurgu" href="/offline">İndirilenler</a>${c.kullanici?html`<a class="vurgu" href="/okur">Okur Merkezi →</a><button data-vt="gecmis" data-onay="Tüm cihazlardaki okuma ilerlemen silinsin mi? Açtığın bölümler ve kazanımların korunur.">Geçmişi temizle</button>`:''}</div><div class="sekme-icerik">${icerik}</div></div>`
  });
}


export async function jetonSayfasi(c) {
  if (!c.ozellik.jeton) return hataSayfasi(c, 404);
  const bakiye = c.kullanici ? c.bakiye ?? await V.bakiye(c.env, c.kullanici.id) : 0;
  const [hareketler, erken] = await Promise.all([
    c.kullanici ? V.cuzdanHareketleri(c.env, c.kullanici.id) : [],
    V.erkenWebtoonBolumleri(c.env, Date.now(), c.kullanici?.id, 12)
  ]);
  const satis = satisDurumu(c.env, c.ozellik, c);
  const kullanimNotu = satis.acik ? await jetonKullanimNotu(c) : "";
  const devam = c.sorgu.get("devam") ? guvenliDevam(c.sorgu.get("devam")) : "";
  return sayfa(c, {
    baslik: "Jeton", robots: "noindex",
    govde: html`<div class="kap dikey-bosluk">
      <div class="cuzdan">
        <span class="cuzdan-ust">Jeton bakiyen</span>
        <div class="bakiye">◆ ${c.kullanici ? bakiye : "-"} <small>Jeton</small></div>
        <span class="cuzdan-alt">${c.kullanici ? "Jetonlarını ücretli veya erken erişimdeki bölümleri açmak için kullanabilirsin." : html`<a href="/kayit?devam=/jeton">Kaydol, ${ERKEN_FIYAT} jeton kazan</a> veya <a href="/giris?devam=/jeton">giriş yap</a>.`}</span>
      </div>
      ${c.kullanici ? html`<a class="vurgu okur-bag" href="/oduller">${ik("hediye")}Günlük giriş ve davetlerle jeton kazan</a>` : ""}
      ${await cuzdanim(c)}${erkenErisimRafi(c, erken)}
      ${satis.acik ? html`<section>${bolumBasligi("Jeton yükle", devam ? "Ödemeden sonra kaldığın bölüme döneceksin." : "")}
          ${satis.test ? html`<div class="uyari">Test modu: gerçek ödeme alınmaz.</div>` : ""}
          ${kullanimNotu}
          ${paketKartlari(c, devam)}
          <p class="kucuk-not paket-not">Fiyatlara vergiler dahildir. Ödeme Stripe'ın güvenli sayfasında alınır. <a href="/sayfa/mesafeli">Mesafeli satış sözleşmesi</a></p>
        </section>`
        : html`<section class="panel"><h3>Jeton edinme</h3><p>Jeton satışı şu anda kapalı. Hediye jetonlar doğrudan hesabına eklenir.</p></section>`}
      ${c.kullanici ? html`<section class="panel"><h3>Son jeton hareketleri</h3>
        ${hareketler.length ? html`<div class="tablo-kap"><table class="tablo">
          <thead><tr><th scope="col">İşlem</th><th scope="col">Tarih</th><th scope="col">Jeton</th></tr></thead>
          <tbody>${hareketler.map(h => html`<tr><td>${hareketAdi(h)}</td><td>${tarihKisa(h.olusturma)}</td><td>${h.miktar > 0 ? "+" : ""}${h.miktar.toLocaleString("tr-TR")}</td></tr>`)}</tbody>
        </table></div>` : html`<p>Henüz jeton hareketin yok.</p>`}
      </section>` : ""}
      <section>${bolumBasligi("Bölümler nasıl açılır?")}
        <div class="adimlar">
          <div class="adim"><span class="simge">${ik("hediye")}</span><div><b>Ücretsiz bölümler</b><p>Ücretsiz işaretli bölümleri üye olmadan okuyabilirsin.</p></div></div>
          <div class="adim"><span class="simge">${ik("kilit")}</span><div><b>Ücretli bölümler</b><p>Seri sayfasında gösterilen jeton tutarını bir kez öde. Aynı hesapla tekrar okumak ücretsiz.</p></div></div>
          ${c.ozellik.bekle ? html`<div class="adim"><span class="simge">${ik("saat")}</span><div><b>Bekle, ücretsiz oku</b><p>Uzun serilerde her ${BILET_SAAT} saatte bir bölüm için ücretsiz bilet kazanırsın.</p></div></div>` : ""}
          <div class="adim"><span class="simge">${ik("elmas")}</span><div><b>Erken erişim</b><p>Seri başına en fazla ${ERKEN_SINIR} bölümü, bölüm başına ${ERKEN_FIYAT} jetonla erken oku. Her hafta sıradaki bölüm ücretsiz olur.</p></div></div>
        </div>
      </section>
    </div>`
  });
}

export async function dizilerSayfasi(c) {
  if (!c.ozellik.dikeyDizi) return hataSayfasi(c, 404);
  c.aktif = "diziler";
  const l = (await V.seriler(c.env, c.ozellik)).filter(dikeyMi);
  return sayfa(c, {
    baslik: "Dikey diziler", kanonik: "/diziler",
    govde: html`<div class="kap"><div class="sayfa-bas"><h1>Dikey diziler</h1><p>Telefonun için çekildi. Bölüm başı 1-2 dakika, her bölüm bir uçurum.</p></div>
      ${l.length ? html`<div class="izgara">${l.map(s => kart(c, s))}</div>` : bosDurum("film", "Diziler yakında", "İlk dikey diziler hazırlanıyor.")}</div>`
  });
}

// ---------- Sabit sayfalar, site haritası ----------
export function metinSayfasi(c, { ad }) {
  const m = Object.hasOwn(METINLER, ad) && METINLER[ad];
  if (!m) return hataSayfasi(c, 404);
  return sayfa(c, {
    baslik: m.baslik, aciklama: m.aciklama, kanonik: `/sayfa/${ad}`, robots: ad === "mesafeli" ? "noindex" : "",
    govde: html`<div class="kap"><div class="sayfa-bas"><h1>${m.baslik}</h1></div><div class="metin">${m.govde(c)}</div></div>`
  });
}

export async function siteHaritasi(c) {
  const simdi = Date.now();
  const [liste, bolumler] = await Promise.all([
    V.seriler(c.env, c.ozellik, simdi), V.haritaBolumleri(c.env, c.ozellik, simdi)
  ]);
  const adresler = [];
  const tam = yol => kac(new URL(yol, c.url.origin).href);
  const ekle = (yol, tarih, resim) => {
    const son = tarih ? `<lastmod>${kac(tarih)}</lastmod>` : "";
    const gorsel = resim ? `<image:image><image:loc>${tam(resim)}</image:loc></image:image>` : "";
    adresler.push(`  <url><loc>${tam(yol)}</loc>${son}${gorsel}</url>`);
  };
  for (const yol of ["/", "/takvim", "/blog", "/sayfa/hakkimizda", "/sayfa/iletisim", "/sayfa/yaraticilar"]) ekle(yol);
  for (const y of yazilar) ekle(y.yol, y.tarih, y.resim);
  if (liste.length) ekle("/kesfet");
  if (liste.some(fantastikWebtoonMu)) ekle(FANTASTIK_WEBTOON_YOLU);
  if (liste.some(dikeyMi)) ekle("/diziler");
  const seri = new Map(liste.map(s => [s.id, s]));
  const guncel = new Map(liste.map(s => [s.id, s.guncelleme]));
  let arsiv = false;
  for (const b of bolumler) {
    const s = seri.get(b.seri_id);
    if (!s || !erisimDurumu(b, { simdi, ozellik: c.ozellik }).acik) continue;
    if (dikeyMi(s) ? !guvenliUrl(b.video_url) : !b.panel) continue;
    const tarih = b.erisim === "erken" ? b.serbest ?? b.yayin : b.yayin;
    if (!dikeyMi(s) && ["erken", "ucretsiz"].includes(b.erisim)) arsiv = true;
    guncel.set(s.id, Math.max(guncel.get(s.id), tarih));
    ekle(bolumUrl(s, b), new Date(tarih).toISOString(), dikeyMi(s) ? medyaUrl(c, s.kapak) : bolumDilimUrl(b.panel));
  }
  if (arsiv) ekle(bolumYolu);
  for (const s of liste) {
    const tarih = guncel.get(s.id);
    ekle(seriUrl(s), tarih && tarih <= simdi ? new Date(tarih).toISOString() : "", medyaUrl(c, s.kapak));
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${adresler.join("\n")}
</urlset>`;
  return new Response(xml, { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=600" } });
}

export function robots(c) {
  const metin = `User-agent: *\nDisallow: /yonetim\nDisallow: /api/\nDisallow: /hesap\nDisallow: /kitaplik\nDisallow: /giris\nDisallow: /kayit\n\nSitemap: ${c.url.origin}/sitemap.xml\n`;
  return new Response(metin, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=86400" } });
}
