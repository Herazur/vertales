// Üyelik: giriş, kayıt, çıkış, şifre sıfırlama ve hesap ayarları.
import {guvenlik} from '../ortak.js';
import {okurRolleriAcik} from '../discord-okur.js';
import { appleBagla,appleButton,tazeApple } from '../apple-web.js';
import { silinebilir } from '../premium.js';
import { appleIptal } from "../mobil-kimlik.js";
import { davetiBagla } from "../oduller.js";
import { ERKEN_FIYAT } from "../erisim.js";
import { html, ham } from "../html.js";
import { sayfa } from "./kabuk.js";
import { ik } from "./bilesenler.js";
import { yonlendir, bildir, formOku, ayniKaynak, guvenliDevam } from "../cekirdek.js";
import {
  sifreOzeti, sifreDogrula, oturumAc, oturumKapat, oturumCerezi, OTURUM_CEREZ, denemeAsildi, denemeKaydet,
  rastgeleJeton, sha256Hex, turnstileDogrula
} from "../oturum.js";
import { sifrePostasiAcik, sinirliPosta, sifrePostasiGonder } from "../sifre-postasi.js";
import { googleAcik, googleIslemBaslat, googleIslemOku, googleIslemBitir, googleYetkiAdresi, googleKimligi } from "../google.js";

const EPOSTA_DESENI = /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/;
const SIFIRLAMA_SURE = 60 * 60e3;
const SAHTE_OZET = `pbkdf2$100000$${"A".repeat(22)}==$${"A".repeat(43)}=`;

function formSayfasi(c, { baslik, alt = "", hata = "", icerik, ekBas = "" }) {
  return sayfa(c, {
    baslik, robots: "noindex", ekBas,
    govde: html`<div class="kap"><div class="form-kart">
      <h1>${baslik}</h1>${alt ? html`<p class="form-alt">${alt}</p>` : ""}
      ${hata ? html`<div class="uyari" role="alert">${hata}</div>` : ""}
      ${icerik}
    </div></div>`
  });
}

const turnstileBas = c => (c.env.TURNSTILE_SITE_KEY ? ham('<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>') : "");
const turnstileKutu = c => (c.env.TURNSTILE_SITE_KEY ? html`<div class="cf-turnstile" data-sitekey="${c.env.TURNSTILE_SITE_KEY}" data-theme="auto"></div>` : "");
const ip = c => c.istek.headers.get("cf-connecting-ip") || "yerel";
const yoneticiEpostasi = (c, eposta) => eposta === c.env.YONETICI_EPOSTA?.trim().toLowerCase();
const kayitOnayi = html`<label class="onay"><input type="checkbox" name="onay" value="1" required><span><a href="/sayfa/kosullar" target="_blank">Kullanım koşullarını</a> kabul ediyorum, <a href="/sayfa/kvkk" target="_blank">KVKK aydınlatma metnini</a> okudum. 13 yaşından büyüğüm.</span></label>`;

function googleDugmesi(c, adres, metin) {
  return googleAcik(c) ? html`<a class="btn btn-google btn-tam" href="${adres}"><img src="/google-g.png" alt="" width="20" height="20">${metin}</a>` : "";
}

// ---------- Giriş ----------
function girisFormu(c, { hata = "", eposta = "" } = {}) {
  const devam = guvenliDevam(c.sorgu.get("devam") || "/");
  return formSayfasi(c, {
    baslik: "Giriş yap", alt: "Kaldığın yer, abonelikler ve yorumların hesabınla birlikte.", hata,
    icerik: html`${googleDugmesi(c, `/giris/google?devam=${encodeURIComponent(devam)}`, "Google ile giriş yap")}${appleButton(c,devam)}
    <form class="form" method="post" action="/giris?devam=${encodeURIComponent(devam)}">
      <div class="alan"><label for="eposta">E-posta</label><input id="eposta" name="eposta" type="email" required autocomplete="email" value="${eposta}"></div>
      <div class="alan"><label for="sifre">Şifre</label><input id="sifre" name="sifre" type="password" required autocomplete="current-password"></div>
      <button class="btn btn-ana btn-tam" type="submit">Giriş yap</button>
      <div class="form-linkler"><a href="/sifremi-unuttum">Şifremi unuttum</a><a href="/kayit?devam=${encodeURIComponent(devam)}">Hesabın yok mu? Kaydol</a></div>
    </form>`
  });
}

export const girisSayfasi = c => (c.kullanici ? yonlendir(c, guvenliDevam(c.sorgu.get("devam") || "/")) : girisFormu(c));

