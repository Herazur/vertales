import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import worker from "../src/index.js";
import { discordGorevi, discordSiteHatasi } from "../src/discord.js";
import { rolMenusu } from "../src/discord-roller.js";

const ZAMAN = 1797017000000;
const DAKIKA = 60_000;
const SUNUCU = "1000000000000000001";
const DUYURU = "1000000000000000002";
const BOLUM = "1000000000000000003";
const GUNLUK = "1000000000000000004";
const ROL = "1000000000000000005";

async function ortam(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const klasor = new URL("../migrations/", import.meta.url);
  for (const ad of (await readdir(klasor)).filter(x => x.endsWith(".sql")).sort()) db.exec(await readFile(new URL(ad, klasor), "utf8"));
  const DB = {
    prepare(sql) {
      const sorgu = db.prepare(sql);
      const isimler = new Set(sql.match(/\?[1-9]\d*/g));
      const ifade = (girdi = []) => {
        const args = isimler.size ? [Object.fromEntries([...isimler].map(k => [k, girdi[Number(k.slice(1)) - 1]]))] : girdi;
        return {
          bind: (...degerler) => ifade(degerler),
          first: async () => sorgu.get(...args) ?? null,
          all: async () => ({ results: sorgu.all(...args) }),
          run: async () => ({ meta: sorgu.run(...args) })
        };
      };
      return ifade();
    },
    async batch(ifadeler) {
      const sonuc = [];
      for (const ifade of ifadeler) sonuc.push(await ifade.all());
      return sonuc;
    }
  };
  const env = { DB, DISCORD_SUNUCU_ID: SUNUCU, DISCORD_BOT_TOKEN: "test", DISCORD_DUYURU_KANALI_ID: DUYURU,
    DISCORD_BOLUM_KANALI_ID: BOLUM, DISCORD_GUNLUK_KANALI_ID: GUNLUK, DISCORD_DUYURU_ROL_ID: ROL, OZELLIK_JETON: "1" };
  db.prepare(`INSERT INTO seriler (id, slug, ad, yazar, durum, gun, olusturma, guncelleme, discord_rol_id)
    VALUES (1, 'son-boss', 'Son Boss', 'Vertales', 'devam', 5, 10, 10, ?)`).run(ROL);
  function bolum(no, yayin, erisim = "ucretsiz", serbest = null) {
    db.prepare(`INSERT INTO bolumler (id, seri_id, no, durum, yayin, erisim, serbest, sayfa_sayisi, olusturma)
      VALUES (?, 1, ?, 'yayinda', ?, ?, ?, 3, ?)`).run(no, no, yayin, erisim, serbest, no + 10);
  }
  return { db, env, bolum };
}

function discordTaklidi(t, ozel = {}) {
  const istekler = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const yol = new URL(url).pathname.replace("/api/v10", "");
    const govde = init.body ? JSON.parse(init.body) : null;
    const istek = { yol, yontem: init.method, govde };
    istekler.push(istek);
    if (ozel.yanit) {
      const yanit = ozel.yanit(istek);
      if (yanit) return yanit;
    }
    if (init.method === "DELETE") return new Response(null, { status: 204 });
    return Response.json({ id: String(10_000 + istekler.length) });
  });
  return istekler;
}

