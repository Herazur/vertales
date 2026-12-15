// Yönetim paneli. Yönetici her şeyi, yaratıcı yalnızca kendi serilerini yönetir.
// Betikler (scripts/) aynı uçları "Authorization: Bearer YONETIM_ANAHTARI" ile çağırır.
import { html, ham } from "../html.js";
import { sayfa, hataSayfasi } from "./kabuk.js";
import { ik, medyaUrl, bolumDilimUrl, kapakUrl, seriUrl, bolumUrl, bosDurum, dikeyMi } from "./bilesenler.js";
import { okuyucu } from "./genel.js";
import { json, yonlendir, bildir, formOku, jsonOku, ayniKaynak } from "../cekirdek.js";
import { yonetimAnahtariGecerli, rastgeleSifre, sifreOzeti } from "../oturum.js";
import { gorselBoyutu, gorselKaydet, medyaSil, rastgeleEk, uzanti } from "../medya.js";
import { BILET_SAAT, UCRETSIZ_BOLUM, ERKEN_FIYAT, ERKEN_SINIR, webtoonTakvimi } from "../erisim.js";
import { discordKimligi } from "../discord-api.js";
import { satisDurumu, stripeTestModu, siparisGetir, tutarYaz, iadeEt, tamIadeyiIsle } from "../odeme.js";
import * as V from "../veri.js";
import {
  TURLER, GUNLER, GUN_MS, sayi, tarihKisa, girdiTarihi, girdidenZaman, slugla, tamSayi, hexRenk, guvenliUrl, onceSure, trGunAnahtari
} from "../yardimci.js";

export const SINIR = { genislik: 800, maksYukseklik: 1280, maksDosya: 2 * 1048576, maksToplam: 20 * 1048576, maksGorsel: 100, maksKapak: 5 * 1048576 };
const YASLAR = ["7+", "13+", "16+", "18+"];
const DURUMLAR = { taslak: "Taslak (gizli)", yakinda: "Yakında", devam: "Devam ediyor", tamamlandi: "Tamamlandı" };
const EVET = ["1", 1, true, "true", "on"];
const ERISIMLER = { ucretsiz: "Ücretsiz", erken: "Erken erişim (sonra ücretsiz)", bekle: "Bekle, ücretsiz oku", ucretli: "Yalnızca jetonla" };
const WEBTOON_KURALI = `Otomatik takvimde ilk ${UCRETSIZ_BOLUM} bölüm ücretsiz. Sonraki bölümler ${ERKEN_FIYAT} jetonla erken açılır ve haftada bir sırayla ücretsiz olur. Aynı anda en fazla ${ERKEN_SINIR} bölüm erken erişimde kalır. Özel ücretli bölümler bu takvime dahil değildir.`;
const ODEME_DURUMLARI = { bekliyor: "Ödeme bekleniyor", odendi: "Ödendi", iptal: "Tamamlanmadı", iade: "İade edildi", itiraz: "Banka itirazı" };

// ---------- Yetki ----------
async function yetkiAl(c) {
  if (await yonetimAnahtariGecerli(c.env, c.istek.headers.get("authorization"))) return { rol: "yonetici", id: null, anahtar: true };
  const k = c.kullanici;
  return k && (k.rol === "yonetici" || k.rol === "yaratici") ? { rol: k.rol, id: k.id, anahtar: false } : null;
}
const seriYetkisi = (y, s) => Boolean(s) && (y.rol === "yonetici" || s.sahip_id === y.id);

// Her yönetim ucunu saran kontrol: oturum/anahtar, gerekirse yöneticilik, çerezli POST'ta aynı kaynak
export function korumali(isleyici, { yalnizYonetici = false, api = false } = {}) {
  return async (c, params) => {
    const y = await yetkiAl(c);
    const red = durum => (api ? json(c, { hata: durum === 401 ? "giris gerekli" : "yetki yok" }, durum)
      : durum === 401 ? yonlendir(c, `/giris?devam=${encodeURIComponent(c.url.pathname)}`) : hataSayfasi(c, 403));
    if (!y) return red(c.kullanici || api ? 403 : 401);
    if (yalnizYonetici && y.rol !== "yonetici") return red(403);
    if (c.istek.method === "POST" && !y.anahtar && !ayniKaynak(c)) return red(403);
    c.yetki = y;
    c.aktif = "";
    return isleyici(c, params);
  };
}

export function yonetimSayfasi(c, { baslik, govde, geri = "" }) {
  const y = c.yetki;
  const sekme = (yol, ad) => html`<a href="${yol}" class="${c.url.pathname === yol ? "aktif" : ""}">${ad}</a>`;
  return sayfa(c, {
    baslik: `${baslik} · Yönetim`, robots: "noindex",
    govde: html`<div class="kap yonetim-kap">
      <div class="yonetim-ust">
        ${geri ? html`<a class="geri-link" href="${geri}">${ik("geri")}Geri</a>` : ""}
        <h1>${baslik}</h1>
      </div>
      ${geri ? "" : html`<div class="sekmeler">${sekme("/yonetim", "Seriler")}${y.rol === "yonetici" ? [sekme("/yonetim/duyurular", "Duyurular"), sekme("/yonetim/gelir", "Gelir ve erişim"), sekme("/yonetim/okur", "Okur ve mobil"), sekme("/yonetim/yorumlar", "Yorumlar"), sekme("/yonetim/kullanicilar", "Kullanıcılar"), c.ozellik.yaratici ? sekme("/yonetim/basvurular", "Başvurular") : ""] : ""}</div>`}
      ${govde}
    </div>
    <script src="/js/yonetim.js" defer></script>`
  });
}

const secenekler = (nesne, secili) => Object.entries(nesne).map(([d, ad]) => html`<option value="${d}"${String(d) === String(secili) ? ham(" selected") : ""}>${ad}</option>`);

function duyuruFormu(d = {}) {
  return html`<form class="form" method="post" action="/yonetim/duyurular${d.id ? `/${d.id}` : ""}">
    <label class="alan">Başlık<input name="baslik" required maxlength="120" value="${d.baslik || ""}"></label>
    <label class="alan">Duyuru metni<textarea name="metin" required rows="4" maxlength="1800">${d.metin || ""}</textarea></label>
    <div class="form-eylem"><button class="btn btn-ana" type="submit">${d.id ? "Kaydet" : "Yayımla"}</button>
      ${d.id ? html`<a class="btn btn-ikinci" href="/duyurular/${d.id}">Sitede gör</a>
        <button class="btn btn-ikinci" type="submit" name="islem" value="kaldir" formnovalidate>Duyuruyu kaldır</button>` : ""}</div>
  </form>`;
}

async function duyuruYonetimiIc(c, hata = "", girdi = {}) {
  const { results } = await c.env.DB.prepare(`SELECT id, baslik, metin, yayin FROM duyurular
    WHERE kaldirildi IS NULL ORDER BY yayin DESC, id DESC`).all();
  return yonetimSayfasi(c, { baslik: "Duyurular", govde: html`
    ${hata ? html`<div class="uyari" role="alert">${hata}</div>` : ""}
    <section class="panel"><h2>Yeni duyuru</h2>${duyuruFormu(girdi.id ? {} : girdi)}</section>
    ${results.map(d => html`<details class="panel"><summary>${d.baslik} · ${tarihKisa(d.yayin)}</summary>${duyuruFormu(d.id === girdi.id ? girdi : d)}</details>`)}` });
}

export const duyuruYonetimi = korumali(c => duyuruYonetimiIc(c), { yalnizYonetici: true });

async function duyuruKaydet(c, id) {
  const db = c.env.DB;
  const form = await formOku(c);
  if (id && form.get("islem") === "kaldir") {
    await db.prepare("UPDATE duyurular SET kaldirildi = ? WHERE id = ? AND kaldirildi IS NULL").bind(Date.now(), id).run();
    bildir(c, "Duyuru kaldırıldı");
  } else {
    const baslik = String(form.get("baslik") || "").trim();
    const metin = String(form.get("metin") || "").trim();
    if (!baslik || !metin || baslik.length > 120 || metin.length > 1800) {
      return duyuruYonetimiIc(c, "Başlık 1–120, duyuru metni 1–1800 karakter olmalı.", { id, baslik, metin });
    }
    if (id) await db.prepare("UPDATE duyurular SET baslik = ?, metin = ? WHERE id = ? AND kaldirildi IS NULL").bind(baslik, metin, id).run();
    else await db.prepare("INSERT INTO duyurular (baslik, metin, yayin) VALUES (?, ?, ?)").bind(baslik, metin, Date.now()).run();
    bildir(c, id ? "Duyuru güncellendi" : "Duyuru yayımlandı");
  }
  return yonlendir(c, "/yonetim/duyurular");
}

export const duyuruOlustur = korumali(c => duyuruKaydet(c, null), { yalnizYonetici: true });
export const duyuruGuncelle = korumali(async (c, { id }) => {
  const kimlik = tamSayi(id, -1);
  if (!(await c.env.DB.prepare("SELECT 1 FROM duyurular WHERE id = ? AND kaldirildi IS NULL").bind(kimlik).first())) return hataSayfasi(c, 404);
  return duyuruKaydet(c, kimlik);
}, { yalnizYonetici: true });