export async function girisYap(c) {
  if (!ayniKaynak(c)) return girisFormu(c, { hata: "İstek doğrulanamadı, sayfayı yenileyip tekrar dene." });
  const form = await formOku(c);
  const eposta = String(form.get("eposta") || "").trim().toLowerCase();
  const sifre = String(form.get("sifre") || "");
  const { id, hata } = await girisDogrula(c, eposta, sifre);
  if (hata) return girisFormu(c, { eposta, hata });
  const jeton = await oturumAc(c.env, id);
  c.ekBasliklar.push(["set-cookie", oturumCerezi(jeton, c.guvenli)]);
  return yonlendir(c, guvenliDevam(c.sorgu.get("devam") || "/"));
}

export async function girisDogrula(c, eposta, sifre) {
  const anahtarlar = [`eposta:${eposta}`, `ip:${ip(c)}`];
  if ((await Promise.all(anahtarlar.map(a => denemeAsildi(c.env, a)))).some(Boolean)) {
    return { hata: "Çok fazla hatalı deneme. 15 dakika sonra tekrar dene." };
  }
  const kullanici = EPOSTA_DESENI.test(eposta)
    ? await c.env.DB.prepare("SELECT id, sifre FROM kullanicilar WHERE eposta = ?").bind(eposta).first()
    : null;
  // Hesap yoksa da aynı süre harcansın ki e-postanın kayıtlı olup olmadığı yanıt süresinden anlaşılmasın
  const dogru = await sifreDogrula(sifre, kullanici?.sifre || SAHTE_OZET);
  if (!kullanici?.sifre || !dogru) {
    await Promise.all(anahtarlar.map(a => denemeKaydet(c.env, a)));
    return { hata: "E-posta ya da şifre hatalı." };
  }
  return { id: kullanici.id };
}

// ---------- Kayıt ----------
const hediyeNotu = c => c.ozellik.jeton ? html`<p class="form-alt">${c.cerezler.vt_davet ? "Arkadaşının davetiyle katılıyorsun. İki ayrı günde iki farklı bölüm bitirdiğinde arkadaşına da 5 jeton hediye edeceğiz. " : ""}İlk erken erişim bölümün bizden. Yeni hesabına ${ERKEN_FIYAT} jeton hediye.</p>` : "";

// Hesap ve hediye tek işlemde kaydedilir. Çakışan e-posta veya Google
// kimliğinde INSERT satır eklemez, changes() da ikinci hediyeyi önler.
export async function hesapOlustur(c, { eposta, ad, sifre = "", sub = null, rol, appleSub=null, appleYetki=null }) {
  const db = c.env.DB;
  const zaman = Date.now();
  const hediye = c.ozellik.jeton && rol === "okur";
  const islemler = [db.prepare(`INSERT INTO kullanicilar (eposta, ad, sifre, google_sub, rol, olusturma, apple_sub, apple_yetki)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`).bind(eposta, ad, sifre, sub, rol, zaman, appleSub, appleYetki)];
  if (hediye) {
    islemler.push(db.prepare(`INSERT INTO cuzdan (kullanici_id, miktar, neden, referans, olusturma)
      SELECT id, ?, 'bonus', 'hosgeldin', ? FROM kullanicilar WHERE eposta = ? AND changes() = 1`)
      .bind(ERKEN_FIYAT, zaman, eposta));
    davetiBagla(c, islemler, eposta);
  }
  islemler.push(db.prepare("INSERT INTO giris_denemeleri (anahtar, zaman) VALUES (?, ?)").bind(`kayit:${ip(c)}`, zaman));
  const [ekleme] = await db.batch(islemler);
  if (!ekleme.meta.changes) return null;
  bildir(c, `Hoş geldin, ${ad}!${hediye ? ` Hesabına ${ERKEN_FIYAT} hediye jeton eklendi.` : ""}`);
  return { id: ekleme.meta.last_row_id };
}