test("ilk çalıştırma, zamanlanmış yayın, erken erişim ve ücretsiz geçiş ayrı ayrı ve bir kez işlenir", async t => {
  const { env, db, bolum } = await ortam(t);
  const istekler = discordTaklidi(t);
  bolum(1, ZAMAN - DAKIKA);
  bolum(2, ZAMAN + DAKIKA, "erken", ZAMAN + 2 * DAKIKA);
  bolum(3, ZAMAN + 3 * DAKIKA);
  await discordGorevi(env, ZAMAN);
  assert.equal(istekler.length, 0);
  await discordGorevi(env, ZAMAN + DAKIKA);
  assert.equal(istekler[0].govde.embeds[0].author.name, "Erken erişim");
  assert.deepEqual(istekler[0].govde.allowed_mentions, { parse: [], roles: [ROL] });
  await discordGorevi(env, ZAMAN + 2 * DAKIKA);
  assert.equal(istekler[1].govde.embeds[0].author.name, "Şimdi herkese ücretsiz");
  await discordGorevi(env, ZAMAN + 3 * DAKIKA);
  assert.equal(istekler[2].yol, `/channels/${BOLUM}/messages`);
  await discordGorevi(env, ZAMAN + 3 * DAKIKA);
  assert.equal(istekler.length, 3);
  db.exec("UPDATE bolumler SET ad = 'Yeni başlık' WHERE id = 3");
  await discordGorevi(env, ZAMAN + 3 * DAKIKA);
  assert.equal(istekler[3].yontem, "PATCH");
  assert.match(istekler[3].govde.embeds[0].title, /Yeni başlık/);
  assert.deepEqual(istekler[3].govde.allowed_mentions, { parse: [] });
  db.prepare("UPDATE bolumler SET yayin = ? WHERE id = 3").run(ZAMAN + 5 * DAKIKA);
  await discordGorevi(env, ZAMAN + 4 * DAKIKA);
  assert.equal(istekler[4].yontem, "DELETE");
  await discordGorevi(env, ZAMAN + 5 * DAKIKA);
  assert.notEqual(istekler[5].govde.nonce, istekler[2].govde.nonce);
  db.exec("DELETE FROM bolumler WHERE id = 2");
  await discordGorevi(env, ZAMAN + 5 * DAKIKA);
  assert.equal(istekler.filter(r => r.yontem === "DELETE").length, 3);
});

test("yeni seri ve site duyurusu Duyuru Kanalında yayımlanır, 429 bildirimi çoğaltmaz", async t => {
  const { env, db } = await ortam(t);
  let ilk = true;
  const istekler = discordTaklidi(t, { yanit: ({ yol }) => {
    if (yol.endsWith("/crosspost") && ilk) {
      ilk = false;
      return Response.json({ retry_after: 90 }, { status: 429 });
    }
    return null;
  } });
  await discordGorevi(env, ZAMAN);
  db.exec(`INSERT INTO seriler (id, slug, ad, yazar, durum, olusturma, guncelleme) VALUES (2, 'yeni-seri', 'Yeni seri', 'Vertales', 'yakinda', 20, 20);
    INSERT INTO duyurular (baslik, metin, yayin) VALUES ('Yeni özellik', '@everyone Merhaba', ${ZAMAN + 1});`);
  await discordGorevi(env, ZAMAN + DAKIKA);
  assert.equal(istekler.length, 2);
  assert.equal(istekler[0].govde.embeds[0].author.name, "Yakında");
  await discordGorevi(env, ZAMAN + 3 * DAKIKA);
  assert.equal(istekler.filter(r => r.yol === `/channels/${DUYURU}/messages`).length, 2);
  assert.equal(istekler.filter(r => r.yol.endsWith("/crosspost")).length, 3);
  assert.deepEqual(istekler.at(-2).govde.allowed_mentions, { parse: [], roles: [ROL] });
  assert.match(istekler.at(-2).govde.embeds[0].url, /\/duyurular\/1$/);
});

test("sunucu hataları yalnızca doğrulanmış özel ekip kanalına gider", async t => {
  const { env } = await ortam(t);
  let ozel = false;
  const istekler = discordTaklidi(t, { yanit: istek => istek.yontem === "GET" ? Response.json({ guild_id: SUNUCU,
    permission_overwrites: [{ type: 0, id: SUNUCU, deny: ozel ? "1024" : "0" }] }) : null });
  t.mock.method(console, "warn", () => {});
  await discordGorevi(env, ZAMAN);
  await discordSiteHatasi(env, ZAMAN + DAKIKA);
  await discordGorevi(env, ZAMAN + 5 * DAKIKA);
  assert.deepEqual(istekler.map(x => x.yontem), ["GET"]);
  ozel = true;
  await discordGorevi(env, ZAMAN + 6 * DAKIKA);
  assert.equal(istekler.at(-1).yol, `/channels/${GUNLUK}/messages`);
  assert.equal(istekler.at(-1).govde.embeds[0].title, "Sunucu hatası");
  assert.deepEqual(istekler.at(-1).govde.allowed_mentions, { parse: [] });
});

