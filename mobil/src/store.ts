import { showAlert } from './alerts';
import { transferMessage } from './language';
import { useSyncExternalStore } from 'react';
import * as SecureStore from 'expo-secure-store';
import Storage from '@react-native-async-storage/async-storage';
import { clearAvatar } from './avatar';
import { ApiError, browserLogin, checkedPages, origin, request } from './api';
import type { Identity, Chapter, Library, Page, Pending, Session, Series } from './model';
import { mergeProgress } from './model';
import * as disk from './downloads';
import { addNetworkStateListener, getNetworkStateAsync,NetworkStateType } from 'expo-network';
import { randomUUID } from 'expo-crypto';
import { enqueue,mergeMarks,remoteJournal,type Outbox,type Scene,type Remote } from './sync';
import { options, metric,change } from './preferences';
import { fresh, stamp, tick, transferTime, type Journal } from './activity';
import { combinePending } from './recovery';
import { PermissionDenied, pushToken } from './notifications';

const initial = require('../assets/catalog.json') as {
  katalog: Series[];
  sayfalar: Record<number, Page[]>;
};
const production = origin === 'https://vertales.com';
const key = 'vt.' + origin.replace(/[^a-zA-Z0-9]/g, '-');
const cacheKey = () => key + '.' + (session?.scope ?? 'guest');
const guest: Library = { katalog: production ? initial.katalog : [], hesap: null, zaman: 0 };
export type Mark = { series: number; chapter: number; panel: number; position: number };
type Local = { out:Outbox;cloud?:Remote;journal: Journal; marks: Mark[]; data: Library; pending: Pending; follows: number[] };
type State = Local & {
  ready: boolean;
  busy: boolean;
  network: 'loading' | 'ok' | 'offline' | 'preview';
  downloads: number[];
  waiting: number[];
  detailPending:boolean;
  transfer: { id: number; ratio: number } | null;
};
const empty: Local = { out:{device:'',minutes:{},queue:[]},cloud:undefined,journal: fresh, marks: [], data: guest, pending: {}, follows: [] };
let state: State = {
  ...empty,
  ready: false,
  busy: false,
  network: 'loading',
  downloads: [],waiting:[],detailPending:false,
  transfer: null,
};
let session: Session | null = null;
const listeners = new Set<() => void>();
function emit(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn());
}
export const useReader = () =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => state,
  );
