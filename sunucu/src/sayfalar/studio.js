import { DURUMLAR as PROJE_DURUM } from "../creator.js";
import { KALITELER, studioBakiye, studioJetonOde, TARIFE, studioTutar, studioAcik, studioYolu, studioKaydet, studioCheckout, studioKontrol, studioSiparis } from "../studio-odeme.js";
import { tutarYaz } from "../odeme.js";
import { html } from "../html.js";
import { ayniKaynak, bildir, formOku, SURUM, yonlendir } from "../cekirdek.js";
import { tarihKisa } from "../yardimci.js";
import { ik } from "./bilesenler.js";
import { hataSayfasi, sayfa } from "./kabuk.js";

const TARZ = {
  webtoon: ["Webtoon", "Tam renkli, dikey akış"],
  manga: ["Manga", "Siyah beyaz, ince taramalar"],
  cizgi: ["Çizgi roman", "Canlı renkler, güçlü konturlar"]
};
const DURUM = { yeni: "Talep alındı", incelemede: "İncelemede", yanitlandi: "Yanıtlandı" };
const ARSIV = "/studio/taleplerim";
const YONETIM = "/yonetim/studio";
const GIRIS = "/giris?devam=";
const BASLANGIC = { kalite: "1K", yontem: "kart", tarz: "webtoon", bolum: 1, panel: 20 };
const fiyat = kurus => (kurus / 100).toLocaleString("tr-TR") + " TL";
const css = html`<link rel="stylesheet" href="/css/studio.css?v=${SURUM}-4">`;

function studioSayfasi(c, ayarlar) {
  c.aktif = "studio";
  const cevap = sayfa(c, { ekBas: css, robots: "noindex", ...ayarlar });
  cevap.headers.set("cache-control", "private, no-store");
  return cevap;
}

const kalem = html`<svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor"
  stroke-linecap="round" stroke-linejoin="round" stroke-width="2" aria-hidden="true">
  <path d="m4 28 4-15 10-3 4 4-3 10zM4 28l8-8m6-10 3-3 4 4-3 3"/><circle cx="13.5" cy="18.5" r="2"/>
  <path d="M8 2v6M5 5h6m16 13v8m-4-4h8"/></svg>`;
const ok = html`<svg class="ikon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>`;
const marka = html`<span class="st-marka">${kalem} Vertales Studio</span>`;

function vitrin(c) {
  return html`<section class="st-giris">
    <div class="st-ic">
      <div class="st-metin">
        ${marka}
        <h1>Hikâyeni<br><em>çizgi romana</em><br>dönüştür.</h1>
        <p>Ekibimiz yapay zekâ desteğiyle çizimleri hazırlar ve her paneli kontrol eder. Çizimleri üretici panelinde inceleyip revizyon isteyebilirsin.</p>
        <p class="st-yayin"><strong>Projen özel kalır.</strong> Yayın için son sürümü onaylayıp başvuru yapman ve yönetici onayı alman gerekir.</p>
        <div class="st-tarife">${ik("kitap")} <span>${!studioAcik(c) && html`<small>Örnek fiyatlar</small>`}1K · İlk ${TARIFE.dahil} panel <b>${fiyat(TARIFE.taban)}</b> veya <b>◆ ${TARIFE.jeton}</b></span></div>
        <div class="st-eylemler">
          <a class="st-btn st-ana" href="#proje">Projeye başla ${ok}</a>
          <button class="st-btn st-ornek-ac" type="button" data-ornek hidden>${ik("oku")} Örneği incele</button>
        </div>
        <div class="st-eylemler"><a class="st-link" href="/creator">${ik("kitap")} ${c.kullanici?"Üretici panelini aç":"Çizimlerin hazır mı? Webtoonunu yükle"} ${ok}</a></div>
      </div>
      <div class="st-trip" role="img" aria-label="Aynı kahramanın manga, webtoon ve çizgi roman portreleri">
        <div class="st-doku"></div>
        ${["manga", "webtoon", "cizgi"].map(t => html`<div class="st-kare" data-tarz="${t}"><div class="st-portre"></div></div>`)}
        <svg class="st-yildiz" viewBox="0 0 80 88" aria-hidden="true" fill="currentColor">
          <path d="M29 9Q31 43 57 47Q31 48 29 86Q26 49 1 47Q26 43 29 9M62 0Q62 17 77 20Q64 20 62 41Q60 21 47 20Q60 16 62 0"/>
        </svg>
        <svg class="st-cizgi" viewBox="0 0 70 73" aria-hidden="true" fill="currentColor">
          <path d="M2 50 12 2Q20-3 21 9ZM13 59 53 13Q65 10 59 22ZM21 68 63 49Q73 53 66 59Z"/>
        </svg>
      </div>
    </div>
  </section>`;
}