function kayitFormu(c, { hata = "", ad = "", eposta = "" } = {}) {
  const devam = guvenliDevam(c.sorgu.get("devam") || "/");
  return formSayfasi(c, {
    baslik: "Kaydol", alt: "Ücretsiz. Abone ol, kaldığın yerden devam et, yorum yaz.", hata, ekBas: turnstileBas(c),
    icerik: html`${hediyeNotu(c)}${googleDugmesi(c, `/giris/google?devam=${encodeURIComponent(devam)}`, "Google ile kaydol")}${appleButton(c,devam)}
    <form class="form" method="post" action="/kayit?devam=${encodeURIComponent(devam)}">
      <div class="alan"><label for="ad">Görünen ad</label><input id="ad" name="ad" required minlength="2" maxlength="40" autocomplete="nickname" value="${ad}"><small>Yorumlarında bu ad görünür.</small></div>
      <div class="alan"><label for="eposta">E-posta</label><input id="eposta" name="eposta" type="email" required maxlength="120" autocomplete="email" value="${eposta}"></div>
      <div class="alan"><label for="sifre">Şifre</label><input id="sifre" name="sifre" type="password" required minlength="8" maxlength="200" autocomplete="new-password"><small>En az 8 karakter.</small></div>
      ${kayitOnayi}
      ${turnstileKutu(c)}
      <button class="btn btn-ana btn-tam" type="submit">Hesap oluştur</button>
      <div class="form-linkler"><a href="/giris?devam=${encodeURIComponent(devam)}">Zaten hesabın var mı? Giriş yap</a></div>
    </form>`
  });
}

export const kayitSayfasi = c => (c.kullanici ? yonlendir(c, "/") : kayitFormu(c));

export async function kayitOl(c) {
  if (!ayniKaynak(c)) return kayitFormu(c, { hata: "İstek doğrulanamadı, sayfayı yenileyip tekrar dene." });
  const form = await formOku(c);
  const ad = String(form.get("ad") || "").trim().replace(/\s+/g, " ");
  const eposta = String(form.get("eposta") || "").trim().toLowerCase();
  const sifre = String(form.get("sifre") || "");
  const geri = hata => kayitFormu(c, { hata, ad, eposta });
  if (ad.length < 2 || ad.length > 40) return geri("Görünen ad 2-40 karakter olmalı.");
  if (!EPOSTA_DESENI.test(eposta) || eposta.length > 120) return geri("Geçerli bir e-posta adresi yaz.");
  const yonetici = yoneticiEpostasi(c, eposta);
  if (yonetici && !c.gelistirme) {
    return geri(googleAcik(c) ? "Bu e-posta ile ilk kaydını Google üzerinden tamamla." : "Bu e-posta yönetici kaydı için ayrılmış.");
  }
  if (sifre.length < 8 || sifre.length > 200) return geri("Şifre en az 8 karakter olmalı.");
  if (form.get("onay") !== "1") return geri("Devam etmek için koşulları kabul etmelisin.");
  if (await denemeAsildi(c.env, `kayit:${ip(c)}`)) return geri("Çok fazla deneme. Biraz sonra tekrar dene.");
  if (!(await turnstileDogrula(c.env, form.get("cf-turnstile-response"), ip(c)))) return geri("Robot doğrulaması başarısız oldu, tekrar dene.");
  const rol = yonetici ? "yonetici" : "okur";
  const kullanici = await hesapOlustur(c, { eposta, ad, sifre: await sifreOzeti(sifre), rol });
  if (!kullanici) {
    return geri("Bu e-posta ile bir hesap zaten var. Giriş yapmayı ya da şifreni sıfırlamayı dene.");
  }
  const jeton = await oturumAc(c.env, kullanici.id);
  c.ekBasliklar.push(["set-cookie", oturumCerezi(jeton, c.guvenli)]);
  return yonlendir(c, guvenliDevam(c.sorgu.get("devam") || "/"));
}

// ---------- Google ----------
const GOOGLE_HATA = "Google ile giriş tamamlanamadı. Lütfen tekrar dene.";
const GOOGLE_MEVCUT_HESAP = "Bu e-postayla bir Vertales hesabı var. Şifrenle giriş yapıp Hesabım sayfasından Google hesabını bağla.";
const GOOGLE_YONETICI_HATA = "Yönetici kaydı için doğrulanmış bir Gmail veya Google Workspace hesabı gerekiyor.";

function googleGeri(c, devam = "/", metin = GOOGLE_HATA, bagla = false) {
  bildir(c, metin);
  return yonlendir(c, bagla ? "/hesap" : `/giris?devam=${encodeURIComponent(devam)}`);
}

async function googleOturumAc(c, id, devam) {
  c.ekBasliklar.push(["set-cookie", oturumCerezi(await oturumAc(c.env, id), c.guvenli)]);
  return yonlendir(c, devam);
}

