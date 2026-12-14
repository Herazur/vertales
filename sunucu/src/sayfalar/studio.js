import { html } from "../html.js";
import { ayniKaynak, bildir, formOku, SURUM, yonlendir } from "../cekirdek.js";
import { tarihKisa } from "../yardimci.js";
import { ik } from "./bilesenler.js";
import { hataSayfasi, sayfa } from "./kabuk.js";

const TARZ = {
  webtoon: ["Webtoon", "Tam renkli, dikey akış"],
  manga: ["Manga", "Siyah beyaz, ince taramalar"],
  cizgi: ["Çizgi roman", "Canlı renkler, güçlü konturlar"]
};
const DURUM = { yeni: "Talep alındı", incelemede: "İncelemede", yanitlandi: "Yanıtlandı" };
const ARSIV = "/studio/taleplerim";
const YONETIM = "/yonetim/studio";
const GIRIS = "/giris?devam=";
const BASLANGIC = { tarz: "webtoon", bolum: 1, panel: 20 };
const css = html`<link rel="stylesheet" href="/css/studio.css?v=${SURUM}">`;

function studioSayfasi(c, ayarlar) {
  c.aktif = "studio";
  const cevap = sayfa(c, { ekBas: css, robots: "noindex", ...ayarlar });
  cevap.headers.set("cache-control", "private, no-store");
  return cevap;
}

const kalem = html`<svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor"
  stroke-linecap="round" stroke-linejoin="round" stroke-width="2" aria-hidden="true">
  <path d="m4 28 4-15 10-3 4 4-3 10zM4 28l8-8m6-10 3-3 4 4-3 3"/><circle cx="13.5" cy="18.5" r="2"/>
  <path d="M8 2v6M5 5h6m16 13v8m-4-4h8"/></svg>`;
const ok = html`<svg class="ikon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>`;
const marka = html`<span class="st-marka">${kalem} Vertales Studio</span>`;

function vitrin() {
  return html`<section class="st-giris">
    <div class="st-ic">
      <div class="st-metin">
        ${marka}
        <h1>Hikâyeni<br><em>çizgi romana</em><br>dönüştür.</h1>
        <p>Sen hikâyeni anlat, tarzını seç. Vertales ekibi her paneli özenle hazırlayıp kontrol etsin.</p>
        <div class="st-eylemler">
          <a class="st-btn st-ana" href="#proje">Projeye başla ${ok}</a>
          <button class="st-btn st-ornek-ac" type="button" data-ornek hidden>${ik("oku")} Örneği incele</button>
        </div>
      </div>
      <div class="st-trip" role="img" aria-label="Aynı kahramanın manga, webtoon ve çizgi roman portreleri">
        <div class="st-doku"></div>
        ${["manga", "webtoon", "cizgi"].map(t => html`<div class="st-kare" data-tarz="${t}"><div class="st-portre"></div></div>`)}
        <svg class="st-yildiz" viewBox="0 0 80 88" aria-hidden="true" fill="currentColor">
          <path d="M29 9Q31 43 57 47Q31 48 29 86Q26 49 1 47Q26 43 29 9M62 0Q62 17 77 20Q64 20 62 41Q60 21 47 20Q60 16 62 0"/>
        </svg>
        <svg class="st-cizgi" viewBox="0 0 70 73" aria-hidden="true" fill="currentColor">
          <path d="M2 50 12 2Q20-3 21 9ZM13 59 53 13Q65 10 59 22ZM21 68 63 49Q73 53 66 59Z"/>
        </svg>
      </div>
    </div>
  </section>`;
}