test("Worker Discord imzasını ham gövdeden doğrular ve doğru sunucuya komut sonucu döndürür", async t => {
  const { env } = await ortam(t);
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  env.DISCORD_PUBLIC_KEY = publicKey.export({ type: "spki", format: "der" }).subarray(-32).toString("hex");
  const timestamp = String(Math.floor(Date.now() / 1000));
  function istek(veri, { kolon = timestamp, bozuk = false } = {}) {
    const body = JSON.stringify(veri);
    const signature = sign(null, Buffer.from(kolon + body), privateKey).toString("hex");
    return worker.fetch(new Request("https://vertales.com/discord/etkilesim", { method: "POST", body: bozuk ? body + " " : body,
      headers: { "x-signature-timestamp": kolon, "x-signature-ed25519": signature } }), env, {});
  }
  assert.deepEqual(await (await istek({ type: 1 })).json(), { type: 1 });
  assert.equal((await istek({ type: 1 }, { bozuk: true })).status, 401);
  assert.equal((await istek({ type: 1 }, { kolon: String(Number(timestamp) - 301) })).status, 401);
  const sorgu = { type: 4, guild_id: SUNUCU, data: { name: "seri", options: [{ name: "ad", value: "son" }] } };
  assert.deepEqual((await (await istek(sorgu)).json()).data.choices, [{ name: "Son Boss", value: "son-boss" }]);
  assert.deepEqual((await (await istek({ ...sorgu, guild_id: "1000000000000000000" })).json()).data.choices, []);
  const takvim = await (await istek({ type: 2, guild_id: SUNUCU, data: { name: "takvim" } })).json();
  assert.equal(takvim.data.embeds[0].fields[0].name, "Cuma");
});

test("rol menüsü her sayfada Discord’un 25 seçenek sınırına uyar", () => {
  const roller = Array.from({ length: 28 }, (_, i) => ({ ad: `Seri ${i}`, discord_rol_id: `1000000000000000${100 + i}` }));
  assert.equal(rolMenusu(roller).components[0].components[0].options.length, 25);
  assert.equal(rolMenusu(roller, 1).components[0].components[0].options.length, 3);
});

test("duyuruyu sadece yönetici düzenleyebilir, yayımlanan içerik sitede ve Discord’da eşleşir", async t => {
  const { env } = await ortam(t);
  const istekler = discordTaklidi(t);
  t.mock.method(Math, "random", () => 1);
  env.SITE_ADI = "Vertales";
  env.YONETIM_ANAHTARI = "discord-test-yonetim-anahtari";
  const ctx = { waitUntil() {} };
  const git = (yol, init) => worker.fetch(new Request(`https://vertales.com${yol}`, init), env, ctx);
  const kaydet = (yol, alanlar, yonetici = true) => git(yol, {
    method: "POST", body: new URLSearchParams(alanlar), headers: yonetici ? { Authorization: `Bearer ${env.YONETIM_ANAHTARI}` } : {}
  });
  await discordGorevi(env, ZAMAN);
  assert.equal((await kaydet("/yonetim/duyurular", { baslik: "Deneme", metin: "Deneme" }, false)).status, 303);
  assert.equal((await git("/duyurular/1")).status, 404);
  assert.equal((await kaydet("/yonetim/duyurular", { baslik: "Yeni özellik", metin: "<script>Birinci satır</script>" })).status, 303);
  const sayfa = await (await git("/duyurular/1")).text();
  assert.match(sayfa, /&lt;script&gt;Birinci satır&lt;\/script&gt;/);
  const simdi = Date.now() + 10;
  await discordGorevi(env, simdi);
  assert.equal(istekler[0].govde.embeds[0].title, "Yeni özellik");
  await kaydet("/yonetim/duyurular/1", { baslik: "Düzenlenen özellik", metin: "İkinci satır" });
  await discordGorevi(env, simdi);
  assert.equal(istekler.at(-1).yontem, "PATCH");
  await kaydet("/yonetim/duyurular/1", { islem: "kaldir" });
  assert.equal((await git("/duyurular/1")).status, 404);
  await discordGorevi(env, simdi);
  assert.equal(istekler.at(-1).yontem, "DELETE");
});
