import { html } from "../html.js";
import { SURUM, yonlendir } from "../cekirdek.js";
import { erisimDurumu } from "../erisim.js";
import { kitaplikVerisi } from "../veri.js";
import { aramaMetni, tamSayi, tarihKisa } from "../yardimci.js";
import { sayfa } from "./kabuk.js";
import { bolumUrl, bosDurum, ik, kapakUrl, sayfalama, seriUrl } from "./bilesenler.js";

const sekmeler = {
  devam: ["Geçmiş", "kitap", "Henüz okumaya başlamadın", "İlk bölümünü açtığında kaldığın yeri burada bulabilirsin."],
  abone: ["Aboneliklerim", "zil", "Henüz abonelik yok", "Sevdiğin serilere abone ol, burada toplansın."],
  sahne: ["Sahneler", "kalp", "Kayıtlı sahne yok", "Okurken Aa menüsünden favori sahnelerini kaydedebilirsin."],
  acilan: ["Açılanlar", "kilit", "Kilidini açtığın bölüm yok", "Jeton veya biletle açtığın bölümler burada listelenir."]
};
const bitti = b => b.en_fazla >= 0.95;
const durum = (basladi, tam) => tam ? "bitti" : basladi ? "devam" : "yeni";
const yuzde = oran => "%" + Math.round(oran * 100);

function raflar({ liste, takip, bolumler, sahneler }, ozellik, simdi) {
  const seriler = new Map(liste.map(s => [s.id, { s, bolumler: [] }]));
  const kitaplar = new Map();
  const acilan = [];
  for (const b of bolumler) {
    const seri = seriler.get(b.seri_id);
    if (!seri) continue;
    const izin = erisimDurumu(b, { simdi, ozellik, acildi: b.acilis != null || Boolean(b.creator_abone) });
    if (izin.tur === "yakinda" || izin.tur === "kapali") continue;
    seri.bolumler.push(b);
    const kitap = { s: seri.s, b, durum: durum(b.guncelleme != null, bitti(b)) };
    kitaplar.set(b.id, kitap);
    if (b.acilis != null) acilan.push(kitap);
  }
  const sahne = sahneler.filter(m => kitaplar.has(m.bolum))
    .map(m => ({ ...kitaplar.get(m.bolum), konum: m.konum }));

  const devam = [];
  const ozetler = new Map();
  for (const { s, bolumler } of seriler.values()) {
    let son;
    for (const b of bolumler) {
      if (b.guncelleme != null && (!son || b.guncelleme >= son.guncelleme)) son = b;
    }
    const kalan = bolumler.filter(b => !bitti(b));
    // Son bölüm okunduysa arada atlanmış bir bölüm de olabilir.
    const hedef = son && !bitti(son) ? son : kalan.find(b => b.no > (son?.no ?? 0)) ?? kalan[0] ?? son;
    const toplam = bolumler.length;
    const ilerleme = bolumler.reduce((n, b) => n + (bitti(b) ? 1 : b.en_fazla || 0), 0);
    const ozet = {
      s, b: hedef, zaman: son?.guncelleme, toplam, okunan: toplam - kalan.length, oran: toplam ? ilerleme / toplam : 0,
      yayin: bolumler.reduce((t, b) => Math.max(t, b.yayin), 0),
      durum: durum(son, toplam > 0 && !kalan.length)
    };
    if (son) devam.push(ozet);
    ozetler.set(s.id, ozet);
  }
  const abone = takip.map(id => ozetler.get(id)).filter(Boolean);
  devam.sort((a, b) => b.zaman - a.zaman);
  acilan.sort((a, b) => b.b.acilis - a.b.acilis);
  return { devam, abone, sahne, acilan };
}

function kart(c, sekme, { s, b, konum, toplam, okunan, oran: seriOrani, durum }) {
  const seri = toplam != null;
  const hedef = b ? bolumUrl(s, b) + (konum != null ? `?sahne=${konum}` : "") : seriUrl(s);
  const oran = seri ? seriOrani : konum != null ? konum / 10000 : bitti(b) ? 1 : b.en_fazla || 0;
  const bilgi = seri ? `${okunan}/${toplam} bölüm`
    : konum != null ? `Sahne · ${yuzde(oran)}` : `${tarihKisa(b.acilis)} tarihinde açıldı`;
  const etiket = durum === "bitti" ? (seri ? "Güncel" : "Okundu")
    : b?.guncelleme != null ? yuzde(b.en_fazla) : durum === "yeni" ? "Başlanmadı" : "Sıradaki";
  return html`<article class="kitap-kart">
    <a class="kitap-kapak" href="${seriUrl(s)}" aria-label="${s.ad} seri sayfası">
      <img src="${kapakUrl(c, s)}" alt="" loading="lazy" decoding="async">
    </a>
    <a class="kitap-hedef" href="${hedef}">
      <strong>${s.ad}</strong>
      ${b ? html`<span>Bölüm ${b.no}${b.ad ? ` · ${b.ad}` : ""}</span>
        <div class="kitap-bilgi"><span>${bilgi}</span>${konum == null ? html`<b>${etiket}</b>` : ""}</div>
        <div class="ilerleme"><i style="width:${Math.round(oran * 100)}%"></i></div>`
        : html`<span>Henüz bölüm yayımlanmadı</span>`}
    </a>
    ${sekme === "devam" ? html`<button data-vt="gecmis" data-seri="${s.id}"
      data-onay="${s.ad} serisinin okuma geçmişi tüm cihazlarından silinsin mi?"
      aria-label="${s.ad} serisini geçmişten kaldır" title="Geçmişten kaldır">${ik("kapat")}</button>`
      : sekme === "sahne" ? html`<button data-vt="kaldir" data-bolum="${b.id}" data-konum="${konum}"
        data-onay="Bu sahne favorilerinden kaldırılsın mı?" aria-label="${s.ad} bölüm ${b.no} sahnesini kaldır"
        title="Sahneyi kaldır">${ik("kapat")}</button>` : ""}
  </article>`;
}

