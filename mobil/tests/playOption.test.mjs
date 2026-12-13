import test from 'node:test';
import assert from 'node:assert/strict';
import { coinOption, playRequest } from '../src/playOption.ts';

const offer = { displayPrice: '₺49,99', currency: 'TRY', purchaseOptionIdAndroid: 'standart', offerTokenAndroid: 'new' };
const product = (discountOffers) => ({
  id: 'com.vertales.app.j30', platform: 'android', type: 'in-app', productStatusAndroid: 'ok',
  displayPrice: '₺49,99', currency: 'TRY', discountOffers,
});
test('Play uses the refreshed regular option for the selected SKU, never a different offer', () => {
  const shown = product([{ ...offer, offerTokenAndroid: 'old' }]);
  const fresh = product([{ ...offer, id: 'campaign', offerTokenAndroid: 'discount' }, offer]);
  for (const suffix of [30,100,300,600]) {
    const id = 'com.vertales.app.j' + suffix;
    assert.deepEqual(playRequest({...shown,id}, [{...fresh,id}], 'uuid'), {
      skus: [id], offerToken: 'new', obfuscatedAccountId: 'uuid',
    });
  }
  assert.equal(playRequest(shown, [{ ...fresh, id: 'other' }], 'uuid'), null);
  assert.equal(playRequest(shown, [fresh], ''), null);
});
test('Play rejects price changes, unavailable products and ambiguous offers before checkout', () => {
  const shown = product([offer]);
  for (const invalid of [
    product([{ ...offer, displayPrice: '₺99,99' }]), product([{ ...offer, currency: 'USD' }]),
    product([offer, offer]), product([{ ...offer, purchaseOptionIdAndroid: 'other' }]),
    product([{ ...offer, offerTokenAndroid: '' }]), product([{ ...offer, rentalDetailsAndroid: {} }]),
    product([{ ...offer, preorderDetailsAndroid: {} }]), product([]),
    { ...shown, productStatusAndroid: 'no-offers-available' }, { ...shown, productStatusAndroid: 'not-found' },
  ]) assert.equal(playRequest(shown, [invalid], 'uuid'), null);
});
test('Legacy-compatible Play and Apple purchases retain the store price', () => {
  const legacy = product(null);
  assert.equal(playRequest(legacy,[legacy],'uuid').offerToken, undefined);
  assert.equal(coinOption({ ...legacy, platform: 'ios' }).price, '₺49,99');
});