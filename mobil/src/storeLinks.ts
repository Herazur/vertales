export const listing = {
  ios: 'https://apps.apple.com/app/id6846531178',
  android: 'https://play.google.com/store/apps/details?id=com.vertales.app',
};

export const subscriptions = {
  ios: 'https://apps.apple.com/account/subscriptions',
  android: 'https://play.google.com/store/account/subscriptions?sku=com.vertales.app.premium.monthly&package=com.vertales.app',
};

// Linking.openURL can succeed even when the listing itself returns a 404.
// A store may block HEAD requests, so only a definitive missing page suppresses the link.
export async function listingAvailable(platform: keyof typeof listing, request = fetch) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const response = await request(listing[platform], {
      method: 'HEAD', credentials: 'omit', signal: controller.signal,
    });
    return response.status !== 404 && response.status !== 410;
  } catch {
    return true;
  } finally {
    clearTimeout(timeout);
  }
}
