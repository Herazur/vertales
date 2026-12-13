import { dikeyMi, medyaUrl, seriUrl } from "./bilesenler.js";

export function seriVerisi(c, s) {
  const url = new URL(seriUrl(s), c.url.origin).href;
  return {
    "@type": dikeyMi(s) ? "TVSeries" : "ComicSeries",
    "@id": url + "#seri", url, name: s.ad, description: s.ozet || s.aciklama,
    image: s.kapak ? new URL(medyaUrl(c, s.kapak), c.url.origin).href : undefined,
    author: { "@type": s.yazar === "Vertales Stüdyo" ? "Organization" : "Person", name: s.yazar },
    genre: s.turler, inLanguage: "tr"
  };
}

export function listeVerisi(c, liste) {
  return {
    "@type": "ItemList",
    itemListElement: liste.map(({ ad, yol }, i) => ({
      "@type": "ListItem", position: i + 1, name: ad, url: new URL(yol, c.url.origin).href
    }))
  };
}

// Yalnızca kanonik, herkese açık içerikten veri üret. Okur bilgilerini ve takip parametrelerini ekleme.
export function sayfaVerisi(c, { url, baslik, aciklama, gorsel, icerik, ustler }) {
  const kok = c.url.origin + "/";
  const site = { "@id": kok + "#site" };
  const yayinci = { "@id": kok + "#yayinci" };
  const grafik = [];
  const sayfa = {
    "@type": icerik?.["@type"] === "ItemList" ? "CollectionPage" : "WebPage",
    "@id": url + "#sayfa", url, name: baslik, description: aciklama,
    inLanguage: "tr", isPartOf: site, image: gorsel || undefined
  };
  if (url === kok) {
    grafik.push(
      { ...site, "@type": "WebSite", name: c.env.SITE_ADI, url: kok, inLanguage: "tr", publisher: yayinci },
      { ...yayinci, "@type": "Organization", name: c.env.SITE_ADI, url: kok, logo: kok + "simge-512.png" }
    );
  } else {
    const yol = [["Ana sayfa", "/"], ...ustler, [baslik, url]];
    sayfa.breadcrumb = {
      "@type": "BreadcrumbList",
      itemListElement: yol.map(([name, href], i) => ({
        "@type": "ListItem", position: i + 1, name, item: new URL(href, kok).href
      }))
    };
  }
  if (icerik) sayfa.mainEntity = icerik;
  grafik.push(sayfa);
  return { "@context": "https://schema.org", "@graph": grafik };
}