function ornek() {
  return html`<dialog class="st-ornek" aria-labelledby="st-ornek-baslik">
    <div class="st-satir"><h2 id="st-ornek-baslik">Galata’nın Son Postası</h2>
      <form method="dialog"><button class="ikon-btn" aria-label="Örneği kapat">${ik("kapat")}</button></form>
    </div>
    <p>Gece yarısı Duru, kayıp bir mektubun peşinde Galata’nın çatılarına çıkar. Gökyüzünde bir ateş kuşu belirir.</p>
    <div class="st-sekmeler">${Object.entries(TARZ).map(([t, [ad]]) =>
      html`<button type="button" data-goster="${t}">${ad}</button>`)}</div>
    <div class="st-kesit" data-tarz="webtoon" role="img" aria-label="Duru gökyüzüne bakıyor. Galata Kulesi’nin üstünde bir ateş kuşu kanatlarını açıyor.">
      <div class="st-portre"></div><div class="st-sahne"></div>
    </div>
    <button type="button" class="st-btn st-ana" data-sec>Bu tarzı seç ${ok}</button>
  </dialog>`;
}

function miktar(ad, etiket, deger, maks) {
  return html`<div><label for="st-${ad}">${etiket}</label>
    <div class="st-sayac">
      <button aria-label="${etiket} azalt" data-adim="-1" type="button" hidden>−</button>
      <input id="st-${ad}" type="number" inputmode="numeric" name="${ad}" required min="1" max="${maks}" value="${deger}">
      <button aria-label="${etiket} artır" data-adim="1" type="button" hidden>+</button>
    </div>
  </div>`;
}

function plan(c, d, hata) {
  const giris = Boolean(c.kullanici);
  return html`<form id="proje" class="st-ic st-form" action="/studio" method="post" autocomplete="off">
    ${hata && html`<p class="st-uyari" role="alert">${hata}</p>`}
    <div class="st-satir">
      <h2 id="st-tarz"><span>01</span> Çizim tarzını seç</h2>
      ${giris && html`<div class="st-eylemler">
        <a class="st-link" href="${ARSIV}">${ik("liste")} Taleplerim</a>
        ${c.kullanici.rol === "yonetici" && html`<a class="st-link" href="${YONETIM}">${ik("ayar")} Talepleri yönet</a>`}
      </div>`}
    </div>
    <div class="st-tarzlar" role="radiogroup" aria-labelledby="st-tarz">
      ${Object.entries(TARZ).map(([t, [ad, aciklama]]) => html`<label class="st-kart" data-tarz="${t}">
        <input type="radio" class="sr" name="tarz" value="${t}" ${d.tarz === t ? "checked" : ""} required>
        <span class="st-sahne"></span><span class="st-tercih">${ik("tamam")}</span>
        <span class="st-etiket"><strong>${ad}</strong><small>${aciklama}</small></span>
      </label>`)}
    </div>
    <div class="st-yerlesim">
      <div>
        <h2><span>02</span> Bölümlerini planla</h2>
        <p>Her panel hikâyendeki bir anı gösterir. Şimdilik yaklaşık bir sayı seçebilirsin.</p>
        <div class="st-olcu">
          ${miktar("bolum", "Bölüm sayısı", d.bolum, 100)}
          ${miktar("panel", "Bölüm başına panel", d.panel, 200)}
        </div>
        <h2 id="hikaye"><span>03</span> Hikâyeni anlat</h2>
        <label class="st-alan">Proje adı
          <input name="baslik" value="${d.baslik}" required maxlength="100" placeholder="Örn. Galata’nın Son Postası">
        </label>
        <label class="st-alan">Hikâye özeti
          <textarea name="hikaye" rows="7" minlength="20" maxlength="10000" required placeholder="Kahramanın kim? Nerede yaşıyor? Her şeyin değiştiği o anı anlat…">${d.hikaye}</textarea>
          <small data-say hidden></small>
        </label>
        <label class="st-alan">Çizim notları (isteğe bağlı)
          <textarea name="notlar" rows="3" maxlength="2000" placeholder="Karakterlerin görünüşü, mekânlar, renkler…">${d.notlar}</textarea>
        </label>
      </div>
      <aside class="st-ozet">
        <h3>Proje özeti</h3>
        <dl aria-live="polite">
          <div><dt>Çizim tarzı</dt><dd data-tur>${TARZ[d.tarz][0]}</dd></div>
          <div><dt>Bölüm planı</dt><dd data-plan>${d.bolum} × ${d.panel} panel</dd></div>
          <div><dt>Toplam</dt><dd data-toplam>${d.bolum * d.panel} panel</dd></div>
        </dl>
        <p>Ekibimiz hikâyeni ve panel sayısını inceleyip sana özel bir fiyat teklif eder. Talep gönderirken ödeme yapmazsın.</p>
        ${giris ? html`<input type="hidden" name="istek" value="${d.istek}">
          <label class="st-onay"><input name="onay" type="checkbox" value="1" required>
            Hikâyeyi uyarlama hakkına sahibim ve teklif için Vertales ekibiyle paylaşmayı kabul ediyorum.</label>
          <button type="submit" class="st-btn st-ana">Teklif iste ${ok}</button>`
        : html`<a class="st-btn st-ana" data-giris-link href="${GIRIS}${encodeURIComponent("/studio#proje")}">Giriş yap ve devam et ${ok}</a>
          <small data-uyari hidden>Giriş sırasında taslağın bu sekmede bir saat saklanır. Talebini girişten sonra gönderebilirsin.</small>
          <noscript>Taslağın kaybolmaması için önce giriş yap, sonra hikâyeni yaz.</noscript>`}
        <button class="st-link" data-indir type="button" hidden><svg class="ikon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg> Taslağı indir</button>
        <div class="st-gizli">${ik("kilit")} Hikâyen gizli kalır.</div>
      </aside>
    </div>
  </form>`;
}

