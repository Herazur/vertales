// Jeton satın alma: paket özeti ve satış onayı, Stripe'a yönlendirme, ödeme dönüşü ve Stripe bildirimleri.
import { premiumOlay } from '../premium.js';
import { html, ham } from "../html.js";
import { sayfa, hataSayfasi } from "./kabuk.js";
import { ik } from "./bilesenler.js";
import { yonlendir, bildir, formOku, ayniKaynak, guvenliDevam } from "../cekirdek.js";
import { denemeAsildi, denemeKaydet } from "../oturum.js";
import { jetonlaAcilanBolumVar } from "../veri.js";
import {
  PAKETLER, paketGetir, tutarYaz, satisDurumu, stripeTestModu, SIPARIS_DESENI, OTURUM_DESENI,
  siparisNo, siparisGetir, siparisOlustur, siparisOturumu, siparisIptal,
  odemeOturumuAc, oturumGetir, oturumSipariseAit, oturumuIsle, imzaDogrula, bildirimIsle
} from "../odeme.js";
import { mesafeliSozlesme } from "./metinler.js";

// Satın almadan sonra dönülecek bölüm (kilit sayfasından gelindiyse)
const devamDegeri = deger => typeof deger === "string" && deger ? guvenliDevam(deger.slice(0, 512)) : "";
const devamEki = devam => (devam ? `&devam=${encodeURIComponent(devam)}` : "");

export async function jetonKullanimNotu(c) {
  return await jetonlaAcilanBolumVar(c.env, c.ozellik) ? "" : html`<p class="kucuk-not paket-not">Şu anda jetonla açılan bir bölüm yayında değil. Jetonların hesabında kalır ve bu bölümler yayımlandığında kullanılabilir.</p>`;
}

// /jeton sayfasındaki paket kartları
export function paketKartlari(c, devam = "") {
  return html`<div class="paketler">${PAKETLER.map(p => html`<a class="paket" href="/jeton/satin-al?paket=${p.id}${devamEki(devam)}">
      ${p.etiket ? html`<span class="etiket">${p.etiket}</span>` : ""}
      <span class="miktar"><span class="elmas">◆</span>${p.jeton}</span>
      <span class="bonus">${p.bonus ? `+${p.bonus} bonus` : ham("&nbsp;")}</span>
      <span class="fiyat">${tutarYaz(p.tutar)}</span></a>`)}</div>`;
}

async function ozetSayfasi(c, paket, devam, hata = "", siparis = siparisNo()) {
  const { test } = satisDurumu(c.env, c.ozellik, c);
  const taban=paket.jeton+paket.bonus;
  const ek=c.env.MOBIL_ILK_BONUS==='1'&&!await c.env.DB.prepare("SELECT 1 FROM cuzdan WHERE kullanici_id=? AND neden='satin_alma'").bind(c.kullanici.id).first()?Math.floor(taban/5):0;
  const toplam=taban+ek;
  const kullanim = await jetonKullanimNotu(c);
  return sayfa(c, {
    baslik: "Jeton satın al", robots: "noindex",
    govde: html`<div class="kap dar dikey-bosluk">
      <div class="sayfa-bas"><a class="geri-link" href="/jeton${devam ? `?devam=${encodeURIComponent(devam)}` : ""}">${ik("geri")}Paketler</a><h1>Jeton satın al</h1></div>
      ${test ? html`<div class="uyari">Test modu: gerçek ödeme alınmaz. Stripe test kartı 4242 4242 4242 4242 ile deneyebilirsin.</div>` : ""}
      ${hata ? html`<div class="uyari" role="alert">${hata}</div>` : ""}
      <section class="panel">
        <div class="odeme-ozet">
          <div class="paket-buyuk"><span class="elmas">◆</span>${toplam}<small>Jeton</small></div>
          <dl>
            <div><dt>Paket</dt><dd>${paket.bonus ? `${paket.jeton} jeton + ${paket.bonus} bonus` : `${paket.jeton} jeton`}</dd></div>
            ${ek?html`<div><dt>İlk ödeme tamamlandığında</dt><dd>+${ek} jeton · hesap başına bir kez</dd></div>`:''}<div><dt>Toplam</dt><dd><b>${tutarYaz(paket.tutar)}</b> (vergiler dahil)</dd></div>
            <div><dt>Hesap</dt><dd>${c.kullanici.eposta}</dd></div>
            <div><dt>Teslim</dt><dd>Ödeme onaylanınca hesabına hemen yüklenir</dd></div>
          </dl>
        </div>
        ${kullanim}
      </section>
      <section class="panel">
        <h3>Ön bilgilendirme ve mesafeli satış sözleşmesi</h3>
        <div class="metin sozlesme-kutu" tabindex="0">${mesafeliSozlesme(c, { paket, eposta: c.kullanici.eposta })}</div>
        <form class="form" method="post" action="/jeton/satin-al">
          <input type="hidden" name="paket" value="${paket.id}">
          <input type="hidden" name="siparis" value="${siparis}">
          ${devam ? html`<input type="hidden" name="devam" value="${devam}">` : ""}
          <label class="onay"><input type="checkbox" name="onay_sozlesme" value="1" required><span>Ön bilgilendirme formunu ve mesafeli satış sözleşmesini okudum, kabul ediyorum.</span></label>
          <label class="onay"><input type="checkbox" name="onay_cayma" value="1" required><span>Jetonların ödeme onaylanınca hesabıma hemen tanımlanacağını ve bu nedenle cayma hakkımın olmadığını kabul ediyorum.</span></label>
          <button class="btn btn-ana" type="submit">${ik("elmas")}${tutarYaz(paket.tutar)} öde</button>
          <p class="kucuk-not">Ödemeyi Stripe'ın güvenli sayfasında yaparsın. Kart bilgilerin ${c.env.SITE_ADI}'e gelmez. Kartını veren banka, işlemi yurt dışı işlem sayıp ayrıca ücret alabilir.</p>
        </form>
      </section>
    </div>`
  });
}

