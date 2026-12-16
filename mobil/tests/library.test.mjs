import test from 'node:test';
import assert from 'node:assert/strict';
import { filterShelf, libraryShelves, resume } from '../src/model.ts';
import { translate } from '../src/language.ts';

const list = [
  {
    id: 1, ad: 'Işık', yazar: 'İpek', turler: ['Gizem'],
    bolumler: [
      { id: 1, no: 1, yayin: 10, guncelleme: 5, en_fazla: 0.95 },
      { id: 2, no: 2, ad: 'Gölge', yayin: 20, acildi: true },
      { id: 3, no: 3, yayin: 30, guncelleme: 6, en_fazla: 1 },
    ],
  },
  {
    id: 2, ad: 'Ay', yazar: 'Can', turler: [],
    bolumler: [{ id: 4, no: 1, yayin: 5, guncelleme: 7, en_fazla: 1, acildi: true }],
  },
  {
    id: 3, ad: 'Su', yazar: 'Ece', turler: [],
    bolumler: [{ id: 5, no: 1, yayin: 6 }],
  },
  {
    id: 4, ad: 'Sis', yazar: 'Can', turler: [],
    bolumler: [{ id: 6, no: 1, yayin: 7, guncelleme: 1, en_fazla: 0.42 }],
  },
  { id: 5, ad: 'Boş', bolumler: [] },
];

test('Kitaplıkta seri başına son konum, atlanan bölüm, kısmi ilerleme ve güncel seriler', () => {
  const { history, following } = libraryShelves(list, [1, 2, 3, 5], [], []);
  assert.deepEqual(history.map((x) => x.b.id), [4, 2, 6]);
  assert.deepEqual(history.map((x) => x.progress), [1, 2/3, 0.42]);
  assert.deepEqual(following.map((x) => x.state), ['reading', 'done', 'new']);
  assert.equal(history[1].count, 2);
  assert.equal(filterShelf(following, '', 'new', 'default')[0].s.id, 3);
});

test('Türkçe arama, durum filtresi ve sıralama kaynak diziyi değiştirmez', () => {
  const { history, following } = libraryShelves(list, [1, 2, 3], [], []);
  for (const q of [' ISIK ', 'İpek', 'gIZEM', 'golge']) {
    assert.deepEqual(filterShelf(history, q, 'reading', 'default').map((x) => x.s.id), [1]);
  }
  assert.deepEqual(filterShelf(history, 'isik', 'done', 'default'), []);
  assert.deepEqual(filterShelf(following, '', 'all', 'title').map((x) => x.s.id), [2, 1, 3]);
  assert.deepEqual(filterShelf(following, '', 'all', 'published').map((x) => x.s.id), [1, 3, 2]);
  assert.deepEqual(following.map((x) => x.s.id), [1, 2, 3]);
  assert.equal(translate('Filtrele ve sırala', 'en'), 'Filter and sort');
});

test('İndirilenler ve açılanlar bölüm bazında kalır, sahneler seri ve bölümle eşleşir', () => {
  const marks = [
    { series: 1, chapter: 2, position: 0 },
    { series: 1, chapter: 2, position: 0.55 },
    { series: 2, chapter: 2, position: 0.1 },
    { series: 1, chapter: 999, position: 0.1 },
  ];
  const { downloads, unlocked, scenes } = libraryShelves(list, [], [1, 2, 2, 99], marks);
  assert.deepEqual(downloads.map((x) => x.b.id), [1, 2]);
  assert.deepEqual(unlocked.map((x) => x.b.id), [2, 4]);
  assert.deepEqual(scenes.map((x) => x.scene.position), [0, 0.55]);
  assert.equal(filterShelf(downloads, '', 'done', 'default')[0].b.id, 1);
});

test('Ana sayfa ve kitaplık, tamamlanan bölümleri atlayarak aynı yerden devam eder', () => {
  for (const s of [list[0], list[1], list[3], {
    ...list[0],
    bolumler: [
      { id: 1, no: 1, yayin: 1, guncelleme: 9, en_fazla: 1 },
      { id: 2, no: 2, yayin: 2, guncelleme: 6, en_fazla: 1 },
      { id: 3, no: 3, yayin: 3 },
    ],
  }]) {
    const target = libraryShelves([s], [], [], []).history[0].b;
    assert.equal(resume(s), target);
    if (s.bolumler.length === 3) assert.equal(target.no, s === list[0] ? 2 : 3);
  }
});