function ornek() {
  return html`<dialog class="st-ornek" aria-labelledby="st-ornek-baslik">
    <div class="st-satir"><h2 id="st-ornek-baslik">Galata’nın Son Postası</h2>
      <form method="dialog"><button class="ikon-btn" aria-label="Örneği kapat">${ik("kapat")}</button></form>
    </div>
    <p>Gece yarısı Duru, kayıp bir mektubun peşinde Galata’nın çatılarına çıkar. Gökyüzünde bir ateş kuşu belirir.</p>
    <div class="st-sekmeler">${Object.entries(TARZ).map(([t, [ad]]) =>
      html`<button type="button" data-goster="${t}">${ad}</button>`)}</div>
    <div class="st-kesit" data-tarz="webtoon" role="img" aria-label="Duru gökyüzüne bakıyor. Galata Kulesi’nin üstünde bir ateş kuşu kanatlarını açıyor.">
      <div class="st-portre"></div><div class="st-sahne"></div>
    </div>
    <button type="button" class="st-btn st-ana" data-sec>Bu tarzı seç ${ok}</button>
  </dialog>`;
}

function miktar(ad, etiket, deger, maks) {
  return html`<div><label for="st-${ad}">${etiket}</label>
    <div class="st-sayac">
      <button aria-label="${etiket} azalt" data-adim="-1" type="button" hidden>−</button>
      <input id="st-${ad}" type="number" inputmode="numeric" name="${ad}" required min="1" max="${maks}" value="${deger}">
      <button aria-label="${etiket} artır" data-adim="1" type="button" hidden>+</button>
    </div>
  </div>`;
}

const jetonYaz = n => n.toLocaleString("tr-TR") + " jeton";

