import { useSyncExternalStore } from 'react';
import Storage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { request } from './api';
const key = 'vt.options.v1';
const initial = {
  intro: false,
  lang: 'tr',
  wifi: false,
  automatic:false,
  limit:1024,
  continuous: true,
  awake: true,
  tone: 0,
  speed: 42,
  metrics: false,
  suggest: true,
  hour: 20,
};
let prefs = initial;
const listeners = new Set<() => void>();
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};
export const options = () => prefs;
export const usePrefs = () => useSyncExternalStore(subscribe, () => prefs);
export async function preferences() {
  try {
    const saved = await Storage.getItem(key);
    if (saved) prefs = { ...initial, ...JSON.parse(saved) };
    listeners.forEach((f) => f());
    metric('acilis');
  } catch {}
}
export function change(patch: Partial<typeof initial>) {
  prefs = { ...prefs, ...patch };
  listeners.forEach((f) => f());
  void Storage.setItem(key, JSON.stringify(prefs)).catch(() => {});
}
export function metric(
  olay:
    | 'acilis'
    | 'yavas_acilis'
    | 'yavas_bolum'
    | 'kesinti'
    | 'bolum'
    | 'indirme'
    | 'ekran_hatasi'
    | 'baglanti_hatasi',
) {
  if (prefs.metrics)
    void request('olcum', null, { olay, sistem: Platform.OS, surum: Constants.expoConfig?.version }).catch(
      () => {},
    );
}