export async function googleBaslat(c) {
  const devam = guvenliDevam(c.sorgu.get("devam")?.slice(0, 2000));
  if (!googleAcik(c) || c.istek.method !== "GET") return yonlendir(c, `/giris?devam=${encodeURIComponent(devam)}`);
  const bagla = c.sorgu.get("bagla") === "1";
  if (bagla && (!c.kullanici || c.istek.headers.get("sec-fetch-site") !== "same-origin")) return yonlendir(c, "/hesap");
  if (!bagla && c.kullanici) return yonlendir(c, devam);
  c.ekBasliklar.push(["cache-control", "no-store"], ["referrer-policy", "no-referrer"]);
  const dogrulayici = rastgeleJeton();
  const nonce = rastgeleJeton();
  const state = await googleIslemBaslat(c, bagla ? "bagla" : "giris", {
    devam, dogrulayici, nonce, kullaniciId: c.kullanici?.id,
    oturum: bagla ? await sha256Hex(c.cerezler[OTURUM_CEREZ]) : undefined
  });
  return yonlendir(c, await googleYetkiAdresi(c, state, dogrulayici, nonce));
}

export async function googleDonus(c) {
  if (!googleAcik(c) || c.istek.method !== "GET") return yonlendir(c, "/giris");
  c.ekBasliklar.push(["cache-control", "no-store"], ["referrer-policy", "no-referrer"]);
  const islem = await googleIslemOku(c, false, true, c.sorgu.get("state"));
  if (!islem) return googleGeri(c);
  const { devam, asama } = islem;
  const bagla = asama === "bagla";
  const geri = metin => {
    googleIslemBitir(c);
    return googleGeri(c, devam, metin, bagla);
  };
  if (bagla && (islem.kullaniciId !== c.kullanici?.id || islem.oturum !== await sha256Hex(c.cerezler[OTURUM_CEREZ] || ""))) return geri();
  if (!bagla && c.kullanici) {
    googleIslemBitir(c);
    return yonlendir(c, devam);
  }
  if (c.sorgu.has("error")) return geri("Google ile giriş iptal edildi veya Google tarafından reddedildi.");
  const kimlik = await googleKimligi(c, c.sorgu.get("code"), islem);
  if (!kimlik) return geri();
  const db = c.env.DB;
  if (bagla) {
    if (c.kullanici.eposta !== kimlik.eposta) return geri("Vertales hesabındaki e-postayla aynı Google hesabını seç.");
    const baglandi = await db.prepare("UPDATE OR IGNORE kullanicilar SET google_sub = ? WHERE id = ? AND (google_sub IS NULL OR google_sub = ?) RETURNING id")
      .bind(kimlik.sub, c.kullanici.id, kimlik.sub).first();
    return geri(baglandi ? "Google hesabın bağlandı." : "Google hesabı bağlanamadı. Hesap bağlantılarını kontrol et.");
  }
  const kullanici = await db.prepare("SELECT id FROM kullanicilar WHERE google_sub = ?").bind(kimlik.sub).first();
  if (kullanici) {
    googleIslemBitir(c);
    return googleOturumAc(c, kullanici.id, devam);
  }
  if (!EPOSTA_DESENI.test(kimlik.eposta) || kimlik.eposta.length > 120) return geri();
  const mevcut = await db.prepare("SELECT id FROM kullanicilar WHERE eposta = ?").bind(kimlik.eposta).first();
  if (mevcut) return geri(GOOGLE_MEVCUT_HESAP);
  if (yoneticiEpostasi(c, kimlik.eposta) && !kimlik.googleEpostasi) return geri(GOOGLE_YONETICI_HATA);
  await googleIslemBaslat(c, "kayit", { ...kimlik, devam });
  return yonlendir(c, "/giris/google/kayit");
}

function googleKayitFormu(c, islem, { ad = "", hata = "" } = {}) {
  return formSayfasi(c, {
    baslik: "Google ile kaydı tamamla", alt: islem.eposta, hata, ekBas: turnstileBas(c),
    icerik: html`${hediyeNotu(c)}<form class="form" method="post" action="/giris/google/kayit">
      <div class="alan"><label for="ad">Görünen ad</label><input id="ad" name="ad" required minlength="2" maxlength="40" autocomplete="nickname" value="${ad}"><small>Yorumlarında bu ad görünür.</small></div>
      ${kayitOnayi}
      ${turnstileKutu(c)}
      <button class="btn btn-ana btn-tam" type="submit">Hesap oluştur</button>
    </form>`
  });
}

