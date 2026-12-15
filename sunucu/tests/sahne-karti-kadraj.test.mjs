import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const betik = readFileSync(new URL("../public/js/sahne-karti.js", import.meta.url), "utf8");

// Tam tarayıcı olmadan PNG'ye çizilen kaynak ve hedef dikdörtgenlerini izle.
async function kart(dilimler, hedef) {
  const cizimler = [], dugmeler = {};
  const arac = {
    dataset: { kart: 1 }, closest: () => null,
    querySelector(ad) {
      return dugmeler[ad.slice(6, -1)] ??= { removeAttribute() {}, hasAttribute: () => false };
    }
  };
  class Image {
    naturalWidth = 800;
    naturalHeight = 1280;
    async decode() {}
  }
  const ctx = {
    createLinearGradient: () => ({ addColorStop() {} }),
    fillRect() {}, beginPath() {}, arc() {}, fill() {}, fillText() {}, measureText: () => ({ width: 30 }),
    drawImage(img, ...args) {
      if (args.length === 8) cizimler.push([img.src, ...args]);
      else this.img = img;
    },
    getImageData(x, y, w, h) {
      const data = new Uint8ClampedArray(w * h * 4).fill(255);
      for (const [ust, alt, pay = 0, renk = 10] of dilimler[this.img.src]) {
        for (let j = ust; j < alt; j++) {
          for (let i = pay; i < w - pay; i++) {
            const k = 4 * (j * w + i);
            data.fill(renk + i % 32, k, k + 3);
          }
        }
      }
      return { data };
    }
  };
  const sahneler = Object.keys(dilimler).map(src => ({ src, sira: Number(src) }));
  const veri = { ad: "Test", yazar: "Test", url: "https://vertales.com/", qr: ["0"], sahneler };
  runInNewContext(betik, {
    Image, URL, navigator: {}, location: { hash: "#" + hedef },
    fetch: async () => ({ ok: true, json: async () => veri }),
    document: {
      querySelector: () => arac, fonts: { load() {} },
      createElement: () => ({ getContext: () => ctx, toBlob: cb => cb(new Blob()) })
    }
  });
  await new Promise(resolve => setImmediate(resolve));
  URL.revokeObjectURL(dugmeler.png.href);
  return async yon => {
    if (yon) {
      await dugmeler[yon].onclick();
      URL.revokeObjectURL(dugmeler.png.href);
    }
    assert.equal(dugmeler.png.hidden, false, dugmeler.durum.textContent);
    return cizimler.splice(0);
  };
}

test("Bölünmüş çizimi birleştirir, sonraki kareyi kenar boşlukları olmadan ortalar ve geri döner", async () => {
  const al = await kart({
    11: [[0, 208], [328, 1280]],
    12: [[0, 115], [175, 855, 15], [915, 1280]],
    13: [[0, 702]]
  }, 11);
  const ilk = await al();
  assert.deepEqual(ilk.map(c => c.slice(0, 5)), [["11", 0, 328, 800, 952], ["12", 0, 0, 800, 115]]);
  assert.equal(ilk[0][6] + ilk[0][8], ilk[1][6]);
  const orta = await al("ileri");
  assert.equal(orta.length, 1);
  const [id, sol, ust, en, boy, x, y, w, h] = orta[0];
  assert.deepEqual([id, sol, ust, en, boy], ["12", 56, 175, 688, 680]);
  assert.equal(x + w / 2, 540);
  assert.ok(Math.abs(y + h / 2 - 860) <= .5);
  assert.deepEqual((await al("ileri")).map(c => c[0]), ["12", "13"]);
  assert.deepEqual(await al("geri"), orta);
  assert.deepEqual(await al("geri"), ilk);
});

test("İzinsiz aralığı ve birbirinden bağımsız çizimleri birleştirmez", async () => {
  const al = await kart({ 1: [[0, 1280]], 3: [[0, 1280]], 4: [[0, 1280, 0, 160]] }, 3);
  assert.deepEqual((await al()).map(c => c[0]), ["3"]);
  assert.deepEqual((await al("geri")).map(c => c[0]), ["1"]);
});

test("Aynı dosyadaki kareler arasında döner, dar boşluğu çizimden sayar", async () => {
  const al = await kart({ 1: [[0, 420], [425, 800], [900, 1280]] }, 1);
  assert.equal((await al())[0][4], 800);
  assert.equal((await al("ileri"))[0][2], 900);
  assert.equal((await al("ileri"))[0][2], 0);
});
