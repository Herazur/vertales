import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { anaSayfa, ara, bolumSayfasi, kesfet, seriSayfasi, siteHaritasi } from "../src/sayfalar/genel.js";
import { blog, yazilar, yaziSayfasi } from "../src/sayfalar/blog.js";
import { medyaSun } from "../src/medya.js";

async function katalog(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const klasor = new URL("../migrations/", import.meta.url);
  for (const dosya of (await readdir(klasor)).filter(a => a.endsWith(".sql")).sort()) {
    db.exec(await readFile(new URL(dosya, klasor), "utf8"));
  }
  const DB = {
    prepare(sql) {
      const ifade = db.prepare(sql);
      return { bind(...args) {
        const numaralar = new Set(sql.match(/\?\d+/g));
        const degerler = numaralar.size
          ? [Object.fromEntries([...numaralar].map(k => [k, args[Number(k.slice(1)) - 1]]))] : args;
        return { all: () => ({ results: ifade.all(...degerler) }), first: () => ifade.get(...degerler) };
      } };
    }
  };
  db.exec(`
    INSERT INTO seriler (id, slug, ad, yazar, durum, gun, one_cikan, olusturma, guncelleme)
      VALUES (1, 'bir', 'İlk & Özgür', 'Çiğdem', 'devam', 5, 1, 0, 0);
    INSERT INTO bolumler (id, seri_id, no, durum, yayin, olusturma) VALUES
      (1, 1, 1, 'yayinda', 1, 0), (2, 1, 2, 'yayinda', 2, 0),
      (3, 1, 3, 'taslak', 3, 0), (4, 1, 4, 'yayinda', 9999999999999, 0);
  `);
  const c = { env: { DB, SITE_ADI: "Vertales" }, url: new URL("https://example.org/"), sorgu: new URLSearchParams(),
    ozellik: {}, medyaKok: "/medya", cerezler: {}, ekBasliklar: [] };
  return { db, c };
}

const grafik = metin => JSON.parse(metin.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1])["@graph"];

test("Site haritasında yalnızca herkese açık içerikler ve ilk görseller bulunur", async t => {
  const { c, db } = await katalog(t);
  c.ozellik.jeton = true;
  db.exec(`
    UPDATE seriler SET kapak = 'kapak.jpg' WHERE id = 1;
    UPDATE bolumler SET erisim = 'ucretli' WHERE no = 2;
    INSERT INTO bolumler (id, seri_id, no, durum, yayin, erisim, serbest, olusturma) VALUES
      (5, 1, 5, 'yayinda', 1, 'erken', 9999999999999, 0), (6, 1, 6, 'yayinda', 2, 'erken', 3, 0),
      (7, 1, 7, 'yayinda', 3, 'ucretsiz', NULL, 0);
    INSERT INTO bolum_sayfalari SELECT id, 1, 'panel-' || id || '.jpg', 800, 1280, 1 FROM bolumler WHERE id != 7;
    INSERT INTO bolum_sayfalari VALUES (1, 2, 'ikinci.jpg', 800, 1280, 1);
  `);
  const xml = await (await siteHaritasi(c)).text();
  assert.match(xml, /xmlns:image=/);
  assert.match(xml, /<image:loc>https:\/\/example.org\/medya\/kapak.jpg<\/image:loc>/);
  assert.match(xml, /kesfet\?sekme=bolumler/);
  assert.match(xml, /panel-1.jpg/);
  assert.match(xml, /panel-6.jpg/);
  assert.doesNotMatch(xml, /ikinci.jpg|panel-[23457]|seri\/bir\/[23457]|\/ara\b|\/giris|\/hesap|\/yonetim/);
  for (const y of yazilar) assert.ok(xml.includes(`<loc>https://example.org${y.yol}</loc>`));
  db.exec("UPDATE seriler SET durum = 'taslak'");
  assert.doesNotMatch(await (await siteHaritasi(c)).text(), /panel-|kapak.jpg|\/seri\/bir|sekme=bolumler/);
});

