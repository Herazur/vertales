import { yeniYazilar } from "./blog-yazilar.js";
import { rehberSecimi } from "./seckiler.js";
import { html } from "../html.js";
import { ornekPanel } from "../veri.js";
import { bolumDilimUrl, FANTASTIK_WEBTOON_YOLU, ik } from "./bilesenler.js";
import { hataSayfasi, sayfa } from "./kabuk.js";
import { listeVerisi } from "./seo.js";

const boss = "son-boss-emekli-olmak-istiyor";
const maren = "kahraman-her-oldugunde";
const selin = "cehennemin-insan-kaynaklari-muduru";
const ilk = slug => `/seri/${slug}/1`;

// Yazılar, Vertales'in webtoon-nedir ve webtoon-onerileri metinlerinden siteye uyarlandı.
export const yazilar = [
  ...yeniYazilar,
  {
    yol: "/blog/webtoon-onerileri", etiket: "Okuma listesi",
    ad: "Ücretsiz Başlayabileceğin 5 Türkçe Webtoon Önerisi",
    aciklama: "Zindan komedisi, zaman döngüsü, şehir fantazyası ve gündelik mizah sevenlere beş Türkçe webtoon önerisi. Her seriye ücretsiz bir bölümle başla.",
    resim: "/afisler/cehennem-afis.webp", tarih: "2026-12-12", govde: oneriler
  },
  {
    yol: "/blog/webtoon-nedir", etiket: "Başlangıç rehberi",
    ad: "Webtoon Nedir? Manhwa ve Webtoon Arasındaki Fark",
    aciklama: "Manhwa Kore çizgi romanını, webtoon ise dijital yayın biçimini anlatır. Manga ve manhwa ile farkını bir Türkçe webtoon sahnesi üzerinden keşfet.",
    resim: "/son-boss-taht.webp", guncelleme: "2026-12-16", tarih: "2026-12-12", govde: nedir
  }
];

const ilgiliKonular = {
  "npc-ne-demek": ["manhwa-terimleri", "isekai-nedir", "webtoon-onerileri"],
  "webtoon-nedir": ["webtoon-nasil-okunur", "manga-manhwa-manhua-farki", "webtoon-nasil-yapilir"],
  "webtoon-onerileri": ["ofis-romantizmi-webtoon", "zaman-dongusu", "kotu-kadin-manhwa"],
  "webtoon-nereden-okunur": ["webtoon-onerileri", "webtoon-nasil-okunur", "manhwa-nedir"],
  "webtoon-nasil-okunur": ["webtoon-nedir", "webtoon-nereden-okunur", "webtoon-cizim-uygulamalari"],
  "webtoon-nasil-yapilir": ["webtoon-cizim-uygulamalari", "webtoon-nasil-okunur", "webtoon-nereden-okunur"],
  "webtoon-cizim-uygulamalari": ["webtoon-nasil-yapilir", "webtoon-nedir", "webtoon-nasil-okunur"],
  "manga-manhwa-manhua-farki": ["manhwa-nedir", "webtoon-nedir", "manhwa-terimleri"],
  "manhwa-nedir": ["manhwa-terimleri", "manga-manhwa-manhua-farki", "regresyon-nedir"],
  "manhwa-terimleri": ["manhwa-nedir", "ofis-romantizmi-webtoon", "isekai-nedir"],
  "ofis-romantizmi-webtoon": ["kotu-kadin-manhwa", "webtoon-onerileri", "manhwa-terimleri"],
  "kotu-kadin-manhwa": ["regresyon-nedir", "isekai-nedir", "ofis-romantizmi-webtoon"],
  "isekai-nedir": ["regresyon-nedir", "npc-ne-demek", "manhwa-terimleri"],
  "regresyon-nedir": ["zaman-dongusu", "kotu-kadin-manhwa", "isekai-nedir"],
  "zaman-dongusu": ["regresyon-nedir", "isekai-nedir", "webtoon-onerileri"]
};
const yolaGore = new Map(yazilar.map((y) => [y.yol, y]));
function ilgiliYazilar(y, slug) {
  const secim = (ilgiliKonular[slug] || []).map((ad) => yolaGore.get("/blog/" + ad));
  const ayniEtiket = yazilar.filter((x) => x.etiket === y.etiket);
  return [...new Set([...secim, ...ayniEtiket, ...yazilar])].filter((x) => x && x !== y).slice(0, 3);
}

