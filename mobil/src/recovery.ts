import type { Pending } from './model';
export async function settleQueue<T>(items: T[], process: (item: T) => Promise<void>, live: () => boolean) {
  let ok = 0,
    failed = 0;
  for (const item of items) {
    if (!live()) break;
    try {
      await process(item);
      ok++;
    } catch {
      failed++;
    }
  }
  return { ok, failed, skipped: items.length - ok - failed };
}

export function combinePending(account: Pending, guest: Pending) {
  const result = { ...account };
  for (const [key, p] of Object.entries(guest)) {
    const before = result[+key];
    result[+key] = before
      ? { ...(before.zaman > p.zaman ? before : p), en_fazla: Math.max(before.en_fazla, p.en_fazla) }
      : p;
  }
  return result;
}
