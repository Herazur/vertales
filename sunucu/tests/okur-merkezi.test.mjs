import { test } from "node:test";
import assert from "node:assert/strict";
import { ortamiKur } from "./ortam.mjs";
import { GUN_MS, trGunAnahtari } from "../src/yardimci.js";
import { okumaOzeti } from "../src/sayfalar/okur-merkezi.js";

async function hazirla(t) {
  let simdi = Date.parse("2026-12-13T21:00:01Z"); // Türkiye'de pazartesi.
  t.mock.method(Date, "now", () => simdi);
  const x = await ortamiKur(t), db = x.sqlite, cookie = await x.cerez(1);
  db.exec(`INSERT INTO seriler(id,slug,ad,kapak,yazar,durum,gun,one_cikan,olusturma,guncelleme)
    VALUES(1,'seri','Örnek Seri','bir.webp','Yazar','devam',5,1,0,0);
    INSERT INTO bolumler (id,seri_id,no,durum,yayin,erisim,fiyat,sayfa_sayisi,olusturma) VALUES
    (1,1,1,'yayinda',10,'ucretsiz',0,1,0),(2,1,2,'yayinda',20,'ucretsiz',0,1,0),
    (3,1,3,'yayinda',30,'ucretli',5,1,0),(4,1,4,'yayinda',50,'ucretsiz',0,1,0);
    INSERT INTO abonelikler VALUES(1,1,0);`);
  db.prepare("UPDATE bolumler SET yayin=? WHERE id=4").run(simdi + GUN_MS);
  const gun = n => trGunAnahtari(simdi - n * GUN_MS);
  const oku = (n, b = 1, id = 1) => db.prepare("INSERT INTO okuma_gunleri VALUES(?,?,?)").run(id, gun(n), b);
  const api = (yol, veri, oturum = cookie) => x.req("/api/" + yol, {
    method: "POST", headers: { "content-type": "application/json", origin: x.yerel, cookie: oturum },
    body: JSON.stringify(veri)
  });
  const sayfa = async (yol, oturum = cookie) => {
    const yanit = await x.get(yol, oturum);
    assert.equal(yanit.status, 200);
    return (await yanit.text()).split('<main id="icerik"')[1].split("</main>")[0];
  };
  return { ...x, db, cookie, sayfa, gun, oku, api, ilerlet: ms => { simdi += ms; } };
}

test("Misafir yönlendirmesi, tek hesap bağlantısı, boş hesap ve jetonsuz görünüm", async t => {
  const x = await hazirla(t);
  for (const yol of ["/okur", "/oduller"]) {
    const r = await x.get(yol);
    assert.equal(new URL(r.headers.get("location"), x.yerel).searchParams.get("devam"), yol);
  }
  x.env.OZELLIK_JETON = "0";
  const tam = await (await x.get("/okur", x.cookie)).text();
  const menu = tam.split('class="acilir-menu"')[1].split("</header>")[0];
  assert.equal(menu.match(/href="\/okur"/g).length, 1);
  assert.doesNotMatch(menu, /href="\/oduller"/);
  assert.match(tam, /href="\/okur" aria-current="page"/);
  assert.match(tam, /İlk serini bul/);
  const odul = await x.sayfa("/oduller");
  assert.match(odul, /href="\/oduller" aria-current="page"/);
  assert.match(odul, /Serileri keşfet/);
  assert.match(odul, /Sıradaki rozet · İlk sayfa/);
  assert.match(odul, /id="bildirimler"/);
  assert.doesNotMatch(odul, /jeton|id="davet"|om-damga|Son kazanımlar/);
  assert.equal(x.db.prepare("SELECT COUNT(*) n FROM giris_gunleri").get().n, 0);
});

test("İki cihazda %95, tekrar ve kişisel hedef aynı seriyi ve XP'yi gösterir", async t => {
  const x = await hazirla(t), ikinci = await x.cerez(1);
  x.oku(1); x.oku(2);
  const hedef = veri => x.api("okur/hedefler", veri);
  assert.equal((await hedef({ hedef: 3, hafta: 35, ay: 90 })).status, 200);
  const ilerle = async (oran, oturum) => (await (await x.api("ilerleme", { bolum_id: 1, oran }, oturum)).json()).bitirdi;
  assert.equal(await ilerle(.949), false);
  assert.equal(await ilerle(.95), true);
  assert.equal(await ilerle(1, ikinci), false);
  assert.equal((await x.api("okur/gor", { bolum: 2 })).status, 200);
  assert.equal((await hedef({ hedef: 0, hafta: 11, ay: 12 })).status, 400);
  assert.equal((await hedef({ hedef: 1, hafta: 10001, ay: 12 })).status, 400);
  assert.equal(x.db.prepare("SELECT hafta FROM okur_tercih WHERE okur=1").get().hafta, 35);
  for (const yol of ["/okur", "/oduller"]) {
    const h = await x.sayfa(yol, ikinci);
    assert.match(h, /1\/3 <span>bölüm/);
    assert.match(h, /3 <span>gün/);
    assert.match(h, /Hedefine 2 bölüm kaldı/);
    assert.match(h, /30 XP/);
    assert.doesNotMatch(h, /Günlük hedefini tamamladın/);
  }
  assert.equal((await hedef({ hedef: 1, hafta: 30, ay: 110 })).status, 200);
  for (const yol of ["/okur", "/oduller"]) {
    const h = await x.sayfa(yol);
    assert.match(h, /Günlük hedefini tamamladın/);
    assert.match(h, /3 <span>gün/);
    assert.match(h, /30 XP/);
  }
  assert.match(await x.sayfa("/okur", await x.cerez(3)), /0\/1 <span>bölüm/);
  assert.deepEqual(x.cuzdan(), []);
});

