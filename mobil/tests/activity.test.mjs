import test from 'node:test';
import assert from 'node:assert/strict';
import { tick, fresh, report, remaining } from '../src/activity.ts';
test('TR pazartesi gece yarısı hafta değişir, günlük bölüm tekilleşir', () => {
  const time = Date.parse('2026-12-13T21:00:00Z');
  const j = tick(tick(tick(fresh, 1, 180, time - 1), 1, 300, time), 1, 300, time + 1);
  const r = report(j, time + 2);
  assert.equal(r.previous, 3);
  assert.equal(r.daily, 10);
  assert.equal(r.week, 10);
  assert.equal(r.month, 13);
  assert.equal(r.goals[2][1], false);
  assert.equal(remaining(time + 60000, time), '0 gün 0 sa 1 dk');
});