export function yaziKartlari(liste = yazilar) {
  return html`<div class="rehberler">${liste.map(y => html`
    <a href="${y.yol}" class="rehber-kart">
      <img src="${y.kucuk || y.resim}" alt="" loading="lazy" decoding="async">
      <div><span>${y.etiket}</span><h3>${y.ad}</h3></div>${ik("sag")}
    </a>`)}
  </div>`;
}

export function blog(c) {
  return sayfa(c, {
    baslik: "Türkçe Webtoon Rehberi ve Okuma Önerileri", kanonik: "/blog",
    aciklama: "İlk webtoon’unu seç, manga ile manhwa arasındaki farkı öğren ve Türkçe okuyabileceğin çizgi romanlara ilk bölümden başla.",
    ogGorsel: yazilar[0].resim, jsonld: listeVerisi(c, yazilar),
    govde: html`<div class="kap rehber-ana">
      <header class="sayfa-bas"><h1>Webtoon rehberleri</h1>
        <p>İlk kez okuyacaklara kısa bir rehber, yeni bir hikâye arayanlara okuma önerileri.</p>
      </header>
      <div class="yazi-liste">${yazilar.map(y => html`<a href="${y.yol}">
        <img src="${y.resim}" alt="" loading="lazy" decoding="async">
        <div><span>${y.etiket}</span><h2>${y.ad}</h2><p>${y.aciklama}</p><b>Yazıyı oku ${ik("sag")}</b></div>
      </a>`)}</div>
    </div>`
  });
}

export async function yaziSayfasi(c, { slug }) {
  const y = yolaGore.get("/blog/" + slug);
  if (!y) return hataSayfasi(c, 404);
  const yazar = { "@type": "Organization", name: c.env.SITE_ADI, url: c.url.origin + "/sayfa/hakkimizda" };
  return sayfa(c, {
    baslik: y.ad, aciklama: y.aciklama, kanonik: y.yol, ogGorsel: y.resim, ustler: [["Webtoon rehberleri", "/blog"]],
    jsonld: {
      "@type": "BlogPosting", headline: y.ad, description: y.aciklama, url: c.url.origin + y.yol,
      author: yazar, publisher: yazar, image: c.url.origin + y.resim, datePublished: y.tarih, dateModified: y.guncelleme || y.tarih, inLanguage: "tr"
    },
    govde: html`<div class="kap rehber-ana">
      <nav class="yazi-yolu" aria-label="Sayfa yolu"><a href="/">Ana sayfa</a>${ik("sag")}<a href="/blog">Webtoon rehberleri</a>${ik("sag")}<span aria-current="page">${y.etiket}</span></nav>
      <article>
        <header class="yazi-bas">
          <img src="${y.resim}" alt="" fetchpriority="high">
          <div><span>${y.etiket}</span><h1>${y.ad}</h1>
            <p><a href="/sayfa/hakkimizda" rel="author">${c.env.SITE_ADI}</a> · <time datetime="${y.tarih}">${new Intl.DateTimeFormat("tr-TR", { dateStyle: "long", timeZone: "Europe/Istanbul" }).format(new Date(y.tarih))}</time>
            ${y.guncelleme ? html` · Güncellendi <time datetime="${y.guncelleme}">${new Intl.DateTimeFormat("tr-TR", { dateStyle: "long", timeZone: "Europe/Istanbul" }).format(new Date(y.guncelleme))}</time>` : ""}</p>
          </div>
        </header>
        <div class="yazi-metin">${await y.govde(c)}${rehberSecimi(slug)}</div>
      </article>
      <aside class="yazi-devam"><h2>İlgili rehberler</h2>${yaziKartlari(ilgiliYazilar(y, slug))}</aside>
    </div>`
  });
}