export const currentSession = () => session;
const accountId = () => session?.id ?? 0;
export function showError(error: unknown) {
  if (error instanceof PermissionDenied) return;
  showAlert('Vertales', error instanceof Error ? error.message : 'İşlem tamamlanamadı. Tekrar dene.');
}
let writes = Promise.resolve();
function save(strict = false) {
  const { data, pending, follows, marks, journal,out,cloud } = state;
  const name = cacheKey();
  const value = JSON.stringify({ data, pending, follows, marks, journal,out,cloud });
  const next = writes.then(() => Storage.setItem(name, value));
  writes = next.catch(showError);
  return strict ? next : writes;
}
let activeDownload: { controller: AbortController; skip: boolean } | undefined;
let syncing: Promise<void> | undefined;
let generation = 0;
let clock = 0;
async function activate(auth: Session | null) {
  if (auth && !/^\d+-\d+$/.test(auth.scope)) throw Error('Oturum verileri geçersiz.');
  generation++;
  activeDownload?.controller.abort();
  syncing = undefined;
  session = auth;
  clock = 0;
  const text = await Storage.getItem(cacheKey());
  let local = empty;
  if (text) {
    try {
      local = { ...empty, ...JSON.parse(text) };
    } catch {
      /* Sunucudan tekrar yüklenir. */
    }
  }
  if(!local.out.device)local={...local,out:{device:randomUUID(),minutes:{},queue:auth?local.marks.map(x=>enqueue([],x,false,1)[0]):[]}};
  emit({ ...local, detailPending:false,waiting:[],downloads: disk.saved(session), transfer: null, ready: true, network: 'loading' });
}
export async function start() {
  try {
    const saved = await SecureStore.getItemAsync(key);
    await activate(saved ? JSON.parse(saved) : null);
    await refresh();
  } catch (e) {
    emit({ ready: true, network: 'offline' });
    showError(e);
  }
}
async function reset(expired: boolean) {
  activeDownload?.controller.abort();
  generation++;
  await SecureStore.deleteItemAsync(key);
  await writes;
  if (!expired) {
    await Storage.removeItem(cacheKey());
    if (session) clearAvatar(session);
    disk.remove(session);
  }
  await activate(null);
  if (expired)
    showAlert(
      'Oturumun sona erdi',
      'İndirdiklerini görmek ve okumalarını eşitlemek için aynı hesapla tekrar giriş yap.',
    );
}
async function sync() {
  const version = generation;
  const auth = session;
  // Çevrimdışı kayıtları önce en eskiden gönder. Bu sırada kaydırma
  // devam ederse yalnızca sunucunun aldığı eski nesneyi kuyruktan çıkar.
  const todo = Object.entries(state.pending).sort((a, b) => a[1].zaman - b[1].zaman);
  const sent: Pending = {};
  try {
    if (auth)
      for (const [id, p] of todo) {
        if (version !== generation) return;
        try {
          await request('ilerleme', auth, { bolum: +id, ...p });
        } catch (e) {
          if (!(e instanceof ApiError && [403, 404].includes(e.status))) throw e;
        }
        sent[+id] = p;
      }
    const transferred = new Set<number>();
    if (auth)
      for (const seri of state.follows) {
        if (version !== generation) return;
        try {
          await request('takip', auth, { seri, takip: true });
        } catch (e) {
          if (!(e instanceof ApiError && e.status === 404)) throw e;
        }
        transferred.add(seri);
      }
    const result = await request<Library>('durum', auth);
    if (version !== generation) return;
    if ((result.hesap?.id ?? 0) !== accountId()) throw Error('Oturum eşleşmedi.');
    clock = result.zaman - Date.now();
    const pending = { ...state.pending };
    for (const [id, p] of Object.entries(sent)) if (pending[+id] === p) delete pending[+id];
    emit({
      data: mergeProgress(result, pending),
      pending,
      follows: state.follows.filter((n) => !transferred.has(n)),
      network: 'ok',
    });
    if(auth&&result.ozellik?.esitle){
      try{await syncDetails(auth,version)}catch(e){
        if(e instanceof ApiError&&e.status===401)throw e;
        if(version===generation)emit({detailPending:true});
      }
    }
    if(auth&&version===generation&&options().automatic&&!state.transfer&&result.hesap&&disk.storageBytes(auth)<options().limit*1048576){
      const auto=result.katalog.filter(s=>result.hesap!.takip.includes(s.id)).flatMap(s=>s.bolumler.filter(b=>b.izin.acik&&b.yayin>result.zaman-7*86400000&&!state.downloads.includes(b.id))).slice(0,3);
      if(auto.length&&(await getNetworkStateAsync()).type===NetworkStateType.WIFI&&version===generation&&!state.transfer&&options().automatic){
        emit({waiting:auto.slice(1).map(b=>b.id)});
        void getDownload(auto[0],true);
      }
    }
    if(version!==generation)return;
    await save();
  } catch (e) {
    if (version !== generation) return;
    if (e instanceof ApiError && e.status === 401 && auth) {
      await reset(true);
      await refresh();
      return;
    }
    emit({
      network: e instanceof ApiError && [404, 405].includes(e.status) && production ? 'preview' : 'offline',
    });
  }
}
export function refresh() {
  if (syncing) return syncing;
  const version = generation;
  syncing = sync().finally(() => {
    if (generation === version) syncing = undefined;
  });
  return syncing;
}
export async function act(action: () => Promise<void>) {
  if (state.busy) return;
  emit({ busy: true });
  try {
    await action();
  } catch (e) {
    if (e instanceof ApiError && e.status === 401 && session) {
      await reset(true);
      await refresh();
    } else showError(e);
  } finally {
    emit({ busy: false });
  }
}
export async function login(
  input:
    { eposta: string; sifre: string; ad?: string; onay?: boolean } | boolean | (Identity & { onay: boolean }),
) {
  let auth: Session | null;
  if (typeof input === 'boolean') {
    auth = await browserLogin(input);
  } else {
    auth = await request<Session>(
      'tur' in input ? 'kimlik' : input.ad !== undefined ? 'kayit' : 'giris',
      null,
      input,
    );
  }
  if (!auth) return false;
  const fromGuest =
    !session && (state.marks.length || state.follows.length || Object.keys(state.pending).length ||
      Object.keys(state.journal.days).length)
      ? { local: state, name: cacheKey() }
      : null;
  await writes;
  await SecureStore.setItemAsync(key, JSON.stringify(auth));
  await activate(auth);
  await refresh();
  if (fromGuest && session === auth) {
    const { local, name } = fromGuest;
    const preview = transferTime(local.journal, state.journal, state.out.minutes, Date.now() + clock);
    const positions = Object.keys(local.pending).length;
    if (!preview.seconds && !positions && !local.marks.length && !local.follows.length) return true;
    const yes = await new Promise<boolean>((resolve) =>
      showAlert(
        'Misafir kitaplığını ekle?',
        transferMessage(options().lang, local.follows.length, positions, local.marks.length, preview.seconds),
        [
          { text: 'Ayrı tut', onPress: () => resolve(false) },
          { text: 'Taşı', onPress: () => resolve(true) },
        ],
        { cancelable: false },
      ),
    );
    if (yes && session === auth) {
      const time = transferTime(local.journal, state.journal, state.out.minutes, Date.now() + clock);
      const pending = combinePending(state.pending, local.pending);
      for(const mark of local.marks)pendingMark(mark,false);
      const follows = [...new Set([...state.follows, ...local.follows])];
      emit({
        pending,
        follows,
        journal: time.journal,
        out: {
          ...state.out,
          minutes: time.minutes,
          unsentSeconds: (state.out.unsentSeconds || 0) + time.seconds,
        },
        marks: [
          ...state.marks,
          ...local.marks.filter(
            (m) => !state.marks.some((a) => a.chapter === m.chapter && a.panel === m.panel),
          ),
        ],
        data: mergeProgress(state.data, pending),
      });
      await save(true);
      // Only discard the guest copy after the account data and its pending changes are durable.
      await Storage.setItem(name, JSON.stringify({ ...empty, journal: time.remaining }));
      await refresh();
    }
  }
  return session === auth;
}
export async function logout() {
  if (!session) return;
  await refresh();
  if (!session) return;
  if (Object.keys(state.pending).length || state.follows.length || state.out.queue.length ||
      state.out.goals || state.out.prefs || state.out.seen || state.out.unsentSeconds)
    throw Error('Okuma konumun henüz eşitlenmedi. İnternete bağlanıp tekrar dene.');
  try {
    await request('cikis', session, {});
  } catch (e) {
    if (!(e instanceof ApiError && e.status === 401)) throw e;
  }
  await reset(false);
  await refresh();
}
export async function deleteAccount(proof: string | Identity) {
  if (!session) throw Error('Önce giriş yap.');
  await request('hesap-sil', session, {
    ...(typeof proof === 'string' ? { sifre: proof } : proof),
    onay: true,
  });
  await reset(false);
  await refresh();
}
export async function mutation(path: string, body: object) {
  const auth = session;
  if (syncing) await syncing;
  if (!auth || auth !== session) throw Error('Önce giriş yap.');
  await request(path, auth, body);
  if (auth !== session) throw Error('Hesap değişti. Tekrar dene.');
  await refresh();
  if (state.network !== 'ok') throw Error('İşlem kaydedildi. Güncel verileri almak için ekranı aşağı çek.');
}
export async function follow(id: number) {
  const follows = state.data.hesap?.takip ?? state.follows;
  const add = !follows.includes(id);
  if (session) return mutation('takip', { seri: id, takip: add });
  emit({ follows: add ? [...follows, id] : follows.filter((n) => n !== id) });
  await save();
}
export const togglePush = async (enabled: boolean) =>
  mutation('bildirim', { token: enabled ? await pushToken(state.data.ozellik?.apns) : null });
