import { digestStringAsync, CryptoDigestAlgorithm, getRandomBytesAsync } from 'expo-crypto';
import * as Browser from 'expo-web-browser';
import type { Page, Session } from './model';

export const origin = (process.env.EXPO_PUBLIC_API_URL || 'https://vertales.com').replace(/\/$/, '');
if (
  !/^https:\/\/[\w.-]+(:\d+)?$/.test(origin) &&
  !(__DEV__ && /^http:\/\/(127\.0\.0\.1|10\.0\.2\.2|localhost):\d+$/.test(origin))
) {
  throw Error('Vertales sunucu adresini kontrol et.');
}
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}
export function headers(session: Session | null): Record<string, string> {
  return session ? { Authorization: 'Bearer ' + session.token } : {};
}
export const media = (key: string) => origin + '/medya/' + key;
export async function request<T>(path: string, session: Session | null, body?: object): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(origin + '/api/mobil/v1/' + path, {
      method: body ? 'POST' : 'GET',
      credentials: 'omit',
      signal: controller.signal,
      headers: {
        ...headers(session),
        Accept: 'application/json',
        ...(body && { 'Content-Type': 'application/json' }),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.headers.get('content-type')?.includes('application/json'))
      throw new ApiError(
        'Mobil hesap hizmeti henüz kullanılamıyor. Ücretsiz bölümleri misafir olarak okuyabilirsin.',
        res.status,
      );
    const value = await res.json();
    if (!res.ok) throw new ApiError(value.hata || 'İşlem tamamlanamadı.', res.status);
    return value;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError('Vertales’e bağlanılamadı. İnternet bağlantını kontrol et.', 0);
  } finally {
    clearTimeout(timer);
  }
}
export async function browserLogin(register: boolean) {
  const bytes = await getRandomBytesAsync(32);
  const sir = Array.from(bytes, (n) => n.toString(16).padStart(2, '0')).join('');
  const kanit = await digestStringAsync(CryptoDigestAlgorithm.SHA256, sir);
  const path = register ? '/kayit' : '/giris';
  const result = await Browser.openAuthSessionAsync(
    origin + path + '?devam=' + encodeURIComponent('/mobil/bagla?kanit=' + kanit),
    'vertales://oturum',
  );
  if (result.type !== 'success') return null;
  const kod = /^vertales:\/\/oturum\?kod=([\w-]{43})$/.exec(result.url)?.[1];
  if (!kod) throw Error('Giriş bağlantısı geçersiz.');
  return request<Session>('kod', null, { kod, sir });
}
export function checkedPages(pages: Page[], id: number) {
  if (
    !Array.isArray(pages) ||
    !pages.length ||
    pages.length > 100 ||
    pages.some(
      (p) =>
        !new RegExp('^s/[0-9]+/b/' + id + '/[0-9]{3}-[a-zA-Z0-9_-]+[.](jpg|png|jpeg)$').test(p.anahtar) ||
        !(p.yukseklik > 0 && p.genislik > 0),
    )
  )
    throw Error('Bölüm dosyaları doğrulanamadı.');
  return pages;
}
