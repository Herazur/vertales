import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { oturumAc } from "../src/oturum.js";
import { profilStilleri } from "../src/profil-stili.js";
import { ortamiKur } from "./ortam.mjs";

async function kur(t) {
  const o = await ortamiKur(t);
  const cookie = await o.cerez(1);
  const token = await oturumAc(o.env, 1, true);
  const post = (yol, v, headers) => o.req(yol, {
    method: "POST", body: JSON.stringify(v), headers: { "content-type": "application/json", ...headers }
  });
  const web = v => post("/api/okur/avatar", v, { origin: o.yerel, cookie });
  const mobil = (k, v) => post("/api/mobil/v1/" + k, v, { authorization: "Bearer " + token });
  const oku = async () => (await mobil("esitle", { stiller: true })).json();
  return { o, web, mobil, oku, cookie };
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
  assert.deepEqual(sonuc.stiller, profilStilleri);
  assert.deepEqual(sonuc.ayar, { karakter: "boss", cerceve: "yagmur", ton: 1, hiz: 38, sonraki: true });
  assert.equal(sonuc.avatar, foto);
  assert.equal((await mobil("avatar", { cerceve: "taht" })).status, 200);
  const sayfa = await (await o.get("/okur", cookie)).text();
  assert.match(sayfa, /data-ilk-karakter="boss" data-ilk-cerceve="taht"/);
  assert.match(sayfa, /\/profil\/v1\/stil\.js/);
  assert.match(sayfa, /\/profil\/v1\/stil\.css/);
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
