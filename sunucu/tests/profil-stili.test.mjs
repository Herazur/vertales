import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { oturumAc } from "../src/oturum.js";
import { profilStilleri } from "../src/profil-stili.js";
import { ortamiKur } from "./ortam.mjs";

async function kur(t, bitmis = true) {
  const o = await ortamiKur(t);
  o.env.OZELLIK_YORUM = "1";
  for (const [i, s] of profilStilleri.entries()) {
    o.sqlite.prepare("INSERT INTO seriler(id,slug,ad,yazar,durum,olusturma,guncelleme) VALUES(?,?,?,'Stüdyo','devam',0,0)")
      .run(i+1,s.slug,s.seri);
    for (let n = 1; n <= 3; n++) {
      const id = 10*i+n;
      o.sqlite.prepare("INSERT INTO bolumler(id,seri_id,no,durum,yayin,sayfa_sayisi,olusturma) VALUES(?,?,?,'yayinda',1,1,1)")
        .run(id,i+1,n);
      if (bitmis) o.sqlite.prepare("INSERT INTO okuma_gunleri VALUES(1,'2025-01-01',?)").run(id);
    }
  }
  const cookie = await o.cerez(1);
  const token = await oturumAc(o.env, 1, true);
  const post = (yol, v, headers) => o.req(yol, {
    method: "POST", body: JSON.stringify(v), headers: { "content-type": "application/json", ...headers }
  });
  const web = v => post("/api/okur/avatar", v, { origin: o.yerel, cookie });
  const mobil = (k, v) => post("/api/mobil/v1/" + k, v, { authorization: "Bearer " + token });
  const oku = async () => (await mobil("esitle", { stiller: true })).json();
  const ilerle = (bolum_id, oran = 1) => post("/api/ilerleme", { bolum_id, oran }, { origin: o.yerel, cookie });
  return { o, web, mobil, oku, cookie, ilerle };
}

test("Katalogdaki her çerçevenin ve portrenin kendi görseli var", async () => {
  const dosyalar = new Set();
  for (const s of profilStilleri) {
    assert.ok(s.seri && s.ad && s.karakterler.length);
    for (const k of [s, ...s.karakterler]) {
      assert.match(k.id, /^[a-z-]+$/);
      assert.ok(!dosyalar.has(k.id));
      dosyalar.add(k.id);
      const ad = k.id + (s === k ? ".svg" : ".webp");
      const veri = await readFile(new URL("../public/profil/v1/" + ad, import.meta.url));
      if (s === k) assert.match(veri.toString(), /<svg /);
      else assert.equal(veri.toString("ascii", 8, 12), "WEBP");
    }
  }
});

test("Profil stili eski fotoğrafı ve okuma ayarlarını korur, web ve mobil arasında eşitlenir", async t => {
  const { o, web, mobil, oku, cookie } = await kur(t);
  const foto = "data:image/jpeg;base64,/9j/AA==";
  assert.equal((await web({ avatar: foto })).status, 200);
  await mobil("esitle", { tercih: { ton: 1, hiz: 38, sonraki: true } });
  assert.equal((await web({ karakter: "boss", cerceve: "yagmur" })).status, 200);
  const sonuc = await oku();
  assert.deepEqual(sonuc.stiller.map(s => s.id), profilStilleri.map(s => s.id));
  assert.ok(sonuc.stiller.every(s => s.acik && !s.final.acik));
  assert.deepEqual(sonuc.ayar, { karakter: "boss", cerceve: "yagmur", ton: 1, hiz: 38, sonraki: true });
  assert.equal(sonuc.avatar, foto);
  assert.equal((await mobil("avatar", { cerceve: "taht" })).status, 200);
  const sayfa = await (await o.get("/okur", cookie)).text();
  assert.match(sayfa, /data-ilk-karakter="boss" data-ilk-cerceve="taht"/);
  assert.match(sayfa, /\/profil\/v2\/stil\.js/);
  assert.match(sayfa, /\/profil\/v2\/stil\.css/);
  const diger = await (await o.get("/okur", await o.cerez(3))).text();
  assert.doesNotMatch(diger, /data-ilk-karakter="boss"|data:image\/jpeg;base64,\/9j\/AA==/);
  assert.equal((await web({ karakter: "" })).status, 200);
  assert.equal((await oku()).avatar, foto);
  assert.equal((await mobil("avatar", { avatar: "🌙" })).status, 200);
  const eski = await (await mobil("esitle", {})).json();
  assert.equal(eski.stiller, undefined);
  assert.equal(eski.avatar, "🌙");
  assert.equal(eski.ayar.karakter, "");
  assert.equal(eski.ayar.cerceve, "taht");
  assert.equal((await web({ cerceve: "" })).status, 200);
  assert.equal((await oku()).ayar.cerceve, "");
});