test("Kilitli, yayımlanmamış ve boş bölümler devam kartını ve hedefi değiştirmez", async t => {
  const x = await hazirla(t);
  const kaydet = async (bolum_id, oran) => (await x.api("ilerleme", { bolum_id, oran })).json();
  assert.equal((await kaydet(1, .62)).tamam, true);
  x.db.exec("UPDATE bolumler SET sayfa_sayisi=0 WHERE id=2");
  for (const id of [2, 3, 4]) {
    assert.deepEqual(await kaydet(id, 1), { tamam: false, bitirdi: false });
  }
  assert.equal(x.db.prepare("SELECT COUNT(*) n FROM ilerleme").get().n, 1);
  assert.match(await x.sayfa("/okur"), /Bölüm 1 · %62/);
  assert.equal(x.db.prepare("SELECT COUNT(*) n FROM okuma_gunleri").get().n, 0);
  x.db.exec("INSERT INTO kilitler VALUES (1,3,'jeton',1)");
  assert.equal((await kaydet(3, .95)).bitirdi, true);
});

test("Dünkü en yüksek konum yeni bir okuma sayılmaz, tekrar bitirilen bölüm sayılır", async t => {
  const x = await hazirla(t);
  const sahip = (await (await x.get("/okur", x.cookie)).text()).match(/data-vt-sahip="([0-9a-f]{32})"/)[1];
  x.oku(1);
  const aktar = (konum, zaman) => x.api("okur/offline", { sahip, bolum: 1, konum, en_fazla: 1, zaman });
  await aktar(1, Date.now() - GUN_MS);
  await aktar(.3, Date.now());
  assert.match(await x.sayfa("/oduller"), /0\/1 <span>bölüm/);
  await aktar(.95, Date.now());
  await aktar(1, Date.now());
  assert.match(await x.sayfa("/oduller"), /1\/1 <span>bölüm/);
  assert.equal(x.db.prepare("SELECT COUNT(*) n FROM okuma_gunleri").get().n, 2);
});

test("Kesilen bitirme isteği tekrar gönderildiğinde güncel konum ve tek okuma korunur", async t => {
  const x = await hazirla(t);
  const veri = { bolum_id: 1, oran: .42, en_fazla: .96 };
  assert.equal((await x.api("ilerleme", { ...veri, en_fazla: 2 })).status, 400);
  for (const bitirdi of [true,false]) {
    assert.equal((await (await x.api("ilerleme", veri)).json()).bitirdi, bitirdi);
  }
  assert.match(await x.sayfa("/okur"), /Bölüm 1 · %42/);
  assert.equal(x.db.prepare("SELECT COUNT(*) n FROM okuma_gunleri").get().n, 1);
});

test("Devam kartı son konumu, erişimi ve sıradaki yayını gözetir", async t => {
  const x = await hazirla(t);
  x.db.exec("INSERT INTO ilerleme VALUES(1,1,1,.57,.99,5),(3,2,1,.9,.9,10),(1,4,1,.4,.4,50)");
  const kart = async () => (await x.sayfa("/okur")).split('class="panel om-devam"')[1].split("</section>")[0];
  let h = await kart();
  assert.match(h, /bir.webp/);
  assert.match(h, /Bölüm 1 · %57/);
  assert.match(h, /href="\/seri\/seri\/1"/);
  x.db.exec("UPDATE ilerleme SET konum=.95 WHERE bolum_id=1");
  assert.match(await kart(), /href="\/seri\/seri\/2".*Sıradaki bölümü oku/);
  x.db.exec("INSERT INTO ilerleme VALUES(1,2,1,1,1,20)");
  h = await kart();
  assert.match(h, /5 jeton/);
  assert.match(h, /Erişim seçenekleri/);
  x.db.exec("INSERT INTO kilitler VALUES(1,3,'jeton',30)");
  assert.match(await kart(), /Sıradaki bölümü oku/);
  x.db.exec("INSERT INTO ilerleme VALUES(1,3,1,1,1,40)");
  assert.match(await kart(), /Tekrar oku/);
  assert.doesNotMatch(await kart(), /Bölüm 4/);
  x.db.exec("DELETE FROM ilerleme WHERE kullanici_id=1");
  assert.match(await kart(), /Serileri keşfet/);
});