export async function googleKayitSayfasi(c) {
  if (c.kullanici || !googleAcik(c)) return yonlendir(c, "/giris");
  c.ekBasliklar.push(["cache-control", "no-store"]);
  const islem = await googleIslemOku(c, true, false);
  return islem ? googleKayitFormu(c, islem) : googleGeri(c);
}

export async function googleKayitOl(c) {
  if (c.kullanici || !googleAcik(c) || !ayniKaynak(c)) return yonlendir(c, "/giris");
  c.ekBasliklar.push(["cache-control", "no-store"]);
  const islem = await googleIslemOku(c, true, false);
  if (!islem) return googleGeri(c);
  const form = await formOku(c);
  const ad = String(form.get("ad") || "").trim().replace(/\s+/g, " ");
  const geri = hata => googleKayitFormu(c, islem, { ad, hata });
  if (ad.length < 2 || ad.length > 40) return geri("Görünen ad 2-40 karakter olmalı.");
  if (form.get("onay") !== "1") return geri("Devam etmek için koşulları kabul etmelisin.");
  if (await denemeAsildi(c.env, `kayit:${ip(c)}`)) return geri("Çok fazla deneme. Biraz sonra tekrar dene.");
  if (!(await turnstileDogrula(c.env, form.get("cf-turnstile-response"), ip(c)))) return geri("Robot doğrulaması başarısız oldu, tekrar dene.");
  const kayit = await googleIslemOku(c, true, true);
  if (!kayit) return googleGeri(c, islem.devam);
  googleIslemBitir(c);
  const yonetici = yoneticiEpostasi(c, kayit.eposta);
  if (yonetici && !kayit.googleEpostasi) return googleGeri(c, kayit.devam, GOOGLE_YONETICI_HATA);
  const rol = yonetici ? "yonetici" : "okur";
  const kullanici = await hesapOlustur(c, { eposta: kayit.eposta, ad, sub: kayit.sub, rol });
  if (!kullanici) return googleGeri(c, kayit.devam, "Bu e-posta için kayıt tamamlanamadı. Giriş yapmayı dene.");
  return googleOturumAc(c, kullanici.id, kayit.devam);
}

// ---------- Çıkış ----------
export async function cikis(c) {
  if (!ayniKaynak(c)) return yonlendir(c, "/");
  await oturumKapat(c.env, c.cerezler[OTURUM_CEREZ]);
  c.ekBasliklar.push(["set-cookie", oturumCerezi("", c.guvenli, 0)]);
  return yonlendir(c, "/");
}

// ---------- Şifre sıfırlama ----------
export function sifremiUnuttumSayfasi(c, { mesaj = "", hata = "" } = {}) {
  return formSayfasi(c, {
    baslik: "Şifremi unuttum", alt: "E-posta adresini yaz, sana şifre yenileme bağlantısı gönderelim.", hata,
    icerik: mesaj ? html`<div class="basari">${mesaj}</div><a class="btn btn-ikinci btn-tam" href="/giris">Girişe dön</a>`
      : html`<form class="form" method="post" action="/sifremi-unuttum">
        <div class="alan"><label for="eposta">E-posta</label><input id="eposta" name="eposta" type="email" required autocomplete="email"></div>
        <button class="btn btn-ana btn-tam" type="submit">Bağlantı gönder</button>
        <div class="form-linkler"><a href="/giris">Girişe dön</a></div></form>`
  });
}

export async function sifremiUnuttum(c) {
  if (!ayniKaynak(c)) return sifremiUnuttumSayfasi(c, { hata: "İstek doğrulanamadı." });
  const eposta = String((await formOku(c)).get("eposta") || "").trim().toLowerCase();
  const sonuc = await sifreTalebi(c,eposta);
  if(sonuc===429)return sifremiUnuttumSayfasi(c,{hata:"Çok fazla istek. Biraz sonra tekrar dene."});
  if(sinirliPosta(c.env) && sonuc!==503)return sifremiUnuttumSayfasi(c,{mesaj:"Otomatik gönderim şu an yalnızca doğrulanmış alıcılara açık. Bağlantı gelmezse kayıtlı e-postandan "+c.env.ILETISIM_EPOSTA+" adresine yaz."});
  if(sonuc===503)return sifremiUnuttumSayfasi(c,{hata:"Şifre yenileme için kayıtlı e-postandan "+c.env.ILETISIM_EPOSTA+" adresine yaz."});
  return sifremiUnuttumSayfasi(c, { mesaj: "Bu e-postayla bir hesap varsa, şifre yenileme bağlantısı gönderildi. Gelen kutunu (ve gereksiz klasörünü) kontrol et." });
}

