import { html, ham } from "../html.js";
import { GUNLER, tarihUzun, saat, kalan } from "../yardimci.js";
import { erisimDurumu } from "../erisim.js";
import { pushAnahtari } from "../okur-bildirim.js";
import { aboneButon, bolumKucukUrl, bolumUrl, ik, kapakUrl, seriUrl } from "./bilesenler.js";
import { seckiKapagi } from "./seckiler.js";
import { ilkWebtoonBolumleri, seriler, sonOkunanlar } from "../veri.js";

// Bölüm adı değişirse eski tanıtımı gösterme. Ham panel veya kilitli bölüm metni kullanılmaz.
const okumaIpuclari = new Map([
  ["son-boss-emekli-olmak-istiyor/2/Taşıma 999", "Zarkhul yenilmenin yolunu ararken, bir taşıma becerisi ne işe yarayabilir?"],
  ["kahraman-her-oldugunde/2/Hiç Tanışmadık", "Senin için bir ömür süren bir karşılaşmayı karşındaki hiç hatırlamıyorsa ne söylersin?"],
  ["tanrilar-beni-npc-saniyor/2/Başka Bir Şey Söyle", "Bir NPC ezberindeki cümleyi değiştirdiğinde oyunun kuralları da değişir mi?"]
]);

function yayinHatirlatici(s, b, e) {
  if (!["yakinda", "erken"].includes(e.tur) || !Number.isFinite(e.zaman)) return "";
  const etiket = e.tur === "erken" ? "Ücretsiz yayın" : "Yayın";
  const simdi = Date.now();
  return html`<div class="od-zaman" data-yayin>
    <div class="od-tarih">${ik("saat")}<span>${etiket} · ${tarihUzun(e.zaman)}, ${saat(e.zaman)} TSİ</span></div>
    <time datetime="${new Date(e.zaman).toISOString()}" data-sayac="${e.zaman}" data-simdi="${simdi}">${kalan(e.zaman - simdi)}</time>
    <a class="btn btn-ana" href="${bolumUrl(s, b)}" data-yayinda hidden>Bölüme git ${ik("sag")}</a>
    <button type="button" hidden class="btn btn-ikinci" data-takvime-ekle data-baslik="${s.ad} · Bölüm ${b.no} · ${etiket}">${ik("takvim")}Takvimime ekle</button>
  </div>`;
}

export function siradakiKart(c, s, b, e) {
  if (!b) {
    const final = s.durum === "tamamlandi";
    return html`<div class="od-kart od-son"><small>${final ? "Seri tamamlandı" : "Güncelsin"}</small>
      <strong>${final ? "Hikâyenin sonuna geldin" : s.gun != null ? `Yeni bölüm her ${GUNLER[s.gun]}` : "Yeni bölüm yolda"}</strong>
      <a class="vurgu" href="${final ? seriUrl(s) : "/takvim"}">${final ? "Tüm bölümler" : "Yayın takvimi"} ${ik("sag")}</a></div>`;
  }
  const hazir = b.sayfa_sayisi > 0;
  const gelecekte = e.tur === "yakinda";
  const kilitli = ["erken", "ucretli", "bekle"].includes(e.tur);
  const fiyat = c.ozellik.jeton && e.fiyat > 0 ? `${e.fiyat} jeton` : "";
  const durum = gelecekte ? "Yakında" : !hazir ? "Hazırlanıyor" : e.tur === "bekle"
    ? (fiyat ? `Bilet veya ${fiyat}` : "Biletle oku") : e.tur === "erken" ? `Erken erişim · ${fiyat}`
    : e.tur === "ucretli" ? fiyat || "Kilitli" : e.tur === "kapali" ? "Kapalı" : e.tur === "acildi" ? "Açıldı" : "Ücretsiz";
  const tanitim = hazir && e.acik && okumaIpuclari.get(`${s.slug}/${b.no}/${b.ad}`);
  const eylem = e.tur === "ucretsiz" ? `${b.no}. bölümü ücretsiz oku` : e.acik ? `${b.no}. bölümü oku` : "Erişim seçeneklerini gör";
  return html`<div class="od-kart" data-siradaki="${b.no}" data-hedef="${bolumUrl(s, b)}" data-tur="${e.tur}">
    <div class="od-ozet">
      <img src="${bolumKucukUrl(c, s, b)}" width="108" height="108" alt="" loading="lazy" decoding="async">
      <div><small>Sıradaki · ${durum}</small>
        <strong>Bölüm ${b.no}${b.ad ? ` · ${b.ad}` : ""}</strong>
        ${tanitim ? html`<p>${tanitim}</p>` : ""}
      </div>
    </div>
    ${hazir && (e.acik || kilitli) ? html`<a class="btn btn-ana od-oku" href="${bolumUrl(s, b)}" data-sonraki-oku>${eylem}${ik("sag")}</a>` : ""}
    ${yayinHatirlatici(s, b, e)}
  </div>`;
}