test("Türkiye gün, hafta ve ay sınırları ile iki cihazın süreleri ayrı hesaplanır", async t => {
  const x = await hazirla(t);
  x.oku(1); x.oku(0); x.oku(2, 2);
  const c = { env: x.env, kullanici: { id: 1 } };
  const zaman = Date.parse("2026-03-31T20:59:59Z");
  for (const [n, sn] of [[0, 120], [1, 180], [30, 240], [31, 300]]) {
    x.db.prepare("INSERT INTO okur_sure VALUES (1,?,?,?)").run(trGunAnahtari(zaman - n * GUN_MS), sn, zaman);
  }
  x.db.prepare("INSERT INTO okur_dakika(okur,cihaz,gun,saniye) VALUES(1,'mobil',?,60)").run(trGunAnahtari(zaman));
  const once = await okumaOzeti(c, zaman), sonra = await okumaOzeti(c, zaman + 1000);
  assert.equal(once.ayDk, 10);
  assert.equal(once.haftaDk, 6);
  assert.equal(sonra.ayDk, 0);
  assert.equal(sonra.haftaDk, 6);
  assert.equal(sonra.bugunku, 0);
  const simdi = await okumaOzeti(c, Date.now());
  assert.equal(simdi.haftaGun, 1);
  assert.equal(simdi.haftaBolum, 1);
  assert.equal(simdi.seri, 3);
  const h = await x.sayfa("/okur");
  assert.equal(h.match(/data-gun=/g).length, 30);
  assert.equal(h.match(/aria-pressed="false" hidden/g).length, 23);
});

test("Beşinci ve altıncı girişte tek ödeme ve yalnızca son üç gerçek kazanım", async t => {
  const x = await hazirla(t);
  for (const n of [1, 4, 5, 9]) x.db.prepare("INSERT INTO giris_gunleri VALUES (1,?)").run(x.gun(n));
  x.db.exec(`INSERT INTO cuzdan(kullanici_id,miktar,neden,referans,olusturma) VALUES
    (1,3,'bonus','hosgeldin',1),(1,5,'bonus','davet:abc',2),(1,9,'bonus','promo:gizli',3),
    (1,100,'satin_alma',NULL,4),(3,21,'bonus','davet:xyz',5),(1,-2,'bonus','sil',6)`);
  const h = await x.sayfa("/oduller");
  assert.match(h, /5\/5 <span>damga/);
  assert.match(h, /Bugün alındı/);
  assert.match(h, /Günlük giriş ödülü[\s\S]*Kampanya[\s\S]*Davet ödülü/);
  assert.doesNotMatch(h, /Hoş geldin hediyesi|gizli|\+100 jeton|\+21 jeton/);
  assert.equal(h.match(/class="om-hareket"/g).length, 3);
  await x.sayfa("/oduller", await x.cerez(1));
  x.ilerlet(GUN_MS);
  const yeni = await x.sayfa("/oduller");
  assert.match(yeni, /1\/5 <span>damga/);
  assert.equal(x.cuzdan().filter(([m]) => m === 1).length, 1);
});

test("Davet ilerlemesi kimlik, e-posta ve bölüm ayrıntısı vermeden aşamaları ayırır", async t => {
  const x = await hazirla(t);
  x.db.exec("INSERT INTO davetler VALUES(3,1,'gizli-davet',NULL)");
  const davet = async () => (await x.sayfa("/oduller")).split('id="davet"')[1].split("</section>")[0];
  assert.match(await davet(), /1 kişi kaydoldu/);
  x.oku(1, 1, 3);
  assert.match(await davet(), /1 kişi ilk gününü tamamladı/);
  x.oku(0, 1, 3);
  const durum = await davet();
  assert.match(durum, /1 kişi iki gün okudu/);
  assert.doesNotMatch(durum, /Başka okur|baska@example|gizli-davet|Örnek Seri/);
  await x.api("ilerleme", { bolum_id: 2, oran: 1 }, await x.cerez(3));
  assert.match(await davet(), /1 tamamlandı · 0 bekliyor/);
  assert.deepEqual(x.cuzdan(), [[5, "bonus"]]);
});

test("Seri kesildiğinde rozet korunur, sonraki adım güncel seriden hesaplanır", async t => {
  const x = await hazirla(t);
  for (let i = 3; i <= 8; i++) x.oku(i);
  for (let i = 10; i <= 13; i++) x.oku(i);
  const h = await x.sayfa("/oduller");
  assert.match(h, /0 <span>gün/);
  assert.match(h, /En uzun seri 6 gün/);
  assert.match(h, /2\/4/);
  assert.match(h, /Sıradaki rozet · Sıkı okur/);
  assert.match(h, /0\/7 gün/);
  // Önceki iki haftada beşer okuma günü var. Seri kesilince bu XP korunur.
  assert.match(h, /Seviye 3<\/h2><b>200 XP/);
  assert.match(h, /bölümlerden 100 XP, görevlerden 100 XP/);
  assert.deepEqual(x.cuzdan(), []);
});