export async function sifreTalebi(c,eposta) {
  if (await denemeAsildi(c.env, `sifirla:${ip(c)}`)) return 429;
  await denemeKaydet(c.env, `sifirla:${ip(c)}`);
  const alici = "sifirla-posta:"+await sha256Hex(eposta);
  if(await denemeAsildi(c.env,alici))return 200;
  await denemeKaydet(c.env,alici);
  if(sinirliPosta(c.env) && (await sha256Hex(eposta))!==c.env.EPOSTA_ALICI_OZET)return 200;
  const kullanici = EPOSTA_DESENI.test(eposta) ? await c.env.DB.prepare("SELECT id, ad FROM kullanicilar WHERE eposta = ?").bind(eposta).first() : null;
  if (!sifrePostasiAcik(c.env) && !c.gelistirme) {
    return 503;
  }
  if (kullanici) {
    const jeton = rastgeleJeton();
    await c.env.DB.prepare("INSERT INTO sifre_sifirlama (kimlik, kullanici_id, bitis) VALUES (?, ?, ?)")
      .bind(await sha256Hex(jeton), kullanici.id, Date.now() + SIFIRLAMA_SURE).run();
    const kaynak=c.gelistirme?c.url.origin:"https://vertales.com";
    const baglanti = `${kaynak}/sifre-yenile?t=${jeton}`;
    const gonderildi = await sifrePostasiGonder(c.env, {
      kime: eposta,
      konu: `${c.env.SITE_ADI} şifre yenileme`,
      metin: `Merhaba ${kullanici.ad},\n\nŞifreni yenilemek için bu bağlantıyı aç (1 saat geçerli):\n${baglanti}\n\nBu isteği sen yapmadıysan bu e-postayı yok say.`,
      htmlMetin: String(html`<p>Merhaba ${kullanici.ad},</p><p>Şifreni yenilemek için <a href="${baglanti}">bu bağlantıyı</a> aç. Bağlantı 1 saat geçerli.</p><p>Bu isteği sen yapmadıysan bu e-postayı yok say.</p>`)
    });
    if (!gonderildi) {
      await c.env.DB.prepare("DELETE FROM sifre_sifirlama WHERE kimlik=?").bind(await sha256Hex(jeton)).run();
    }
  }
  return 200;
}

async function sifirlamaKaydi(c, jeton) {
  if (!jeton || jeton.length > 100) return null;
  return c.env.DB.prepare("SELECT kullanici_id FROM sifre_sifirlama WHERE kimlik = ? AND bitis > ?").bind(await sha256Hex(jeton), Date.now()).first();
}

export async function sifreYenileSayfasi(c, hata = "") {
  const jeton = c.sorgu.get("t") || "";
  if (!(await sifirlamaKaydi(c, jeton))) {
    return formSayfasi(c, { baslik: "Bağlantının süresi dolmuş", icerik: html`<p class="form-alt">Yeni bir bağlantı iste.</p><a class="btn btn-ana btn-tam" href="/sifremi-unuttum">Yeni bağlantı iste</a>` });
  }
  return formSayfasi(c, {
    baslik: "Yeni şifre belirle", hata,
    icerik: html`<form class="form" method="post" action="/sifre-yenile?t=${jeton}">
      <div class="alan"><label for="sifre">Yeni şifre</label><input id="sifre" name="sifre" type="password" required minlength="8" maxlength="200" autocomplete="new-password"></div>
      <button class="btn btn-ana btn-tam" type="submit">Şifreyi kaydet</button></form>`
  });
}

export async function sifreYenile(c) {
  if (!ayniKaynak(c)) return sifreYenileSayfasi(c, "İstek doğrulanamadı.");
  const jeton = c.sorgu.get("t") || "";
  const kayit = await sifirlamaKaydi(c, jeton);
  if (!kayit) return sifreYenileSayfasi(c);
  const sifre = String((await formOku(c)).get("sifre") || "");
  if (sifre.length < 8 || sifre.length > 200) return sifreYenileSayfasi(c, "Şifre en az 8 karakter olmalı.");
  const db = c.env.DB;
  // Aynı bağlantıya eşzamanlı iki POST geldiğinde yalnızca biri yeni oturum açabilir.
  const ozet=await sifreOzeti(sifre);
  const [degisim]=await db.batch([
    db.prepare("UPDATE kullanicilar SET sifre=? WHERE id=? AND EXISTS (SELECT 1 FROM sifre_sifirlama WHERE kimlik=? AND kullanici_id=? AND bitis>?)")
      .bind(ozet,kayit.kullanici_id,await sha256Hex(jeton),kayit.kullanici_id,Date.now()),
    db.prepare("DELETE FROM sifre_sifirlama WHERE kullanici_id=? AND changes()=1").bind(kayit.kullanici_id),
    db.prepare("DELETE FROM oturumlar WHERE kullanici_id=? AND changes()>0").bind(kayit.kullanici_id)
  ]);
  if(!degisim.meta.changes)return sifreYenileSayfasi(c);
  const yeni = await oturumAc(c.env, kayit.kullanici_id);
  c.ekBasliklar.push(["set-cookie", oturumCerezi(yeni, c.guvenli)]);
  bildir(c, "Şifren güncellendi");
  return yonlendir(c, "/");
}