// ---------- Panel ----------
export const panel = korumali(async c => {
  const y = c.yetki;
  const { results } = await c.env.DB.prepare(
    `SELECT s.id, s.slug, s.ad, s.bicim, s.durum, s.okunma, s.abone_sayisi, s.kapak, s.renk,
       (SELECT COUNT(*) FROM bolumler b WHERE b.seri_id = s.id) AS toplam,
       (SELECT COUNT(*) FROM bolumler b WHERE b.seri_id = s.id AND b.durum = 'yayinda') AS yayinda
     FROM seriler s ${y.rol === "yonetici" ? "" : "WHERE s.sahip_id = ?1"} ORDER BY s.guncelleme DESC`
  ).bind(...(y.rol === "yonetici" ? [] : [y.id])).all();

  let istatistik = "";
  if (y.rol === "yonetici") {
    const db = c.env.DB;
    const [kullanici, okunma, yorum] = await db.batch([
      db.prepare("SELECT COUNT(*) AS n FROM kullanicilar"),
      db.prepare("SELECT COALESCE(SUM(adet), 0) AS n FROM gunluk_okunma WHERE gun >= ?").bind(trGunAnahtari(Date.now() - 6 * GUN_MS)),
      db.prepare("SELECT COUNT(*) AS n FROM yorumlar WHERE olusturma > ?").bind(Date.now() - GUN_MS)
    ]);
    istatistik = html`<div class="istatistik-kutulari">
      <div><b>${sayi(kullanici.results[0].n)}</b><span>Kullanıcı</span></div>
      <div><b>${sayi(okunma.results[0].n)}</b><span>Okunma (7 gün)</span></div>
      <div><b>${sayi(yorum.results[0].n)}</b><span>Yorum (24 saat)</span></div>
      <div><b>${results.length}</b><span>Seri</span></div></div>`;
  }

  return yonetimSayfasi(c, {
    baslik: "Yönetim paneli",
    govde: html`${istatistik}
      <div class="panel">
        <div class="panel-bas"><h3>Seriler</h3><a class="btn btn-ana btn-kucuk" href="/yonetim/seri/yeni">${ik("arti")}Yeni seri</a></div>
        ${results.length ? html`<div class="tablo-kap"><table class="tablo">
          <thead><tr><th>Seri</th><th>Durum</th><th>Bölüm</th><th>Okunma</th><th>Abone</th><th></th></tr></thead>
          <tbody>${results.map(s => html`<tr>
            <td><a class="tablo-seri" href="/yonetim/seri/${s.id}"><img src="${kapakUrl(c, s)}" alt="">${s.ad}${s.bicim === "dikey-dizi" ? " · dizi" : ""}</a></td>
            <td><span class="durum-rozet ${s.durum}">${DURUMLAR[s.durum]}</span></td>
            <td>${s.yayinda} / ${s.toplam}</td><td>${sayi(s.okunma)}</td><td>${sayi(s.abone_sayisi)}</td>
            <td class="sag"><a class="btn btn-ikinci btn-kucuk" href="/yonetim/seri/${s.id}">${ik("duzenle")}Düzenle</a></td></tr>`)}
          </tbody></table></div>`
          : bosDurum("kitap", "Henüz seri yok", "İlk serini ekleyerek başla.")}
      </div>
      ${y.rol === "yonetici" ? html`<div class="panel"><h3>Özellik bayrakları</h3>
        ${Object.entries(c.ozellik).map(([ad, acik]) => html`<div class="bayrak"><span>${ad}</span><b class="${acik ? "acik" : "kapali"}">${acik ? "Açık" : "Kapalı"}</b></div>`)}
        <p class="kucuk-not">Değiştirmek için wrangler.jsonc içindeki OZELLIK_ değişkenleri.</p></div>` : ""}`
  });
});

