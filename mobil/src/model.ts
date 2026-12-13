export type Page = { anahtar: string; genislik: number; yukseklik: number };
export type Progress = { konum: number; en_fazla: number; zaman: number };
export type Chapter = {
  id: number;
  no: number;
  ad: string;
  kucuk?: string;
  yayin: number;
  izin: { acik: boolean; tur: string; fiyat?: number; zaman?: number };
  konum?: number;
  en_fazla?: number;
  guncelleme?: number;
  acildi?: boolean;
};
export type Series = {
  id: number;
  slug: string;
  sonraki?: number;
  puan?: { ortalama: number; adet: number; benim: number | null };
  ad: string;
  yazar: string;
  turler: string[];
  ozet: string;
  aciklama?: string;
  yas: string;
  gun: number | null;
  kapak: string;
  afis?: string;
  one_cikan?: number;
  okunma?: number;
  bolumler: Chapter[];
};
export type Identity = { tur: 'google'; serverAuthCode: string } | { tur: 'apple'; kod: string; nonce: string };
export type Market = {
  premium?: { urun: string; bitis: number; hak: boolean };
  ilk?: number;
  kod: string;
  sistemler: string[];
  paketler: { urun: string; jeton: number }[];
};
export type Account = {
  webHak?: {bitis:number;hak:number}|null;
  profil?: { rumuz: string; liste: number[] };
  kod?: string;
  davet?: number;
  bekleyen?: number;
  saglayici?: { apple: number; google: number; sifre: number };
  magaza?: Market | null;
  id: number;
  ad: string;
  jeton: number;
  takip: number[];
  seri: number;
  rekor: number;
  bugun: boolean;
  bolum: number;
  damga: number;
  hedef: number;
  bildirim: boolean;
  hareket: { miktar: number; neden: string; olusturma: number }[];
};
export type Library = {
  katalog: Series[];
  hesap: Account | null;
  zaman: number;
  servis?: { bakim: boolean; android?: string; ios?: string };
  ozellik?: {
    esitle?: boolean;
    sosyal?: boolean;
    indirim?: number;
    promo?: boolean;
    eposta?: boolean;
    apns?: boolean;
    apple: boolean;
    google?: string;
    kayit: boolean;
    yorum: boolean;
  };
};
export type Book = { s: Series; b: Chapter };
export type Session = { id: number; token: string; scope: string };
export type Pending = Record<number, Progress>;

export const normalize = (value: string) =>
  value
    .toLocaleLowerCase('tr-TR')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replaceAll('ı', 'i')
    .trim();
export const complete = (b: Chapter) => (b.en_fazla ?? 0) >= 0.95;
export const finished = (list: Series[]) => list.flatMap((s) => s.bolumler).filter(complete).length;
export const latest = (s: Series) =>
  s.bolumler.filter((b) => b.guncelleme).sort((a, b) => b.guncelleme! - a.guncelleme!)[0];
export const resume = (s: Series) => {
  const last = latest(s);
  if (!last) return s.bolumler[0];
  return complete(last) ? (s.bolumler.find((b) => b.no > last.no) ?? last) : last;
};
export function mergeProgress(data: Library, pending: Pending): Library {
  return {
    ...data,
    katalog: data.katalog.map((s) => ({
      ...s,
      bolumler: s.bolumler.map((b) => {
        const p = pending[b.id];
        if (!p) return b;
        return {
          ...b,
          en_fazla: Math.max(p.en_fazla, b.en_fazla || 0),
          ...(p.zaman >= (b.guncelleme || 0) ? { konum: p.konum, guncelleme: p.zaman } : {}),
        };
      }),
    })),
  };
}

export function layout(pages: Page[], width: number) {
  let offset = 0;
  const rows = pages.map((page, index) => {
    const length = Math.round((width * page.yukseklik) / page.genislik);
    const item = { length, index, offset };
    offset += length;
    return item;
  });
  return { rows, total: offset };
}
export const progressAt = (offset: number, total: number, height: number) =>
  Math.max(0, Math.min(1, offset / Math.max(1, total - height)));
export function recommend(list: Series[], follows: number[]) {
  const liked = list.filter((s) => follows.includes(s.id) || !!latest(s));
  const genres = liked.flatMap((s) => {
    const weight = 1 + Number(follows.includes(s.id)) + Math.min(3, s.bolumler.filter(complete).length);
    return Array.from({ length: weight }, () => s.turler).flat();
  });
  const score = (s: Series) => genres.filter((g) => s.turler.includes(g)).length;
  return list
    .filter((s) => !liked.includes(s) && score(s) > 0)
    .sort((a, b) => score(b) - score(a))
    .slice(0, 3);
}
export function stamps(count: number, target: number) {
  return count && count % target === 0 ? target : count % target;
}