// ---------- Hesap ----------
export async function hesapSayfasi(c, { hata = "" } = {}) {
  if (!c.kullanici) return yonlendir(c, "/giris?devam=/hesap");
  const k = c.kullanici;
  const { sifre, google_sub: googleSub, apple_sub: appleSub } = await c.env.DB.prepare("SELECT sifre, google_sub, apple_sub FROM kullanicilar WHERE id = ?").bind(k.id).first() || {};
  const sifreBasligi = sifre ? "Şifre değiştir" : "Şifre belirle";
  return sayfa(c, {
    baslik: "Hesabım", robots: "noindex",
    govde: html`<div class="kap dar">
      <div class="sayfa-bas"><h1>Hesabım</h1><p>${k.eposta}${k.rol !== "okur" ? html` · <b>${k.rol === "yonetici" ? "Yönetici" : "Yaratıcı"}</b>` : ""}</p></div>
      ${hata ? html`<div class="uyari" role="alert">${hata}</div>` : ""}
      <div class="panel"><h3>Okur Merkezi</h3><div class="form-eylem">
        <a href="/okur" class="btn btn-ikinci btn-kucuk">${ik("kitap")}Okuma özeti</a>
        ${okurRolleriAcik(c.env)?html`<a href="/oduller#discord" class="btn btn-ikinci btn-kucuk">${ik("yorum")}Discord bağlantısı</a>`:""}
        <a href="/oduller" class="btn btn-ikinci btn-kucuk">${ik("hediye")}Ödüller ve rozetler</a>
        <a href="/oduller#bildirimler" class="btn btn-ikinci btn-kucuk">${ik("zil")}Bildirimler</a></div></div>
      <div class="panel"><h3>Görünen ad</h3>
        <form class="satir-form" method="post" action="/hesap/ad"><input name="ad" required minlength="2" maxlength="40" value="${k.ad}" aria-label="Görünen ad"><button class="btn btn-ana btn-kucuk" type="submit">Kaydet</button></form></div>
      ${googleAcik(c) ? html`<div class="panel"><h3>Google ile giriş</h3>
        ${googleSub ? html`<p>Google hesabın bağlı.</p>` : googleDugmesi(c, "/giris/google?bagla=1", "Google hesabını bağla")}</div>` : ""}
      <div class="panel"><a class="vurgu" href="/premium">Premium</a>${!appleSub&&sifre?appleBagla(c):''}${appleSub?html`<p>Apple hesabın bağlı.${!sifre?' İlk şifreni Apple ile girişten sonraki 10 dakika içinde belirleyebilirsin.':''}</p>`:''}</div>
      <div class="panel" id="sifre"><h3>${sifreBasligi}</h3>
        <form class="form" method="post" action="/hesap/sifre">
          ${sifre ? html`<div class="alan"><label for="eski">Mevcut şifre</label><input id="eski" name="eski" type="password" required autocomplete="current-password"></div>` : ""}
          <div class="alan"><label for="yeni">Yeni şifre</label><input id="yeni" name="yeni" type="password" required minlength="8" maxlength="200" autocomplete="new-password"></div>
          <button class="btn btn-ikinci" type="submit">${sifre ? "Şifreyi değiştir" : "Şifreyi kaydet"}</button></form></div>
      ${await guvenlik(c)}<div class="panel tehlike"><h3>Hesabı sil</h3>
        <p>Hesabın, okuma geçmişin, aboneliklerin ve yorumların kalıcı olarak silinir. Bu işlem geri alınamaz.${c.ozellik.jeton && c.bakiye > 0 ? ` Kalan ${c.bakiye} jetonun da silinir.` : ""}</p>
        ${sifre ? html`<form class="form" method="post" action="/hesap/sil">
          <div class="alan"><label for="sil-sifre">Onay için şifren</label><input id="sil-sifre" name="sifre" type="password" required autocomplete="current-password"></div>
          <label class="onay"><input type="checkbox" name="onay" value="1" required><span>Hesabımın kalıcı olarak silineceğini anladım.</span></label>
          <button class="btn btn-tehlike" type="submit">${ik("kapat")}Hesabımı sil</button></form>` : html`<a class="btn btn-ikinci" href="#sifre">Silmek için önce şifre belirle</a>`}</div>
    </div>`
  });
}

