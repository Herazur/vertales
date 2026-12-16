import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import * as activity from '../src/activity.ts';
import * as model from '../src/model.ts';
import * as sync from '../src/sync.ts';
import * as recovery from '../src/recovery.ts';
import * as language from '../src/language.ts';

// Load a fresh copy per device. Only replace native modules, disk and HTTP at the boundary.
function compile(name) {
  const source = readFileSync(new URL('../src/' + name + '.ts', import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  });
  const run = new Function('exports', 'require', outputText);
  return (deps) => {
    const exports = {};
    run(exports, (key) => {
      if (!(key in deps)) throw Error('Missing dependency ' + key);
      return deps[key];
    });
    return exports;
  };
}
const loadStore = compile('store');
const loadDisk = compile('downloads');
const network = {
  NetworkStateType: { WIFI: 'wifi' },
  addNetworkStateListener: () => ({ remove() {} }),
};
const chapters = [1, 2, 3].map((id) => ({ id, no: id, izin: { acik: true } }));
const prefs = { options: () => ({ limit: 1, lang: 'tr' }), metric() {} };

async function phone({ move = true, download } = {}) {
  const cache = new Map(), calls = [], notices = [];
  const storage = {
    async getItem(key) { return cache.get(key) ?? null; },
    async setItem(key, value) { cache.set(key, value); },
    async removeItem(key) { cache.delete(key); },
  };
  const remote = { donem: { hafta: 60, ay: 240 }, times: [], ayar: {}, read: [], chapters: [], marks: [] };
  async function request(path, session, body) {
    calls.push(path);
    if (path === 'giris') return { id: 1, scope: '1-1', token: 'test' };
    if (path === 'durum') return {
      zaman: Date.now(), ozellik: { esitle: true }, hesap: session && { id: 1, takip: [] },
      katalog: [{ id: 1, bolumler: chapters }],
    };
    if (path === 'esitle') {
      if (body.donem) remote.donem = body.donem;
      remote.times = body.sure.gunler;
      return structuredClone(remote);
    }
    if (path.startsWith('sayfalar')) return { sayfalar: [] };
    if (path === 'gor' || path === 'cikis') return {};
    throw Error(path);
  }
  const app = loadStore({
    react: { useSyncExternalStore: (_, get) => get() },
    '@react-native-async-storage/async-storage': storage,
    'expo-secure-store': {
      getItemAsync: storage.getItem, setItemAsync: storage.setItem, deleteItemAsync: storage.removeItem,
    },
    'expo-network': network, 'expo-crypto': { randomUUID: () => crypto.randomUUID() },
    './alerts': { showAlert(title, message, choices) {
      notices.push(message);
      if (title.startsWith('Misafir')) choices[move ? 1 : 0].onPress();
    } },
    './api': { origin: 'test', request, checkedPages: (pages) => pages, ApiError: class extends Error {} },
    './language': language, './sync': sync, './activity': activity, './recovery': recovery, './model': model,
    './preferences': prefs, './notifications': { PermissionDenied: class extends Error {} },
    './avatar': { clearAvatar() {} }, '../assets/catalog.json': {},
    './downloads': {
      download, storageBytes: () => 0, saved: () => [], localPages() {}, remove() {}, checkConnection() {},
      StorageLimitError: class extends Error {},
    },
  });
  await app.start();
  return { app, remote, calls, notices, state: app.useReader };
}

test('Sayaç yeni bildirimleri okundu yapmaz, uzaktaki hedefi değiştirmez, dakikada bir eşitler', async () => {
  const { app, calls, remote, state } = await phone();
  await app.login({});
  app.updateJournal({ seen: Date.now() });
  await app.refresh();
  assert.ok(calls.includes('gor'));
  const start = calls.length;
  remote.donem.hafta = 120;
  for (let tick = 0; tick < 5; tick++) app.countReading(1, 10);
  assert.deepEqual(calls.slice(start), []);
  app.countReading(1, 10);
  await app.refresh();
  assert.deepEqual(calls.slice(start), ['durum', 'esitle']);
  assert.equal(state().journal.week, 120);
  assert.equal(remote.times[0].saniye, 60);
  assert.equal(state().out.unsentSeconds, 0);
});

for (const move of [true, false]) test('Yalnızca misafir süresi varsa aktarım onayı ' + move, async () => {
  const { app, state, notices } = await phone({ move });
  app.countReading(1, 180);
  await app.login({});
  assert.match(notices[0], /3 dk/);
  assert.equal(activity.report(state().journal).minutes, move ? 3 : 0);
  await app.logout();
  assert.equal(activity.report(state().journal).minutes, move ? 0 : 3);
});

for (const bulk of [true, false]) test('Sırada bekleyen indirmeler korunur · ' + (bulk ? 'toplu' : 'tek tek'), async () => {
  const started = [], first = Promise.withResolvers(), last = Promise.withResolvers();
  const { app, state } = await phone({ download: async (_, id, pages, signal) => {
    started.push(id);
    if (id === 1) {
      first.resolve();
      await new Promise((resolve) => signal.addEventListener('abort', resolve));
    }
    if (id === 3) last.resolve();
  } });
  const op = bulk ? app.downloadSeries({ bolumler: chapters }) : app.getDownload(chapters[0]);
  await first.promise;
  if (!bulk) {
    await app.getDownload(chapters[1]);
    await app.getDownload(chapters[2]);
  }
  assert.deepEqual(state().waiting, [2, 3]);
  await app.getDownload(chapters[0]);
  await op;
  await last.promise;
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(started, [1, 2, 3]);
  assert.deepEqual(state().downloads, [2, 3]);
});

test('Eşzamanlı dosyalar tek kotayı kullanır, taşan indirme temizlenir ve yeniden denenebilir', async () => {
  const files = new Map();
  let stored = 900000, finalized = false;
  class Directory {
    exists = false;
    get size() { return stored + [...files.values()].reduce((a, b) => a + b, 0); }
    create() { this.exists = true; }
    list() { return []; }
    delete() { files.clear(); }
    async move() { finalized = true; }
  }
  class File {
    constructor(_, name) { this.name = name; }
    get exists() { return files.has(this.name); }
    get size() { return files.get(this.name) || 0; }
    async write(text) { files.set(this.name, text.length); }
    delete() { files.delete(this.name); }
    async move(to) { files.set(to.name, this.size); this.delete(); this.name = to.name; }
    static async downloadFileAsync(_, to, { onProgress }) {
      files.set(to.name, 60000);
      onProgress({ bytesWritten: 60000, totalBytes: -1 });
    }
  }
  const disk = loadDisk({
    'expo-network': network, 'expo-file-system': { File, Directory, Paths: {} },
    './preferences': prefs, './api': { origin: 'test', media: (key) => key, headers: () => ({}) },
  });
  const start = () => disk.download(null, 1, [{}, {}, {}], new AbortController().signal, () => {});
  await assert.rejects(start(), disk.StorageLimitError);
  assert.equal(files.size, 0);
  assert.equal(finalized, false);
  stored = 0;
  await start();
  assert.equal(finalized, true);
  assert.equal(files.get('2.img'), 60000);
  assert.ok(disk.storageBytes(null) <= 1048576);
});