// GET /jeton/satin-al?paket=j100
export function satinAlSayfasi(c) {
  if (!satisDurumu(c.env, c.ozellik, c).acik) return hataSayfasi(c, 404);
  const paket = paketGetir(c.sorgu.get("paket"));
  const devam = devamDegeri(c.sorgu.get("devam"));
  if (!paket) return yonlendir(c, "/jeton");
  if (!c.kullanici) return yonlendir(c, `/giris?devam=${encodeURIComponent(c.url.pathname + c.url.search)}`);
  return ozetSayfasi(c, paket, devam);
}

// POST /jeton/satin-al: siparişi kaydeder, okuru Stripe'a gönderir
export async function satinAl(c) {
  const { acik, test } = satisDurumu(c.env, c.ozellik, c);
  if (!acik) return hataSayfasi(c, 404);
  if (!ayniKaynak(c)) return hataSayfasi(c, 403);
  const form = await formOku(c);
  const paket = paketGetir(form.get("paket"));
  const devam = devamDegeri(form.get("devam"));
  if (!paket) return yonlendir(c, "/jeton");
  if (!c.kullanici) return yonlendir(c, `/giris?devam=${encodeURIComponent(`/jeton/satin-al?paket=${paket.id}${devamEki(devam)}`)}`);
  const id = form.get("siparis");
  if (typeof id !== "string" || !SIPARIS_DESENI.test(id)) return ozetSayfasi(c, paket, devam, "Sipariş isteği geçersiz. Paketi tekrar onayla.");
  if (form.get("onay_sozlesme") !== "1" || form.get("onay_cayma") !== "1") {
    return ozetSayfasi(c, paket, devam, "Devam etmek için iki onay kutusunu da işaretle.", id);
  }
  let siparis = await siparisGetir(c.env, id);
  if (!siparis) {
    const sinir = `odeme:${c.kullanici.id}`;
    if (await denemeAsildi(c.env, sinir)) return ozetSayfasi(c, paket, devam, "Kısa sürede çok fazla ödeme denemesi yapıldı. Biraz sonra tekrar dene.", id);
    const sonuc = await siparisOlustur(c.env, { id, kullanici: c.kullanici, paket, devam, test });
    if (sonuc.meta.changes) await denemeKaydet(c.env, sinir);
    siparis = await siparisGetir(c.env, id);
  }
  if (!siparis || siparis.kullanici_id !== c.kullanici.id || siparis.paket !== paket.id || siparis.test !== Number(test)) return hataSayfasi(c, 403);
  const sonucYolu = `/jeton/sonuc?siparis=${id}`;
  if (siparis.durum !== "bekliyor") return yonlendir(c, sonucYolu);
  if (!siparis.oturum && Date.now() - siparis.olusturma > 25 * 60e3) {
    return ozetSayfasi(c, paket, devam, "Ödeme bağlantısının süresi doldu. Paketi yeniden onayla.");
  }
  try {
    const oturum = siparis.oturum ? await oturumGetir(c.env, siparis.oturum)
      : await odemeOturumuAc(c.env, siparis, `${c.url.origin}${sonucYolu}`);
    if (!oturumSipariseAit(siparis, oturum)) throw new Error("Sipariş ile Stripe oturumu eşleşmedi");
    await siparisOturumu(c.env, id, oturum.id);
    if (oturum.status !== "open") return yonlendir(c, sonucYolu);
    const adres = new URL(oturum.url);
    if (adres.origin !== "https://checkout.stripe.com") throw new Error("Stripe Checkout adresi geçersiz");
    return yonlendir(c, adres.href);
  } catch (hata) {
    console.error(JSON.stringify({ olay: "odeme_oturumu_hatasi", siparis: id, hata: String(hata) }));
    return ozetSayfasi(c, paket, siparis.devam, "Ödeme sayfası şu an açılamadı. Aynı siparişle tekrar deneyebilirsin.", id);
  }
}