function plan(c, d, hata, uygun) {
  const toplam = studioTutar(d.bolum, d.panel, d.kalite);
  const jeton = studioTutar(d.bolum, d.panel, d.kalite, "jeton");
  const kalite = KALITELER[d.kalite];
  const giris = Boolean(c.kullanici);
  return html`<form id="proje" class="st-ic st-form" action="/studio" method="post" autocomplete="off">
    ${hata && html`<p class="st-uyari" role="alert">${hata}</p>`}
    <div class="st-satir">
      <h2 id="st-tarz"><span>01</span> Çizim tarzını seç</h2>
      ${giris && html`<div class="st-eylemler">
        ${c.kullanici.rol==="yonetici" && html`<a class="st-link" href="/yonetim/creator">${ik("kitap")} İnceleme masası</a>`}
        <a class="st-link" href="${ARSIV}">${ik("liste")} Taleplerim</a>
        ${c.kullanici.rol === "yonetici" && html`<a class="st-link" href="${YONETIM}">${ik("ayar")} Talepleri yönet</a>`}
      </div>`}
    </div>
    <div class="st-tarzlar" role="radiogroup" aria-labelledby="st-tarz">
      ${Object.entries(TARZ).map(([t, [ad, aciklama]]) => html`<label class="st-kart" data-tarz="${t}">
        <input type="radio" class="sr" name="tarz" value="${t}" ${d.tarz === t ? "checked" : ""} required>
        <span class="st-sahne"></span><span class="st-tercih">${ik("tamam")}</span>
        <span class="st-etiket"><strong>${ad}</strong><small>${aciklama}</small></span>
      </label>`)}
    </div>
    <div class="st-yerlesim">
      <div>
        <h2><span>02</span> Bölümlerini planla</h2>
        <fieldset class="st-kalite">
          <legend>Görsel kalitesi</legend>
          ${Object.entries(KALITELER).map(([kod, k]) => html`<label>
            <input type="radio" class="sr" name="kalite" value="${kod}" ${kod === d.kalite ? "checked" : ""}
              data-taban="${k.taban}" data-ek="${k.ek}" data-jeton="${k.jeton}" data-ek-jeton="${k.ekJeton}">
            <strong>${kod}</strong><small>${k.ad}</small>
          </label>`)}
        </fieldset>
        <p class="st-birim" data-birim>Her bölümde ilk 20 panel ${fiyat(kalite.taban)} veya ${jetonYaz(kalite.jeton)}. Ek panel ${fiyat(kalite.ek)} veya ${jetonYaz(kalite.ekJeton)}.</p>
        <div class="st-olcu">
          ${miktar("bolum", "Bölüm sayısı", d.bolum, 100)}
          ${miktar("panel", "Bölüm başına panel", d.panel, 200)}
        </div>
        <div class="st-hesap" data-dahil="${TARIFE.dahil}" data-uygun="${uygun}">
          <span data-kalem></span><strong data-fiyat>${fiyat(toplam)}</strong><strong class="st-altin" data-jeton-fiyat>◆ ${jeton.toLocaleString("tr")}</strong>
        </div>
        <h2 id="hikaye"><span>03</span> Hikâyeni anlat</h2>
        <label class="st-alan">Proje adı
          <input name="baslik" value="${d.baslik}" required maxlength="100" placeholder="Örn. Galata’nın Son Postası">
        </label>
        <label class="st-alan">Hikâye özeti
          <textarea name="hikaye" rows="7" minlength="20" maxlength="10000" required placeholder="Kahramanın kim? Nerede yaşıyor? Her şeyin değiştiği o anı anlat…">${d.hikaye}</textarea>
          <small data-say hidden></small>
        </label>
        <label class="st-alan">Çizim notları (isteğe bağlı)
          <textarea name="notlar" rows="3" maxlength="2000" placeholder="Karakterlerin görünüşü, mekânlar, renkler…">${d.notlar}</textarea>
        </label>
      </div>
      <aside class="st-ozet">
        <h3>Proje özeti</h3>
        <dl aria-live="polite">
          <div><dt>Çizim tarzı</dt><dd><span data-tur>${TARZ[d.tarz][0]}</span> · <span data-coz>${d.kalite}</span></dd></div>
          <div><dt>Bölüm planı</dt><dd data-plan>${d.bolum} × ${d.panel} panel</dd></div>
          <div><dt>Toplam panel</dt><dd data-toplam>${d.bolum * d.panel} panel</dd></div>
        </dl>
        <fieldset class="st-yontem">
          <legend>Ödeme yöntemini seç</legend>
          <label>
            <input type="radio" name="yontem" value="kart" ${d.yontem === "kart" ? "checked" : ""}>
            <span>Kart ile öde<small>Stripe</small></span>
            <b data-fiyat>${fiyat(toplam)}</b>
          </label>
          <label>
            <input type="radio" name="yontem" value="jeton" ${d.yontem === "jeton" ? "checked" : ""}>
            <span>Jeton ile öde<small>Vertales cüzdanı</small></span>
            <b class="st-altin" data-jeton-fiyat>◆ ${jeton.toLocaleString("tr")}</b>
          </label>
        </fieldset>
        ${giris && html`<div class="st-cuzdan">
          <span>Studio’da kullanılabilir <b>◆ ${uygun.toLocaleString("tr")}</b></span>
          <small data-kalan role="status">${uygun >= jeton ? "Jetonla ödersen " + jetonYaz(uygun - jeton) + " kalır." : "Bu proje için " + jetonYaz(jeton - uygun) + " eksik."}</small>
          ${c.bakiye != null && c.bakiye !== uygun ? html`<span>Toplam bakiye <b>◆ ${c.bakiye.toLocaleString("tr")}</b></span>` : ""}
          <a class="st-link" data-yukle ${uygun >= jeton ? "hidden" : ""} href="/jeton?devam=%2Fstudio" target="_blank" rel="noopener">Jeton yükle ${ik("sag")}</a>
        </div>`}
        <small>Studio’da satın aldığın jetonları ve satın alma bonuslarını kullanabilirsin. Ücretsiz ödüller okumada geçerlidir.</small>
        ${!studioAcik(c) ? html`<p class="st-uyari">Fiyatlar örnektir. Satış açılana kadar projeni planlayabilir ve taslağını indirebilirsin.</p>`
        : giris ? html`<input type="hidden" name="istek" value="${d.istek}">
          <button type="submit" class="st-btn st-ana">Siparişi incele ${ok}</button>`
        : html`<a class="st-btn st-ana" data-giris-link href="${GIRIS}${encodeURIComponent("/studio#proje")}">Giriş yap ve devam et ${ok}</a>
          <small data-uyari hidden>Giriş sırasında taslağın bu sekmede bir saat saklanır. Ardından siparişini inceleyebilirsin.</small>
          <noscript>Taslağın kaybolmaması için önce giriş yap, sonra hikâyeni yaz.</noscript>`}
        <button class="st-link" data-indir type="button" hidden><svg class="ikon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg> Taslağı indir</button>
        <div class="st-gizli">${ik("kilit")} Hikâyen gizli kalır.</div>
      </aside>
    </div>
  </form>`;
}

