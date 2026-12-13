// Oturum kodunu yalnızca açık tarayıcı oturumu tüketir. Kod rota geçmişine girmez.
export function redirectSystemPath({ path, initial }: { path: string | null; initial: boolean }) {
  if (path?.startsWith('vertales://oturum')) return initial ? '/login' : null;
  if (path?.startsWith('vertales://seri/')) path = 'https://vertales.com/' + path.slice('vertales://'.length);
  if (path?.startsWith('https://') || path?.startsWith('/seri/')) {
    try {
      const url = new URL(path, 'https://vertales.com');
      const match = /^\/seri\/([a-z0-9-]+)(?:\/(\d{1,8}))?\/?$/.exec(url.pathname);
      if (url.origin !== 'https://vertales.com' || !match || url.username || url.password) return '/';
      return '/detail?slug=' + match[1] + (match[2] ? '&no=' + Number(match[2]) : '');
    } catch {
      return '/';
    }
  }
  return path;
}
