// A failure while opening the store is not proof that a payment is pending.
export function purchaseNotice(error: unknown, android: boolean, english = false): string | null {
  const { code, responseCode } = (error ?? {}) as { code?: string; responseCode?: number };
  if (code === 'user-cancelled' || (android && responseCode === 1)) return null;
  if (code === 'item-unavailable' || code === 'sku-not-found' || (android && responseCode === 4)) {
    if (android)
      return english
        ? 'Google Play cannot offer this item to this account right now. Check the account and country selected in Play Store.'
        : 'Bu ürün şu anda bu hesapla satın alınamıyor. Play Store’da seçili Google hesabını ve ülkeyi kontrol et.';
    return english
      ? 'This item is currently unavailable in your App Store region.'
      : 'Bu ürün şu anda App Store bölgenizde satışa açık değil.';
  }
  if (code === 'pending' || code === 'deferred-payment' || code === 'purchase-in-progress')
    return english
      ? 'Your purchase is awaiting approval. Check pending purchases in your wallet. Do not pay again.'
      : 'Satın alma onay bekliyor. Yeniden ödeme yapmadan cüzdandaki bekleyen işlemleri kontrol et.';
  if (code === 'already-owned' || (android && responseCode === 7))
    return english
      ? 'You already own this item. Check pending purchases in your wallet before trying again.'
      : 'Bu ürünü zaten almışsın. Tekrar denemeden önce cüzdandaki bekleyen işlemleri kontrol et.';
  if (code === 'network-error' || code === 'service-disconnected' || code === 'billing-unavailable')
    return english
      ? 'Unable to connect to the store. Check your connection and sign in to the store.'
      : 'Mağazaya bağlanılamadı. İnternet bağlantını ve mağaza oturumunu kontrol et.';
  return english
    ? 'The purchase could not be confirmed. If you were charged, check your wallet before trying again.'
    : 'Satın alma doğrulanamadı. Ödeme yaptıysan tekrar denemeden önce cüzdanını kontrol et.';
}