const SORULAR = [
  ["Hikâyem nasıl çizilecek?", "Ekibimiz hikâyeni sahnelere ayırır ve çizimleri yapay zekâ desteğiyle hazırlar. Her paneli karakterlerin tutarlılığı, çizim ve anlatım açısından kontrol ederiz. Sadece son hâlini teslim ederiz."],
  ["Jeton bakiyemin tamamını kullanabilir miyim?", "Satın aldığın jetonlar ve paketle verilen bonuslar Studio’da geçerlidir. Günlük giriş, davet ve diğer ücretsiz jetonlar okuma içindir. Okurken önce mevcut ücretsiz jetonların kullanılır."],
  ["Fiyat nasıl belirlenir?", "Her bölüm için taban ücret ve varsa ek panel ücretleri toplanır. Ödemeden önce toplam tutarı görürsün. Ödeme onaylanınca projen Taleplerim bölümünde görünür."],
  ["Hikâyem Vertales’te yayımlanır mı?", "Siparişin özel kalır. Teslim edilen çizimleri üretici panelinden inceleyebilir ve revizyon isteyebilirsin. Yayın için son sürümü onaylaman, başvuru yapman ve yönetici onayı alman gerekir."]
];

export const anasayfa = c => projeSayfasi(c);

async function projeSayfasi(c, d = {}, hata = "") {
  const uygun = await studioBakiye(c);
  const veri = { ...BASLANGIC, ...d, istek: d.istek || crypto.randomUUID() };
  return studioSayfasi(c, {
    baslik: "Vertales Studio", aciklama: "Hikâyeni webtoon, manga veya çizgi romana dönüştür. Çizim tarzını seç, bölümlerini planla ve toplam fiyatı gör.",
    durum: hata ? 400 : 200, kanonik: "/studio", robots: hata ? "noindex" : "",
    ekBas: html`${css}<link rel="preload" href="/studio/galata.webp" as="image"><script src="/js/studio.js?v=${SURUM}-4" defer></script>`,
    govde: html`<div class="st">
      ${vitrin(c)} ${plan(c, veri, hata, uygun)}
      <section class="st-ic st-sss">
        <h2>Sık sorulan sorular</h2>
        ${SORULAR.map(([soru, yanit]) => html`<details><summary>${soru} ${ik("arti")}</summary><p>${yanit}</p></details>`)}
      </section>
      ${ornek()}
    </div>`
  });
}

const alan = (f, ad) => typeof f.get(ad) === "string" ? f.get(ad).trim() : "";
const sayi = (f, ad, maks) => {
  const v = alan(f, ad);
  return /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= maks ? Number(v) : null;
};

export async function talepOlustur(c) {
  if (!ayniKaynak(c)) return hataSayfasi(c, 403);
  if (!c.kullanici) return yonlendir(c, GIRIS + encodeURIComponent("/studio#proje"));
  if (Number(c.istek.headers.get("content-length")) > 256 * 1024) return hataSayfasi(c, 413);
  const f = await formOku(c);
  const d = {
    kalite: alan(f, "kalite"), yontem: alan(f, "yontem"), tarz: alan(f, "tarz"), bolum: sayi(f, "bolum", 100), panel: sayi(f, "panel", 200),
    baslik: alan(f, "baslik"), hikaye: alan(f, "hikaye").replace(/\r\n/g, "\n"),
    notlar: alan(f, "notlar").replace(/\r\n/g, "\n"), istek: alan(f, "istek")
  };
  if (!Object.hasOwn(KALITELER, d.kalite) || !["kart","jeton"].includes(d.yontem) || !Object.hasOwn(TARZ, d.tarz) || !d.bolum || !d.panel ||
      !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(d.istek)) {
    return projeSayfasi(c, { baslik: d.baslik, hikaye: d.hikaye, notlar: d.notlar }, "Çizim tarzını ve bölüm planını kontrol et.");
  }
  if (!d.baslik || d.baslik.length > 100 || d.hikaye.length < 20 || d.hikaye.length > 10000 || d.notlar.length > 2000) {
    return projeSayfasi(c, d, "Proje adını yaz ve hikâyeni 20 ile 10.000 karakter arasında anlat. Çizim notları en fazla 2.000 karakter olabilir.");
  }
  if (alan(f, "asama") === "duzenle") return projeSayfasi(c, d);
  if (!studioAcik(c)) return projeSayfasi(c, d, "Şu an ödeme alamıyoruz. Taslağını indirip daha sonra tekrar deneyebilirsin.");
  if (alan(f, "asama") !== "ode") return siparisiIncele(c, d);
  if (alan(f, "onay") !== "1" || alan(f, "sozlesme") !== "1") {
    return siparisiIncele(c, d, "Ödemeye geçmeden önce iki onayı da işaretle.");
  }
  if (alan(f, "tutar") !== String(studioTutar(d.bolum, d.panel, d.kalite, d.yontem))) {
    return siparisiIncele(c, d, "Sipariş tutarı değişti. Güncel tutarı kontrol et.");
  }
  if (d.yontem === "jeton") {
    const id = await studioJetonOde(c, d);
    if (!id) return siparisiIncele(c, d, "Studio bakiyen yetersiz. Jeton yükleyebilir veya kartla ödeyebilirsin.");
    return yonlendir(c, studioYolu(id));
  }
  const s = await studioKaydet(c, d);
  if (!s) return siparisiIncele(c, d, "Kısa sürede çok sayıda ödeme denemesi yapıldı. Biraz sonra tekrar dene.");
  if (s.durum !== "bekliyor") return yonlendir(c, studioYolu(s.id));
  if (s.taslak !== JSON.stringify(d) || s.tutar !== studioTutar(d.bolum, d.panel, d.kalite, d.yontem)) {
    return siparisiIncele(c, { ...d, istek: crypto.randomUUID() }, "Önceki ödeme denemenden sonra proje değişti. Lütfen yeniden incele.");
  }
  try {
    const o = await studioCheckout(c, s);
    if (o?.status === "open" && checkoutAdresi(o.url)) return yonlendir(c, o.url);
    return yonlendir(c, studioYolu(s.id));
  } catch {
    console.error(JSON.stringify({ olay: "studio_checkout_hatasi", siparis: s.id }));
    return siparisiIncele(c, d, "Stripe ödeme sayfası şu an açılamadı. Aynı siparişle tekrar dene.");
  }
}

