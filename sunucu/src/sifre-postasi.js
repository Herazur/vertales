import { epostaGonder } from "./eposta.js";
import { sha256Hex } from "./oturum.js";

// Sadece parola sıfırlama. Okur duyuruları ve genel e-posta göndereni bu anahtarı kullanmaz.
export const resendHazir = env => env.RESEND_SIFRE_AKTIF === "1" && Boolean(env.RESEND_SIFRE_ANAHTARI);
export const sinirliPosta = env => !resendHazir(env) && Boolean(env.EPOSTA_ALICI_OZET);
export const sifrePostasiAcik = env => resendHazir(env) || Boolean(env.EPOSTA);

export async function sifrePostasiGonder(env, mesaj) {
  if (!resendHazir(env)) return epostaGonder(env, mesaj);
  const { kime, konu, metin, htmlMetin } = mesaj;
  if (!/^[^\s,;<>@]+@[^\s,;<>@]+$/.test(kime) || !metin.includes("https://vertales.com/sifre-yenile?t=")) return false;
  try {
    const cevap = await fetch("https://api.resend.com/emails", {
      method: "POST",
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
      headers: {
        authorization: "Bearer " + env.RESEND_SIFRE_ANAHTARI,
        "content-type": "application/json",
        "idempotency-key": "sifre/" + await sha256Hex(kime + "\n" + metin)
      },
      body: JSON.stringify({
        from: "Vertales <sifre@hesap.vertales.com>",
        to: [kime],
        reply_to: "iletisim@vertales.com",
        subject: konu,
        text: metin,
        html: htmlMetin
      })
    });
    if (cevap.ok) {
      const sonuc = await cevap.json();
      if (typeof sonuc?.id === "string" && sonuc.id) {
        if(env.DB)await env.DB.prepare("INSERT OR IGNORE INTO posta_durum VALUES(?, 'kabul', ?)").bind(sonuc.id,Date.now()).run().catch(()=>{});
        return true;
      }
    }
    console.error(JSON.stringify({olay:"sifre_gonderilemedi",durum:cevap.status}));
  } catch {
    console.error(JSON.stringify({olay:"sifre_gonderilemedi",durum:"baglanti"}));
  }
  return false;
}