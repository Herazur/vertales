import test from 'node:test';
import assert from 'node:assert/strict';
import { purchaseNotice } from '../src/billingMessage.ts';

test('Play 4 ürün uygunluğu hatasını bekleyen işlem gibi göstermez', () => {
  const msg = purchaseNotice({ responseCode: 4, code: 'purchase-error' }, true);
  assert.match(msg, /Play Store/);
  assert.doesNotMatch(msg, /bekleyen/);
  assert.equal(purchaseNotice({ code: 'item-unavailable' }, true), msg);
  assert.match(purchaseNotice({ code: 'item-unavailable' }, false, true), /App Store/);
  assert.doesNotMatch(purchaseNotice({ responseCode: 4 }, false), /Play Store/);
});
test('İptal sessizdir, bekleyen işlemde yeniden ödeme önerilmez', () => {
  assert.equal(purchaseNotice({ code: 'user-cancelled' }, false), null);
  assert.equal(purchaseNotice({ responseCode: 1 }, true), null);
  assert.match(purchaseNotice({ code: 'pending' }, true), /Yeniden ödeme yapmadan/);
  assert.match(purchaseNotice({ responseCode: 7 }, true), /zaten/);
  assert.doesNotMatch(purchaseNotice({ message: 'private-data' }, true), /private-data/);
});