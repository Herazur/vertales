import { html } from "../html.js";
import { erisimDurumu } from "../erisim.js";
import { bolumUrl, kapakUrl, seriUrl, ik } from "./bilesenler.js";
import { seckiKapagi } from "./seckiler.js";

// Editör seçkisi herkeste aynı. Kullanıcının kilit açma kayıtları hedefleri değiştirmez.
export const ilkOkuma = new Map([
  ["kahraman-her-oldugunde", ["Zaman döngüsü", "Kahraman her öldüğünde güne yeniden başlıyor. Kâtip Maren her seferinde ömründen bir yıl kaybediyor."]],
  ["son-boss-emekli-olmak-istiyor", ["Zindan komedisi", "Zarkhul deniz kenarında bir çay bahçesi açmak istiyor. Emeklilik dilekçesinin kabulü için önce yenilmesi gerek."]],
  ["tanrilar-beni-npc-saniyor", ["Oyun dünyası", "Kapı bekçisi Tuna her gün aynı repliği söylüyor. Kardeşini kurtarmak için bu kez oyuna kendi görevini yazıyor."]]
]);

export function baslangicSecimi(c, seriler, bolumler, simdi) {
  const kartlar = [];
  for (const [slug, [tur, not]] of ilkOkuma) {
    const s = seriler.find(x => x.slug === slug && ["devam", "tamamlandi"].includes(x.durum));
    if (!s) continue;
    const uygun = bolumler.filter(b => b.seri_id === s.id && b.yayin <= simdi && b.panel_var &&
      erisimDurumu(b, { simdi, ozellik: c.ozellik }).tur === "ucretsiz");
    const ilk = uygun.find(b => b.no === 1);
    if (!ilk) continue;
    // vitrinBolumleri bölüm numarasıyla artan sırada döner.
    const son = uygun.at(-1);
    kartlar.push(html`<article class="kesif-oneri">
      <div class="kesif-metin">
        <img src="${seckiKapagi(s) || kapakUrl(c, s)}" alt="" width="96" height="144" loading="lazy" decoding="async">
        <div><small>${tur}</small>
          <h3><a href="${seriUrl(s)}">${s.ad}</a></h3>
          <p>${not}</p>
        </div>
      </div>
      <div class="kesif-yollar">
        <a href="${bolumUrl(s, ilk)}" aria-label="${s.ad} ilk bölümü ücretsiz oku">${ik("oku")}İlk bölümü oku</a>
        ${son.no > 1 ? html`<a href="${bolumUrl(s, son)}" aria-label="${s.ad} en yeni ücretsiz bölüm, bölüm ${son.no}">Bölüm ${son.no} ${ik("sag")}</a>` : ""}
      </div>
    </article>`);
  }
  if (!kartlar.length) return "";
  return html`<section class="bolum kesif-secim" aria-labelledby="ilk-okuma">
    <header><h1 id="ilk-okuma">Türkçe webtoon oku</h1>
      <p>İlk bölümden ücretsiz başla veya en yeni ücretsiz bölüme geç.</p></header>
    <div class="kesif-oneriler">${kartlar}</div>
  </section>`;
}

const seriRehberleri = new Map([
  ["kahraman-her-oldugunde", ["regresyon-nedir", "Regresör ne demek? Maren ve Aurel’in döngüsü"]],
  ["son-boss-emekli-olmak-istiyor", ["npc-ne-demek", "Oyun dünyasında NPC ile boss arasındaki fark"]],
  ["tanrilar-beni-npc-saniyor", ["npc-ne-demek", "NPC ne demek? Tuna’nın görevi neden farklı?"]],
  ["kotu-adamin-kehaneti", ["kotu-kadin-manhwa", "Kötü karakterin kaderini değiştiren hikâyeler"]],
  ["cehennemin-insan-kaynaklari-muduru", ["manhwa-terimleri#hoobae", "Ofis hikâyelerinde sunbae ve hoobae ne demek?"]],
  ["olum-bana-asik-oldu", ["webtoon-onerileri", "Romantik komediden fantastiğe beş webtoon önerisi"]],
  ["herkesin-gelecegini-gorebiliyorum-kendiminki-haric", ["webtoon-onerileri", "Geleceği gören bir karakterden sonra ne okumalı?"]]
]);

export function seriRehberi(s) {
  const bilgi = seriRehberleri.get(s.slug);
  return bilgi ? html`<p class="rehber-davet"><a href="/blog/${bilgi[0]}">${bilgi[1]}</a></p>` : "";
}