test("Profildeki bölüm sayısı geri sayım saatinden bağımsızdır", async t => {
  const { o, cookie } = await kur(t, false);
  const sayfa = await (await o.get("/okur", cookie)).text();
  const ilerleme = sayfa.match(/<div class="pv-ilerleme"[\s\S]*?<progress/)?.[0] || "";
  assert.match(ilerleme, /data-stil-adet/);
  assert.doesNotMatch(ilerleme, /data-sayac/);
  const betik = await readFile(new URL("../public/profil/v2/stil.js", import.meta.url), "utf8");
  assert.match(betik, /\[data-stil-adet\]/);
  assert.doesNotMatch(betik, /\[data-sayac\]/);
});

test("Geçersiz kimlikler veya oturumsuz istekler seçimi değiştiremez", async t => {
  const { o, web, mobil, oku } = await kur(t);
  assert.equal((await web({ karakter: "kahya", cerceve: "gunes" })).status, 200);
  for (const v of [{}, { karakter: "../x" }, { cerceve: "boss" }, { cerceve: [] },
    { karakter: null }, { avatar: "url", cerceve: "taht" }, { karakter: "defne", cerceve: "gecersiz" }]) {
    assert.equal((await web(v)).status, 400);
    assert.equal((await mobil("avatar", v)).status, 400);
  }
  const guest = await o.req("/api/okur/avatar", { method: "POST", body: '{"karakter":"boss"}',
    headers: { origin: o.yerel, "content-type": "application/json" } });
  assert.equal(guest.status, 403);
  assert.deepEqual((await oku()).ayar, { karakter: "kahya", cerceve: "gunes" });
});

test("Kilitler, ilk bölüm, yarı, tümü, yeni yayın ve final için iki istemcide de doğrulanır", async t => {
  const { o, web, mobil, oku, ilerle } = await kur(t, false);
  const seri = async () => (await oku()).stiller[0];
  const sec = async (icerik, durum) => {
    assert.equal((await web(icerik)).status, durum, JSON.stringify(icerik));
    assert.equal((await mobil("avatar", icerik)).status, durum, JSON.stringify(icerik));
  };
  o.sqlite.exec(`INSERT INTO bolumler(id,seri_id,no,durum,yayin,sayfa_sayisi,olusturma)
    VALUES(99,1,4,'taslak',0,1,1),(100,1,5,'yayinda',9999999999999,1,1),(101,1,6,'yayinda',1,0,1)`);
  await sec({ cerceve: "deniz", avatar: "🌊" }, 200);
  await sec({ karakter: "kahya" }, 400);
  await sec({ cerceve: "taht" }, 400);
  await ilerle(1, .94);
  await ilerle(2);
  await ilerle(2);
  assert.equal((await seri()).okunan, 1);
  assert.equal((await seri()).siradaki, 1);
  await sec({ karakter: "kahya" }, 400);
  await sec({ karakter: "boss" }, 400);
  await ilerle(1, .95);
  await sec({ karakter: "kahya" }, 200);
  await sec({ karakter: "boss" }, 200);
  await sec({ cerceve: "taht" }, 400);
  await sec({ karakter: "selin" }, 400);
  assert.equal((await mobil("ilerleme", { bolum: 3, konum: .95, en_fazla: .95, zaman: Date.now() })).status, 200);
  // Koleksiyon ekranına uğramadan yeni bölüm gelse bile ödül kalır.
  o.sqlite.exec("UPDATE bolumler SET durum='yayinda' WHERE id=99");
  const s = await seri();
  assert.deepEqual([s.okunan, s.toplam, s.siradaki, s.acik], [3, 4, 4, true]);
  await sec({ cerceve: "taht" }, 200);
  await sec({ cerceve: "final-taht" }, 400);
  o.sqlite.exec("UPDATE seriler SET durum='tamamlandi' WHERE id=1");
  await sec({ cerceve: "final-taht" }, 400);
  await ilerle(99);
  await sec({ cerceve: "final-taht" }, 200);
  assert.equal((await seri()).final.unvan, "Zindanın Efendisi");
  assert.equal(o.sqlite.prepare("SELECT count(*) n FROM profil_odulleri WHERE okur=1").get().n, 4);
});