export const unlock = async (b: Chapter, yontem: string) =>
  mutation('ac', { bolum: b.id, yontem, fiyat: b.izin.fiyat });
export function record(id: number, ratio: number) {
  const prev = state.pending[id];
  const change = {
    konum: ratio,
    en_fazla: Math.max(ratio, prev?.en_fazla || 0),
    zaman: Date.now() + clock,
  };
  const pending = { ...state.pending, [id]: change };
  emit({ pending, data: mergeProgress(state.data, { [id]: change }) });
  void save();
}
export async function pages(b: Chapter) {
  if (!b.izin.acik) throw Error('Bu bölüm kilitli.');
  const local = disk.localPages(session, b.id);
  if (local) return { pages: local, local: true };
  const fallback = production && !state.data.zaman && initial.sayfalar[b.id];
  const pages = fallback || (await request<{ sayfalar: Page[] }>('sayfalar?id=' + b.id, session)).sayfalar;
  return { pages: checkedPages(pages, b.id), local: false };
}
export function updateJournal(patch: Partial<Pick<Journal, 'week' | 'month' | 'seen'>>) {
  const out = { ...state.out };
  const journal = { ...state.journal, ...patch };
  if (patch.seen !== undefined) journal.seen = Date.now() + clock;
  if (session) {
    if (patch.week !== undefined || patch.month !== undefined)
      out.goals = { hafta: journal.week, ay: journal.month };
    if (patch.seen !== undefined) out.seen = journal.seen;
  }
  emit({ journal, out });
  void save();
  if (session) void refresh();
}