function checkoutAdresi(url) {
  return typeof url === "string" && url.startsWith("https://checkout.stripe.com/");
}

async function siparisiIncele(c, d, hata = "") {
  const k = KALITELER[d.kalite];
  const jeton = d.yontem === "jeton";
  const uygun = jeton ? await studioBakiye(c) : 0;
  const yaz = jeton ? jetonYaz : fiyat;
  const taban = jeton ? k.jeton : k.taban;
  const ekBirim = jeton ? k.ekJeton : k.ek;
  const toplam = studioTutar(d.bolum, d.panel, d.kalite, d.yontem);
  const ek = d.bolum * Math.max(0, d.panel - TARIFE.dahil);
  return studioSayfasi(c, {
    baslik: "Siparişi incele", durum: hata && c.istek.method === "POST" ? 400 : 200,
    govde: html`<div class="st"><div class="st-ic st-liste">
      ${marka}
      <div class="st-satir"><h1>Siparişi incele</h1></div>
      ${hata && html`<p class="st-uyari" role="alert">${hata}</p>`}
      <section class="st-talep st-kontrol">
        <h2>${d.baslik}</h2>
        <p>${TARZ[d.tarz][0]} · ${d.kalite} ${k.ad} · ${d.bolum} bölüm × ${d.panel} panel · Toplam ${d.bolum * d.panel} panel</p>
        <details><summary>Hikâye ve çizim notları ${ik("arti")}</summary><p>${d.hikaye}</p><p>${d.notlar}</p></details>
        <div class="st-satir"><span>${d.bolum} bölüm × ${yaz(taban)}</span><b>${yaz(d.bolum * taban)}</b></div>
        ${ek > 0 && html`<div class="st-satir"><span>${ek} ek panel × ${yaz(ekBirim)}</span><b>${yaz(ek * ekBirim)}</b></div>`}
        <div class="st-satir st-odenecek"><span>${jeton ? "Vertales cüzdanı" : "Kart ile ödeme"}</span><b>${jeton ? jetonYaz(toplam) : tutarYaz(toplam)}</b></div>
        ${jeton && html`<p>Studio bakiyen ${jetonYaz(uygun)}. ${uygun >= toplam ? "Ödeme sonrası " + jetonYaz(uygun - toplam) + " kalır." : jetonYaz(toplam - uygun) + " eksik."}</p>`}
        <details>
          <summary>Ön bilgilendirme ve hizmet koşulları ${ik("arti")}</summary>
          <p>Hizmeti ${c.env.YASAL_UNVAN} sunar. ${c.env.YASAL_ADRES} · ${c.env.ILETISIM_EPOSTA}</p>
          <p>Sipariş, ${c.kullanici.eposta} hesabı için yukarıdaki kapsamda dijital hikâye uyarlamasını içerir. ${jeton ? "Onayladığında gösterilen jeton tutarı cüzdanından tek seferde düşülür." : "Gösterilen tutar vergiler dahil tek seferlik toplam bedeldir."} Ödeme onaylandığında talebin ekibe iletilir.</p>
          <p>Çizimler yapay zekâ desteğiyle hazırlanır. Ekibimiz her paneli kontrol eder ve teslim bilgilerini Taleplerim üzerinden paylaşır. Sipariş yayın izni içermez.</p>
          <p>İptal, cayma, iade ve diğer taleplerin için sipariş bilgilerinle ${c.env.ILETISIM_EPOSTA} adresine yazabilirsin. Yasal tüketici hakların saklıdır.</p>
        </details>
        <form action="/studio" method="post">
          ${Object.entries(d).map(([k,v]) => html`<input type="hidden" name="${k}" value="${v}">`)}
          <input type="hidden" name="tutar" value="${toplam}">
          <label class="st-onay"><input name="onay" type="checkbox" value="1" required>Hikâyeyi uyarlama hakkına sahibim. Ödeme onaylanınca projemin Vertales ekibine iletilmesini kabul ediyorum.</label>
          <label class="st-onay"><input name="sozlesme" type="checkbox" value="1" required>Ön bilgilendirmeyi ve hizmet koşullarını okudum, kabul ediyorum.</label>
          <div class="st-eylemler">
            ${jeton && uygun < toplam ? html`<a class="st-btn st-ana" target="_blank" rel="noopener" href="/jeton?devam=%2Fstudio">Jeton yükle</a>
              <button class="st-btn" name="asama" value="yenile" formnovalidate>Bakiyeyi yenile</button>`
              : html`<button class="st-btn st-ana" name="asama" value="ode">${ik("kilit")} ${yaz(toplam)} öde</button>`}
            <button class="st-btn" name="asama" value="duzenle" formaction="/studio#proje" formnovalidate>Projeyi düzenle</button>
          </div>
          <small>${c.gelistirme ? "Test modu · " : ""}${jeton ? "Bu işlemde kartından ücret alınmaz." : "Kart bilgilerini yalnızca Stripe ödeme sayfasına girersin."}</small>
        </form>
      </section>
    </div></div>`
  });
}

