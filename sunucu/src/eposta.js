// İşlem e-postaları (şifre sıfırlama ve izinli bölüm bildirimleri). EPOSTA bağlaması yoksa gönderilemez.
export async function epostaGonder(env, { kime, konu, metin, htmlMetin }) {
  if (!env.EPOSTA) {
    console.log(JSON.stringify({ olay: "eposta_gonderilmedi", neden: "EPOSTA bağlaması yok", konu }));
    return false;
  }
  try {
    await env.EPOSTA.send({
      to: kime,
      from: { email: env.EPOSTA_GONDEREN, name: env.SITE_ADI },
      subject: konu,
      text: metin,
      html: htmlMetin
    });
    return true;
  } catch {
    console.error(JSON.stringify({ olay: "eposta_hatasi" }));
    return false;
  }
}
