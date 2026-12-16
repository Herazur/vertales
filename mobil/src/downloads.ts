import { getNetworkStateAsync, NetworkStateType } from 'expo-network';
import { options } from './preferences';
import { Directory, File, Paths } from 'expo-file-system';
import { checkedPages, headers, media, origin } from './api';
import type { Page, Session } from './model';

const root = (account: Session | null) =>
  new Directory(
    Paths.document,
    'okuma-' + origin.replace(/[^a-zA-Z0-9]/g, '-') + '-' + (account?.scope ?? 'guest'),
  );
const folder = (account: Session | null, id: number) => new Directory(root(account), String(id));
export const fileFor = (account: Session | null, id: number, index: number) =>
  new File(folder(account, id), index + '.img');
export function localPages(account: Session | null, id: number): Page[] | undefined {
  try {
    const dir = folder(account, id);
    const manifest = new File(dir, 'pages.json');
    if (!manifest.exists) return;
    const pages = checkedPages(JSON.parse(manifest.textSync()), id);
    if (pages.every((_, i) => fileFor(account, id, i).size > 0)) return pages;
  } catch {
    /* Hasarlı indirme yeniden alınabilir. */
  }
}
export function saved(account: Session | null) {
  const dir = root(account);
  if (!dir.exists) return [];
  const ids: number[] = [];
  for (const file of dir.list()) {
    if (file instanceof Directory && /^\d+$/.test(file.name) && localPages(account, +file.name))
      ids.push(+file.name);
  }
  return ids;
}
export function storageBytes(account: Session | null) {
  return root(account).size ?? 0;
}
export function remove(account: Session | null, id?: number) {
  const dir = id === undefined ? root(account) : folder(account, id);
  if (dir.exists) dir.delete();
}
export async function checkConnection() {
  if (options().wifi && (await getNetworkStateAsync()).type !== NetworkStateType.WIFI)
    throw Error('İndirmek için Wi-Fi bağlantısı gerekli.');
}
export class StorageLimitError extends Error {
  constructor() {
    super('İndirme sınırına ulaştın. Ayarlardan yer aç veya sınırı artır.');
  }
}
export async function download(
  session: Session | null,
  id: number,
  pages: Page[],
  signal: AbortSignal,
  onProgress: (done: number) => void,
) {
  // Yarım indirmeler kitaplıkta görünmez. Son dosyadan sonra klasörü taşı.
  const account = session;
  const dir = new Directory(root(account), 'tmp-' + id);
  const plan = new File(dir, 'plan.json');
  const signature = JSON.stringify(pages);
  if (dir.exists && (!plan.exists || plan.textSync() !== signature)) dir.delete();
  if (!dir.exists) {
    dir.create({ intermediates: true });
    await plan.write(signature);
  }
  // Count existing partials once, then share a single byte budget across the three workers.
  for (const file of dir.list()) {
    if (file instanceof File && file.name.endsWith('.part')) file.delete();
  }
  const initial = storageBytes(account);
  const controller = new AbortController();
  const stop = () => controller.abort();
  const limit = () => options().limit * 1048576;
  const sizes = new Map<number, number>();
  let used = initial, next = 0, done = 0, full = false;
  const reserve = (i: number, size: number) => {
    used += size - (sizes.get(i) || 0);
    sizes.set(i, size);
    if (used > limit()) {
      full = true;
      stop();
    }
  };
  const worker = async () => {
    while (next < pages.length && !controller.signal.aborted) {
      const i = next++;
      const target = new File(dir, i + '.img');
      if (target.exists && target.size > 0) {
        onProgress(++done / pages.length);
        continue;
      }
      if (target.exists) target.delete();
      await checkConnection();
      const part = new File(dir, i + '.part');
      try {
        await File.downloadFileAsync(media(pages[i].anahtar), part, {
          headers: headers(session),
          signal: controller.signal,
          onProgress: ({ bytesWritten, totalBytes }) => reserve(i, Math.max(bytesWritten, totalBytes)),
        });
        if (!part.exists || !part.size) throw Error('Dosya eksik.');
        reserve(i, part.size);
        if (controller.signal.aborted) return;
        await part.move(target);
      } finally {
        // move() changes the File object's path. Only remove the temporary path.
        const leftover = new File(dir, i + '.part');
        if (leftover.exists) leftover.delete();
      }
      onProgress(++done / pages.length);
    }
  };
  signal.addEventListener('abort', stop);
  try {
    if (signal.aborted) stop();
    if (initial > limit()) full = true;
    const results = full ? [] : await Promise.allSettled([worker(), worker(), worker()]);
    if (full) throw new StorageLimitError();
    if (signal.aborted || results.some((r) => r.status === 'rejected') || done !== pages.length)
      throw Error('İndirme tamamlanamadı. Bağlantını ve boş alanı kontrol et.');
    await new File(dir, 'pages.json').write(signature);
    if (storageBytes(account) > limit()) throw new StorageLimitError();
    if (signal.aborted) throw Error('İndirme iptal edildi.');
    remove(account, id);
    await dir.move(folder(account, id));
  } catch (err) {
    if (err instanceof StorageLimitError && dir.exists) dir.delete();
    throw err;
  } finally {
    signal.removeEventListener('abort', stop);
  }
}