export async function hesapAd(c) {
  if (!c.kullanici || !ayniKaynak(c)) return yonlendir(c, "/giris?devam=/hesap");
  const ad = String((await formOku(c)).get("ad") || "").trim().replace(/\s+/g, " ");
  if (ad.length < 2 || ad.length > 40) return hesapSayfasi(c, { hata: "Görünen ad 2-40 karakter olmalı." });
  await c.env.DB.prepare("UPDATE kullanicilar SET ad = ? WHERE id = ?").bind(ad, c.kullanici.id).run();
  bildir(c, "Adın güncellendi");
  return yonlendir(c, "/hesap");
}

export async function hesapSifre(c) {
  if (!c.kullanici || !ayniKaynak(c)) return yonlendir(c, "/giris?devam=/hesap");
  const form = await formOku(c);
  const eski = String(form.get("eski") || ""), yeni = String(form.get("yeni") || "");
  const kayit = await c.env.DB.prepare("SELECT sifre, google_sub, apple_sub FROM kullanicilar WHERE id = ?").bind(c.kullanici.id).first();
  const ilkSifre = kayit?.sifre === "" && (kayit.google_sub || (kayit.apple_sub && await tazeApple(c)));
  if(!ilkSifre && kayit?.sifre==="" && kayit.apple_sub)return hesapSayfasi(c,{hata:"Önce çıkış yapıp Apple ile yeniden giriş yap."});
  if (!ilkSifre && !(await sifreDogrula(eski, kayit?.sifre))) return hesapSayfasi(c, { hata: "Mevcut şifre hatalı." });
  if (yeni.length < 8 || yeni.length > 200) return hesapSayfasi(c, { hata: "Yeni şifre en az 8 karakter olmalı." });
  const mevcut = await sha256Hex(c.cerezler[OTURUM_CEREZ] || "");
  const db = c.env.DB;
  const [sonuc] = await db.batch([
    db.prepare("UPDATE kullanicilar SET sifre = ? WHERE id = ? AND sifre = ?").bind(await sifreOzeti(yeni), c.kullanici.id, kayit.sifre),
    db.prepare("DELETE FROM oturumlar WHERE kullanici_id = ? AND kimlik != ? AND changes() = 1").bind(c.kullanici.id, mevcut)
  ]);
  if (!sonuc.meta.changes) return hesapSayfasi(c, { hata: "Şifren güncellenemedi. Lütfen tekrar dene." });
  bildir(c, ilkSifre ? "Şifren kaydedildi." : "Şifren değişti. Diğer cihazlardaki oturumlar kapatıldı.");
  return yonlendir(c, "/hesap");
}

export async function hesapSil(c) {
  if (!c.kullanici || !ayniKaynak(c)) return yonlendir(c, "/giris?devam=/hesap");
  const form = await formOku(c);
  const kayit = await c.env.DB.prepare("SELECT sifre FROM kullanicilar WHERE id = ?").bind(c.kullanici.id).first();
  if (form.get("onay") !== "1" || !(await sifreDogrula(String(form.get("sifre") || ""), kayit?.sifre))) {
    return hesapSayfasi(c, { hata: "Şifre hatalı ya da onay kutusu işaretlenmedi." });
  }
  if (!await silinebilir(c.env,c.kullanici.id)) return hesapSayfasi(c,{hata:"Önce Premium sayfasından otomatik yenilemeyi veya açık ödeme oturumunu iptal et."});
  if (!await appleIptal(c.env,c.kullanici.id)) return hesapSayfasi(c,{hata:"Apple erişimi kaldırılamadı. Tekrar dene veya destekle iletişime geç."});
  await c.env.DB.prepare("DELETE FROM kullanicilar WHERE id = ?").bind(c.kullanici.id).run();
  c.ekBasliklar.push(["set-cookie", oturumCerezi("", c.guvenli, 0)]);
  bildir(c, "Hesabın silindi");
  return yonlendir(c, "/");
}
