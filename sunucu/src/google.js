import { rastgeleJeton, sha256Hex } from "./oturum.js";

const DONUS_YOLU = "/giris/google/donus";
const ISLEM_SURE = 10 * 60e3;
const JETON = /^[a-zA-Z0-9_-]{43}$/;
const kodla = new TextEncoder();

export const googleAcik = c => Boolean((c.guvenli || c.gelistirme) && c.env.GOOGLE_CLIENT_ID && c.env.GOOGLE_CLIENT_SECRET);
const donusAdresi = c => c.url.origin + DONUS_YOLU;
const cerezAdi = c => c.guvenli ? "__Host-vt_google" : "vt_google";

function islemCerezi(c, jeton, sure = ISLEM_SURE) {
  c.ekBasliklar.push(["set-cookie", `${cerezAdi(c)}=${jeton}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${sure / 1000}${c.guvenli ? "; Secure" : ""}`]);
}

export async function googleIslemBaslat(c, asama, veri) {
  const db = c.env.DB;
  const simdi = Date.now();
  const jeton = rastgeleJeton();
  await db.batch([
    db.prepare("DELETE FROM google_islemleri WHERE bitis <= ?").bind(simdi),
    db.prepare("INSERT INTO google_islemleri (kimlik, asama, veri, bitis) VALUES (?, ?, ?, ?)")
      .bind(await sha256Hex(jeton), asama, JSON.stringify(veri), simdi + ISLEM_SURE)
  ]);
  islemCerezi(c, jeton);
  return jeton;
}

export async function googleIslemOku(c, kayit, tuket, state) {
  const jeton = c.cerezler[cerezAdi(c)];
  if (!JETON.test(jeton || "") || (state !== undefined && state !== jeton)) return null;
  const asama = kayit ? "asama = 'kayit'" : "asama IN ('giris', 'bagla')";
  const kosul = `kimlik = ? AND bitis > ? AND ${asama}`;
  const sql = tuket
    ? `DELETE FROM google_islemleri WHERE ${kosul} RETURNING asama, veri`
    : `SELECT asama, veri FROM google_islemleri WHERE ${kosul}`;
  const islem = await c.env.DB.prepare(sql).bind(await sha256Hex(jeton), Date.now()).first();
  return islem && { asama: islem.asama, ...JSON.parse(islem.veri) };
}

export const googleIslemBitir = c => islemCerezi(c, "", 0);

export async function googleYetkiAdresi(c, state, dogrulayici, nonce) {
  const baytlar = new Uint8Array(await crypto.subtle.digest("SHA-256", kodla.encode(dogrulayici)));
  const challenge = btoa(String.fromCharCode(...baytlar)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: c.env.GOOGLE_CLIENT_ID, redirect_uri: donusAdresi(c), response_type: "code",
    scope: "openid email", prompt: "select_account", state, nonce,
    code_challenge: challenge, code_challenge_method: "S256"
  });
  return url.href;
}

export async function googleKimligi(c, code, { dogrulayici, nonce }) {
  if (!code || code.length > 2048) return null;
  const hata = (neden, durum) => {
    console.warn(JSON.stringify({ olay: "google_kimlik_dogrulama", neden, durum }));
    return null;
  };
  try {
    const yanit = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST", redirect: "manual", signal: AbortSignal.timeout(8000),
      body: new URLSearchParams({
        code, client_id: c.env.GOOGLE_CLIENT_ID, client_secret: c.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: donusAdresi(c), grant_type: "authorization_code", code_verifier: dogrulayici
      })
    });
    if (!yanit.ok) {
      const { error } = await yanit.json().catch(() => ({}));
      const neden = ["invalid_grant", "invalid_client", "invalid_request", "redirect_uri_mismatch"].includes(error) ? error : "kod_takasi";
      return hata(neden, yanit.status);
    }
    // Kimlik jetonu yalnızca Google'ın sabit HTTPS uç noktasından, kod takasıyla alınır.
    const { id_token: jeton } = await yanit.json();
    const parcalar = typeof jeton === "string" ? jeton.split(".") : [];
    if (parcalar.length !== 3) return hata("jeton_yok");
    const baytlar = Uint8Array.from(atob(parcalar[1].replace(/-/g, "+").replace(/_/g, "/")), x => x.charCodeAt(0));
    const k = JSON.parse(new TextDecoder().decode(baytlar));
    if (!["https://accounts.google.com", "accounts.google.com"].includes(k.iss) ||
      k.aud !== c.env.GOOGLE_CLIENT_ID || (k.azp && k.azp !== c.env.GOOGLE_CLIENT_ID)) return hata("jeton_istemcisi");
    if (k.nonce !== nonce || !Number.isInteger(k.exp) || k.exp <= Date.now() / 1000) return hata("jeton_gecerliligi");
    if (typeof k.sub !== "string" || !/^[\x21-\x7e]{1,255}$/.test(k.sub) ||
      ![true, "true"].includes(k.email_verified) || typeof k.email !== "string") return hata("jeton_kimligi");
    const eposta = k.email.trim().toLowerCase();
    const alanAdi = eposta.split("@").at(-1);
    const googleEpostasi = alanAdi === "gmail.com" ||
      (typeof k.hd === "string" && k.hd.toLowerCase() === alanAdi);
    return { sub: k.sub, eposta, googleEpostasi };
  } catch (istisna) {
    return hata(istisna instanceof SyntaxError ? "yanit_bicimi" : "google_baglantisi");
  }
}
