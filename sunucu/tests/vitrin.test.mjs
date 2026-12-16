import { seckiler, turYolu } from "../src/sayfalar/seckiler.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { anaSayfa, ara, bolumSayfasi, kesfet, seriSayfasi, siteHaritasi, turSayfasi } from "../src/sayfalar/genel.js";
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
      return { all: () => ({ results: ifade.all() }), bind(...args) {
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
    assert.equal(sayfa.mainEntity.datePublished, y.tarih);
    assert.equal(sayfa.mainEntity.dateModified, y.guncelleme || y.tarih);
    assert.match(metin, /href="\/seri\/[a-z-]+\/1"/, slug);
    if (["webtoon-nedir", "webtoon-onerileri"].includes(slug)) {
      assert.ok(metin.includes('href="/seri/son-boss-emekli-olmak-istiyor/1"'));
    }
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

test("Ana sayfada sınır serilere uygulanır, arşivde aynı serinin eski bölümleri kalır", async t => {
  const { db, c } = await katalog(t);
  const kartlar = sayfa => [...sayfa.matchAll(/class="yeni-bolum" href="([^"]+)"/g)].map(m => m[1]);
  const vitrin = async () => kartlar(await (await anaSayfa(c)).text());
  assert.deepEqual(await vitrin(), ["/seri/bir/2"]);
  db.exec(`
    INSERT INTO seriler (id, slug, ad, yazar, durum, olusturma, guncelleme) VALUES
      (2, 'iki', 'İki', 'Yazar', 'devam', 0, 0), (3, 'uc', 'Üç', 'Yazar', 'tamamlandi', 0, 0),
      (4, 'dort', 'Dört', 'Yazar', 'yakinda', 0, 0);
    INSERT INTO bolumler (seri_id, no, durum, yayin, erisim, serbest, olusturma) VALUES
      (2, 1, 'yayinda', 12, 'ucretsiz', NULL, 0),
      (2, 2, 'yayinda', 12, 'ucretsiz', NULL, 0),
      (2, 3, 'yayinda', 13, 'ucretsiz', NULL, 0),
      (2, 4, 'yayinda', 13, 'ucretsiz', NULL, 0),
      (3, 1, 'yayinda', 1, 'erken', 10, 0),
      (3, 2, 'yayinda', 20, 'erken', 9999999999999, 0),
      (1, 5, 'yayinda', 40, 'ucretli', NULL, 0),
      (4, 1, 'yayinda', 50, 'ucretsiz', NULL, 0);
  `);
  assert.deepEqual(await vitrin(), ["/seri/iki/4", "/seri/uc/1", "/seri/bir/2"]);
  c.sorgu.set("sekme", "bolumler");
  assert.deepEqual(kartlar(await (await kesfet(c)).text()), [
    "/seri/iki/4", "/seri/iki/3", "/seri/iki/2", "/seri/iki/1", "/seri/uc/1", "/seri/bir/2", "/seri/bir/1"
  ]);
});

test("Sıradaki bölüm her iki sıralamada da sonda ve yayın anında bir kez listelenir", async t => {
  const { db, c } = await katalog(t);
  const zaman = Date.parse("2026-12-18T15:00:00Z");
  let simdi = zaman - 1;
  t.mock.method(Date, "now", () => simdi);
  db.prepare("UPDATE bolumler SET yayin=?, ad='Habersiz Denetim' WHERE no=4").run(zaman);
  db.prepare("INSERT INTO bolumler (seri_id, no, durum, yayin, olusturma) VALUES (1, 5, 'yayinda', ?, 0)").run(zaman + 60000);
  const seri = async () => (await seriSayfasi(c, { slug: "bir" })).text();
  for (const [sira, metin, no] of [["yeni", "En yeni", [2,1]], ["eski", "En eski", [1,2]]]) {
    c.sorgu.set("sira", sira);
    const sayfa = await seri();
    assert.ok(sayfa.includes("Sıra · " + metin));
    assert.match(sayfa, /2 bölüm yayında/);
    assert.deepEqual([...sayfa.matchAll(/class="bolum-satir[^"]*" href="\/seri\/bir\/(\d+)"/g)].map(m => +m[1]), no);
    assert.ok(sayfa.lastIndexOf('class="bolum-satir') < sayfa.indexOf('class="planli-bolum"'));
    assert.ok(sayfa.indexOf("Habersiz Denetim") < sayfa.indexOf("İlk oyu ver"));
    assert.equal(sayfa.match(/18 Aralık Cuma, 18:00 TSİ/g)?.length, 1);
    assert.equal(sayfa.match(/data-paylas/g)?.length, 1);
    assert.doesNotMatch(sayfa, /\/seri\/bir\/[35]"/);
  }
  simdi = zaman;
  const guncel = await seri();
  assert.match(guncel, /3 bölüm yayında/);
  assert.equal(guncel.match(/href="\/seri\/bir\/4"/g)?.length, 1);
  assert.match(guncel, /class="planli-bolum" href="\/seri\/bir\/5"/);
});

test("Jeton kapalıyken sıradaki bölümün ücretsiz olacağı zaman kullanılır", async t => {
  const { db, c } = await katalog(t);
  t.mock.method(Date, "now", () => Date.parse("2026-12-16T10:00:00Z"));
  db.prepare("UPDATE bolumler SET erisim='erken', serbest=?, fiyat=5 WHERE no=2")
    .run(Date.parse("2026-12-18T15:00:00Z"));
  const seri = async () => (await seriSayfasi(c, { slug: "bir" })).text();
  assert.match(await seri(), /1 bölüm yayında[\s\S]*Sıradaki · Bölüm 2[\s\S]*18 Aralık Cuma, 18:00 TSİ/);
  c.ozellik.jeton = true;
  assert.match(await seri(), /2 bölüm yayında[\s\S]*Erken erişim[\s\S]*Sıradaki · Bölüm 4/);
});

test("Ücretsiz etiketi yalnızca erişime açık ilk bölümde görünür", async t => {
  const { db, c } = await katalog(t);
  c.ozellik.jeton = true;
  assert.match(await (await anaSayfa(c)).text(), /İlk bölümü ücretsiz oku/);
  db.exec("UPDATE bolumler SET erisim='ucretli', fiyat=5 WHERE no=1");
  assert.doesNotMatch(await (await anaSayfa(c)).text(), /İlk bölümü ücretsiz oku/);
});

test("Devam kartları, daha yeni bitirilmiş bir serinin önüne gelir", async t => {
  const { db, c } = await katalog(t);
  db.exec(`
    INSERT INTO seriler (id, slug, ad, yazar, durum, olusturma, guncelleme)
      VALUES (2,'iki','İki','Yazar','devam',1,1);
    INSERT INTO bolumler (id, seri_id, no, durum, yayin, olusturma) VALUES (5,2,1,'yayinda',1,1);
    INSERT INTO kullanicilar (id, eposta, ad, sifre, olusturma) VALUES (1,'a@example.org','Ada','test',1);
    INSERT INTO ilerleme VALUES (1,2,1,1,1,300), (1,5,2,0.5,0.5,100);
  `);
  c.kullanici = { id: 1, ad: "Ada", rol: "okur" };
  const ana = await (await anaSayfa(c)).text();
  assert.deepEqual([...ana.matchAll(/class="devam" href="([^"]+)"/g)].map(m => m[1]), ["/seri/iki/1", "/seri/bir/2"]);
  assert.match(ana, /Yeniden oku · Bölüm 2/);
});

test("Seçki sırası, erişilebilir ilk bölümler ve dizin kuralları", async t => {
  const { c, db } = await katalog(t);
  c.ozellik.jeton = true;
  db.exec(`
    INSERT INTO seriler (id, slug, ad, yazar, durum, olusturma, guncelleme) VALUES
      (2,'olum-bana-asik-oldu','Ölüm Bana Âşık Oldu','A','devam',0,0),
      (3,'uc','Üç','B','tamamlandi',0,0),
      (4,'dort','Dört','C','yakinda',0,0),
      (5,'bes','Beş','D','taslak',0,0),
      (6,'alti','Altı','E','devam',0,0);
    UPDATE seriler SET turler = '["Romantik","Komedi","Fantastik"]', kapak = 'kapak.jpg';
    INSERT INTO bolumler (id, seri_id, no, durum, yayin, erisim, olusturma) VALUES
      (5,2,1,'yayinda',1,'ucretsiz',0), (6,3,1,'yayinda',1,'ucretli',0),
      (7,4,1,'yayinda',1,'ucretsiz',0), (8,5,1,'yayinda',1,'ucretsiz',0),
      (9,6,1,'yayinda',9999999999999,'ucretsiz',0);
    INSERT INTO bolum_sayfalari SELECT id, 1, 'panel.jpg', 800, 1280, 1 FROM bolumler WHERE id != 1;
  `);
  const xml = await (await siteHaritasi(c)).text();
  for (const x of seckiler) {
    const r = await turSayfasi(c, x);
    assert.equal(r.status, 200);
    const h = await r.text();
    assert.ok(h.includes(`rel="canonical" href="https://example.org${x.yol}"`));
    assert.ok(xml.includes(`<loc>https://example.org${x.yol}</loc>`));
    assert.doesNotMatch(h, /noindex|\/seri\/(dort|bes|alti)/);
    assert.equal(h.match(/class="fantastik-kart"/g).length, 3);
    assert.equal(h.match(/>İlk bölümü ücretsiz oku</g).length, 1);
    assert.match(h, /href="\/seri\/olum-bana-asik-oldu\/1"/);
    assert.match(h, /2 bölüm/);
    const sayfa = grafik(h).find(p => p["@type"] === "CollectionPage");
    assert.equal(sayfa.mainEntity.itemListElement.length, 3);
    if (x.ad === "Romantik") assert.equal(sayfa.mainEntity.itemListElement[0].name, "Ölüm Bana Âşık Oldu");
  }
  db.exec("UPDATE seriler SET durum='taslak' WHERE id=2");
  assert.doesNotMatch(await (await siteHaritasi(c)).text(), /<loc>[^<]*\/webtoon\//);
  assert.match(await (await turSayfasi(c, seckiler[0])).text(), /noindex, follow/);
  db.exec("UPDATE seriler SET durum='taslak'");
  assert.equal((await turSayfasi(c, seckiler[0])).status, 404);
});

test("Keşfet tek türde seçkiye gider, birden fazla filtrede seçimler korunur", async t => {
  const { c, db } = await katalog(t);
  db.exec(`UPDATE seriler SET turler = '["Romantik","Fantastik","Aksiyon"]'`);
  const h = await (await kesfet(c)).text();
  assert.match(h, /href="\/webtoon\/romantik">Romantik/);
  assert.match(h, /href="\/webtoon\/fantastik">Fantastik/);
  assert.match(h, /href="\/kesfet\?tur=Aksiyon"/);
  assert.equal(turYolu("Romantik", true), "/kesfet?tur=Romantik");
  c.sorgu = new URLSearchParams("durum=devam");
  const f = await (await kesfet(c)).text();
  assert.match(f, /noindex, follow/);
  assert.match(f, /href="\/kesfet\?durum=devam&amp;tur=Romantik"/);
});
