// Biçimlendirme ve küçük yardımcılar. Türkiye 2016'dan beri sabit UTC+3.
export const GUN_MS = 864e5;
export const TR_FARK = 3 * 36e5;
export const GUNLER = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
export const GUN_KISA = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];
export const TURLER = ["Fantastik", "Romantik", "Komedi", "Aksiyon", "Dram", "Gizem", "Gerilim", "Doğaüstü", "Tarihî", "Okul", "Gündelik", "Yemek", "Bilim kurgu", "Korku", "Spor"];
export const TUR_RENK = {
  Fantastik: "#8b5cff", Romantik: "#ff5c8a", Komedi: "#ffb547", Aksiyon: "#ff6b3d", Dram: "#58b4ff", Gizem: "#2fd8a0",
  Gerilim: "#e0455f", Doğaüstü: "#b18cff", Tarihî: "#d9a066", Okul: "#6fd3ff", Gündelik: "#9ad26b", Yemek: "#ff9e6b",
  "Bilim kurgu": "#4fd1c5", Korku: "#a33b52", Spor: "#3fb27f"
};

const kisaSayi = new Intl.NumberFormat("tr-TR", { notation: "compact", maximumFractionDigits: 1 });
export const sayi = n => kisaSayi.format(n || 0);

const AYLAR = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];
const AYLAR_UZUN = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const trTarih = t => new Date(t + TR_FARK);
export const trGun = t => trTarih(t).getUTCDay();
export const trGunAnahtari = t => trTarih(t).toISOString().slice(0, 10);
export const tarihKisa = t => { const d = trTarih(t); return `${d.getUTCDate()} ${AYLAR[d.getUTCMonth()]}`; };
export const tarihUzun = t => { const d = trTarih(t); return `${d.getUTCDate()} ${AYLAR_UZUN[d.getUTCMonth()]} ${GUNLER[d.getUTCDay()]}`; };
export const saat = t => trTarih(t).toISOString().slice(11, 16);
// <input type="datetime-local"> ile Türkiye saati arasında dönüşüm
export const girdiTarihi = t => (t ? trTarih(t).toISOString().slice(0, 16) : "");
export function girdidenZaman(deger) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(deger || "")) return null;
  const t = Date.parse(`${deger}:00Z`) - TR_FARK;
  return Number.isFinite(t) ? t : null;
}

export function kalan(ms) {
  const dk = Math.max(1, Math.ceil(ms / 6e4));
  if (dk < 60) return `${dk} dk`;
  const sa = Math.floor(dk / 60);
  if (sa < 24) return dk % 60 ? `${sa} sa ${dk % 60} dk` : `${sa} sa`;
  return sa % 24 ? `${Math.floor(sa / 24)} gün ${sa % 24} sa` : `${Math.floor(sa / 24)} gün`;
}

export function onceSure(t, simdi = Date.now()) {
  const s = Math.max(0, Math.floor((simdi - t) / 1000));
  if (s < 60) return "az önce";
  if (s < 3600) return `${Math.floor(s / 60)} dk önce`;
  if (s < 86400) return `${Math.floor(s / 3600)} sa önce`;
  if (s < 30 * 86400) return `${Math.floor(s / 86400)} gün önce`;
  return tarihKisa(t);
}

const HARF = { ç: "c", ğ: "g", ı: "i", i: "i", ö: "o", ş: "s", ü: "u", â: "a", î: "i", û: "u" };
export function slugla(metin) {
  return String(metin)
    .toLocaleLowerCase("tr")
    .replace(/[çğıiöşüâîû]/g, h => HARF[h])
    .normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export const turleriAyir = metin => { try { const d = JSON.parse(metin || "[]"); return Array.isArray(d) ? d : []; } catch { return []; } };
export const aramaMetni = v => String(v ?? "").toLocaleLowerCase("tr").replaceAll("ı", "i").normalize("NFD").replace(/\p{M}/gu, "");
export const kucukHarf = v => String(v ?? "").toLocaleLowerCase("tr");
export const tamSayi = (v, varsayilan = 0) => { const n = Number.parseInt(v, 10); return Number.isFinite(n) ? n : varsayilan; };
export const hexRenk = v => (/^#[0-9a-f]{6}$/i.test(v || "") ? v : "#8b5cff");
export const guvenliUrl = v => (/^https:\/\/[^\s"'<>]+$/i.test(v || "") ? v : "");
