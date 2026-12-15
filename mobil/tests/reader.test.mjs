import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  complete,
  finished,
  layout,
  mergeProgress,
  normalize,
  progressAt,
  resume,
  sceneCardPath,
  stamps,
} from '../src/model.ts';
const fixture = JSON.parse(readFileSync(new URL('../assets/catalog.json', import.meta.url)));
const data = { katalog: fixture.katalog, hesap: null, zaman: 0 };
test('Sahne kartı yolu yalnızca izinli ve ücretsiz bölümlerde açılır ve medya anahtarı içermez', () => {
  const b = { id: 17, izin: { acik: true, tur: 'ucretsiz' } };
  const pages = [{ sira: 1, kart: 0 }, { sira: 3, kart: 1, anahtar: 'panel.jpg' }];
  assert.equal(sceneCardPath(b, pages, 1), '/sahne-karti/17#3');
  assert.equal(sceneCardPath(b, pages, 0), '/sahne-karti/17#1');
  assert.equal(sceneCardPath(b, [{ anahtar: 'eski.jpg' }], 0), null);
  for (const tur of ['acildi', 'erken', 'bekle', 'ucretli']) {
    assert.equal(sceneCardPath({ ...b, izin: { acik: true, tur } }, pages, 1), null);
  }
});

test('Başlangıç kataloğundaki her bölüm sıralı, eksiksiz ve ücretsiz', () => {
  const ids = new Set();
  for (const s of data.katalog)
    for (const b of s.bolumler) {
      assert.ok(!ids.has(b.id));
      ids.add(b.id);
      assert.equal(b.izin.tur, 'ucretsiz');
      const pages = fixture.sayfalar[b.id];
      assert.ok(pages.length > 0);
      pages.forEach((p, i) => {
        assert.ok(
          p.anahtar.startsWith('s/' + s.id + '/b/' + b.id + '/' + String(i + 1).padStart(3, '0') + '-'),
        );
        assert.ok(p.genislik > 0 && p.yukseklik > 0);
      });
    }
});
test('Kısaltılmış son görselde ve farklı ekranlarda boşluksuz dikey akış', () => {
  for (const w of [320, 393, 430, 768]) {
    const { rows, total } = layout([...fixture.sayfalar['1'], { genislik: 800, yukseklik: 214 }], w);
    rows.slice(1).forEach((r, i) => assert.equal(r.offset, rows[i].offset + rows[i].length));
    assert.equal(progressAt(-30, total, 800), 0);
    assert.equal(progressAt(total - 770, total, 800), 1);
    assert.ok(Math.abs(progressAt(0.61 * (total - 800), total, 800) - 0.61) < 1e-6);
  }
});
test('Çevrimdışı ilerleme yeni konumun üzerine yazmaz ve biten bölüm korunur', () => {
  const web = mergeProgress(data, { 1: { konum: 0.56, en_fazla: 0.56, zaman: 200 } });
  const local = mergeProgress(web, { 1: { konum: 0.27, en_fazla: 0.95, zaman: 100 } });
  assert.equal(local.katalog[0].bolumler[0].konum, 0.56);
  assert.equal(finished(local.katalog), 1);
  assert.equal(complete(local.katalog[0].bolumler[0]), true);
  assert.equal(resume(local.katalog[0]).no, 2);
  assert.equal(finished(data.katalog), 0);
});
test('Türkçe arama, tamamlanan ve yeni damga turu', () => {
  assert.equal(normalize('ÖLÜM Bana Âşık Oldu'), 'olum bana asik oldu');
  assert.equal(normalize('İnsan Kaynakları'), 'insan kaynaklari');
  assert.deepEqual(
    [0, 1, 4, 5, 6, 10].map((x) => stamps(x, 5)),
    [0, 1, 4, 5, 1, 5],
  );
});
