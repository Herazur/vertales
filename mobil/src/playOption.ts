import type { Product } from 'expo-iap';

// Only the regular, one-off "standart" purchase option sells Vertales coins.
// Older Play versions can return the legacy-compatible price without an offer list.
export function coinOption(product: Product) {
  if (product.type !== 'in-app' || !product.displayPrice) return null;
  if (product.platform !== 'android') return { price: product.displayPrice, offerToken: undefined };
  if (product.productStatusAndroid && product.productStatusAndroid !== 'ok') return null;
  const options = product.discountOffers;
  if (!options?.length) return { price: product.displayPrice, offerToken: undefined };
  const regular = options.filter(
    (o) =>
      !o.id && !o.rentalDetailsAndroid && !o.preorderDetailsAndroid &&
      (o.purchaseOptionIdAndroid === 'standart' || (!o.purchaseOptionIdAndroid && options.length === 1)),
  );
  if (regular.length !== 1) return null;
  const [o] = regular;
  if (!o.displayPrice || !o.offerTokenAndroid || o.currency !== product.currency) return null;
  return { price: o.displayPrice, offerToken: o.offerTokenAndroid };
}

export function playRequest(shown: Product, latest: Product[], account: string) {
  const fresh = latest.find((p) => p.id === shown.id && p.platform === 'android');
  const was = coinOption(shown);
  const now = fresh && coinOption(fresh);
  if (!was || !fresh || !now || shown.platform !== 'android' || !account ||
      was.price !== now.price || shown.currency !== fresh.currency ||
      (was.offerToken && !now.offerToken)) return null;
  return { skus: [shown.id], obfuscatedAccountId: account, offerToken: now.offerToken };
}