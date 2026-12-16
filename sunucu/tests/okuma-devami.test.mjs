import assert from "node:assert/strict";
import { test } from "node:test";
import { ortamiKur } from "./ortam.mjs";

const yol = "/seri/deneme/1";
async function hazirla(t) {
  const o = await ortamiKur(t);
  o.sqlite.exec(`
    INSERT INTO seriler (id,slug,ad,yazar,durum,turler,olusturma,guncelleme) VALUES
      (1,'deneme','Deneme','Test','devam','["Komedi"]',1,1),
      (2,'benzer','Benzer','Test','devam','["Komedi"]',1,1);
    INSERT INTO bolumler (id,seri_id,no,durum,yayin,sayfa_sayisi,olusturma) VALUES
      (1,1,1,'yayinda',1,1,1),(2,1,2,'yayinda',2,1,2),(3,2,1,'yayinda',1,1,1);
    INSERT INTO bolum_sayfalari VALUES
      (1,1,'bir.jpg',800,1280,1),(2,1,'iki.jpg',800,1280,1),(3,1,'uc.jpg',800,1280,1);`);
  o.sayfa = async (adres = yol, cookie = "") => {
    const r = await o.get(adres, cookie);
    assert.equal(r.status, 200);
    return r.text();
  };
  return o;
}

test("ücretsiz bölüm kartı beğeninin önünde, girişten sonra takip alanına dönülüyor", async t => {
  const o = await hazirla(t);
  const h = await o.sayfa();
  assert.match(h, /data-sonraki-oku>2. bölümü ücretsiz oku/);
  assert.ok(h.indexOf("data-siradaki") < h.indexOf("ok-son-eylem"));
  assert.doesNotMatch(h, /data-benzer-id|data-takvime-ekle|data-push=/);
  const giris = h.match(/data-takip-giris href="([^"]+)"/)[1];
  const r = await o.get(giris, await o.cerez(1));
  assert.equal(new URL(r.headers.get("location"), o.yerel).hash, "#seri-takibi");
});

test("ücretli bölümde jeton fiyatı gösterilir, açılmadan otomatik geçiş yapılamaz", async t => {
  const o = await hazirla(t);
  o.sqlite.exec("UPDATE bolumler SET erisim='ucretli',fiyat=5 WHERE id=2");
  const h = await o.sayfa();
  assert.match(h, /Sıradaki · 5 jeton/);
  assert.match(h, /Erişim seçeneklerini gör/);
  assert.match(h, /data-sonraki=""/);
  assert.doesNotMatch(h, /iki.jpg|2. bölümü ücretsiz oku/);
  assert.doesNotMatch(await o.sayfa("/seri/deneme/2"), /iki.jpg/);
  o.sqlite.exec("INSERT INTO kilitler VALUES (1,2,'hediye',1)");
  const acik = await o.sayfa(yol, await o.cerez(1));
  assert.match(acik, /Sıradaki · Açıldı/);
  assert.match(acik, /data-sonraki="\/seri\/deneme\/2"/);
  assert.doesNotMatch(acik, /Erişim seçeneklerini gör/);
});

test("geri sayım ve takvim doğru yayın ve ücretsiz erişim tarihini kullanır", async t => {
  const o = await hazirla(t);
  const zaman = Date.now() + 600000;
  o.sqlite.prepare("UPDATE bolumler SET yayin=? WHERE id=2").run(zaman);
  const h = await o.sayfa();
  assert.ok(h.includes('data-sayac="' + zaman + '"'));
  assert.match(h, /data-takvime-ekle/);
  assert.doesNotMatch(h, /data-sonraki-oku/);
  o.sqlite.prepare("UPDATE bolumler SET yayin=1, erisim='erken',fiyat=5,serbest=? WHERE id=2").run(zaman);
  const erken = await o.sayfa();
  assert.match(erken, /Ücretsiz yayın/);
  assert.ok(erken.includes('data-sayac="' + zaman + '"'));
  assert.match(erken, /Erken erişim · 5 jeton/);
});

test("takip eden üyeye bildirim seçeneği, misafire yalnızca hazır ve ücretsiz hedef gösterilir", async t => {
  const o = await hazirla(t);
  const cookie = await o.cerez(1);
  o.env.WEB_PUSH_KEYS = JSON.stringify({ publicKey: "ornek" });
  assert.match(await o.sayfa(yol, cookie), /data-takip-kanal hidden/);
  o.sqlite.exec("INSERT INTO abonelikler VALUES (1,1,1)");
  const h = await o.sayfa(yol, cookie);
  assert.match(h, /data-takip-kanal>/);
  assert.match(h, /data-push="ornek"/);
  assert.doesNotMatch(await o.sayfa("/", cookie), /data-misafir-devam/);
  assert.match(await o.sayfa("/"), /data-hedefler="\[\[1,1\],\[2,2\]\]"/);
  o.sqlite.exec("UPDATE bolumler SET sayfa_sayisi=0 WHERE id=2");
  assert.doesNotMatch(await o.sayfa(), /data-sonraki-oku/);
  assert.match(await o.sayfa("/"), /data-hedefler="\[\[1,1\],null\]"/);
});

test("tamamlanan seride takip çağrısı yok, öneri benzer ve ücretsiz olmalı", async t => {
  const o = await hazirla(t);
  o.sqlite.exec("UPDATE seriler SET durum='tamamlandi' WHERE id=1");
  const son = "/seri/deneme/2";
  const h = await o.sayfa(son);
  assert.match(h, /Seri tamamlandı/);
  assert.doesNotMatch(h, /data-takip-giris|data-siradaki|data-benzer-id="1"/);
  assert.match(h, /href="\/seri\/benzer\/1" data-benzer-id="3"/);
  o.sqlite.exec("UPDATE bolumler SET erisim='ucretli',fiyat=5 WHERE id=3");
  assert.doesNotMatch(await o.sayfa(son), /data-benzer-id/);
});