export async function odemeDurumu(c, { id }) {
  if (!c.kullanici) return yonlendir(c, GIRIS + encodeURIComponent(c.url.pathname));
  let s = await studioSiparis(c.env, id);
  if (!s || s.kullanici_id !== c.kullanici.id) return hataSayfasi(c, 404);
  let o, hata = false;
  if (s.oturum && ["bekliyor", "isleniyor"].includes(s.durum)) {
    try {
      o = await studioKontrol(c.env, s);
      s = await studioSiparis(c.env, id);
    } catch { hata = true; }
  }
  if (s.durum === "odendi") {
    bildir(c, "Ödemen onaylandı. Talebin Studio ekibine ulaştı.");
    return yonlendir(c, ARSIV);
  }
  const devam = studioAcik(c) && s.durum === "bekliyor" && o?.status === "open" && checkoutAdresi(o.url);
  const taslak = s.taslak && { ...JSON.parse(s.taslak), kalite: s.kalite, yontem: s.yontem };
  const bitti = s.durum === "iptal" || (!s.oturum && Date.now()-s.olusturma > 25 * 60000);
  if (taslak && (bitti || !s.oturum)) {
    return siparisiIncele(c, bitti ? { ...taslak, istek: crypto.randomUUID() } : taslak,
      "Ödeme tamamlanmadı. Talebin ekibe iletilmedi. Yeniden deneyebilirsin.");
  }
  const baslik = ({ iade: "Ödeme iade edildi", itiraz: "Ödemeye itiraz edildi", iptal: "Ödeme tamamlanmadı" })[s.durum]
    || (devam ? "Ödeme tamamlanmadı" : "Ödeme kontrol ediliyor");
  return studioSayfasi(c, {
    baslik, govde: html`<div class="st"><div class="st-ic st-liste">
      ${marka}<section class="st-talep"><h2>${baslik}</h2>
      <p>${taslak?.baslik} · ${fiyat(s.tutar)}</p>
      ${["bekliyor","isleniyor"].includes(s.durum) && html`<p>${hata ? "Stripe’a şu an ulaşamadık. " : ""}Ödeme onaylandığında talebin ekibe iletilecek. Yeni sipariş oluşturmadan buradan kontrol edebilirsin.</p>`}
      <div class="st-eylemler">
        ${devam && html`<a class="st-btn st-ana" href="${o.url}">Ödemeye dön ${ok}</a>`}
        <a class="st-btn" href="${studioYolu(id)}">Durumu yenile</a>
        <a class="st-link" href="${ARSIV}">Taleplerim</a>
      </div></section>
    </div></div>`
  });
}