async function nedir(c) {
  const panel = await ornekPanel(c.env, boss);
  return html`
    <p><strong>Webtoon</strong>, çoğunlukla telefonda yukarıdan aşağıya kaydırarak okunan dijital çizgi romandır. Ekranda bir anda ne kadarını göreceğini, çizerin paneller arasına bıraktığı boşluk ve senin kaydırma hızın belirler.</p>
    <h2 id="manhwa-ve-webtoon">Manhwa ve webtoon arasındaki fark nedir?</h2>
    <p><strong>Manhwa</strong> çizgi romanın Kore kökenli olduğunu, <strong>webtoon</strong> ise dijital yayın biçimini anlatır. Kore’de üretilip dikey kaydırmayla okunan bir çizgi roman hem manhwa hem webtoon olabilir.</p>
    <p>İki örnek düşün. Kore’de basılı bir dergide çıkan sayfa düzenindeki çizgi roman bir manhwadır. Türkiye’de telefon ekranı için dikey çizilen <a href="/seri/son-boss-emekli-olmak-istiyor">Son Boss Emekli Olmak İstiyor</a> ise Türkçe bir webtoondur. Birinin Türkçeye çevrilmesi ya da diğerinin sonradan basılması, eserin nerede üretildiğini değiştirmez.</p>
    <h2>Manga, manhwa ve webtoon nasıl ayırt edilir?</h2>
    <dl class="yazi-sozluk">
      <div><dt>Manga</dt><dd>Japon çizgi romanı. Basılı sayfa düzenini koruyan mangalar genellikle sağdan sola okunur.</dd></div>
      <div><dt>Manhwa</dt><dd>Kore çizgi romanı. Sayfa düzeninde ya da dikey kaydırmalı biçimde yayımlanabilir.</dd></div>
      <div><dt>Webtoon</dt><dd>Dijital çizgi roman biçimi. Paneller genellikle yukarıdan aşağı kaydırılarak takip edilir.</dd></div>
    </dl>
    <p>Çin çizgi romanları için kullanılan manhua terimini de <a href="/blog/manga-manhwa-manhua-farki">manga, manhwa ve manhua karşılaştırmasında</a> bulabilirsin. Korece hitaplar için <a href="/blog/manhwa-terimleri#hoobae">sunbae ve hoobae örneklerine</a> bak.</p>
    <h2>Webtoon telefonda nasıl okunur?</h2>
    <p>Serinin bölüm listesinden ilk bölümü aç. Konuşma balonlarını ve çizimleri yukarıdan aşağı takip et. Paneller arasındaki boşluklara da dikkat et. Uzun bir boşluk, sıradaki yüz ifadesini bir an geciktirebilir. Peş peşe gelen kısa paneller ise hızlı bir dövüşün ritmini verebilir.</p>
    <p><em>Son Boss Emekli Olmak İstiyor</em>’un açılışında önce zindanın yüzüncü katında olduğumuzu öğreniriz. Biraz aşağı indiğinde kapıdan içeri koşan ekibi görürsün. Ekranın en altında kalan siyah aralık, bir sonraki görüntüye geçmeden önce kısa bir durak verir.</p>
    ${panel ? html`<figure><a href="${ilk(boss)}"><img src="${bolumDilimUrl(panel.anahtar)}" width="${panel.genislik}" height="${panel.yukseklik}" loading="lazy" alt="Son Zindan’ın yüzüncü katında açılan kapıdan dört maceracı içeri koşuyor."></a>
      <figcaption>Son Boss Emekli Olmak İstiyor · 1. bölümün açılışı</figcaption></figure>` : ""}
    <h2>İlk Türkçe webtoon’unu nasıl seçebilirsin?</h2>
    <ul>
      <li><strong>Zindan komedisi</strong> için <a href="${ilk(boss)}">Son Boss Emekli Olmak İstiyor</a> ile başla. 612 yıldır yenilmeyen Zarkhul’un tek dileği işi bırakıp deniz kenarında bir çay bahçesi açmak.</li>
      <li><strong>Zaman döngüsü ve gizem</strong> için <a href="${ilk(maren)}">Kahraman Her Öldüğünde</a>’nin kâtibi Maren’i izle. Her döngü ömründen bir yıl alıyor.</li>
      <li><strong>Ofis mizahı</strong> için <a href="${ilk(selin)}">Cehennemin İnsan Kaynakları Müdürü</a>’nde Selin’in aldığı iş teklifine bak. İlk görevi toplu istifaları durdurmak.</li>
    </ul>
    <p>Üç serinin de ilk bölümü ücretsiz. Şehir fantazyası ve gündelik komedi de ilgini çekiyorsa <a href="/blog/webtoon-onerileri">beş Türkçe webtoon önerisine</a> göz at.</p>
    <h2>Kaynaklar</h2>
    <ul>
      <li><a href="https://webtoons-static.pstatic.net/creator101/en/pdf/Creators-Resource-Handbook-Updated.pdf?dt=2024011001#page=9">WEBTOON’un dikey format rehberi (PDF)</a></li>
      <li><a href="https://prhcomics.com/wp-content/uploads/2026/02/PRH-Panels_Spring-2026.pdf#page=168">Penguin Random House çizgi roman sözlüğü (PDF)</a></li>
    </ul>`;
}