function secim(ad, etiket, deger, secenekler) {
  return html`<select name="${ad}" aria-label="${etiket}">
    ${Object.entries(secenekler).map(([id, metin]) => html`<option value="${id}" ${id === deger ? "selected" : ""}>${metin}</option>`)}
  </select>`;
}

export async function kitaplik(c) {
  c.aktif = "kitaplik";
  if (!c.kullanici) return yonlendir(c, "/giris?devam=/kitaplik");
  const simdi = Date.now();
  const veri = await kitaplikVerisi(c.env, c.ozellik, c.kullanici.id, simdi);
  const raf = raflar(veri, c.ozellik, simdi);
  const idler = Object.keys(sekmeler).filter(id => id !== "acilan" || c.ozellik.jeton || c.ozellik.bekle);
  const sekme = idler.includes(c.sorgu.get("sekme")) ? c.sorgu.get("sekme") : "devam";
  const [, ikon, baslik, aciklama] = sekmeler[sekme];
  const seri = sekme === "devam" || sekme === "abone";
  const durumlar = { tumu: "Tüm durumlar", devam: "Devam edenler", bitti: seri ? "Güncel" : "Okundu" };
  if (sekme !== "devam") durumlar.yeni = "Başlanmadı";
  const siralar = { son: sekme === "devam" ? "Son okunan" : "Son eklenen", ad: "Seri adı (A–Z)", yayin: "Son yayın" };
  const filtre = Object.hasOwn(durumlar, c.sorgu.get("durum")) ? c.sorgu.get("durum") : "tumu";
  const sira = Object.hasOwn(siralar, c.sorgu.get("sira")) ? c.sorgu.get("sira") : "son";
  const q = (c.sorgu.get("q") || "").trim().slice(0, 100);
  const ara = aramaMetni(q);
  const sonuc = raf[sekme].filter(({ s, b, durum }) =>
    (filtre === "tumu" || durum === filtre) &&
    (!ara || aramaMetni([s.ad, s.yazar, ...s.turler, b?.ad, b?.no].join(" ")).includes(ara))
  );
  if (sira === "ad") sonuc.sort((a, b) => a.s.ad.localeCompare(b.s.ad, "tr") || (a.b?.no ?? 0) - (b.b?.no ?? 0));
  if (sira === "yayin") {
    const yayin = x => (seri ? x.yayin : x.b.yayin) ?? 0;
    sonuc.sort((a, b) => yayin(b) - yayin(a));
  }
  const sinir = 24;
  const no = Math.max(1, Math.min(Math.ceil(sonuc.length / sinir), tamSayi(c.sorgu.get("sayfa"), 1)));
  const sayfadakiler = sonuc.slice((no - 1) * sinir, no * sinir);
  const yol = "/kitaplik?sekme=" + sekme;
  const sayfaYolu = yol + "&" + new URLSearchParams({ q, durum: filtre, sira });
  const suzuldu = q || filtre !== "tumu";
  const temizle = html`<a class="vurgu" href="${yol}">Filtreleri temizle</a>`;
  return sayfa(c, {
    baslik: "Kitaplık", robots: "noindex",
    ekBas: html`<link rel="stylesheet" href="/css/kitaplik.css?v=${SURUM}">`,
    govde: html`<div class="kap kitaplik">
      <div class="sayfa-bas"><h1>Kitaplığım</h1>
        <div class="kitap-kisayol">
          <a href="/offline">${ik("yukle")}İndirilenler</a>
          <a href="/oduller">${ik("hediye")}Ödüller</a>
          <a href="/okur">${ik("kullanici")}Okur Merkezi</a>
        </div>
      </div>
      <nav class="sekmeler" aria-label="Kitaplık">
        ${idler.map(id => html`<a href="/kitaplik?sekme=${id}" ${sekme === id ? html`class="aktif" aria-current="page"` : ""}>
          ${sekmeler[id][0]} <span>${raf[id].length}</span></a>`)}
      </nav>
      ${!raf[sekme].length ? bosDurum(ikon, baslik, aciklama, html`<a class="btn btn-ana" href="/kesfet">Seri keşfet</a>`) : html`
        <form class="kitap-ara" action="/kitaplik" role="search" aria-label="Kitaplık">
          <input type="hidden" name="sekme" value="${sekme}">
          <label>${ik("ara")}<input type="search" name="q" value="${q}" maxlength="100"
            placeholder="Seri, yazar veya tür ara" aria-label="Kitaplıkta ara"></label>
          ${secim("durum", "Okuma durumu", filtre, durumlar)}
          ${secim("sira", "Sıralama", sira, siralar)}
          <button class="btn btn-ana">Uygula</button>
        </form>
        ${!sonuc.length ? bosDurum("ara", "Eşleşme bulunamadı", "Başka bir arama veya okuma durumu dene.", temizle) : html`
          ${suzuldu ? html`<p class="kitap-sonuc">${sonuc.length} sonuç ${temizle}</p>` : ""}
          <div class="kitap-raf">${sayfadakiler.map(x => kart(c, sekme, x))}</div>
          ${sayfalama(sayfaYolu, no, no * sinir < sonuc.length)}
        `}
        ${sekme === "devam" && !suzuldu ? html`<button class="kitap-sil" data-vt="gecmis"
          data-onay="Tüm cihazlardaki okuma ilerlemen silinsin mi? Açtığın bölümler ve kazanımların korunur.">Tüm geçmişi temizle</button>` : ""}
      `}
    </div>`
  });
}