export function takipKutusu(c, s, b, abone) {
  if (s.durum === "tamamlandi") return "";
  const giris = "/giris?devam=" + encodeURIComponent(bolumUrl(s, b) + "#seri-takibi");
  const anahtar = c.kullanici && pushAnahtari(c.env);
  return html`<div class="od-takip" id="seri-takibi">
    <div class="od-satir"><div><strong>Yeni bölümleri kaçırma</strong>
      <p data-takip-metin>${abone ? "Bu seriyi takip ediyorsun." : "Takip ettiğin seri kitaplığına eklenir."}</p></div>
      ${c.kullanici ? aboneButon(s, abone) : html`<a class="btn btn-ikinci" data-takip-giris href="${giris}">${ik("zil")}Takip için giriş yap</a>`}
    </div>
    ${c.kullanici ? html`<div data-takip-kanal${abone ? "" : ham(" hidden")}>
      ${anahtar ? html`<div class="od-satir"><div><strong>Takip ettiğin seriler için cihaz bildirimleri</strong>
        <p data-push-durum role="status">Tarayıcı desteği kontrol ediliyor…</p></div>
        <button class="btn btn-ikinci" data-push="${anahtar}" type="button" disabled>Bildirimleri aç</button></div>` : ""}
      <a class="vurgu" href="/oduller#bildirimler">Bildirim ayarlarını yönet</a>
    </div>` : ""}
  </div>`;
}

// Yalnızca mevcut serinin sonuna gelince çalışır. Öneri yüklenemezse okuma devam eder.
export async function benzerHikayeler(c, s) {
  const simdi = Date.now();
  try {
    const [liste, ilkler, gecmis] = await Promise.all([
      seriler(c.env, c.ozellik, simdi), ilkWebtoonBolumleri(c.env),
      c.kullanici ? sonOkunanlar(c.env, c.kullanici.id, 20) : []
    ]);
    const okunan = new Set([s.id, ...gecmis.map(x => x.seri_id)]);
    const adaylar = [];
    for (const x of liste) {
      const ilk = ilkler.get(x.id);
      if (okunan.has(x.id) || !ilk?.panel || ilk.yayin > simdi || !erisimDurumu(ilk, { simdi, ozellik: c.ozellik }).acik) continue;
      const ortak = x.turler.filter(t => s.turler.includes(t));
      if (ortak.length) adaylar.push({ x, ilk, ortak });
    }
    if (!adaylar.length) return "";
    return html`<section class="od-benzer" data-benzer><h3>Bu seriyi sevdiysen</h3>
      ${adaylar.sort((a,b) => b.ortak.length - a.ortak.length).slice(0, 2).map(({ x, ilk, ortak }) =>
        html`<a href="${bolumUrl(x, ilk)}" data-benzer-id="${ilk.id}"><img src="${seckiKapagi(x) || kapakUrl(c, x)}" alt="" width="52" height="78" loading="lazy">
          <div><small>${ortak.join(" · ")}</small><strong>${x.ad}</strong><span>İlk bölümü ücretsiz oku</span></div>${ik("sag")}</a>`)}
    </section>`;
  } catch (hata) {
    console.warn("Okuma önerileri yüklenemedi", hata.name);
    return "";
  }
}

// İlerleme tarayıcıda kalır. Hedefler yalnızca sunucudaki herkese açık, hazır bölümlerden seçilir.
export function misafirDevam(c, webtoonlar, bolumler, simdi) {
  if (c.kullanici) return "";
  const kayitlar = new Map();
  for (const b of bolumler) {
    if (b.yayin > simdi) continue;
    if (!kayitlar.has(b.seri_id)) kayitlar.set(b.seri_id, []);
    const acik = b.sayfa_sayisi > 0 && erisimDurumu(b, { simdi, ozellik: c.ozellik }).tur === "ucretsiz";
    kayitlar.get(b.seri_id).push(acik ? [b.id, b.no] : null);
  }
  return html`<section class="od-donus" hidden data-misafir-devam aria-label="Kaldığın yerden devam et">
    <template>${webtoonlar.filter(x => x.durum !== "yakinda" && kayitlar.has(x.id)).map(x => html`
      <a href="${seriUrl(x)}" data-hedefler="${JSON.stringify(kayitlar.get(x.id))}">
        <img src="${seckiKapagi(x) || kapakUrl(c, x)}" alt="" width="54" height="81">
        <div><small>Bu cihazda kaldığın yer</small><strong>${x.ad}</strong><span></span></div>${ik("sag")}
      </a>`)}</template>
  </section>`;
}
