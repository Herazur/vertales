// Yalnızca Vertales'in herkese açık başlangıç kataloğu. Uygulama HTML ayrıştırmaz.
import { writeFile } from 'node:fs/promises';
const site = 'https://vertales.com';
const titles = [
  ['son-boss-emekli-olmak-istiyor', 5, 3],
  ['kahraman-her-oldugunde', 3, 1],
  ['cehennemin-insan-kaynaklari-muduru', 1, 1],
  ['olum-bana-asik-oldu', 6, 1],
  ['herkesin-gelecegini-gorebiliyorum-kendiminki-haric', 0, 1],
];
const get = async (path) => {
  const res = await fetch(site + '/seri/' + path);
  if (!res.ok) throw new Error(path);
  return res.text();
};
const schema = (html) =>
  JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1])['@graph'][0];
const katalog = [],
  sayfalar = {};
for (const [slug, gun, count] of titles) {
  const html = await get(slug),
    page = schema(html),
    s = page.mainEntity;
  const id = Number(html.match(/data-abone="(\d+)"/)[1]);
  const bolumler = [];
  for (let no = 1; no <= count; no++) {
    const chapter = await get(slug + '/' + no),
      b = schema(chapter);
    const key = Number(chapter.match(/data-bolum="(\d+)"/)[1]);
    const yayin = Date.parse(
      html.split('data-ilerleme="' + key + '"')[1].match(/datetime="([^"]+)"/)[1],
    );
    const panels = [
      ...chapter.matchAll(
        /<img src="\/medya\/(s\/\d+\/b\/\d+\/\d{3}-[\w.-]+)" width="(\d+)" height="(\d+)"/g,
      ),
    ].map(([, anahtar, w, h]) => ({ anahtar, genislik: +w, yukseklik: +h }));
    if (panels.length < 1 || panels.some((p) => !p.anahtar.startsWith('s/' + id + '/b/' + key + '/')))
      throw Error(slug);
    sayfalar[key] = panels;
    bolumler.push({
      id: key,
      no,
      ad: b.name.split(' · ').slice(2).join(' · '),
      kucuk: b.image.split('/medya/')[1],
      yayin,
      izin: { acik: true, tur: 'ucretsiz' },
    });
    console.log(slug, no, panels.length);
  }
  katalog.push({
    id,
    slug,
    gun,
    ad: s.name,
    ozet: s.description,
    yazar: s.author.name,
    turler: s.genre,
    yas: '13+',
    kapak: s.image.split('/medya/')[1],
    afis: page.image.split('/medya/')[1],
    bolumler,
  });
}
await writeFile('assets/catalog.json', JSON.stringify({ katalog, sayfalar }, null, 2) + '\n');
