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
  let next = 0,
    done = 0;
  const worker = async () => {
    while (next < pages.length && !signal.aborted) {
      const i = next++;
      const target = new File(dir, i + '.img');
      if (target.exists && target.size > 0) {
        onProgress(++done / pages.length);
        continue;
      }
      if (target.exists) target.delete();
      await checkConnection();
      const part = new File(dir, i + '.part');
      if (part.exists) part.delete();
      await File.downloadFileAsync(media(pages[i].anahtar), part, {
        headers: headers(session),
        signal,
      });
      if (!part.exists || !part.size || signal.aborted) throw Error('Dosya eksik.');
      await part.move(target);
      onProgress(++done / pages.length);
    }
  };
  {
    const results = await Promise.allSettled([worker(), worker(), worker()]);
    if (signal.aborted || results.some((r) => r.status === 'rejected') || done !== pages.length)
      throw Error('İndirme tamamlanamadı. Bağlantını ve boş alanı kontrol et.');
    await new File(dir, 'pages.json').write(JSON.stringify(pages));
    if (signal.aborted) throw Error('İndirme iptal edildi.');
    remove(account, id);
    await dir.move(folder(account, id));
  }
}