// GET /jeton/sonuc?siparis=…: Stripe'tan dönüş (ödendi ya da vazgeçildi)
export async function odemeSonucu(c) {
  if (!c.kullanici) return yonlendir(c, `/giris?devam=${encodeURIComponent(c.url.pathname + c.url.search)}`);
  const id = c.sorgu.get("siparis") || "";
  if (!SIPARIS_DESENI.test(id)) return yonlendir(c, "/jeton");
  let s = await siparisGetir(c.env, id);
  if (!s || s.kullanici_id !== c.kullanici.id) return yonlendir(c, "/jeton");
  const devam = devamDegeri(s.devam);

  // Bildirim henüz gelmediyse oturumu Stripe'tan sorup aynı işlemi burada yap
  let tamamlandi = false, sorgulanamadi = false;
  const oturumId = s.oturum || c.sorgu.get("oturum") || "";
  if (["bekliyor", "iptal"].includes(s.durum) && OTURUM_DESENI.test(oturumId) && stripeTestModu(c.env) === Boolean(s.test)) {
    try {
      const oturum = await oturumGetir(c.env, oturumId);
      if (!oturumSipariseAit(s, oturum)) throw new Error("Sipariş ile Stripe oturumu eşleşmedi");
      tamamlandi = oturum.status === "complete";
      if (oturum.payment_status === "paid") s = (await oturumuIsle(c.env, oturum)) || s;
      else if (oturum.status === "expired") {
        await siparisIptal(c.env, s.id);
        s = await siparisGetir(c.env, s.id);
      }
    } catch (hata) {
      sorgulanamadi = true;
      console.error(JSON.stringify({ olay: "odeme_sonucu_hatasi", siparis: s.id, hata: String(hata) }));
    }
  }

  if (s.durum === "odendi") {
    bildir(c, `${s.jeton} jeton hesabına eklendi. İyi okumalar!`);
    return yonlendir(c, devam || "/jeton");
  }
  if (s.durum === "bekliyor" && tamamlandi) bildir(c, "Ödemen onay bekliyor. Onaylanınca jetonların hesabına yüklenecek.");
  else if (s.durum === "bekliyor" && sorgulanamadi) bildir(c, "Ödemenin durumu şu an alınamadı. Bankanda ödeme görünüyorsa aynı siparişi tekrar ödeme.");
  else if (s.durum === "bekliyor" || s.durum === "iptal") bildir(c, "Ödeme tamamlanmadı, jeton yüklenmedi.");
  else bildir(c, "Bu ödeme iade edildi.");
  return yonlendir(c, `/jeton${devam ? `?devam=${encodeURIComponent(devam)}` : ""}`);
}

// POST /odeme/stripe: Stripe bildirimleri (Dashboard → Developers → Webhooks)
export async function stripeBildirim(c) {
  const test = stripeTestModu(c.env);
  const imza = c.istek.headers.get("stripe-signature");
  if (test === null || test !== c.gelistirme || !imza) return new Response("imza gecersiz", { status: 400 });
  const govde = await c.istek.text();
  if (!(await imzaDogrula(govde, imza, c.env.STRIPE_WEBHOOK_SECRET))) {
    return new Response("imza gecersiz", { status: 400 });
  }
  let olay;
  try { olay = JSON.parse(govde); } catch { return new Response("bozuk govde", { status: 400 }); }
  if (olay?.livemode !== !test) return new Response("odeme modu gecersiz", { status: 400 });
  if(!await premiumOlay(c.env,olay)) await bildirimIsle(c.env, olay);
  return new Response(JSON.stringify({ alindi: true }), { headers: { "content-type": "application/json" } });
}