export const gelirSayfasi = korumali(async c => {
  const db = c.env.DB;
  const test = Number(c.gelistirme);
  const [{ results }, { results: odemeler }, { results: [toplam] }] = await db.batch([
    db.prepare(`SELECT b.id, b.no, b.ad, b.durum, b.erisim, b.fiyat, b.serbest, b.yayin, s.ad AS seri
      FROM bolumler b JOIN seriler s ON s.id = b.seri_id ORDER BY b.yayin DESC, b.id DESC LIMIT 50`),
    db.prepare("SELECT id, kullanici_id, eposta, jeton, tutar, odeme, durum, olusturma FROM odemeler WHERE test = ? ORDER BY olusturma DESC LIMIT 50").bind(test),
    db.prepare(`SELECT COALESCE(SUM(CASE WHEN odeme_zamani > ?1 THEN tutar END), 0) AS ay, COUNT(CASE WHEN odeme_zamani > ?1 THEN 1 END) AS ay_adet,
      COALESCE(SUM(tutar), 0) AS hepsi, COUNT(*) AS adet FROM odemeler WHERE durum = 'odendi' AND test = ?2`).bind(Date.now() - 30 * GUN_MS, test)
  ]);
  const satis = satisDurumu(c.env, c.ozellik, c);
  const panoKok = `https://dashboard.stripe.com/${test ? "test/" : ""}payments/`;
  const durum = (ad, acik) => html`<div class="bayrak"><span>${ad}</span><b class="${acik ? "acik" : "kapali"}">${acik ? "Açık" : "Kapalı"}</b></div>`;
  return yonetimSayfasi(c, {
    baslik: "Gelir ve erişim",
    govde: html`<div class="panel"><h3>Jeton ve bilet</h3>
      ${durum("Jeton cüzdanı ve erken erişim", c.ozellik.jeton)}
      ${durum("Bekle, ücretsiz oku", c.ozellik.bekle)}
      <div class="bayrak"><span>Jeton satışı (Stripe)</span><b class="${satis.acik ? "acik" : "kapali"}">${satis.acik ? (satis.test ? "Açık · test modu" : "Açık") : "Kapalı"}</b></div>
      ${satis.acik ? "" : html`<p class="kucuk-not">Açmak için eksik: ${satis.eksik.join(", ")}. Kurulum README'de, “Jeton satışı (Stripe)” başlığında.</p>`}
      ${c.ozellik.jeton ? html`<div class="form-eylem"><a class="btn btn-ikinci btn-kucuk" href="/yonetim/kullanicilar">Hediye jeton tanımla</a><a class="btn btn-ikinci btn-kucuk" href="/jeton">Cüzdanı gör</a></div>` : ""}
    </div>
    <div class="istatistik-kutulari">
      <div><b>${tutarYaz(toplam.ay)}</b><span>Satış (30 gün)</span></div>
      <div><b>${toplam.ay_adet}</b><span>Sipariş (30 gün)</span></div>
      <div><b>${tutarYaz(toplam.hepsi)}</b><span>Toplam satış</span></div>
      <div><b>${toplam.adet}</b><span>Toplam sipariş</span></div></div>
    <div class="panel"><h3>Son siparişler</h3>
      ${odemeler.length ? html`<div class="tablo-kap"><table class="tablo">
        <thead><tr><th scope="col">Tarih</th><th scope="col">Alıcı</th><th scope="col">Jeton</th><th scope="col">Tutar</th><th scope="col">Durum</th><th scope="col"></th></tr></thead>
        <tbody>${odemeler.map(o => html`<tr><td>${tarihKisa(o.olusturma)}</td>
          <td>${o.eposta}${o.kullanici_id ? "" : " (hesap silindi)"}</td><td>◆ ${o.jeton}</td>
          <td>${o.odeme ? html`<a class="vurgu" href="${panoKok}${o.odeme}" target="_blank" rel="noopener">${tutarYaz(o.tutar)}</a>` : tutarYaz(o.tutar)}</td>
          <td>${ODEME_DURUMLARI[o.durum]}</td>
          <td>${o.durum === "odendi" && o.odeme ? html`<form class="satir-form kucuk" method="post" action="/yonetim/odeme/${o.id}/iade">
            <label class="onay"><input type="checkbox" name="onay" value="1" required><span>Eminim</span></label>
            <button class="btn btn-ikinci btn-kucuk" type="submit">İade et</button></form>` : ""}</td></tr>`)}</tbody>
        </table></div>
        <p class="kucuk-not">Tutarlar Stripe kesintisi düşülmeden, iadeler hariç. İade, parayı karta geri gönderir ve jetonu okurun bakiyesinden düşer.</p>`
        : html`<p>Henüz sipariş yok.</p>`}
    </div>
    <div class="panel"><h3>Son bölümlerin erişim ayarları</h3><p class="kucuk-not">Webtoon takvimi · ${WEBTOON_KURALI}</p>
      ${results.length ? html`<div class="tablo-kap"><table class="tablo">
        <thead><tr><th scope="col">Bölüm</th><th scope="col">Durum</th><th scope="col">Erişim</th><th scope="col">Jeton</th><th scope="col">Ücretsiz yayın</th><th scope="col"></th></tr></thead>
        <tbody>${results.map(b => html`<tr><td>${b.seri} · ${b.no}${b.ad ? ` · ${b.ad}` : ""}</td>
          <td>${b.durum === "taslak" ? "Taslak" : b.yayin > Date.now() ? "Zamanlanmış" : "Yayında"}</td>
          <td>${erisimAdi(b)}</td><td>${erisimAdi(b) !== ERISIMLER.ucretsiz && b.fiyat > 0 ? b.fiyat : "—"}</td>
          <td>${b.erisim === "erken" && b.serbest ? tarihKisa(b.serbest) : "—"}</td>
          <td><a class="btn btn-ikinci btn-kucuk" href="/yonetim/bolum/${b.id}#erisim">Takvimi gör</a></td></tr>`)}</tbody>
        </table></div>` : html`<p>Henüz bölüm yok. Seri sayfasından bir bölüm oluşturabilirsin.</p>`}
    </div>`
  });
}, { yalnizYonetici: true });

// POST /yonetim/odeme/:id/iade: Stripe'ta iade et, jetonu geri al
export const odemeIade = korumali(async (c, { id }) => {
  const form = await formOku(c);
  const s = await siparisGetir(c.env, id);
  if (!s) return hataSayfasi(c, 404);
  if (s.durum !== "odendi" || !s.odeme) bildir(c, "Yalnızca ödenmiş siparişler iade edilebilir.");
  else if (form.get("onay") !== "1") bildir(c, "İade için onay kutusunu işaretle.");
  else if (stripeTestModu(c.env) !== Boolean(s.test) || Boolean(s.test) !== c.gelistirme) bildir(c, "Siparişin Stripe ortamı mevcut anahtarla eşleşmiyor.");
  else {
    try {
      const iade = await iadeEt(c.env, s);
      if (iade.status === "succeeded" && await tamIadeyiIsle(c.env, s, s.odeme)) {
        bildir(c, `${tutarYaz(s.tutar)} iade durumu kaydedildi. Jeton bakiyesi güncellendi.`);
      } else if (["failed", "canceled"].includes(iade.status)) {
        bildir(c, "Stripe iadeyi tamamlayamadı. Ayrıntıyı Stripe panelinden kontrol et.");
      } else {
        bildir(c, "İade isteği Stripe'a iletildi. Jetonlar tam iade onaylanınca bakiyeden düşecek.");
      }
    } catch (hata) {
      console.error(JSON.stringify({ olay: "iade_hatasi", siparis: s.id, hata: String(hata) }));
      bildir(c, "İade durumu alınamadı. İadeyi tekrar denemeden önce Stripe panelini kontrol et.");
    }
  }
  return yonlendir(c, "/yonetim/gelir");
}, { yalnizYonetici: true });

// ---------- Seri formu ----------
function seriFormu(c, s, { hata = "", seriListesi = [] } = {}) {
  const y = c.yetki;
  const yeni = !s.id;
  const durumSecenek = y.rol === "yonetici" || (s.durum && s.durum !== "taslak") ? DURUMLAR : { taslak: DURUMLAR.taslak };
  return html`<form class="form" method="post" action="${yeni ? "/yonetim/seri/yeni" : `/yonetim/seri/${s.id}`}">
    ${hata ? html`<div class="uyari" role="alert">${hata}</div>` : ""}
    <div class="iki-sutun">
      <div class="alan"><label for="ad">Seri adı</label><input id="ad" name="ad" required maxlength="120" value="${s.ad || ""}"></div>
      <div class="alan"><label for="slug">Adres (slug)</label><input id="slug" name="slug" maxlength="80" pattern="[a-z0-9-]{2,80}" value="${s.slug || ""}" placeholder="boş bırakılırsa addan üretilir"><small>/seri/<b>${s.slug || "seri-adi"}</b></small></div>
      <div class="alan"><label for="yazar">Yazar / çizer imzası</label><input id="yazar" name="yazar" required maxlength="80" value="${s.yazar || c.kullanici?.ad || ""}"></div>
      <div class="alan"><label for="bicim">Biçim</label><select id="bicim" name="bicim">
        <option value="webtoon">Webtoon (dikey kaydırma)</option>
        <option value="dikey-dizi"${s.bicim === "dikey-dizi" ? ham(" selected") : ""}${c.ozellik.dikeyDizi || s.bicim === "dikey-dizi" ? "" : ham(" disabled")}>Dikey dizi (video)${c.ozellik.dikeyDizi ? "" : " · kapalı"}</option></select></div>
    </div>
    <div class="alan"><label for="ozet">Kısa özet</label><textarea id="ozet" name="ozet" rows="2" maxlength="300" required>${s.ozet || ""}</textarea><small>Kartlarda ve arama sonuçlarında görünür. En fazla 300 karakter.</small></div>
    <div class="alan"><label for="aciklama">Hikâye</label><textarea id="aciklama" name="aciklama" rows="5" maxlength="4000">${s.aciklama || ""}</textarea></div>
    <div class="alan"><label>Türler (en fazla 3)</label><div class="cip-secim">${TURLER.map(t => html`<label class="cip"><input type="checkbox" name="turler" value="${t}"${(s.turler || []).includes(t) ? ham(" checked") : ""}>${t}</label>`)}</div></div>
    <div class="iki-sutun">
      <div class="alan"><label for="durum">Durum</label><select id="durum" name="durum">${secenekler(durumSecenek, s.durum || "taslak")}</select>
        ${y.rol !== "yonetici" && (!s.durum || s.durum === "taslak") ? html`<small>Yeni seriler yönetici onayından sonra yayına alınır.</small>` : ""}</div>
      <div class="alan"><label for="gun">Yayın günü</label><select id="gun" name="gun"><option value="">Belirsiz</option>${[1, 2, 3, 4, 5, 6, 0].map(g => html`<option value="${g}"${s.gun === g ? ham(" selected") : ""}>${GUNLER[g]}</option>`)}</select></div>
      <div class="alan"><label for="yas">Yaş sınırı</label><select id="yas" name="yas">${YASLAR.map(a => html`<option${(s.yas || "13+") === a ? ham(" selected") : ""}>${a}</option>`)}</select></div>
      <div class="alan"><label for="renk">Vurgu rengi</label><input id="renk" name="renk" type="color" value="${hexRenk(s.renk)}"><small>Kapak yüklenmeden önce yer tutucuda kullanılır.</small></div>
      <div class="alan"><label for="uyarlama">Uyarlandığı seri</label><select id="uyarlama" name="uyarlama_id"><option value="">Yok</option>${seriListesi.filter(x => x.id !== s.id).map(x => html`<option value="${x.id}"${s.uyarlama_id === x.id ? ham(" selected") : ""}>${x.ad}</option>`)}</select><small>Ör. dikey dizi, kaynak webtoon'u gösterir.</small></div>
      <div class="alan"><label for="uretim">Üretim notu</label><input id="uretim" name="uretim" maxlength="200" value="${s.uretim || ""}"><small>Boşsa sitede görünmez.</small></div>
    </div>
    ${y.rol === "yonetici" ? html`<div class="iki-sutun">
      <label class="onay"><input type="checkbox" name="orijinal" value="1"${s.orijinal ? ham(" checked") : ""}><span>${c.env.SITE_ADI} Orijinal rozeti</span></label>
      <label class="onay"><input type="checkbox" name="one_cikan" value="1"${s.one_cikan ? ham(" checked") : ""}><span>Ana sayfa vitrininde göster</span></label>
      <div class="alan"><label for="sahip">Sahip hesabın e-postası</label><input id="sahip" name="sahip_eposta" type="email" value="${s.sahip_eposta || ""}" placeholder="boşsa değişmez"><small>Yaratıcı bu seriyi kendi panelinden yönetir.</small></div>
      <div class="alan"><label for="discord_rol_id">Discord seri rolü kimliği</label><input id="discord_rol_id" name="discord_rol_id" inputmode="numeric" pattern="[1-9][0-9]{16,19}" value="${s.discord_rol_id || ""}"><small>Boşsa bot seri rolünü oluşturur.</small></div>
    </div>` : ""}
    <div class="form-eylem"><button class="btn btn-ana" type="submit">${yeni ? "Seriyi oluştur" : "Kaydet"}</button>${s.id && s.durum !== "taslak" ? html`<a class="btn btn-ikinci" href="${seriUrl(s)}" target="_blank">Sitede gör</a>` : ""}</div>
  </form>`;
}

// Formdan ya da JSON'dan gelen seri alanlarını doğrular. Döner: { veri } ya da { hata }
async function seriVerisi(c, girdi, mevcut) {
  const y = c.yetki;
  const ad = String(girdi.ad || "").trim().slice(0, 120);
  if (!ad) return { hata: "Seri adı gerekli." };
  const slug = slugla(girdi.slug || mevcut?.slug || ad);
  if (!/^[a-z0-9-]{2,80}$/.test(slug)) return { hata: "Adres en az 2 karakter olmalı (a-z, 0-9, tire)." };
  const cakisan = await c.env.DB.prepare("SELECT id FROM seriler WHERE slug = ?").bind(slug).first();
  if (cakisan && cakisan.id !== mevcut?.id) return { hata: "Bu adres başka bir seride kullanılıyor." };
  const turler = [].concat(girdi.turler || []).filter(t => TURLER.includes(t)).slice(0, 3);
  let durum = DURUMLAR[girdi.durum] ? girdi.durum : "taslak";
  if (y.rol !== "yonetici" && (!mevcut || mevcut.durum === "taslak")) durum = "taslak";
  const bicim = girdi.bicim === "dikey-dizi" && (c.ozellik.dikeyDizi || mevcut?.bicim === "dikey-dizi") ? "dikey-dizi" : "webtoon";
  const gun = girdi.gun === "" || girdi.gun == null ? null : tamSayi(girdi.gun, -1);
  const uyarlama = girdi.uyarlama_id ? tamSayi(girdi.uyarlama_id) : null;
  const veri = {
    slug, ad, bicim, durum, turler: JSON.stringify(turler),
    yazar: String(girdi.yazar || "").trim().slice(0, 80) || c.kullanici?.ad || c.env.SITE_ADI,
    ozet: String(girdi.ozet || "").trim().slice(0, 300),
    aciklama: String(girdi.aciklama || "").trim().slice(0, 4000),
    yas: YASLAR.includes(girdi.yas) ? girdi.yas : "13+",
    gun: gun >= 0 && gun <= 6 ? gun : null,
    renk: hexRenk(girdi.renk),
    uyarlama_id: uyarlama && uyarlama !== mevcut?.id ? uyarlama : null,
    uretim: String(girdi.uretim || "").trim().slice(0, 200),
    orijinal: y.rol === "yonetici" ? (EVET.includes(girdi.orijinal) ? 1 : 0) : mevcut?.orijinal || 0,
    one_cikan: y.rol === "yonetici" ? (EVET.includes(girdi.one_cikan) ? 1 : 0) : mevcut?.one_cikan || 0,
    sahip_id: mevcut ? mevcut.sahip_id : y.id
  };
  if (y.rol === "yonetici" && girdi.sahip_eposta) {
    const sahip = await c.env.DB.prepare("SELECT id FROM kullanicilar WHERE eposta = ?").bind(String(girdi.sahip_eposta).trim().toLowerCase()).first();
    if (!sahip) return { hata: "Sahip olarak yazılan e-postayla bir hesap yok." };
    veri.sahip_id = sahip.id;
  }
  if (y.rol === "yonetici" && Object.hasOwn(girdi, "discord_rol_id")) {
    const rol = String(girdi.discord_rol_id ?? "").trim();
    if (rol && (!discordKimligi(rol) || rol === c.env.DISCORD_SUNUCU_ID)) return { hata: "Geçerli bir Discord seri rolü kimliği gir." };
    if (rol && await c.env.DB.prepare("SELECT 1 FROM seriler WHERE discord_rol_id = ? AND id != ?").bind(rol, mevcut?.id ?? -1).first()) {
      return { hata: "Bu Discord rolü başka bir seriye bağlı." };
    }
    veri.discord_rol_id = rol || null;
  }
  if (veri.uyarlama_id && !(await c.env.DB.prepare("SELECT 1 FROM seriler WHERE id = ?").bind(veri.uyarlama_id).first())) veri.uyarlama_id = null;
  return { veri };
}

const formNesnesi = form => {
  const nesne = {};
  for (const [k, v] of form.entries()) {
    if (k === "turler") (nesne.turler ||= []).push(v);
    else nesne[k] = v;
  }
  return nesne;
};

async function seriKaydet(c, veri, mevcut) {
  const simdi = Date.now();
  const alanlar = Object.keys(veri);
  if (mevcut) {
    await c.env.DB.prepare(`UPDATE seriler SET ${alanlar.map(a => `${a} = ?`).join(", ")}, guncelleme = ? WHERE id = ?`)
      .bind(...alanlar.map(a => veri[a]), simdi, mevcut.id).run();
    return mevcut.id;
  }
  const sonuc = await c.env.DB.prepare(`INSERT INTO seriler (${alanlar.join(", ")}, olusturma, guncelleme) VALUES (${alanlar.map(() => "?").join(", ")}, ?, ?)`)
    .bind(...alanlar.map(a => veri[a]), simdi, simdi).run();
  return sonuc.meta.last_row_id;
}

const tumSeriler = async c => (await c.env.DB.prepare("SELECT id, ad FROM seriler ORDER BY ad").all()).results;

export const seriYeniSayfa = korumali(async c => yonetimSayfasi(c, {
  baslik: "Yeni seri", geri: "/yonetim",
  govde: html`<div class="panel">${seriFormu(c, {}, { seriListesi: await tumSeriler(c) })}</div>`
}));

export const seriOlustur = korumali(async c => {
  const girdi = formNesnesi(await formOku(c));
  const { veri, hata } = await seriVerisi(c, girdi, null);
  if (hata) return yonetimSayfasi(c, { baslik: "Yeni seri", geri: "/yonetim", govde: html`<div class="panel">${seriFormu(c, { ...girdi, turler: [].concat(girdi.turler || []) }, { hata, seriListesi: await tumSeriler(c) })}</div>` });
  const id = await seriKaydet(c, veri, null);
  bildir(c, "Seri oluşturuldu. Şimdi kapak görsellerini yükle.");
  return yonlendir(c, `/yonetim/seri/${id}`);
});

async function yetkiliSeri(c, id) {
  const s = await V.seriIdIleGetir(c.env, tamSayi(id));
  return seriYetkisi(c.yetki, s) ? s : null;
}

async function seriDuzenleIc(c, { id }, hata = "", girdi = null) {
  const s = await yetkiliSeri(c, id);
  if (!s) return hataSayfasi(c, 404);
  const sahip = s.sahip_id ? await c.env.DB.prepare("SELECT eposta FROM kullanicilar WHERE id = ?").bind(s.sahip_id).first() : null;
  const bolumler = await V.seriBolumleri(c.env, s.id, { taslakDahil: true });
  const gorsel = (tur, ad, aciklama) => html`<div class="gorsel-kutu">
    <div class="gorsel-onizleme ${tur}">${s[tur] ? html`<img src="${medyaUrl(c, s[tur])}" alt="">` : html`<span>Yok</span>`}</div>
    <div><b>${ad}</b><small>${aciklama}</small>
      <label class="btn btn-ikinci btn-kucuk">${ik("yukle")}Yükle<input type="file" accept="image/jpeg,image/png" class="sr" data-gorsel-yukle="/yonetim/api/seri/${s.id}/gorsel/${tur}"></label></div></div>`;
  return yonetimSayfasi(c, {
    baslik: s.ad, geri: "/yonetim",
    govde: html`<div class="yonetim-izgara">
      <div class="panel"><h3>Seri bilgileri</h3>${seriFormu(c, girdi ? { ...s, ...girdi } : { ...s, sahip_eposta: sahip?.eposta || "" }, { hata, seriListesi: await tumSeriler(c) })}</div>
      <div class="yan">
        <div class="panel"><h3>Görseller</h3>
          ${gorsel("kapak", "Kapak", "2:3 dikey, en az 600×900. Kartlarda ve seri sayfasında.")}
          ${gorsel("kare", "Kare", "1:1, en az 480×480. Listelerde ve sıralamada.")}
          ${gorsel("afis", "Afiş", "16:9 yatay, en az 1200×675. Ana sayfa vitrininde.")}
          <p class="kucuk-not">Küçük görsellerde yazı kullanma; telefonda okunmaz.</p>
        </div>
      </div>
    </div>
    <div class="panel">
      <div class="panel-bas"><h3>Bölümler</h3><a class="btn btn-ana btn-kucuk" href="/yonetim/seri/${s.id}/bolum/yeni">${ik("arti")}Yeni bölüm</a></div>
      ${bolumler.length ? html`<div class="tablo-kap"><table class="tablo">
        <thead><tr><th>No</th><th>Ad</th><th>Durum</th><th>Yayın</th><th>Erişim</th><th>${dikeyMi(s) ? "Video" : "Dilim"}</th><th>Okunma</th><th></th></tr></thead>
        <tbody>${bolumler.map(b => html`<tr>
          <td>${b.no}</td><td>${b.ad || "-"}</td>
          <td><span class="durum-rozet ${b.durum}">${b.durum === "yayinda" ? (b.yayin > Date.now() ? "Zamanlandı" : "Yayında") : "Taslak"}</span></td>
          <td>${tarihKisa(b.yayin)}</td><td>${erisimAdi(b)}${erisimAdi(b) !== ERISIMLER.ucretsiz && b.fiyat ? ` · ◆${b.fiyat}` : ""}</td>
          <td>${dikeyMi(s) ? (b.video_url ? "Var" : "Yok") : b.sayfa_sayisi}</td><td>${sayi(b.okunma)}</td>
          <td class="sag"><a class="btn btn-ikinci btn-kucuk" href="/yonetim/bolum/${b.id}">${ik("duzenle")}Düzenle</a></td></tr>`)}
        </tbody></table></div>` : bosDurum("kitap", "Henüz bölüm yok", "İlk bölümü ekle, dilimlerini yükle ve yayın zamanını seç.")}
    </div>`
  });
}
export const seriDuzenleSayfa = korumali((c, params) => seriDuzenleIc(c, params));

export const seriGuncelle = korumali(async (c, params) => {
  const s = await yetkiliSeri(c, params.id);
  if (!s) return hataSayfasi(c, 404);
  const girdi = formNesnesi(await formOku(c));
  const { veri, hata } = await seriVerisi(c, girdi, s);
  if (hata) return seriDuzenleIc(c, params, hata, { ...girdi, turler: [].concat(girdi.turler || []) });
  await seriKaydet(c, veri, s);
  bildir(c, "Seri kaydedildi");
  return yonlendir(c, `/yonetim/seri/${s.id}`);
});

// ---------- Bölüm formu ----------
const erisimAdi = b => b.erisim === "erken" && b.serbest <= Date.now() ? ERISIMLER.ucretsiz : ERISIMLER[b.erisim];

function bolumFormu(c, s, b, { hata = "" } = {}) {
  const yeni = !b.id;
  const dikey = dikeyMi(s);
  const yonetici = c.yetki.rol === "yonetici";
  return html`<form class="form" method="post" action="${yeni ? `/yonetim/seri/${s.id}/bolum/yeni` : `/yonetim/bolum/${b.id}`}">
    ${hata ? html`<div class="uyari" role="alert">${hata}</div>` : ""}
    <div class="iki-sutun">
      <div class="alan"><label for="no">Bölüm no</label><input id="no" name="no" type="number" min="1" max="10000" required value="${b.no ?? ""}"></div>
      <div class="alan"><label for="ad">Bölüm adı</label><input id="ad" name="ad" maxlength="120" value="${b.ad || ""}" placeholder="İsteğe bağlı"></div>
      <div class="alan"><label for="yayin">Yayın zamanı (Türkiye saati)</label><input id="yayin" name="yayin" type="datetime-local" required value="${girdiTarihi(b.yayin ?? Date.now())}"><small>${dikey ? "Gelecek bir zaman seçersen bölüm o an kendiliğinden açılır." : "En erken yayın saatini seç. Kesin takvim kaydettiğinde görünür."}</small></div>
      <div class="alan"><label for="durum">Durum</label><select id="durum" name="durum">${secenekler({ taslak: "Taslak (gizli)", yayinda: "Yayında / zamanlanmış" }, b.durum || "taslak")}</select></div>
      ${dikey && yonetici ? html`
        <div class="alan"><label for="erisim">Erişim</label><select id="erisim" name="erisim">${secenekler(ERISIMLER, b.erisim || "ucretsiz")}</select>
          <small>Erken erişim seçersen bölüm belirlediğin tarihte herkese açılır. Bekle-ücretsizde ilk bilet hazırdır, yenisi ${BILET_SAAT} saat sonra gelir.</small></div>
        <div class="alan"><label for="fiyat">Jeton fiyatı</label><input id="fiyat" name="fiyat" type="number" min="0" max="1000" value="${b.fiyat ?? 0}"><small>Bekle-ücretsizde 0 girersen bölüm yalnızca ücretsiz biletle açılır.</small></div>
        <div class="alan"><label for="serbest">Erken erişimde herkese ücretsiz olacağı zaman</label><input id="serbest" name="serbest" type="datetime-local" value="${girdiTarihi(b.serbest)}"><small>Boşsa yayından 7 gün sonra.</small></div>` : ""}
      ${dikey ? html`
        <div class="alan"><label for="video_url">Video adresi (https)</label><input id="video_url" name="video_url" type="url" value="${b.video_url || ""}" placeholder="https://..."></div>
        <div class="alan"><label for="video_sure">Süre (saniye)</label><input id="video_sure" name="video_sure" type="number" min="1" max="3600" value="${b.video_sure ?? ""}"></div>` : ""}
    </div>
    ${dikey ? "" : b.erisim === "ucretli" ? html`<div class="alan" id="erisim"><b>Ücretli bölüm · ${b.fiyat} jeton</b><small>Otomatik ücretsiz yayın tarihi yok.</small></div>` : html`<div class="alan" id="erisim"><b>Otomatik erişim</b>
      <small>${WEBTOON_KURALI}</small>
      ${b.serbest && b.durum === "yayinda" ? html`<small>Ücretsiz yayın · ${girdiTarihi(b.serbest).replace("T", " ")} (Türkiye saati)</small>` : ""}
    </div>`}
    <div class="alan">
      <label for="aciklama">Bölüm açıklaması</label>
      <textarea id="aciklama" name="aciklama" rows="2" maxlength="280" aria-describedby="bolum-aciklama-yardim">${b.aciklama || ""}</textarea>
      <small id="bolum-aciklama-yardim">Bölümü bir iki cümleyle tanıt. Sürprizleri açık etme. Bu metin okuma sayfasında ve arama açıklamasında kullanılır.</small>
    </div>
    <div class="form-eylem"><button class="btn btn-ana" type="submit">${yeni ? "Bölümü oluştur" : "Kaydet"}</button>
      ${b.id ? html`<a class="btn btn-ikinci" href="/yonetim/bolum/${b.id}/onizle" target="_blank">${ik("goz")}Önizle</a>` : ""}</div>
  </form>`;
}

async function bolumVerisi(c, s, girdi, mevcut) {
  const no = tamSayi(girdi.no, 0);
  if (no < 1 || no > 10000) return { hata: "Bölüm numarası 1 ile 10000 arasında olmalı." };
  const cakisan = await c.env.DB.prepare("SELECT id FROM bolumler WHERE seri_id = ? AND no = ?").bind(s.id, no).first();
  if (cakisan && cakisan.id !== mevcut?.id) return { hata: `Bu seride ${no}. bölüm zaten var.` };
  const yayin = typeof girdi.yayin === "number" ? girdi.yayin : girdidenZaman(girdi.yayin) ?? Date.parse(girdi.yayin);
  if (!Number.isFinite(yayin)) return { hata: "Yayın zamanı geçersiz." };
  const yonetici = c.yetki.rol === "yonetici";
  const erisim = yonetici && ERISIMLER[girdi.erisim] ? girdi.erisim : mevcut?.erisim || "ucretsiz";
  const serbestGirdi = typeof girdi.serbest === "number" ? girdi.serbest : girdidenZaman(girdi.serbest);
  const veri = {
    no, ad: String(girdi.ad || "").trim().slice(0, 120),
    aciklama: String(girdi.aciklama ?? mevcut?.aciklama ?? "").trim().slice(0, 280),
    durum: girdi.durum === "yayinda" ? "yayinda" : "taslak",
    yayin, erisim,
    fiyat: erisim === "ucretsiz" ? 0 : yonetici ? Math.min(1000, Math.max(0, tamSayi(girdi.fiyat, 0))) : mevcut?.fiyat || 0,
    serbest: erisim === "erken" ? serbestGirdi ?? yayin + 7 * GUN_MS : null,
    video_url: dikeyMi(s) ? guvenliUrl(girdi.video_url) || null : null,
    video_sure: dikeyMi(s) && girdi.video_sure ? Math.min(3600, Math.max(1, tamSayi(girdi.video_sure, 0))) : null
  };
  if (!dikeyMi(s)) {
    // Yeni bir taslağı ücretli yayımlamak için yönetici açıkça talep etmeli.
    // Mevcut bölümler ve eski yükleme betikleri otomatik takvimde kalır.
    if (girdi.ozelUcretli === true) {
      if (!yonetici || !mevcut || mevcut.durum !== "taslak" || mevcut.ilk_yayim != null ||
          mevcut.no !== no || no <= 1 || !mevcut.sayfa_sayisi || !mevcut.kucuk ||
          veri.durum !== "yayinda" || !c.ozellik.jeton) {
        return { hata: "Yalnızca yayına hazır, daha önce yayımlanmamış taslak ücretli açılabilir." };
      }
      return { veri: { ...veri, erisim: "ucretli", fiyat: ERKEN_FIYAT, serbest: null } };
    }
    if (mevcut?.erisim === "ucretli") {
      if (mevcut.no !== no) return { hata: "Ücretli bölümün numarası değiştirilemez." };
      return { veri: { ...veri, yayin: mevcut.yayin, erisim: "ucretli", fiyat: mevcut.fiyat, serbest: null } };
    }
    // Panel yalnızca dakikayı gösterir. Başlık düzeltmesi takvimi değiştirmesin.
    const ayniZaman = mevcut && (yayin === mevcut.yayin || girdi.yayin === girdiTarihi(mevcut.yayin));
    if (mevcut?.no === no && ayniZaman && mevcut.durum === "yayinda") {
      return { veri: { ...veri, yayin: mevcut.yayin, erisim: mevcut.erisim, fiyat: mevcut.fiyat, serbest: mevcut.serbest } };
    }
    if (mevcut?.durum === "yayinda" && mevcut.yayin <= Date.now() && (mevcut.no > UCRETSIZ_BOLUM || no > UCRETSIZ_BOLUM)) {
      return { hata: "Yayımlanmış bölümün numarası ve yayın zamanı değiştirilemez." };
    }
    let onceki;
    if (veri.durum === "yayinda" && no > UCRETSIZ_BOLUM) {
      const stok = await c.env.DB.prepare(`SELECT COUNT(*) adet, MAX(yayin) yayin, MAX(serbest) serbest
        FROM bolumler WHERE seri_id = ? AND no BETWEEN 1 AND ? AND durum = 'yayinda' AND id != ?`)
        .bind(s.id, no - 1, mevcut?.id ?? -1).first();
      if (stok.adet !== no - 1) return { hata: "Erken erişim için önce eksik bölümleri yayımla veya zamanla." };
      onceki = stok;
    }
    const plan = webtoonTakvimi(no, yayin, onceki);
    if (veri.durum === "yayinda" && no >= UCRETSIZ_BOLUM) {
      const sonraki = await c.env.DB.prepare("SELECT yayin, serbest FROM bolumler WHERE seri_id = ? AND no = ? AND durum = 'yayinda' AND id != ?")
        .bind(s.id, no + 1, mevcut?.id ?? -1).first();
      if (sonraki && (sonraki.yayin < plan.yayin || sonraki.serbest < (plan.serbest ?? plan.yayin) + 7 * GUN_MS)) {
        return { hata: "Bu tarih sonraki bölümle çakışıyor. Önce sonraki bölümün takvimini düzenle." };
      }
    }
    return { veri: { ...veri, ...plan } };
  }
  if (veri.erisim !== "ucretsiz" && veri.fiyat < 1 && veri.erisim !== "bekle") return { hata: "Ücretli erişim için jeton fiyatı en az 1 olmalı." };
  if (veri.erisim === "erken" && veri.serbest <= yayin) return { hata: "Ücretsiz yayın zamanı, erken erişim başlangıcından sonra olmalı." };
  return { veri };
}

async function bolumKaydet(c, s, veri, mevcut) {
  if (!mevcut?.ilk_yayim) {
    if (mevcut?.durum === "yayinda") veri.ilk_yayim = mevcut.olusturma;
    else if (veri.durum === "yayinda") veri.ilk_yayim = Date.now();
  }
  const alanlar = Object.keys(veri);
  if (mevcut) {
    await c.env.DB.prepare(`UPDATE bolumler SET ${alanlar.map(a => `${a} = ?`).join(", ")} WHERE id = ?`).bind(...alanlar.map(a => veri[a]), mevcut.id).run();
    await c.env.DB.prepare("UPDATE seriler SET guncelleme = ? WHERE id = ?").bind(Date.now(), s.id).run();
    return mevcut.id;
  }
  const sonuc = await c.env.DB.prepare(`INSERT INTO bolumler (seri_id, ${alanlar.join(", ")}, olusturma) VALUES (?, ${alanlar.map(() => "?").join(", ")}, ?)`)
    .bind(s.id, ...alanlar.map(a => veri[a]), Date.now()).run();
  await c.env.DB.prepare("UPDATE seriler SET guncelleme = ? WHERE id = ?").bind(Date.now(), s.id).run();
  return sonuc.meta.last_row_id;
}

export const bolumYeniSayfa = korumali(async (c, { id }) => {
  const s = await yetkiliSeri(c, id);
  if (!s) return hataSayfasi(c, 404);
  const son = await c.env.DB.prepare("SELECT MAX(no) AS n FROM bolumler WHERE seri_id = ?").bind(s.id).first();
  return yonetimSayfasi(c, { baslik: `${s.ad} · Yeni bölüm`, geri: `/yonetim/seri/${s.id}`, govde: html`<div class="panel">${bolumFormu(c, s, { no: (son?.n || 0) + 1 })}</div>` });
});

export const bolumOlustur = korumali(async (c, { id }) => {
  const s = await yetkiliSeri(c, id);
  if (!s) return hataSayfasi(c, 404);
  const girdi = formNesnesi(await formOku(c));
  const { veri, hata } = await bolumVerisi(c, s, girdi, null);
  if (hata) return yonetimSayfasi(c, { baslik: `${s.ad} · Yeni bölüm`, geri: `/yonetim/seri/${s.id}`, govde: html`<div class="panel">${bolumFormu(c, s, { ...girdi, yayin: girdidenZaman(girdi.yayin) ?? Date.now() }, { hata })}</div>` });
  const bid = await bolumKaydet(c, s, veri, null);
  bildir(c, "Bölüm oluşturuldu. Şimdi dilimleri yükle.");
  return yonlendir(c, `/yonetim/bolum/${bid}`);
});

async function yetkiliBolum(c, id) {
  const b = await c.env.DB.prepare("SELECT * FROM bolumler WHERE id = ?").bind(tamSayi(id)).first();
  if (!b) return {};
  const s = await V.seriIdIleGetir(c.env, b.seri_id);
  return seriYetkisi(c.yetki, s) ? { s, b } : {};
}

async function bolumDuzenleIc(c, { id }, hata = "", girdi = null) {
  const { s, b } = await yetkiliBolum(c, id);
  if (!b) return hataSayfasi(c, 404);
  const sayfalar = await V.bolumSayfalari(c.env, b.id, { yonetim: true });
  const dikey = dikeyMi(s);
  return yonetimSayfasi(c, {
    baslik: `${s.ad} · Bölüm ${b.no}`, geri: `/yonetim/seri/${s.id}`,
    govde: html`<div class="yonetim-izgara">
      <div class="panel"><h3>Bölüm bilgileri</h3>${bolumFormu(c, s, girdi ? { ...b, ...girdi } : b, { hata })}</div>
      <div class="yan">
        <div class="panel"><h3>Küçük resim</h3>
          <div class="gorsel-kutu"><div class="gorsel-onizleme kare">${b.kucuk ? html`<img src="${medyaUrl(c, b.kucuk)}" alt="">` : html`<span>Yok</span>`}</div>
            <div><b>Bölüm listesindeki görsel</b><small>1:1, en az 320×320, yazısız.</small>
              <label class="btn btn-ikinci btn-kucuk">${ik("yukle")}Yükle<input type="file" accept="image/jpeg,image/png" class="sr" data-gorsel-yukle="/yonetim/api/bolum/${b.id}/kucuk"></label></div></div>
        </div>
        <div class="panel tehlike"><h3>Bölümü sil</h3>
          <form class="form" method="post" action="/yonetim/bolum/${b.id}/sil">
            <label class="onay"><input type="checkbox" name="onay" value="1" required><span>Bölüm, dilimleri, yorumları ve okuma kayıtları kalıcı olarak silinsin.</span></label>
            <button class="btn btn-tehlike btn-kucuk" type="submit">Bölümü sil</button></form></div>
      </div>
    </div>
    ${dikey ? "" : html`<div class="panel" data-sayfa-yukleyici data-bolum="${b.id}" data-genislik="${SINIR.genislik}" data-maks-yukseklik="${SINIR.maksYukseklik}" data-maks-dosya="${SINIR.maksDosya}" data-maks-toplam="${SINIR.maksToplam}" data-maks-gorsel="${SINIR.maksGorsel}">
      <div class="panel-bas"><h3>Dilimler (${sayfalar.length})</h3>${sayfalar.length ? html`<a class="btn btn-ikinci btn-kucuk" href="/yonetim/bolum/${b.id}/onizle" target="_blank">${ik("goz")}Okuyucuda önizle</a>` : ""}</div>
      <label class="birak" data-birak><input type="file" accept="image/jpeg,image/png" multiple class="sr" data-dosyalar>
        ${ik("yukle")}<b>Dilimleri sürükle ya da seç</b>
        <span>${SINIR.genislik} px genişlik · en fazla ${SINIR.maksYukseklik} px yükseklik · dosya başına 2 MB · toplam 20 MB · en fazla ${SINIR.maksGorsel} görsel. Dosya adı sırası okunma sırasıdır.</span></label>
      <div data-denetim></div>
      ${sayfalar.length ? html`<p class="kucuk-not">Yeni dilim yüklemek mevcut ${sayfalar.length} dilimin yerini alır.</p>
        <form class="form kart-izin" method="post" action="/yonetim/bolum/${b.id}/kartlar">
          <h3>Paylaşılabilir sahne kartları</h3>
          <p class="kucuk-not">İşaretli sayfalar bölüm herkese ücretsiz açıldığında tek tek paylaşılabilir. Orijinal serilerde tüm sayfalar başlangıçta seçilidir. Paylaşımı kapatmak için işareti kaldırıp kaydet. Diğer serilerde yalnızca paylaşım izni aldığın sayfaları işaretle.</p>
          <div class="dilim-seridi">${sayfalar.map(p => html`<label>
            <img src="${bolumDilimUrl(p.anahtar)}" alt="" loading="lazy">
            <span><input type="checkbox" name="gorsel" value="${p.anahtar}"${p.kart ? ham(" checked") : ""}> Dilim ${p.sira}</span>
          </label>`)}</div>
          <button class="btn btn-ikinci" type="submit" name="kaydet" value="1">Kart izinlerini kaydet</button>
        </form>` : ""}
    </div>`}`
  });
}
export const bolumDuzenleSayfa = korumali((c, params) => bolumDuzenleIc(c, params));

export const kartlariKaydet = korumali(async (c, { id }) => {
  const { s, b } = await yetkiliBolum(c, id);
  if (!b || dikeyMi(s)) return hataSayfasi(c, 404);
  const form = await formOku(c);
  const secim = form.getAll("gorsel");
  if (form.get("kaydet") !== "1" || secim.length > SINIR.maksGorsel) return hataSayfasi(c, 400);
  const db = c.env.DB;
  await db.batch([
    db.prepare("DELETE FROM sahne_kartlari WHERE bolum_id = ?").bind(b.id),
    db.prepare(`INSERT INTO sahne_kartlari (bolum_id, sira, anahtar, paylas)
      SELECT bolum_id, sira, anahtar, anahtar IN (SELECT value FROM json_each(?2))
      FROM bolum_sayfalari WHERE bolum_id = ?1 AND (anahtar IN (SELECT value FROM json_each(?2))) != ?3`).bind(b.id, JSON.stringify(secim), Number(s.orijinal))
  ]);
  bildir(c, "Sahne kartı izinleri kaydedildi.");
  return yonlendir(c, `/yonetim/bolum/${b.id}`);
});

export const bolumGuncelle = korumali(async (c, params) => {
  const { s, b } = await yetkiliBolum(c, params.id);
  if (!b) return hataSayfasi(c, 404);
  const girdi = formNesnesi(await formOku(c));
  const { veri, hata } = await bolumVerisi(c, s, girdi, b);
  if (hata) return bolumDuzenleIc(c, params, hata, { ...girdi, yayin: girdidenZaman(girdi.yayin) ?? b.yayin, serbest: girdidenZaman(girdi.serbest) });
  await bolumKaydet(c, s, veri, b);
  bildir(c, veri.durum === "yayinda" ? (veri.yayin > Date.now() ? `Bölüm zamanlandı · ${girdiTarihi(veri.yayin).replace("T", " ")}` : "Bölüm yayında") : "Taslak kaydedildi");
  return yonlendir(c, `/yonetim/bolum/${b.id}`);
});

export const bolumSil = korumali(async (c, { id }) => {
  const { s, b } = await yetkiliBolum(c, id);
  if (!b) return hataSayfasi(c, 404);
  if ((await formOku(c)).get("onay") !== "1") return yonlendir(c, `/yonetim/bolum/${b.id}`);
  const { results } = await c.env.DB.prepare("SELECT anahtar FROM bolum_sayfalari WHERE bolum_id = ?").bind(b.id).all();
  await c.env.DB.prepare("DELETE FROM bolumler WHERE id = ?").bind(b.id).run();
  c.ctx.waitUntil(medyaSil(c.env, [...results.map(r => r.anahtar), b.kucuk]));
  bildir(c, `Bölüm ${b.no} silindi`);
  return yonlendir(c, `/yonetim/seri/${s.id}`);
});

export const bolumOnizle = korumali(async (c, { id }) => {
  const { s, b } = await yetkiliBolum(c, id);
  if (!b) return hataSayfasi(c, 404);
  const bolumler = await V.seriBolumleri(c.env, s.id, { taslakDahil: true });
  return okuyucu(c, { ...s, turler: s.turler }, b, bolumler, new Set(bolumler.map(x => x.id)), { onizleme: true });
});

// ---------- Yükleme uçları (yonetim.js ve betikler) ----------
async function gorselGovdesi(c, maks) {
  const uzunluk = Number(c.istek.headers.get("content-length") || 0);
  if (uzunluk > maks) return { hata: `Dosya en fazla ${maks / 1048576} MB olabilir` };
  const govde = new Uint8Array(await c.istek.arrayBuffer());
  if (!govde.length) return { hata: "Dosya boş" };
  if (govde.length > maks) return { hata: `Dosya en fazla ${maks / 1048576} MB olabilir` };
  const boyut = gorselBoyutu(govde);
  if (!boyut) return { hata: "Yalnızca JPG ya da PNG yüklenebilir" };
  return { govde, boyut };
}

export const apiSeriGorsel = korumali(async (c, { id, tur }) => {
  if (!["kapak", "kare", "afis"].includes(tur)) return json(c, { hata: "geçersiz tür" }, 400);
  const s = await yetkiliSeri(c, id);
  if (!s) return json(c, { hata: "bulunamadı" }, 404);
  const { govde, boyut, hata } = await gorselGovdesi(c, SINIR.maksKapak);
  if (hata) return json(c, { hata }, 400);
  const anahtar = `s/${s.id}/${tur}-${rastgeleEk()}.${uzanti(boyut.tur)}`;
  await gorselKaydet(c.env, anahtar, govde, boyut.tur);
  await c.env.DB.prepare(`UPDATE seriler SET ${tur} = ?, guncelleme = ? WHERE id = ?`).bind(anahtar, Date.now(), s.id).run();
  if (s[tur]) c.ctx.waitUntil(medyaSil(c.env, [s[tur]]));
  return json(c, { tamam: true, anahtar, genislik: boyut.genislik, yukseklik: boyut.yukseklik });
}, { api: true });

export const apiBolumKucuk = korumali(async (c, { id }) => {
  const { s, b } = await yetkiliBolum(c, id);
  if (!b) return json(c, { hata: "bulunamadı" }, 404);
  const { govde, boyut, hata } = await gorselGovdesi(c, SINIR.maksKapak);
  if (hata) return json(c, { hata }, 400);
  const anahtar = `s/${s.id}/b/${b.id}/kucuk-${rastgeleEk()}.${uzanti(boyut.tur)}`;
  await gorselKaydet(c.env, anahtar, govde, boyut.tur);
  await c.env.DB.prepare("UPDATE bolumler SET kucuk = ? WHERE id = ?").bind(anahtar, b.id).run();
  if (b.kucuk) c.ctx.waitUntil(medyaSil(c.env, [b.kucuk]));
  return json(c, { tamam: true, anahtar });
}, { api: true });

export const apiSayfalarSifirla = korumali(async (c, { id }) => {
  const { b } = await yetkiliBolum(c, id);
  if (!b) return json(c, { hata: "bulunamadı" }, 404);
  const { results } = await c.env.DB.prepare("SELECT anahtar FROM bolum_sayfalari WHERE bolum_id = ?").bind(b.id).all();
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM bolum_sayfalari WHERE bolum_id = ?").bind(b.id),
    c.env.DB.prepare("UPDATE bolumler SET sayfa_sayisi = 0 WHERE id = ?").bind(b.id)
  ]);
  c.ctx.waitUntil(medyaSil(c.env, results.map(r => r.anahtar)));
  return json(c, { tamam: true, silinen: results.length });
}, { api: true });

export const apiSayfaYukle = korumali(async (c, { id }) => {
  const { s, b } = await yetkiliBolum(c, id);
  if (!b) return json(c, { hata: "bulunamadı" }, 404);
  const sira = tamSayi(c.sorgu.get("sira"), 0);
  if (sira < 1 || sira > SINIR.maksGorsel) return json(c, { hata: `Sıra 1-${SINIR.maksGorsel} arasında olmalı` }, 400);
  const { govde, boyut, hata } = await gorselGovdesi(c, SINIR.maksDosya);
  if (hata) return json(c, { hata }, 400);
  if (boyut.genislik !== SINIR.genislik) return json(c, { hata: `Genişlik ${boyut.genislik} px; ${SINIR.genislik} px olmalı` }, 400);
  if (boyut.yukseklik > SINIR.maksYukseklik) return json(c, { hata: `Yükseklik ${boyut.yukseklik} px; en fazla ${SINIR.maksYukseklik} px` }, 400);
  const db = c.env.DB;
  const mevcut = await db.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(boyut), 0) AS t FROM bolum_sayfalari WHERE bolum_id = ? AND sira != ?").bind(b.id, sira).first();
  if (mevcut.n + 1 > SINIR.maksGorsel) return json(c, { hata: `Bir bölümde en fazla ${SINIR.maksGorsel} görsel olabilir` }, 400);
  if (mevcut.t + govde.length > SINIR.maksToplam) return json(c, { hata: "Bölümün toplam boyutu 20 MB'ı geçiyor" }, 400);
  const eski = await db.prepare("SELECT anahtar FROM bolum_sayfalari WHERE bolum_id = ? AND sira = ?").bind(b.id, sira).first();
  const anahtar = `s/${s.id}/b/${b.id}/${String(sira).padStart(3, "0")}-${rastgeleEk()}.${uzanti(boyut.tur)}`;
  await gorselKaydet(c.env, anahtar, govde, boyut.tur);
  await db.batch([
    db.prepare(`INSERT INTO bolum_sayfalari (bolum_id, sira, anahtar, genislik, yukseklik, boyut) VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT (bolum_id, sira) DO UPDATE SET anahtar = excluded.anahtar, genislik = excluded.genislik, yukseklik = excluded.yukseklik, boyut = excluded.boyut`)
      .bind(b.id, sira, anahtar, boyut.genislik, boyut.yukseklik, govde.length),
    db.prepare("UPDATE bolumler SET sayfa_sayisi = (SELECT COUNT(*) FROM bolum_sayfalari WHERE bolum_id = ?1) WHERE id = ?1").bind(b.id)
  ]);
  if (eski) c.ctx.waitUntil(medyaSil(c.env, [eski.anahtar]));
  return json(c, { tamam: true, sira, genislik: boyut.genislik, yukseklik: boyut.yukseklik });
}, { api: true });

// Betikler için: slug ile seri bilgisi, JSON ile seri ve bölüm oluşturma/güncelleme
export const apiSeriGetir = korumali(async (c, { slug }) => {
  const s = await c.env.DB.prepare("SELECT * FROM seriler WHERE slug = ?").bind(slug).first();
  if (!s || !seriYetkisi(c.yetki, s)) return json(c, { hata: "bulunamadı" }, 404);
  const bolumler = await V.seriBolumleri(c.env, s.id, { taslakDahil: true });
  return json(c, { seri: s, bolumler: bolumler.map(b => ({ id: b.id, no: b.no, ad: b.ad, aciklama: b.aciklama, durum: b.durum, sayfa_sayisi: b.sayfa_sayisi })) });
}, { api: true });

export const apiSeriKaydet = korumali(async c => {
  const girdi = await jsonOku(c);
  const mevcut = girdi.slug ? await V.seriIdIleGetir(c.env, (await c.env.DB.prepare("SELECT id FROM seriler WHERE slug = ?").bind(slugla(girdi.slug)).first())?.id ?? 0) : null;
  if (mevcut && !seriYetkisi(c.yetki, mevcut)) return json(c, { hata: "yetki yok" }, 403);
  // Gönderilmeyen alanlar mevcut değerini korur
  const { veri, hata } = await seriVerisi(c, { ...(mevcut || {}), ...girdi, turler: girdi.turler || mevcut?.turler || [] }, mevcut);
  if (hata) return json(c, { hata }, 400);
  const id = await seriKaydet(c, veri, mevcut);
  return json(c, { tamam: true, id, slug: veri.slug, yeni: !mevcut });
}, { api: true });

export const apiBolumKaydet = korumali(async c => {
  const girdi = await jsonOku(c);
  const s = await yetkiliSeri(c, girdi.seri_id);
  if (!s) return json(c, { hata: "seri bulunamadı" }, 404);
  const mevcut = await c.env.DB.prepare("SELECT * FROM bolumler WHERE seri_id = ? AND no = ?").bind(s.id, tamSayi(girdi.no)).first();
  if (girdi.yalnizYeni === true && mevcut) return json(c, { hata: "Bu bölüm zaten var." }, 409);
  if (girdi.ozelUcretli === true && girdi.taslakId !== mevcut?.id) return json(c, { hata: "Taslak kimliği değişti." }, 409);
  // Gönderilmeyen alanlar mevcut değerini korur
  const { veri, hata } = await bolumVerisi(c, s, { ...(mevcut || {}), ...girdi, yayin: girdi.yayin ?? mevcut?.yayin ?? Date.now() }, mevcut);
  if (hata) return json(c, { hata }, 400);
  const id = await bolumKaydet(c, s, veri, mevcut);
  return json(c, { tamam: true, id, yeni: !mevcut, yayin: veri.yayin, serbest: veri.serbest, fiyat: veri.fiyat });
}, { api: true });

// ---------- Yorum denetimi ----------
export const yorumlarSayfa = korumali(async c => {
  const { results } = await c.env.DB.prepare(
    `SELECT (SELECT count(*) FROM mobil_sikayet WHERE yorum=y.id AND cozum IS NULL) AS sikayet, y.id, y.metin, y.durum, y.onay_bekliyor, y.olusturma, k.ad, k.eposta, b.no, s.slug, s.ad AS seri
     FROM yorumlar y JOIN kullanicilar k ON k.id = y.kullanici_id JOIN bolumler b ON b.id = y.bolum_id JOIN seriler s ON s.id = b.seri_id
     ORDER BY sikayet DESC, y.onay_bekliyor DESC, y.olusturma DESC LIMIT 100`
  ).all();
  return yonetimSayfasi(c, {
    baslik: "Yorumlar",
    govde: html`<div class="panel">${results.length ? html`<div class="yorum-denetim">${results.map(y => html`<div class="yorum${y.durum === "gizli" ? " gizli" : ""}">
        <span class="avatar">${y.ad.charAt(0).toLocaleUpperCase("tr")}</span>
        <div><b>${y.ad} <em>${y.eposta}</em></b>${y.sikayet ? html`<strong> · ${y.sikayet} şikâyet</strong><form action="/yonetim/yorum/${y.id}" method="post"><button name="durum" value="yayinda">Şikâyeti kapat</button></form>` : ""}<p>${y.metin}</p>
          <div class="y-alt"><a href="/seri/${y.slug}/${y.no}#yorumlar">${y.seri} · Bölüm ${y.no}</a><span>${onceSure(y.olusturma)}</span>
            <form method="post" action="/yonetim/yorum/${y.id}">${y.onay_bekliyor
              ? html`<span>Onay bekliyor</span><button name="durum" value="yayinda">Onayla</button><button name="durum" value="gizli">Reddet</button>`
              : html`<button name="durum" value="${y.durum === "gizli" ? "yayinda" : "gizli"}">${y.durum === "gizli" ? "Geri yayınla" : "Gizle"}</button>`}</form></div></div></div>`)}</div>`
      : bosDurum("yorum", "Henüz yorum yok", "Okurlar yorum yazdıkça burada görünür.")}</div>`
  });
}, { yalnizYonetici: true });

export const yorumDurum = korumali(async (c, { id }) => {
  const durum = (await formOku(c)).get("durum") === "yayinda" ? "yayinda" : "gizli";
  await c.env.DB.batch([c.env.DB.prepare("UPDATE yorumlar SET durum = ?, onay_bekliyor = 0 WHERE id = ?").bind(durum, tamSayi(id)),
    c.env.DB.prepare("UPDATE mobil_sikayet SET cozum=? WHERE yorum=? AND cozum IS NULL").bind(Date.now(),tamSayi(id))]);
  bildir(c, durum === "gizli" ? "Yorum gizlendi" : "Yorum yeniden yayında");
  return yonlendir(c, "/yonetim/yorumlar");
}, { yalnizYonetici: true });

// ---------- Kullanıcılar ----------
async function kullanicilarIc(c, ekMesaj = "") {
  const q = (c.sorgu.get("q") || "").trim().slice(0, 80);
  const { results } = await c.env.DB.prepare(
    `SELECT k.id, k.ad, k.eposta, k.rol, k.olusturma, (SELECT COALESCE(SUM(miktar), 0) FROM cuzdan WHERE kullanici_id = k.id) AS bakiye
     FROM kullanicilar k ${q ? "WHERE k.eposta LIKE ?1 OR k.ad LIKE ?1" : ""} ORDER BY k.olusturma DESC LIMIT 50`
  ).bind(...(q ? [`%${q}%`] : [])).all();
  return yonetimSayfasi(c, {
    baslik: "Kullanıcılar",
    govde: html`${ekMesaj}<div class="panel">
      <form class="satir-form" method="get" action="/yonetim/kullanicilar"><input name="q" value="${q}" placeholder="E-posta ya da ad ara" aria-label="Ara"><button class="btn btn-ikinci btn-kucuk" type="submit">Ara</button></form>
      <div class="tablo-kap"><table class="tablo">
        <thead><tr><th>Ad</th><th>E-posta</th><th>Kayıt</th><th>Rol</th>${c.ozellik.jeton ? html`<th>Jeton</th>` : ""}<th>Şifre</th></tr></thead>
        <tbody>${results.map(k => html`<tr>
          <td>${k.ad}</td><td>${k.eposta}</td><td>${tarihKisa(k.olusturma)}</td>
          <td><form class="satir-form kucuk" method="post" action="/yonetim/kullanici/${k.id}"><input type="hidden" name="islem" value="rol">
            <select name="rol" aria-label="Rol">${secenekler({ okur: "Okur", yaratici: "Yaratıcı", yonetici: "Yönetici" }, k.rol)}</select><button class="btn btn-ikinci btn-kucuk" type="submit">Kaydet</button></form></td>
          ${c.ozellik.jeton ? html`<td><form class="satir-form kucuk" method="post" action="/yonetim/kullanici/${k.id}"><input type="hidden" name="islem" value="jeton">
            <span>${k.bakiye}</span><input name="miktar" type="number" min="-1000" max="1000" value="10" required aria-label="Eklenecek veya düşülecek jeton"><button class="btn btn-ikinci btn-kucuk" type="submit">Uygula</button></form></td>` : ""}
          <td><form method="post" action="/yonetim/kullanici/${k.id}"><input type="hidden" name="islem" value="gecici-sifre"><button class="btn btn-ikinci btn-kucuk" type="submit">Geçici şifre</button></form></td>
        </tr>`)}</tbody></table></div></div>`
  });
}
export const kullanicilarSayfa = korumali(c => kullanicilarIc(c), { yalnizYonetici: true });

export const kullaniciIslem = korumali(async (c, params) => {
  const form = await formOku(c);
  const id = tamSayi(params.id);
  const hedef = await c.env.DB.prepare("SELECT id, ad, eposta FROM kullanicilar WHERE id = ?").bind(id).first();
  if (!hedef) return hataSayfasi(c, 404);
  const islem = form.get("islem");
  if (islem === "rol") {
    const rol = ["okur", "yaratici", "yonetici"].includes(form.get("rol")) ? form.get("rol") : "okur";
    if (hedef.id === c.yetki.id && rol !== "yonetici") { bildir(c, "Kendi yöneticiliğini kaldıramazsın"); return yonlendir(c, "/yonetim/kullanicilar"); }
    await c.env.DB.prepare("UPDATE kullanicilar SET rol = ? WHERE id = ?").bind(rol, hedef.id).run();
    bildir(c, `${hedef.ad} artık ${rol}`);
  } else if (islem === "jeton" && c.ozellik.jeton) {
    const miktar = Number(form.get("miktar"));
    if (!Number.isInteger(miktar) || !miktar || Math.abs(miktar) > 1000) {
      bildir(c, "−1000 ile 1000 arasında sıfırdan farklı bir tam sayı yaz.");
      return yonlendir(c, "/yonetim/kullanicilar");
    }
    const sonuc = await c.env.DB.prepare(`INSERT INTO cuzdan (kullanici_id, miktar, neden, referans, olusturma)
      SELECT ?1, ?2, ?3, ?4, ?5 WHERE ?2 > 0 OR (SELECT COALESCE(SUM(miktar), 0) FROM cuzdan WHERE kullanici_id = ?1) + ?2 >= 0`)
      .bind(hedef.id, miktar, miktar > 0 ? "bonus" : "duzeltme", `yonetici:${c.yetki.id}`, Date.now()).run();
    bildir(c, sonuc.meta.changes ? `${hedef.ad}: ${miktar > 0 ? "+" : ""}${miktar} jeton` : "Düşülecek jeton kullanıcının bakiyesini aşıyor.");
  } else if (islem === "gecici-sifre") {
    const sifre = rastgeleSifre();
    const db = c.env.DB;
    await db.batch([
      db.prepare("UPDATE kullanicilar SET sifre = ? WHERE id = ?").bind(await sifreOzeti(sifre), hedef.id),
      db.prepare("DELETE FROM oturumlar WHERE kullanici_id = ?").bind(hedef.id)
    ]);
    c.sorgu = new URLSearchParams();
    return kullanicilarIc(c, html`<div class="basari">${hedef.ad} (${hedef.eposta}) için geçici şifre: <code>${sifre}</code><br>Bu şifre bir daha gösterilmeyecek. Kullanıcıya güvenli bir yoldan ilet ve giriş yapınca Hesabım sayfasından değiştirmesini söyle.</div>`);
  }
  return yonlendir(c, "/yonetim/kullanicilar");
}, { yalnizYonetici: true });

// ---------- Yaratıcı başvuruları ----------
export const basvurularSayfa = korumali(async c => {
  const { results } = await c.env.DB.prepare(
    "SELECT b.*, k.ad, k.eposta, k.rol FROM basvurular b JOIN kullanicilar k ON k.id = b.kullanici_id ORDER BY b.durum = 'yeni' DESC, b.olusturma DESC LIMIT 100"
  ).all();
  return yonetimSayfasi(c, {
    baslik: "Yaratıcı başvuruları",
    govde: html`<div class="panel">${results.length ? results.map(b => html`<div class="basvuru">
        <div><b>${b.ad}</b> <span class="kucuk-not">${b.eposta} · ${tarihKisa(b.olusturma)} · ${b.durum}</span>
          ${guvenliUrl(b.portfolyo) ? html`<p><a class="vurgu" href="${guvenliUrl(b.portfolyo)}" target="_blank" rel="noopener noreferrer">${b.portfolyo}</a></p>` : html`<p>${b.portfolyo}</p>`}
          <p class="cok-satir">${b.seri_fikri}</p></div>
        ${b.durum === "yeni" ? html`<div class="form-eylem">
          <form method="post" action="/yonetim/basvuru/${b.id}"><input type="hidden" name="karar" value="kabul"><button class="btn btn-ana btn-kucuk" type="submit">Kabul et (yaratıcı yap)</button></form>
          <form method="post" action="/yonetim/basvuru/${b.id}"><input type="hidden" name="karar" value="red"><button class="btn btn-ikinci btn-kucuk" type="submit">Reddet</button></form></div>` : ""}
      </div>`) : bosDurum("kullanici", "Başvuru yok", "Yaratıcı programı açıldığında başvurular burada görünür.")}</div>`
  });
}, { yalnizYonetici: true });

export const basvuruKarar = korumali(async (c, { id }) => {
  const karar = (await formOku(c)).get("karar") === "kabul" ? "kabul" : "red";
  const b = await c.env.DB.prepare("SELECT kullanici_id FROM basvurular WHERE id = ?").bind(tamSayi(id)).first();
  if (!b) return hataSayfasi(c, 404);
  const db = c.env.DB;
  await db.batch([
    db.prepare("UPDATE basvurular SET durum = ? WHERE id = ?").bind(karar, tamSayi(id)),
    ...(karar === "kabul" ? [db.prepare("UPDATE kullanicilar SET rol = 'yaratici' WHERE id = ? AND rol = 'okur'").bind(b.kullanici_id)] : [])
  ]);
  bildir(c, karar === "kabul" ? "Başvuru kabul edildi, hesap yaratıcı oldu" : "Başvuru reddedildi");
  return yonlendir(c, "/yonetim/basvurular");
}, { yalnizYonetici: true });

// Okurun başvuru formu (/yaratici-ol), OZELLIK_YARATICI açıkken
export async function yaraticiOlSayfa(c, { hata = "", mesaj = "" } = {}) {
  if (!c.ozellik.yaratici) return yonlendir(c, "/sayfa/yaraticilar");
  if (!c.kullanici) return yonlendir(c, "/giris?devam=/yaratici-ol");
  const onceki = await c.env.DB.prepare("SELECT durum FROM basvurular WHERE kullanici_id = ? ORDER BY olusturma DESC LIMIT 1").bind(c.kullanici.id).first();
  const icerik = c.kullanici.rol !== "okur"
    ? html`<div class="basari">Zaten yaratıcı hesabın var. <a class="vurgu" href="/yonetim">Panele git</a></div>`
    : mesaj || onceki?.durum === "yeni"
      ? html`<div class="basari">${mesaj || "Başvurun inceleniyor. Sonucu e-postayla bildireceğiz."}</div>`
      : html`<form class="form" method="post" action="/yaratici-ol">
          ${hata ? html`<div class="uyari">${hata}</div>` : ""}
          <div class="alan"><label for="portfolyo">Portfolyo bağlantısı</label><input id="portfolyo" name="portfolyo" type="url" required maxlength="300" placeholder="https://"></div>
          <div class="alan"><label for="seri_fikri">Yayınlamak istediğin seri</label><textarea id="seri_fikri" name="seri_fikri" rows="5" required maxlength="2000" placeholder="Konu, tür, kaç bölüm hazır, yayın sıklığı"></textarea></div>
          <button class="btn btn-ana" type="submit">Başvur</button></form>`;
  return sayfa(c, {
    baslik: "Yaratıcı ol", robots: "noindex",
    govde: html`<div class="kap dar"><div class="sayfa-bas"><h1>Serini burada yayınla</h1><p>Başvurunu inceleyip yaratıcı hesabını açalım; serini kendi panelinden yükleyip yönetirsin.</p></div><div class="panel">${icerik}</div></div>`
  });
}

export async function yaraticiBasvur(c) {
  if (!c.ozellik.yaratici || !c.kullanici || !ayniKaynak(c)) return yonlendir(c, "/sayfa/yaraticilar");
  const form = await formOku(c);
  const portfolyo = String(form.get("portfolyo") || "").trim().slice(0, 300);
  const fikir = String(form.get("seri_fikri") || "").trim().slice(0, 2000);
  if (!guvenliUrl(portfolyo) || !fikir) return yaraticiOlSayfa(c, { hata: "Portfolyo bağlantısı https:// ile başlamalı ve seri açıklaması boş olmamalı." });
  const onceki = await c.env.DB.prepare("SELECT 1 FROM basvurular WHERE kullanici_id = ? AND durum = 'yeni'").bind(c.kullanici.id).first();
  if (!onceki) await c.env.DB.prepare("INSERT INTO basvurular (kullanici_id, portfolyo, seri_fikri, olusturma) VALUES (?, ?, ?, ?)")
    .bind(c.kullanici.id, portfolyo, fikir, Date.now()).run();
  return yaraticiOlSayfa(c, { mesaj: "Başvurun alındı. İnceleyip sana e-postayla döneceğiz." });
}