export async function talepSil(c, { id }) {
  if (!c.kullanici || !ayniKaynak(c)) return hataSayfasi(c, 403);
  if (alan(await formOku(c), "sil") !== "1") return hataSayfasi(c, 400);
  const sonuc = await c.env.DB.prepare("DELETE FROM studio_talepler WHERE id=? AND kullanici_id=? AND NOT EXISTS (SELECT 1 FROM studio_siparisler s WHERE s.kullanici_id=studio_talepler.kullanici_id AND s.istek=studio_talepler.istek)")
    .bind(id, c.kullanici.id).run();
  if (!sonuc.meta.changes) return hataSayfasi(c, 404);
  bildir(c, "Talebin silindi.");
  return yonlendir(c, ARSIV);
}

function talepKarti(t, yonetim) {
  return html`<article class="st-talep">
    <div class="st-satir">
      <small>${tarihKisa(t.olusturma)} · #${t.id} ${yonetim ? " · " + t.ad : ""}</small>
      <span class="st-durum">${yonetim && t.proje_durum==="teslim" ? "Müşteri inceliyor" : t.proje ? PROJE_DURUM[t.proje_durum] : DURUM[t.durum]}</span>
    </div>
    <h2>${t.baslik}</h2>
    <p>${TARZ[t.tarz][0]} · ${t.bolum} bölüm × ${t.panel} panel · Toplam ${t.bolum * t.panel} panel</p>
    ${t.tutar && html`<div class="st-tarife">${ik("kilit")} ${t.kalite} · ${t.yontem === "jeton" ? jetonYaz(t.jeton) : fiyat(t.tutar)} · ${t.odeme_durumu === "odendi" ? "Ödendi" : t.odeme_durumu === "iade" ? "İade edildi" : "Ödemeye itiraz edildi"} ${t.test ? "· Test" : ""}</div>`}
    ${t.proje ? html`<a class="st-link" href="/creator/${t.proje}">${ik("kitap")} Projeyi aç</a>`
      : yonetim && t.odeme_durumu==="odendi" && html`<form method="post" action="/creator" class="st-eylemler">
          <button class="st-btn" name="talep" value="${t.id}">Üretime al</button></form>`}
    ${t.yanit && html`<div class="st-yanit"><b>Studio yanıtı</b><p>${t.yanit}</p></div>`}
    <details>
      <summary>Hikâye ve çizim notları ${ik("arti")}</summary>
      <p>${t.hikaye}</p>
      ${t.notlar && html`<b>Çizim notları</b><p>${t.notlar}</p>`}
      ${!yonetim && !t.tutar && html`<form action="${ARSIV}/${t.id}/sil" method="post" class="st-sil">
        <label class="st-onay"><input type="checkbox" required name="sil" value="1">Talebimi ve varsa yanıtı kalıcı olarak silmek istiyorum.</label>
        <button class="st-btn" type="submit">Talebi sil</button>
      </form>`}
    </details>
    ${yonetim && html`<form class="st-islem" action="${YONETIM}/${t.id}" method="post">
      <input type="hidden" name="surum" value="${t.guncelleme}">
      <label class="st-alan">Hikâye sahibine yanıt
        <textarea name="yanit" rows="3" maxlength="2000" required placeholder="Projenin durumunu ve teslim bilgilerini yaz…">${t.yanit}</textarea>
      </label>
      <div class="st-eylemler">
        <button class="st-btn st-ana" name="islem" value="yanit">${t.yanit ? "Yanıtı güncelle" : "Yanıtı gönder"}</button>
        ${t.durum === "yeni" && html`<button class="st-btn" name="islem" value="incele" formnovalidate>İncelemeye al</button>`}
      </div>
    </form>`}
  </article>`;
}

export const talepler = c => liste(c, false);
export const studioYonetimi = c => liste(c, true);

