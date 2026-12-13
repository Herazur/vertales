import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import worker from "../src/index.js";
import { oturumAc } from "../src/oturum.js";

export async function ortamiKur(t) {
  const sqlite = new DatabaseSync(":memory:");
  t.after(() => sqlite.close());
  t.mock.method(Math, "random", () => 1);
  const migrations = new URL("../migrations/", import.meta.url);
  for (const dosya of (await readdir(migrations)).filter(x => x.endsWith(".sql")).sort()) {
    sqlite.exec(await readFile(new URL(dosya, migrations), "utf8"));
  }
  // D1'in kullanılan çağrılarını gerçek SQLite işlemleriyle çalıştır.
  const DB = {
    prepare(sorgu) {
      const ifade = sqlite.prepare(sorgu);
      ifade.setAllowBareNamedParameters(false);
      const numarali = [...sorgu.matchAll(/\?([1-9][0-9]*)/g)];
      const secim = /^\s*SELECT\b/i.test(sorgu);
      function bagli(degerler) {
        const args = numarali.length ? [Object.fromEntries(numarali.map(([param, no]) => [param, degerler[Number(no) - 1]]))] : degerler;
        const calistir = () => {
          const { changes, lastInsertRowid } = ifade.run(...args);
          return { meta: { changes, last_row_id: lastInsertRowid } };
        };
        return {
          bind: (...sonraki) => bagli(sonraki),
          first: async () => ifade.get(...args) ?? null,
          all: async () => ({ results: ifade.all(...args) }),
          run: async () => calistir(),
          batch: async () => secim ? { results: ifade.all(...args) } : calistir()
        };
      }
      return bagli([]);
    },
    async batch(ifadeListesi) {
      sqlite.exec("BEGIN");
      try {
        const sonuc = [];
        for (const ifade of ifadeListesi) sonuc.push(await ifade.batch());
        sqlite.exec("COMMIT");
        return sonuc;
      } catch (hata) {
        sqlite.exec("ROLLBACK");
        throw hata;
      }
    }
  };
  sqlite.exec(`INSERT INTO kullanicilar (id, eposta, ad, sifre, rol, olusturma) VALUES
    (1, 'okur@example.test', 'Okur', '', 'okur', 1), (2, 'admin@example.test', 'Admin', '', 'yonetici', 2),
    (3, 'baska@example.test', 'Başka okur', '', 'okur', 3)`);
  const env = {
    DB, SITE_ADI: "Vertales", ILETISIM_EPOSTA: "destek@example.test", YASAL_UNVAN: "Test Satıcısı", YASAL_ADRES: "Test adresi",
    OZELLIK_JETON: "1", OZELLIK_JETON_SATIS: "1", STRIPE_SECRET_KEY: "sk_test_mock", STRIPE_WEBHOOK_SECRET: "whsec_mock"
  };
  const yerel = "http://127.0.0.1:8787";
  const ctx = { waitUntil(soz) { void soz; } };
  const cerez = async id => `vt_oturum=${await oturumAc(env, id)}`;
  const req = (yol, init = {}, origin = yerel) => worker.fetch(new Request(origin + yol, init), env, ctx);
  const get = (yol, cookie = "", origin) => req(yol, { headers: { cookie } }, origin);
  const post = (yol, form, cookie, origin = yerel) => req(yol, { method: "POST", body: new URLSearchParams(form), headers: { cookie, origin } });
  async function webhook(type, object, { sir = env.STRIPE_WEBHOOK_SECRET, livemode = false } = {}) {
    const body = JSON.stringify({ id: "evt_mock", type, livemode, data: { object } });
    const zaman = Math.floor(Date.now() / 1000);
    const imza = createHmac("sha256", sir).update(`${zaman}.${body}`).digest("hex");
    return req("/odeme/stripe", { method: "POST", body, headers: { "stripe-signature": `t=${zaman},v1=${imza}` } });
  }
  async function siparisFormu(cookie, devam = "") {
    const sayfa = await (await get(`/jeton/satin-al?paket=j100&devam=${encodeURIComponent(devam)}`, cookie)).text();
    assert.match(sayfa, /Test modu/);
    const siparis = /name="siparis" value="([a-f0-9]{24})"/.exec(sayfa)?.[1];
    assert.ok(siparis);
    return { siparis, paket: "j100", devam, onay_sozlesme: "1", onay_cayma: "1" };
  }
  const siparis = id => sqlite.prepare("SELECT * FROM odemeler WHERE id = ?").get(id);
  const cuzdan = () => sqlite.prepare("SELECT miktar, neden FROM cuzdan WHERE kullanici_id = 1 ORDER BY id").all().map(Object.values);
  return { sqlite, req, env, yerel, cerez, get, post, webhook, siparisFormu, siparis, cuzdan };
}
