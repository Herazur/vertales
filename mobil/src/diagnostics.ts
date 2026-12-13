import Storage from '@react-native-async-storage/async-storage';
import { options, metric } from './preferences';
type Handler = (error: Error, fatal?: boolean) => void;
type Utils = { getGlobalHandler: () => Handler; setGlobalHandler: (h: Handler) => void };
const key = 'vt.diagnostics.crash';
export function trackErrors() {
  const utils = (globalThis as { ErrorUtils?: Utils }).ErrorUtils;
  if (!utils) return;
  const old = utils.getGlobalHandler();
  const handle: Handler = (err, fatal) => {
    try {
      if (options().metrics) {
        if (fatal) void Storage.setItem(key, '1').catch(() => {});
        else metric('ekran_hatasi');
      }
    } finally {
      old(err, fatal);
    }
  };
  utils.setGlobalHandler(handle);
  return () => {
    if (utils.getGlobalHandler() === handle) utils.setGlobalHandler(old);
  };
}
export async function previousFailure() {
  try {
    if (await Storage.getItem(key)) {
      await Storage.removeItem(key);
      metric('kesinti');
    }
  } catch {}
}