function oneriler() {
  return html`
    <p>Emekli olmaya çalışan bir zindan patronu mu, aynı apartmanda yaşayan bir ailenin ufak dertleri mi? Bu listede üç Vertales Orijinali, Toonoku’dan bir şehir fantazyası ve WEBTOON CANVAS’tan bir gündelik yaşam komedisi var. Her önerinin altında hikâyeye başlayabileceğin bağlantıyı bulacaksın.</p>
    <h2>1. Son Boss Emekli Olmak İstiyor</h2>
    <p>Zarkhul 612 yıldır Son Zindan’ın patronu. Deniz kenarında bir çay bahçesi açmak istiyor. Emekli olabilmesi için birinin onu yenmesi gerekiyor, ama bugüne kadar kimse bunu başaramamış. Bir gün zindanın en alt katına düşen acemi hamal Ela, elindeki tavayla ona yıllar sonra ilk kez hasar veriyor.</p>
    <p>Oyunlardaki zindanları, seviye sistemlerini ve abartılı final patronlarını seviyorsan buradan başla. Herkes seni yenmeye geliyorsa ve sen de yenilmek istiyorsan işler nasıl hâlâ bu kadar zor olabilir?</p>
    <a class="btn btn-ana" href="${ilk(boss)}">${ik("oku")}Son Boss · 1. bölümü oku</a>
    <h2>2. Kahraman Her Öldüğünde</h2>
    <p>Kâtip Maren’in işi Aurel’in kahramanlıklarını kayda geçirmek. Aurel her öldüğünde dünya aynı güne geri dönüyor ve Maren’in yaşamından bir yıl eksiliyor. Maren’in artık iki yılı var.</p>
    <p>Zaman döngüsü hikâyelerinde tekrarın bedelini merak ediyorsan bu seriyi seç. Kahramanın gözünde yeni bir şans olan her deneme, hikâyeyi anlatan kâtibi sona biraz daha yaklaştırıyor.</p>
    <a class="btn btn-ana" href="${ilk(maren)}">${ik("oku")}Maren’in hikâyesi · 1. bölümü oku</a>
    <h2>3. Cehennemin İnsan Kaynakları Müdürü</h2>
    <p>İnsan kaynakları uzmanı Selin öldüğünde, yıllarca iş görüşmelerini kapatmak için kullandığı “Sizi arayacağız” cümlesi peşini bırakmıyor. Cehennemde ise binlerce şeytanın istifa etmesi yönetimi sıkıştırmış durumda. Selin’e bir yıl içinde istifaları durdurursa sicilinin silineceği söyleniyor.</p>
    <p>Kuru ofis mizahını seviyorsan buradan başla. Performans değerlendirmeleri ve sözleşmeler cehennemin gündelik işlerine dönüşünce Selin’in eski mesleği başını derde soktuğu kadar işine de yarıyor.</p>
    <a class="btn btn-ana" href="${ilk(selin)}">${ik("oku")}Selin’in hikâyesi · 1. bölümü oku</a>
    <h2>4. Sunspell</h2>
    <p>Toonoku’da astrasoda hesabından yayımlanan <em>Sunspell</em>, yolları kesişen dört kahramanı bir şehrin siyasi yeraltı dünyasına çekiyor. Birden çok karakteri izlemeyi ve olaylar arasındaki bağlantıları parça parça çözmeyi seviyorsan bu seriyi seç.</p>
    <p>Kapak ve ilk hikâye sayfası ayrı ayrı listelendiği için <a href="https://toonoku.com/seri/sunspell/2">Sunspell’in ilk hikâye sayfası</a> Toonoku’da ikinci sırada.</p>
    <h2>5. No:82</h2>
    <p>@aklimansahender’in WEBTOON CANVAS’ta yayımladığı <em>No:82</em>, bir aile apartmanının günlük maceralarını anlatan bir komedi. Yeni bir evrenin kurallarını öğrenmeden hikâyeye girmek istiyorsan apartman hayatının tanıdıklığı iyi bir başlangıç.</p>
    <p><a href="https://www.webtoons.com/en/canvas/no82-t%C3%BCrk%C3%A7e/1-b%C3%B6l%C3%BCm/viewer?episode_no=1&amp;title_no=774498">No:82’nin ilk bölümünü WEBTOON’da oku</a></p>
    <p>İlk kez dikey çizgi roman okuyacaksan <a href="/blog/webtoon-nedir">webtoon rehberinde</a> formatı bir panel üzerinden görebilirsin. Başka bir fantastik seri ararsan <a href="${FANTASTIK_WEBTOON_YOLU}">Vertales’in Türkçe fantastik webtoonlarına</a> göz at.</p>`;
}
