import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isNewer } from '../src/version.ts';
import { translate } from '../src/language.ts';
test('Sürüm kıyaslaması sayısaldır, geçersiz sürümler yoksayılır', () => {
  assert.equal(isNewer('1.9.2', '1.10.0'), true);
  assert.equal(isNewer('1.4.0', '1.0.1'), false);
  assert.equal(isNewer('1.4.0', '?'), false);
});
test('Dil seçimi, bölüm numarası ve varsayılan metin', () => {
  assert.equal(translate('Kitaplığım', 'en'), 'My library');
  assert.equal(translate('Bölüm 3', 'en'), 'Chapter 3');
  assert.equal(translate('Giriş yap', 'tr'), 'Giriş yap');
});