const SORULAR = [
  ["Hikâyem nasıl çizilecek?", "Ekibimiz hikâyeni sahnelere ayırır ve çizimleri yapay zekâ desteğiyle hazırlar. Her paneli karakterlerin tutarlılığı, çizim ve anlatım açısından kontrol ederiz. Sadece son hâlini teslim ederiz."],
  ["Fiyat nasıl belirlenir?", "Çizim tarzına, bölüm sayısına ve her bölümdeki panel sayısına göre teklif hazırlarız. Yanıtımızı Studio’da Taleplerim bölümünden görebilirsin. Teklif istemek ücretsizdir ve üretimi başlatmaz."],
  ["Hikâyem Vertales’te yayımlanır mı?", "Talebini yalnızca sen ve Vertales yönetimi görebilir. Talep göndermek yayın izni vermez. İstersen talebini Taleplerim sayfasından silebilirsin."]
];

export const anasayfa = c => projeSayfasi(c);

function projeSayfasi(c, d = {}, hata = "") {
  const veri = { ...BASLANGIC, ...d, istek: d.istek || crypto.randomUUID() };
  return studioSayfasi(c, {
    baslik: "Vertales Studio", aciklama: "Hikâyeni webtoon, manga veya çizgi romana dönüştür. Çizim tarzını seç, bölümlerini planla ve özel teklif iste.",
    durum: hata ? 400 : 200, kanonik: "/studio", robots: hata ? "noindex" : "",
    ekBas: html`${css}<link rel="preload" href="/studio/galata.webp" as="image"><script src="/js/studio.js?v=${SURUM}" defer></script>`,
    govde: html`<div class="st">
      ${vitrin()} ${plan(c, veri, hata)}
      <section class="st-ic st-sss">
        <h2>Sık sorulan sorular</h2>
        ${SORULAR.map(([soru, yanit]) => html`<details><summary>${soru} ${ik("arti")}</summary><p>${yanit}</p></details>`)}
      </section>
      ${ornek()}
    </div>`
  });
}

const alan = (f, ad) => typeof f.get(ad) === "string" ? f.get(ad).trim() : "";
const sayi = (f, ad, maks) => {
  const v = alan(f, ad);
  return /^\d+$/.test(v) && Number(v) >= 1 && Number(v) <= maks ? Number(v) : null;
};

