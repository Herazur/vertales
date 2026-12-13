import test from 'node:test';
import assert from 'node:assert/strict';
import { settleQueue, combinePending } from '../src/recovery.ts';
test('tek makbuz hata verdiğinde sonraki denenir, hesap değişince durur', async () => {
  const tried = [];
  const report = await settleQueue(
    [1, 2, 3],
    async (i) => {
      tried.push(i);
      if (i === 1) throw Error();
    },
    () => tried.length < 2,
  );
  assert.deepEqual(tried, [1, 2]);
  assert.deepEqual(report, { ok: 1, failed: 1, skipped: 1 });
});
test('misafir konumu yeni okumanın üstüne yazılmaz', () => {
  const a = { konum: 0.1, en_fazla: 0.4, zaman: 2 },
    b = { konum: 0.5, en_fazla: 0.8, zaman: 1 };
  assert.deepEqual(combinePending({ 1: a }, { 1: b, 2: b }), { 1: { ...a, en_fazla: 0.8 }, 2: b });
});
