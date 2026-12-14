import test from "node:test";
import assert from "node:assert/strict";
import { ortamiKur } from "./ortam.mjs";

async function kur(t) {
  const x = await ortamiKur(t);
  const cookie = await x.cerez(1);
  const sayfa = async (yol = "/jeton", oturum = cookie) => {
    const r = await x.get(yol, oturum);
    assert.equal(r.status, 200);
    return (await r.text()).split("<main")[1].split("</main>")[0];
  };
  return { ...x, sayfa };
}

const toplamlar = metin => [...metin.matchAll(/<strong>(\d+) <span>jeton<\/span><\/strong>/g)].map(m => +m[1]);

test("Jeton paketleri, ilk alışveriş hakkı ve ödeme özeti aynı toplamı gösterir", async t => {
  const { sayfa, sqlite, env } = await kur(t);
  const normal = [30, 110, 345, 720];
  assert.deepEqual(toplamlar(await sayfa()), normal);
  env.MOBIL_ILK_BONUS = "1";
  const ilk = await sayfa();
  assert.deepEqual(toplamlar(ilk), [36, 132, 414, 864]);
  assert.match(ilk, /≈ ₺1,14 \/ jeton/);
  assert.equal(ilk.match(/En düşük birim fiyat/g).length, 1);
  for (const [i, paket] of ["j30", "j100", "j300", "j600"].entries()) {
    const onay = await sayfa("/jeton/satin-al?paket=" + paket);
    assert.ok(onay.includes("◆</span>" + toplamlar(ilk)[i] + "<small>Jeton"));
  }
  assert.equal(sqlite.prepare("SELECT COUNT(*) n FROM odemeler").get().n, 0);
  sqlite.exec("INSERT INTO cuzdan(kullanici_id,miktar,neden,referans,olusturma) VALUES(1,132,'satin_alma','mobil:test',1)");
  assert.deepEqual(toplamlar(await sayfa()), normal);
  assert.doesNotMatch(await sayfa(), /ilk alışveriş bonusun/i);
});

test("Misafir için gerçek paket fiyatları ve bölüm dönüşü korunur, kişisel bilgiler gizlenir", async t => {
  const { env, sayfa, get } = await kur(t);
  Object.assign(env, { MOBIL_ILK_BONUS: "1", MOBIL_PROMO: "1" });
  const h = await sayfa("/jeton?devam=%2Fseri%2Fdeneme%2F8", "");
  assert.deepEqual(toplamlar(h), [30, 110, 345, 720]);
  assert.match(h, /₺149,99/);
  assert.match(h, /paket=j100&amp;devam=%2Fseri%2Fdeneme%2F8/);
  assert.doesNotMatch(h, /data-api="promo"|id="hareketler"|jc-tutar/);
  assert.match(await sayfa(), /data-api="promo"/);
  assert.doesNotMatch(await sayfa("/jeton?devam=%2F%2Fexample.org"), /example.org/);
  env.OZELLIK_JETON_SATIS = "0";
  const kapali = await sayfa();
  assert.match(kapali, /Jeton satışı şu anda kapalı/);
  assert.doesNotMatch(kapali, /jeton\/satin-al|ilk alışveriş bonusun/i);
  env.OZELLIK_JETON = "0";
  assert.equal((await get("/jeton")).status, 404);
});

test("İşlem filtresi sayfalamadan önce uygulanır ve sadece oturum sahibini kapsar", async t => {
  const { sqlite, sayfa } = await kur(t);
  sqlite.exec(`
    INSERT INTO cuzdan(kullanici_id,miktar,neden,referans,olusturma) VALUES
      (1,5,'bonus','hosgeldin',1),(3,999,'bonus','promo:gizli',2);
  `);
  const ekle = sqlite.prepare("INSERT INTO cuzdan(kullanici_id,miktar,neden,referans,olusturma) VALUES(1,-1,'kilit',?,?)");
  for (let i = 0; i < 102; i++) ekle.run("bolum:" + i, i);
  const gelen = await sayfa("/jeton?yon=gelen");
  assert.match(gelen, /Hoş geldin hediyesi/);
  assert.doesNotMatch(gelen, /jc-eksi|Kampanya|gizli/);
  const giden = await sayfa("/jeton?yon=giden&devam=%2Fseri%2Fs%2F9");
  assert.equal(giden.match(/class="jc-eksi"/g).length, 8);
  assert.match(giden, /yon=giden&amp;sayfa=2&amp;devam=%2Fseri%2Fs%2F9#hareketler/);
  const son = await sayfa("/jeton?yon=giden&sayfa=13");
  assert.equal(son.match(/class="jc-eksi"/g).length, 6);
  assert.doesNotMatch(son, /Sonraki|jc-arti/);
  assert.match(await sayfa("/jeton?yon=constructor&sayfa=-1"), /aria-current="page">Tümü/);
});

test("Hareket satırları seri, bölüm ve Türkiye saatini gösterir, taslaklar gizli kalır", async t => {
  const { sqlite, sayfa } = await kur(t);
  sqlite.exec(`
    INSERT INTO seriler(id,slug,ad,yazar,durum,olusturma,guncelleme) VALUES(1,'ay','Ay & Güneş','Can','devam',0,0);
    INSERT INTO bolumler(id,seri_id,no,durum,yayin,sayfa_sayisi,olusturma) VALUES(1,1,6,'yayinda',1,1,0);
    INSERT INTO cuzdan(kullanici_id,miktar,neden,referans,olusturma) VALUES(1,-5,'kilit','bolum:1',1);
  `);
  const h = await sayfa();
  assert.match(h, /href="\/seri\/ay">Ay &amp; Güneş · Bölüm 6/);
  assert.match(h, /1970 · 03:00/);
  sqlite.exec("UPDATE bolumler SET durum='taslak'");
  assert.doesNotMatch(await sayfa(), /Güneş/);
});