export async function talepOlustur(c) {
  if (!ayniKaynak(c)) return hataSayfasi(c, 403);
  if (!c.kullanici) return yonlendir(c, GIRIS + encodeURIComponent("/studio#proje"));
  if (Number(c.istek.headers.get("content-length")) > 256 * 1024) return hataSayfasi(c, 413);
  const f = await formOku(c);
  const d = {
    tarz: alan(f, "tarz"), bolum: sayi(f, "bolum", 100), panel: sayi(f, "panel", 200),
    baslik: alan(f, "baslik"), hikaye: alan(f, "hikaye").replace(/\r\n/g, "\n"),
    notlar: alan(f, "notlar").replace(/\r\n/g, "\n"), istek: alan(f, "istek")
  };
  if (!Object.hasOwn(TARZ, d.tarz) || !d.bolum || !d.panel ||
      !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(d.istek)) {
    return projeSayfasi(c, { baslik: d.baslik, hikaye: d.hikaye, notlar: d.notlar }, "Çizim tarzını ve bölüm planını kontrol et.");
  }
  if (!d.baslik || d.baslik.length > 100 || d.hikaye.length < 20 || d.hikaye.length > 10000 || d.notlar.length > 2000) {
    return projeSayfasi(c, d, "Proje adını yaz ve hikâyeni 20 ile 10.000 karakter arasında anlat. Çizim notları en fazla 2.000 karakter olabilir.");
  }
  if (alan(f, "onay") !== "1") return projeSayfasi(c, d, "Talep göndermek için uyarlama hakkını onayla.");

  const zaman = Date.now();
  const sonuc = await c.env.DB.prepare(`INSERT INTO studio_talepler
    (kullanici_id, istek, tarz, bolum, panel, baslik, hikaye, notlar, olusturma, guncelleme)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(kullanici_id, istek) DO NOTHING`)
    .bind(c.kullanici.id, d.istek, d.tarz, d.bolum, d.panel, d.baslik, d.hikaye, d.notlar, zaman, zaman).run();
  bildir(c, sonuc.meta.changes ? "Talebin alındı. Yanıtı buradan takip edebilirsin." : "Bu talebin zaten alındı.");
  return yonlendir(c, ARSIV);
}

export async function talepSil(c, { id }) {
  if (!c.kullanici || !ayniKaynak(c)) return hataSayfasi(c, 403);
  if (alan(await formOku(c), "sil") !== "1") return hataSayfasi(c, 400);
  const sonuc = await c.env.DB.prepare("DELETE FROM studio_talepler WHERE id=? AND kullanici_id=?")
    .bind(id, c.kullanici.id).run();
  if (!sonuc.meta.changes) return hataSayfasi(c, 404);
  bildir(c, "Talebin silindi.");
  return yonlendir(c, ARSIV);
}

function talepKarti(t, yonetim) {
  return html`<article class="st-talep">
    <div class="st-satir">
      <small>${tarihKisa(t.olusturma)} · #${t.id} ${yonetim ? " · " + t.ad : ""}</small>
      <span class="st-durum">${DURUM[t.durum]}</span>
    </div>
    <h2>${t.baslik}</h2>
    <p>${TARZ[t.tarz][0]} · ${t.bolum} bölüm × ${t.panel} panel · Toplam ${t.bolum * t.panel} panel</p>
    ${t.yanit && html`<div class="st-yanit"><b>Studio yanıtı</b><p>${t.yanit}</p></div>`}
    <details>
      <summary>Hikâye ve çizim notları ${ik("arti")}</summary>
      <p>${t.hikaye}</p>
      ${t.notlar && html`<b>Çizim notları</b><p>${t.notlar}</p>`}
      ${!yonetim && html`<form action="${ARSIV}/${t.id}/sil" method="post" class="st-sil">
        <label class="st-onay"><input type="checkbox" required name="sil" value="1">Talebimi ve varsa yanıtı kalıcı olarak silmek istiyorum.</label>
        <button class="st-btn" type="submit">Talebi sil</button>
      </form>`}
    </details>
    ${yonetim && html`<form class="st-islem" action="${YONETIM}/${t.id}" method="post">
      <input type="hidden" name="surum" value="${t.guncelleme}">
      <label class="st-alan">Hikâye sahibine yanıt
        <textarea name="yanit" rows="3" maxlength="2000" required placeholder="Teklifini ve kapsamını yaz…">${t.yanit}</textarea>
      </label>
      <div class="st-eylemler">
        <button class="st-btn st-ana" name="islem" value="yanit">${t.yanit ? "Yanıtı güncelle" : "Yanıtı gönder"}</button>
        ${t.durum === "yeni" && html`<button class="st-btn" name="islem" value="incele" formnovalidate>İncelemeye al</button>`}
      </div>
    </form>`}
  </article>`;
}