async function liste(c, yonetim) {
  if (!yonetim && !c.kullanici) return yonlendir(c, GIRIS + encodeURIComponent(ARSIV));
  const baslik = yonetim ? "Studio talepleri" : "Taleplerim";
  const yol = yonetim ? YONETIM : ARSIV;
  const sayfaNo = sayi(c.sorgu, "sayfa", 1000000) || 1;
  const istenen = c.sorgu.get("durum");
  const kuyruk = istenen==="bekleyen";
  const filtre = kuyruk || (yonetim && Object.hasOwn(DURUM, istenen)) ? istenen : "";
  const kosul = kuyruk ? "WHERE s.durum='odendi' AND p.id IS NULL"+(yonetim?"":" AND t.kullanici_id=?")
    : yonetim ? (filtre ? "WHERE t.durum=?" : "") : "WHERE t.kullanici_id=?";
  const args = yonetim ? (filtre && !kuyruk ? [filtre] : []) : [c.kullanici.id];
  const { results } = await c.env.DB.prepare(`SELECT t.*, k.ad, p.id AS proje, p.durum AS proje_durum, s.tutar, s.test, s.jeton, s.yontem, s.kalite, s.durum AS odeme_durumu FROM studio_talepler t
    LEFT JOIN creator_projeler p ON p.talep=t.id
    LEFT JOIN studio_siparisler s ON s.kullanici_id=t.kullanici_id AND s.istek=t.istek
    JOIN kullanicilar k ON t.kullanici_id=k.id ${kosul} ORDER BY t.id DESC LIMIT 11 OFFSET ?`)
    .bind(...args, (sayfaNo - 1) * 10).all();
  const bekleyen = yonetim || kuyruk ? [] : (await c.env.DB.prepare(`SELECT id,tutar,durum FROM studio_siparisler
    WHERE kullanici_id=? AND (durum='isleniyor' OR (durum='bekliyor' AND olusturma>?)) ORDER BY olusturma DESC LIMIT 10`)
    .bind(c.kullanici.id, Date.now()-3600000).all()).results;
  const bag = no => `${yol}?sayfa=${no}&durum=${filtre}`;
  return studioSayfasi(c, {
    baslik,
    govde: html`<div class="st"><div class="st-ic st-liste">
      <a class="st-link" href="${yonetim ? "/yonetim" : "/studio"}">${ik("geri")} ${yonetim ? "Yönetim" : "Vertales Studio"}</a>
      <div class="st-satir"><h1>${baslik}</h1>
        <a class="st-link" href="${yonetim?"/yonetim/creator":"/creator"}">${ik("kitap")} ${yonetim?"İnceleme masası":"Üretici paneli"}</a>
        ${!yonetim && html`<a class="st-btn st-ana" href="/studio#proje">${ik("arti")} Yeni proje</a>`}
      </div>
      ${(yonetim || kuyruk) && html`<nav class="st-sekmeler">${Object.entries({ "": "Tümü", bekleyen:"Üretim bekliyor", ...(yonetim?DURUM:{}) }).map(([d, ad]) =>
        html`<a href="${yol}?durum=${d}" aria-current="${d === filtre ? "page" : "false"}">${ad}</a>`)}</nav>`}
      ${bekleyen.map(s => html`<a class="st-bekleyen" href="${studioYolu(s.id)}">${ik("saat")} ${fiyat(s.tutar)} · Ödeme bekleniyor ${ik("sag")}</a>`)}
      ${results.length ? results.slice(0, 10).map(t => talepKarti(t, yonetim))
        : bekleyen.length ? "" : html`<p class="st-talep">${yonetim ? "Gösterilecek talep yok." : "Henüz bir talebin yok. İlk projeni oluşturarak başlayabilirsin."}</p>`}
      <div class="st-eylemler">
        ${sayfaNo > 1 && html`<a class="st-link" href="${bag(sayfaNo - 1)}">${ik("sol")} Önceki</a>`}
        ${results.length > 10 && html`<a class="st-link" href="${bag(sayfaNo + 1)}">Sonraki ${ik("sag")}</a>`}
      </div>
    </div></div>`
  });
}

// Yalnızca yönetici, korumali() üzerinden. Yanıt hiçbir ödeme veya yayın işlemi başlatmaz.
export async function yanitla(c, { id }) {
  const f = await formOku(c);
  const islem = alan(f, "islem");
  const yanit = alan(f, "yanit").replace(/\r\n/g, "\n");
  const surum = alan(f, "surum");
  if (islem !== "incele" && (islem !== "yanit" || !yanit || yanit.length > 2000)) {
    bildir(c, "Yanıt 1 ile 2.000 karakter arasında olmalı.");
    return yonlendir(c, YONETIM);
  }
  const sonuc = islem === "incele"
    ? await c.env.DB.prepare("UPDATE studio_talepler SET durum='incelemede', guncelleme=? WHERE id=? AND guncelleme=? AND durum='yeni'")
      .bind(Date.now(), id, surum).run()
    : await c.env.DB.prepare("UPDATE studio_talepler SET durum='yanitlandi', yanit=?, guncelleme=? WHERE id=? AND guncelleme=?")
      .bind(yanit, Date.now(), id, surum).run();
  bildir(c, sonuc.meta.changes ? "Talep güncellendi." : "Talep değişmiş veya silinmiş. Listeyi kontrol et.");
  return yonlendir(c, YONETIM);
}