test("Ana sayfa, seri ve bölüm şemaları doğru esere ve tekil bağlantılara işaret eder", async t => {
  const { c, db } = await katalog(t);
  db.exec("INSERT INTO bolum_sayfalari VALUES (1, 1, 'bir.jpg', 800, 1280, 1)");
  const ana = await (await anaSayfa(c)).text();
  assert.equal(grafik(ana)[0]["@type"], "WebSite");
  assert.equal(ana.match(/<h1\b/g).length, 1);
  const [seri] = grafik(await (await seriSayfasi(c, { slug: "bir" })).text());
  assert.equal(seri.mainEntity["@type"], "ComicSeries");
  assert.equal(seri.mainEntity.name, "İlk & Özgür");
  const oku = no => bolumSayfasi(c, { slug: "bir", no });
  const [bolum] = grafik(await (await oku("1")).text());
  assert.equal(bolum.mainEntity["@type"], "ComicStory");
  assert.equal(bolum.mainEntity.isPartOf["@id"], seri.mainEntity["@id"]);
  assert.equal(bolum.breadcrumb.itemListElement.at(-1).item, "https://example.org/seri/bir/1");
  assert.equal((await oku("01")).headers.get("location"), "/seri/bir/1");
  assert.equal((await oku("1abc")).status, 404);
  assert.doesNotMatch(await (await oku("2")).text(), /application\/ld\+json/);
});

test("Rehberler bağlantılıdır, örnek panel kaldırıldığında yazıda gösterilmez", async t => {
  const { c, db } = await katalog(t);
  db.exec(`UPDATE seriler SET slug = 'son-boss-emekli-olmak-istiyor';
    INSERT INTO bolum_sayfalari VALUES (1, 1, 'ornek.jpg', 800, 1280, 1)`);
  const liste = await blog(c).text();
  for (const y of yazilar) {
    const slug = y.yol.split("/").at(-1);
    assert.ok(liste.includes(`href="${y.yol}"`));
    const metin = await (await yaziSayfasi(c, { slug })).text();
    const [sayfa] = grafik(metin);
    assert.equal(sayfa.mainEntity["@type"], "BlogPosting");
    assert.equal(sayfa.url, "https://example.org" + y.yol);
    assert.equal(sayfa.mainEntity.headline, y.ad);
    assert.ok(metin.includes('href="/seri/son-boss-emekli-olmak-istiyor/1"'));
    if (slug === "webtoon-nedir") assert.match(metin, /ornek.jpg/);
  }
  db.exec("UPDATE bolumler SET durum = 'taslak'");
  assert.doesNotMatch(await (await yaziSayfasi(c, { slug: "webtoon-nedir" })).text(), /ornek.jpg/);
  assert.equal((await yaziSayfasi(c, { slug: "yok" })).status, 404);
});

test("Filtreler ve boş arşiv sayfaları dizine girmez", async t => {
  const { c } = await katalog(t);
  c.sorgu = new URLSearchParams("tur=Komedi&utm_content=takip");
  const metin = await (await kesfet(c)).text();
  assert.match(metin, /noindex, follow/);
  assert.doesNotMatch(metin, /utm_content|application\/ld\+json|rel="canonical"/);
  c.sorgu = new URLSearchParams("sekme=bolumler&sayfa=99");
  assert.equal((await kesfet(c)).status, 404);
});

test("Tek serili vitrin gezinme düğmesi eklemez, taslak ve gelecekteki bölümleri atlar", async t => {
  const { c } = await katalog(t);
  const metin = await (await anaSayfa(c)).text();
  assert.doesNotMatch(metin, /data-adim/);
  assert.match(metin, /İlk &amp; Özgür/);
  assert.match(metin, /data-devam="\[\[1,1\],\[2,2\]\]"/);
  assert.equal(metin.match(/aria-selected="true"/g).length, 1);
  assert.equal(metin.match(/aria-selected="false"/g).length, 6);
  assert.match(metin, /data-sonraki-gun="5"/);
});