test("Yorumlarda yalnızca paylaşımı seçilen stil görünür, fotoğraf ve okuma bilgisi çıkmaz", async t => {
  const { o, web, mobil } = await kur(t);
  o.sqlite.exec(`INSERT INTO yorumlar(bolum_id,kullanici_id,metin,olusturma,durum) VALUES(1,1,'Güzel',1,'yayinda');
    UPDATE seriler SET durum='tamamlandi' WHERE id=1;`);
  const token = await oturumAc(o.env, 3, true);
  const yorum = async () => (await (await o.req("/api/mobil/v1/topluluk?id=1", {
    headers: { authorization: "Bearer " + token }
  })).json()).yorumlar[0];
  await web({ avatar: "data:image/jpeg;base64,/9j/AA==", karakter: "boss", cerceve: "final-taht" });
  assert.equal((await yorum()).karakter, null);
  await web({ yorumStili: true });
  const y = await yorum();
  assert.equal(y.karakter, "boss");
  assert.equal(y.unvan, "Zindanın Efendisi");
  assert.doesNotMatch(JSON.stringify(y), /base64|avatar|okunan|stiller/);
  const acik = await (await o.get("/seri/son-boss-emekli-olmak-istiyor/1")).text();
  assert.match(acik, /boss\.webp/);
  assert.match(acik, /Zindanın Efendisi/);
  await mobil("avatar", { karakter: "" });
  assert.equal((await yorum()).cerceve, "final-taht");
  const gizli = await (await o.get("/seri/son-boss-emekli-olmak-istiyor/1", await o.cerez(3))).text();
  assert.doesNotMatch(gizli, /boss\.webp|data:image\/jpeg;base64,/);
  await web({ yorumStili: false });
  assert.equal((await yorum()).cerceve, null);
});

test("Tek bölümlük seri ve eski okuma kayıtları, yeni webtoonların otomatik koleksiyonu", async t => {
  const { o, web, oku } = await kur(t, false);
  o.sqlite.exec(`INSERT INTO seriler(id,slug,ad,yazar,durum,olusturma,guncelleme) VALUES(91,'yeni','Yeni','Yazar','devam',0,0);
    INSERT INTO bolumler(id,seri_id,no,durum,yayin,sayfa_sayisi,olusturma) VALUES(91,91,1,'yayinda',1,1,1);
    INSERT INTO ilerleme VALUES(1,91,91,0,0.95,1);
    INSERT INTO okur_ayar(okur,veri) VALUES(1,'{"karakter":"kahya"}');`);
  o.sqlite.exec(await readFile(new URL("../migrations/0021_profil_odulleri.sql", import.meta.url), "utf8"));
  assert.equal(o.sqlite.prepare("SELECT count(*) n FROM profil_odulleri WHERE okur=1").get().n, 4);
  assert.equal((await web({ karakter: "kahya" })).status, 200);
  const s = (await oku()).stiller.at(-1);
  assert.ok(s.acik && s.karakterler.every(k => k.acik) && !s.final.acik);
  assert.equal((await web({ karakter: s.karakterler[0].id, cerceve: s.id })).status, 200);
  assert.equal((await o.get("/profil/seri/seri-91-kapak")).status, 200);
  assert.equal((await o.get("/profil/seri/seri-92")).status, 404);
});
