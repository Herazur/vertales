export function isNewer(local: string, remote?: string) {
  if (!remote || !/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(remote)) return false;
  const build = (s: string) => s.split('.').reduce((n, p) => n * 1000 + Number(p), 0);
  return build(remote) > build(local);
}