test("Birden fazla seri ve üyenin devam hedefi yalnızca ilgili okurun verisini kullanır", async t => {
  const { db, c } = await katalog(t);
  db.exec(`
    INSERT INTO seriler (id, slug, ad, yazar, durum, afis, olusturma, guncelleme)
      VALUES (2, 'iki', 'İki', 'Yazar', 'devam', 'iki.jpg', 0, 0),
             (3, 'gizli', 'Gizli', 'Yazar', 'taslak', 'gizli.jpg', 0, 0);
    INSERT INTO kullanicilar (id, eposta, ad, sifre, olusturma) VALUES (1, 'a@example.org', 'Ada', 'test', 0);
    INSERT INTO ilerleme VALUES (1, 1, 1, 1, 1, 123);
    INSERT INTO abonelikler VALUES (1, 2, 0);
  `);
  const misafir = await (await anaSayfa(c)).text();
  assert.match(misafir, /href="\/seri\/bir\/1" data-devam/);
  assert.doesNotMatch(misafir, /gizli.jpg|Abonesin/);
  c.kullanici = { id: 1, ad: "Ada", rol: "okur" };
  const sayfa = await (await anaSayfa(c)).text();
  assert.match(sayfa, /Devam et · Bölüm 2/);
  assert.match(sayfa, /data-sec="1" aria-label="İki"/);
  assert.match(sayfa, /Abonesin/);
  assert.doesNotMatch(sayfa, /data-devam=/);
});

test("Aramada Türkçe harflerin düz yazımı da bulunur", async t => {
  const { c } = await katalog(t);
  for (const q of ["ozgur", "ILK", "cigdem"]) {
    c.sorgu.set("q", q);
    assert.match(await (await ara(c)).text(), /href="\/seri\/bir"/);
  }
});

test("Son bölümler sayfaları ücretsiz bölümleri tekrar etmeden sıralar", async t => {
  const { db, c } = await katalog(t);
  for (let i = 5; i <= 16; i++) db.prepare("INSERT INTO bolumler (seri_id, no, durum, yayin, olusturma) VALUES (1, ?, 'yayinda', ?, 0)").run(i, i);
  db.exec("UPDATE bolumler SET erisim = 'ucretli' WHERE no = 16");
  c.sorgu.set("sekme", "bolumler");
  const ilk = await (await kesfet(c)).text();
  assert.equal(ilk.match(/class="yeni-bolum"/g).length, 12);
  assert.doesNotMatch(ilk, /href="\/seri\/bir\/(16|1|3|4)"/);
  c.sorgu.set("sayfa", "2");
  const son = await (await kesfet(c)).text();
  assert.equal(son.match(/class="yeni-bolum"/g).length, 1);
  assert.match(son, /href="\/seri\/bir\/1"/);
});

test("WebP kopyası yalnızca eşleşen kapak ve uygun tarayıcı için kullanılır", async t => {
  const onceki = globalThis.caches;
  t.after(() => { if (onceki) globalThis.caches = onceki; else delete globalThis.caches; });
  globalThis.caches = { open: async () => ({ match: async () => null, put: async () => {} }) };
  let etag = "1a4b67c2567f596a56e0c3f4c54987f6";
  const env = { MEDYA: { get: async () => ({ body: new Response("jpeg").body, etag, httpEtag: etag, writeHttpMetadata() {} }) } };
  const istek = (accept) => medyaSun(new Request("https://example.org/medya/s/1/kare-abc.jpg", { headers: { accept } }),
    env, { waitUntil() {} }, "s/1/kare-abc.jpg");
  const webp = await istek("image/webp");
  assert.equal(webp.headers.get("location"), "/afisler/cehennem-kapak-kare.webp");
  assert.equal(await (await istek("image/jpeg")).text(), "jpeg");
  etag = "yeni";
  assert.equal(await (await istek("image/webp")).text(), "jpeg");
});