export function countReading(id: number, seconds: number) {
  const now = Date.now() + clock;
  const journal = tick(state.journal, id, seconds, now);
  if (!session) {
    emit({ journal });
  } else {
    const key = stamp(now), previous = state.out.unsentSeconds || 0;
    const minutes = { ...state.out.minutes, [key]: (state.out.minutes[key] || 0) + seconds };
    for (const d of Object.keys(minutes)) if (d < stamp(now - 31 * 86400000)) delete minutes[d];
    const unsentSeconds = previous + seconds;
    emit({ journal, out: { ...state.out, minutes, unsentSeconds } });
    // The reader also flushes on close/background. A tick never changes goals or read status.
    if (Math.floor(previous / 60) !== Math.floor(unsentSeconds / 60)) void refresh();
  }
  void save();
}
export function saveMark(mark: Mark) {
  const previous=state.marks.find(m=>m===mark)||state.marks.find(m=>m.chapter===mark.chapter&&Math.abs(m.position-mark.position)<.002);
  pendingMark(previous||mark,!!previous);
  emit({marks:previous?state.marks.filter(x=>x!==previous):[mark,...state.marks]});
  void save();if(session)void refresh();
}
export async function getDownload(b: Chapter, automatic = false): Promise<void> {
  if (state.transfer) {
    if (state.transfer.id === b.id) {
      if (activeDownload && !activeDownload.controller.signal.aborted) {
        activeDownload.skip = true;
        activeDownload.controller.abort();
      }
    } else {
      const queued = state.waiting.includes(b.id);
      emit({ waiting: queued ? state.waiting.filter((id) => id !== b.id) : [...state.waiting, b.id] });
      showAlert(queued ? 'Sıradan çıkarıldı' : 'İndirme sırasına eklendi');
    }
    return;
  }
  const abort = new AbortController();
  const current = { controller: abort, skip: false };
  activeDownload = current;
  const version = generation;
  let quotaReached = false;
  const id = b.id,
    auth = session;
  emit({ transfer: { id, ratio: 0 } });
  const listener = addNetworkStateListener((n) => {
    if ((options().wifi||automatic) && n.type !== NetworkStateType.WIFI && !abort.signal.aborted) {
      abort.abort();
      showAlert('İndirme duraklatıldı', 'Wi-Fi bağlantısı geri geldiğinde bölüme tekrar dokun.');
    }
  });
  try {
    if (automatic && (await getNetworkStateAsync()).type !== NetworkStateType.WIFI) {
      abort.abort();
      return;
    }
    if (disk.storageBytes(auth) >= options().limit * 1048576) throw new disk.StorageLimitError();
    await disk.checkConnection();
    const book = await pages(b);
    if (abort.signal.aborted || auth !== session) return;
    if (!book.local)
      await disk.download(auth, id, book.pages, abort.signal, (ratio) => {
        if (!abort.signal.aborted) emit({ transfer: { id, ratio } });
      });
    if (!abort.signal.aborted) metric('indirme');
    if (!abort.signal.aborted) emit({ downloads: [...new Set([...state.downloads, id])] });
  } catch (e) {
    quotaReached = e instanceof disk.StorageLimitError;
    if (!abort.signal.aborted) showError(e);
  } finally {
    listener.remove();
    if (activeDownload === current && version === generation && auth === session) {
      activeDownload = undefined;
      const proceed = !quotaReached && (!abort.signal.aborted || current.skip);
      const chapters = state.data.katalog.flatMap((series) => series.bolumler);
      const rest = proceed ? [...state.waiting] : [];
      let book: Chapter | undefined;
      while (rest.length && !book) {
        const next = rest.shift();
        book = chapters.find((item) => item.id === next && item.izin.acik && !state.downloads.includes(item.id));
      }
      emit({ transfer: null, waiting: rest });
      if (book) await getDownload(book, automatic);
    }
  }
}
export async function clearHistory(seri = 0) {
  if (syncing) await syncing;
  if (session) {
    await request('gecmis-sil', session, { seri });
  }
  const pending = { ...state.pending };
  const katalog = state.data.katalog.map((s) =>
    seri && seri !== s.id
      ? s
      : {
          ...s,
          bolumler: s.bolumler.map((b) => {
            delete pending[b.id];
            return { ...b, konum: undefined, en_fazla: undefined, guncelleme: undefined };
          }),
        },
  );
  emit({ data: { ...state.data, katalog }, pending });
  await save();
}
export function removeAll() {
  if (state.transfer) return;
  disk.remove(session);
  emit({ downloads: [] });
}
export async function downloadSeries(s: Series) {
  if (state.transfer) return;
  const [first, ...rest] = s.bolumler.filter((b) => b.izin.acik && !state.downloads.includes(b.id));
  if (!first) return;
  emit({ waiting: rest.map((chapter) => chapter.id) });
  await getDownload(first);
}
export function deleteDownload(id: number) {
  disk.remove(session, id);
  emit({ downloads: state.downloads.filter((n) => n !== id) });
}

