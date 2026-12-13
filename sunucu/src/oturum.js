// Şifreler, oturumlar, deneme sınırı ve yönetim anahtarı.
import { GUN_MS } from "./yardimci.js";

const YINELEME = 100000; // Workers'ta PBKDF2 için izin verilen en yüksek değer
const kodla = new TextEncoder();
const b64 = baytlar => btoa(String.fromCharCode(...baytlar));
const b64Coz = metin => Uint8Array.from(atob(metin), c => c.charCodeAt(0));
const b64url = baytlar => b64(baytlar).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export const OTURUM_CEREZ = "vt_oturum";
export const OTURUM_SURE = 30 * GUN_MS;

async function pbkdf2(sifre, tuz, yineleme) {
  const anahtar = await crypto.subtle.importKey("raw", kodla.encode(sifre), "PBKDF2", false, ["deriveBits"]);
  const bitler = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: tuz, iterations: yineleme }, anahtar, 256);
  return new Uint8Array(bitler);
}

function esit(a, b) {
  if (a.length !== b.length) return false;
  if (crypto.subtle.timingSafeEqual) return crypto.subtle.timingSafeEqual(a, b);
  let fark = 0;
  for (let i = 0; i < a.length; i++) fark |= a[i] ^ b[i];
  return fark === 0;
}

export async function sifreOzeti(sifre) {
  const tuz = crypto.getRandomValues(new Uint8Array(16));
  return `pbkdf2$${YINELEME}$${b64(tuz)}$${b64(await pbkdf2(sifre, tuz, YINELEME))}`;
}

export async function sifreDogrula(sifre, kayit) {
  const [tur, yineleme, tuz, ozet] = String(kayit || "").split("$");
  if (tur !== "pbkdf2" || !tuz || !ozet) return false;
  return esit(await pbkdf2(sifre, b64Coz(tuz), Number(yineleme)), b64Coz(ozet));
}

export async function sha256Hex(metin) {
  const ozet = await crypto.subtle.digest("SHA-256", kodla.encode(metin));
  return [...new Uint8Array(ozet)].map(x => x.toString(16).padStart(2, "0")).join("");
}

export const rastgeleJeton = () => b64url(crypto.getRandomValues(new Uint8Array(32)));

export function rastgeleSifre() {
  const harfler = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const baytlar = crypto.getRandomValues(new Uint8Array(14));
  return [...baytlar].map(b => harfler[b % harfler.length]).join("");
}

// ---- Oturumlar ----
export async function oturumAc(env, kullaniciId, mobil = false) {
  const jeton = rastgeleJeton();
  const simdi = Date.now();
  await env.DB.prepare("INSERT INTO oturumlar (kimlik, kullanici_id, bitis, olusturma) VALUES (?, ?, ?, ?)")
    .bind(await sha256Hex(mobil ? "mobil:" + jeton : jeton), kullaniciId, simdi + OTURUM_SURE, simdi).run();
  await env.DB.prepare('INSERT INTO oturum_bilgi VALUES(?,?,?)').bind(await sha256Hex(mobil?'mobil:'+jeton:jeton),mobil?'Mobil':'Web',crypto.randomUUID()).run();
  return jeton;
}

export function mobilOturum(istek) {
  const eslesme = /^Bearer ([\w-]{43})$/.exec(istek.headers.get("authorization") || "");
  return eslesme ? "mobil:" + eslesme[1] : null;
}

export function webOturum(cerezler) {
  const jeton = cerezler[OTURUM_CEREZ];
  return jeton?.startsWith("mobil:") ? null : jeton;
}

export async function oturumKullanicisi(env, jeton) {
  if (!jeton || jeton.length > 100) return null;
  return env.DB.prepare(
    "SELECT k.id, k.olusturma AS hesapZamani, k.eposta, k.ad, k.rol, (SELECT MAX(gun) FROM giris_gunleri WHERE kullanici_id = k.id) AS son_damga FROM oturumlar o JOIN kullanicilar k ON k.id = o.kullanici_id WHERE o.kimlik = ? AND o.bitis > ?"
  ).bind(await sha256Hex(jeton), Date.now()).first();
}

export async function oturumKapat(env, jeton) {
  if (jeton) await env.DB.prepare("DELETE FROM oturumlar WHERE kimlik = ?").bind(await sha256Hex(jeton)).run();
}

export const oturumCerezi = (jeton, guvenli, sureMs = OTURUM_SURE) =>
  `${OTURUM_CEREZ}=${jeton}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(sureMs / 1000)}${guvenli ? "; Secure" : ""}`;

// ---- Kaba kuvvet sınırı: 15 dakikada en fazla 8 hatalı deneme ----
const DENEME_PENCERE = 15 * 60e3;
const DENEME_SINIR = 8;
export async function denemeAsildi(env, anahtar) {
  const satir = await env.DB.prepare("SELECT COUNT(*) AS n FROM giris_denemeleri WHERE anahtar = ? AND zaman > ?")
    .bind(anahtar, Date.now() - DENEME_PENCERE).first();
  return (satir?.n || 0) >= DENEME_SINIR;
}
export const denemeKaydet = (env, anahtar) =>
  env.DB.prepare("INSERT INTO giris_denemeleri (anahtar, zaman) VALUES (?, ?)").bind(anahtar, Date.now()).run();

// ---- Betikler için yönetim anahtarı (Authorization: Bearer ...) ----
export async function yonetimAnahtariGecerli(env, baslik) {
  const beklenen = env.YONETIM_ANAHTARI;
  const m = /^Bearer (\S+)$/.exec(baslik || "");
  if (!beklenen || beklenen.length < 24 || !m) return false;
  const [a, b] = await Promise.all([sha256Hex(m[1]), sha256Hex(beklenen)]);
  return esit(kodla.encode(a), kodla.encode(b));
}

// ---- Cloudflare Turnstile (gizli anahtar yoksa atlanır) ----
export async function turnstileDogrula(env, yanit, ip) {
  if (!env.TURNSTILE_SECRET) return true;
  const form = new FormData();
  form.append("secret", env.TURNSTILE_SECRET);
  form.append("response", yanit || "");
  if (ip) form.append("remoteip", ip);
  const sonuc = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
  const veri = await sonuc.json();
  return Boolean(veri.success);
}