export const talepler = c => liste(c, false);
export const studioYonetimi = c => liste(c, true);

async function liste(c, yonetim) {
  if (!yonetim && !c.kullanici) return yonlendir(c, GIRIS + encodeURIComponent(ARSIV));
  const baslik = yonetim ? "Studio talepleri" : "Taleplerim";
  const yol = yonetim ? YONETIM : ARSIV;
  const sayfaNo = sayi(c.sorgu, "sayfa", 1000000) || 1;
  const filtre = yonetim && Object.hasOwn(DURUM, c.sorgu.get("durum")) ? c.sorgu.get("durum") : "";
  const kosul = yonetim ? (filtre ? "WHERE t.durum=?" : "") : "WHERE t.kullanici_id=?";
  const args = yonetim ? (filtre ? [filtre] : []) : [c.kullanici.id];
  const { results } = await c.env.DB.prepare(`SELECT t.*, k.ad FROM studio_talepler t
    JOIN kullanicilar k ON t.kullanici_id=k.id ${kosul} ORDER BY t.id DESC LIMIT 11 OFFSET ?`)
    .bind(...args, (sayfaNo - 1) * 10).all();
  const bag = no => `${yol}?sayfa=${no}&durum=${filtre}`;
  return studioSayfasi(c, {
    baslik,
    govde: html`<div class="st"><div class="st-ic st-liste">
      <a class="st-link" href="${yonetim ? "/yonetim" : "/studio"}">${ik("geri")} ${yonetim ? "Yönetim" : "Vertales Studio"}</a>
      <div class="st-satir"><h1>${baslik}</h1>
        ${!yonetim && html`<a class="st-btn st-ana" href="/studio#proje">${ik("arti")} Yeni proje</a>`}
      </div>
      ${yonetim && html`<nav class="st-sekmeler">${Object.entries({ "": "Tümü", ...DURUM }).map(([d, ad]) =>
        html`<a href="${yol}?durum=${d}" aria-current="${d === filtre ? "page" : "false"}">${ad}</a>`)}</nav>`}
      ${results.length ? results.slice(0, 10).map(t => talepKarti(t, yonetim))
        : html`<p class="st-talep">${yonetim ? "Gösterilecek talep yok." : "Henüz bir teklif talebin yok. İlk projeni oluşturarak başlayabilirsin."}</p>`}
      <div class="st-eylemler">
        ${sayfaNo > 1 && html`<a class="st-link" href="${bag(sayfaNo - 1)}">${ik("sol")} Önceki</a>`}
        ${results.length > 10 && html`<a class="st-link" href="${bag(sayfaNo + 1)}">Sonraki ${ik("sag")}</a>`}
      </div>
    </div></div>`
  });
}

// Yalnızca yönetici, korumali() üzerinden. Yanıt hiçbir ödeme veya yayın işlemi başlatmaz.
export async function yanitla(c, { id }) {
  const f = await formOku(c);
  const islem = alan(f, "islem");
  const yanit = alan(f, "yanit").replace(/\r\n/g, "\n");
  const surum = alan(f, "surum");
  if (islem !== "incele" && (islem !== "yanit" || !yanit || yanit.length > 2000)) {
    bildir(c, "Yanıt 1 ile 2.000 karakter arasında olmalı.");
    return yonlendir(c, YONETIM);
  }
  const sonuc = islem === "incele"
    ? await c.env.DB.prepare("UPDATE studio_talepler SET durum='incelemede', guncelleme=? WHERE id=? AND guncelleme=? AND durum='yeni'")
      .bind(Date.now(), id, surum).run()
    : await c.env.DB.prepare("UPDATE studio_talepler SET durum='yanitlandi', yanit=?, guncelleme=? WHERE id=? AND guncelleme=?")
      .bind(yanit, Date.now(), id, surum).run();
  bildir(c, sonuc.meta.changes ? "Talep güncellendi." : "Talep değişmiş veya silinmiş. Listeyi kontrol et.");
  return yonlendir(c, YONETIM);
}