function pendingMark(s: Scene, remove:boolean){
 if(session)emit({out:{...state.out,queue:enqueue(state.out.queue,s,remove,Date.now()+clock)}});
}
export function changeReader(patch:Partial<Pick<ReturnType<typeof options>,'continuous'|'tone'|'speed'>>){
 change(patch);
 if(!session)return;
 const p=options();
 emit({out:{...state.out,prefs:{hiz:p.speed,sonraki:p.continuous,ton:p.tone}}});
 void save();void refresh();
}
async function syncDetails(auth:Session,version:number){
 const sent=state.out;
 const from=stamp(Date.now()+clock-29*86400000);
 const gunler=Object.entries(sent.minutes).filter(([d])=>d>=from&&d<=stamp(Date.now()+clock)).map(([gun,saniye])=>({gun,saniye:Math.min(86400,Math.floor(saniye))})).slice(-30);
 const isaret=sent.queue.slice(0,24);
 if(sent.seen)await request('gor',auth,{bolum:0,once:sent.seen,arsiv:true});
 if(version!==generation)return;
 const r=await request<Remote>('esitle',auth,{isaret,sure:{cihaz:sent.device,gunler},tercih:sent.prefs,donem:sent.goals});
 if(version!==generation||session!==auth)return;
 const o=state.out,queue=o.queue.filter(x=>!isaret.includes(x));
 const out = {
   ...o, queue,
   unsentSeconds: Math.max(0, (o.unsentSeconds || 0) - (sent.unsentSeconds || 0)),
   goals: o.goals === sent.goals ? undefined : o.goals,
   prefs: o.prefs === sent.prefs ? undefined : o.prefs,
   seen: o.seen === sent.seen ? undefined : o.seen,
 };
 const extra:Record<string,number>={};
 for(const [k,n] of Object.entries(o.minutes))extra[k]=n-(sent.minutes[k]||0);
 if(!out.prefs&&r.ayar.hiz)change({speed:r.ayar.hiz,continuous:!!r.ayar.sonraki,tone:r.ayar.ton||0});
 emit({out,detailPending:false,marks:mergeMarks(r,queue,state.marks),journal:remoteJournal(r,state.journal,extra,out.goals),cloud:r});
 if(queue.length || out.seen || out.goals || out.prefs)setTimeout(()=>{if(version===generation)void refresh()},1000);
}
