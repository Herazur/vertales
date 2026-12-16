import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { yazilar } from "../src/sayfalar/blog.js";
import { ortamiKur } from "./ortam.mjs";

const seri = "/seri/tanrilar-beni-npc-saniyor";

async function hazirla(t) {
  const o = await ortamiKur(t);
  o.sqlite.exec(`
    INSERT INTO seriler (id,slug,ad,yazar,durum,turler,olusturma,guncelleme) VALUES
      (1,'tanrilar-beni-npc-saniyor','Tanrılar Beni NPC Sanıyor','Test','devam','["Komedi"]',1,1);
    INSERT INTO bolumler (id,seri_id,no,durum,yayin,sayfa_sayisi,olusturma) VALUES
      (1,1,1,'yayinda',1,1,1),(2,1,2,'yayinda',2,1,1),(3,1,3,'yayinda',3,1,1),
      (4,1,4,'yayinda',4,1,1),(5,1,5,'yayinda',9999999999999,1,1),(6,1,6,'taslak',6,1,1);
    INSERT INTO bolum_sayfalari VALUES
      (1,1,'tuna.jpg',800,1280,1),(2,1,'iki.jpg',800,1280,1),(3,1,'uc.jpg',800,1280,1),
      (5,1,'bes.jpg',800,1280,1),(6,1,'alti.jpg',800,1280,1);
    UPDATE bolumler SET erisim='ucretli', fiyat=5 WHERE id=3;`);
  o.oku = async yol => {
    const r = await o.get(yol);
    assert.equal(r.status, 200, yol);
    return r.text();
  };
  return o;
}

test("Ana sayfa yalnızca yayındaki, panelli, ücretsiz ilk ve son bölümleri önerir", async t => {
  const o = await hazirla(t);
  const h = await o.oku("/");
  assert.equal(h.match(/<h1\b/g).length, 1);
  const kart = h.match(/<div class="kesif-yollar">([\s\S]*?)<\/div>/)[1];
  assert.deepEqual([...kart.matchAll(/href="([^"]+)"/g)].map(m => m[1]), [seri + "/1", seri + "/2"]);
  assert.match(await o.oku(seri), /href="\/blog\/npc-ne-demek"/);
  assert.match(await o.oku("/blog/npc-ne-demek"), /tuna\.jpg/);
  o.sqlite.exec("UPDATE bolumler SET erisim='ucretli', fiyat=5 WHERE id=1");
  const yeni = await o.oku("/");
  assert.equal(yeni.match(/<h1\b/g).length, 1);
  assert.doesNotMatch(yeni, /kesif-oneri/);
  assert.doesNotMatch(await o.oku("/blog/npc-ne-demek"), /tuna\.jpg|Tuna’nın ilk bölümünü ücretsiz oku/);
});

test("Her rehberin site haritasındaki tarihi ve yerel WebP kapağı yayımlanan yazıyla tutarlı", async t => {
  const o = await hazirla(t);
  const xml = await o.oku("/sitemap.xml");
  assert.equal(new Set(yazilar.map(y => y.yol)).size, yazilar.length);
  for (const y of yazilar) {
    const resim = await readFile(new URL("../public" + y.resim, import.meta.url));
    assert.equal(resim.toString("ascii", 8, 12), "WEBP", y.resim);
    const satir = xml.split("\n").filter(s => s.includes(y.yol + "</loc>"));
    assert.equal(satir.length, 1, y.yol);
    assert.ok(satir[0].includes(`<lastmod>${y.guncelleme || y.tarih}</lastmod>`), y.yol);
    assert.ok(satir[0].includes(y.resim + "</image:loc>"), y.yol);
  }
});
