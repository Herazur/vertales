import { test } from 'node:test';
import assert from 'node:assert/strict';
import { redirectSystemPath as route } from '../src/app/+native-intent.ts';
test('Yalnızca Vertales bağlantısı açılır ve giriş kodu rotaya yazılmaz', () => {
  assert.equal(route({ path: 'https://vertales.com/seri/ornek-1' }), '/detail?slug=ornek-1');
  assert.equal(route({ path: 'https://vertales.com/seri/abc-1/4?duyuru=3' }), '/detail?slug=abc-1&no=4');
  assert.equal(route({ path: 'vertales://seri/abc-1/4' }), '/detail?slug=abc-1&no=4');
  assert.equal(route({ path: 'https://vertales.com/seri/abc-1/4/yanlis' }), '/');
  assert.equal(route({ path: 'https://baska.com/seri/ornek-1' }), '/');
  assert.equal(route({ path: 'vertales://oturum?kod=test', initial: false }), null);
});
