import { html } from "../html.js";
import { discordBagDurumu } from "../discord-okur.js";
import { discordKarti } from "./discord-okur.js";
import { yonlendir } from "../cekirdek.js";
import { tarihKisa, trGunAnahtari } from "../yardimci.js";
import { BOLUM_XP, SEVIYE_XP, gorevMesaji } from "../okur-seviyesi.js";
import { ik, hareketAdi } from "./bilesenler.js";
import { sayfa } from "./kabuk.js";
import { okurOzeti, DAMGA_HEDEFI, DAVET_ODULU } from "../oduller.js";
import { postaAcik, pushAnahtari } from "../okur-bildirim.js";
import { okumaOzeti, devamBilgisi, merkezBasligi, gunlukKart, cubuk } from "./okur-merkezi.js";

function rozetler(o) {
  const liste = [
    ["kitap", "İlk sayfa", 1, "bölüm"],
    ["simsek", "Üç gün üst üste", 3, "gün"],
    ["kalp", "Sıkı okur", 5, "bölüm"],
    ["takvim", "Tam hafta", 7, "gün"]
  ].map(([ikon, ad, hedef, tur]) => {
    const gun = tur === "gün";
    const kazanildi = (gun ? o.rekor : o.bolum) >= hedef;
    const n = kazanildi ? hedef : gun ? o.seri : o.bolum;
    return { ikon, ad, hedef, n, kazanildi, kalan: hedef - n, tur };
  });
  const eksik = liste.filter(r => !r.kazanildi).sort((a, b) => a.kalan - b.kalan);
  const ilk = eksik[0];
  return html`<section class="panel om-rozetler" id="rozetler">
    <div class="om-satir"><h2>Rozetlerim</h2><b>${liste.length - eksik.length}/${liste.length}</b></div>
    ${o.bolum ? html`<small>${o.bolum} farklı bölüm · En uzun seri ${o.rekor} gün</small>` : ""}
    <div class="om-sonraki">${ik(ilk?.ikon || "tamam")}
      ${ilk ? html`<div><b>Sıradaki rozet · ${ilk.ad}</b>
        <small>${ilk.tur === "gün" ? `${ilk.kalan} gün daha aralıksız oku.` : !o.bolum ? "İlk bölümünü bitir." : `${ilk.kalan} farklı bölüm daha bitir.`}</small></div>` :
        html`<b>Tüm rozetleri kazandın!</b>`}
    </div>
    <div class="om-koleksiyon">${liste.map(r => html`<div class="om-rozet ${r.kazanildi ? "kazanildi" : ""}">
      <i>${ik(r.ikon)}</i>
      <div><b>${r.ad}</b>
        <small>${r.tur === "gün" ? `${r.hedef} gün aralıksız oku` : r.hedef === 1 ? "1 bölüm bitir" : `${r.hedef} farklı bölüm bitir`}</small>
        ${r.kazanildi ? html`<span>${ik("tamam")}Kazanıldı</span>` :
          html`<span>${r.n}/${r.hedef} ${r.tur}</span>${cubuk(r.ad, r.n, r.hedef)}`}
      </div>
    </div>`)}</div>
  </section>`;
}

function damgalar(o, bugun) {
  const n = o.damga % DAMGA_HEDEFI || (o.damga ? DAMGA_HEDEFI : 0);
  const kalan = DAMGA_HEDEFI - n;
  return html`<section class="panel om-damga">
    <div class="om-satir"><h2>Günlük giriş</h2><a class="om-jeton" href="/jeton">${ik("elmas")}+1 jeton</a></div>
    <div class="om-satir"><strong>${n}/${DAMGA_HEDEFI} <span>damga</span></strong>
      ${bugun ? html`<span class="om-bugun">${ik("tamam")}Bugün alındı</span>` : ""}</div>
    <div class="om-damgalar" aria-hidden="true">${Array.from({ length: DAMGA_HEDEFI }, (_, i) =>
      html`<span class="${i < n ? "dolu" : ""}">${i === DAMGA_HEDEFI - 1 ? ik("hediye") : i < n ? ik("tamam") : i + 1}</span>`)}</div>
    <b>${kalan ? `${kalan === 1 ? "Bir" : kalan} gün daha giriş yapınca 1 jeton otomatik eklenecek.` :
      "5 damga tamamlandı. 1 jeton cüzdanında!"}</b>
    <small>Ara versen de damgaların kalır. Yeni gün Türkiye saatiyle 00.00’da başlar.</small>
  </section>`;
}

async function kazanimlar(c) {
  const db = c.env.DB, id = c.kullanici.id;
  const [gecmis, durum] = await db.batch([
    db.prepare(`SELECT miktar, neden, referans, olusturma FROM cuzdan
      WHERE kullanici_id=? AND neden='bonus' AND miktar>0 ORDER BY olusturma DESC,id DESC LIMIT 3`).bind(id),
    db.prepare(`SELECT (SELECT MAX(gun) FROM giris_gunleri WHERE kullanici_id=?1) sonDamga,
      COUNT(*) AS bekleyen, COUNT(CASE WHEN gun=0 THEN 1 END) baslamadi,
      COUNT(CASE WHEN gun=1 THEN 1 END) ilkGun, COUNT(CASE WHEN gun>1 AND bolum=1 THEN 1 END) ayniBolum
      FROM (SELECT COUNT(DISTINCT g.gun) gun, COUNT(DISTINCT g.bolum_id) bolum
        FROM davetler d LEFT JOIN okuma_gunleri g ON g.kullanici_id=d.yeni
        WHERE d.davetci=?1 AND d.odul_zamani IS NULL GROUP BY d.yeni)`).bind(id)
  ]);
  return { gecmis: gecmis.results, durum: durum.results[0] };
}

function sonKazanimlar(gecmis) {
  return html`<section class="panel om-gecmis">
    <div class="om-satir"><h2>Son kazanımlar</h2><a href="/jeton" class="om-link">Cüzdanım ${ik("sag")}</a></div>
    ${gecmis.length ? gecmis.map(h => html`<div class="om-hareket">
      <i>${ik(h.referans?.startsWith("damga:") ? "takvim" : h.referans?.startsWith("davet:") ? "kullanici" : "hediye")}</i>
      <div><b>${hareketAdi(h)}</b><small>${tarihKisa(h.olusturma)} ${trGunAnahtari(h.olusturma).slice(0,4)}</small></div>
      <span>+${h.miktar} jeton</span>
    </div>`) : html`<div class="om-bos">${ik("hediye")}<p>İlk ödülünü kazandığında tarihi ve jeton miktarı burada görünecek.</p></div>`}
  </section>`;
}

function davet(c, o, durum) {
  const url = new URL("/davet/" + o.kod, c.url.origin).href;
  return html`<section class="panel" id="davet">
    <div class="om-satir"><h2>Arkadaşını davet et</h2><span class="om-jeton">${ik("elmas")}+${DAVET_ODULU} jeton</span></div>
    <p>Arkadaşın bağlantını açtıktan sonra 7 gün içinde yeni hesap oluşturmalı. Ardından iki ayrı günde iki farklı bölüm bitirdiğinde bir kez ${DAVET_ODULU} jeton kazanırsın.</p>
    <div class="davet-link"><input aria-label="Davet bağlantın" readonly value="${url}" data-davet>
      <button class="btn btn-ana btn-kucuk" type="button" data-kopyala>Kopyala</button>
      <button class="btn btn-ikinci btn-kucuk" type="button" data-davet-paylas hidden>${ik("paylas")}Paylaş</button></div>
    <b>${o.davet} tamamlandı · ${durum.bekleyen} bekliyor</b>
    ${durum.bekleyen ? html`<div class="om-asama">
      ${durum.baslamadi ? html`<small>${durum.baslamadi} kişi kaydoldu, ilk bölümünü henüz bitirmedi.</small>` : ""}
      ${durum.ilkGun ? html`<small>${durum.ilkGun} kişi ilk gününü tamamladı. Başka bir gün farklı bir bölüm bitirmeli.</small>` : ""}
      ${durum.ayniBolum ? html`<small>${durum.ayniBolum} kişi iki gün okudu. Bir farklı bölüm daha gerekiyor.</small>` : ""}
    </div>` : ""}
  </section>`;
}

function gorevler(o, devam) {
  const hafta = o.haftaGunleri;
  return html`<section class="panel om-gorev" id="gorevler" aria-label="Seviye ve haftalık görevler">
    <div class="om-xp">
      <div class="om-rutbe">
        <div class="om-madalya" aria-hidden="true">${ik("oku")}</div>
        <div><span class="om-etiket">${o.seviyeAtladi ? "Bugün seviye atladın!" : "Okur seviyesi"}</span>
          <h2>Seviye ${o.seviye}</h2><b>${o.xp} XP</b>
        </div>
      </div>
      <div class="om-satir"><b>Seviye ${o.seviye + 1}</b><span>${o.seviyeKalan} XP kaldı</span></div>
      ${cubuk("Seviye ilerlemesi", o.seviyeIlerleme, SEVIYE_XP)}
      <div class="om-xp-hafta">${ik("simsek")}${o.haftaXP ? `Bu hafta +${o.haftaXP} XP` : `İlk bölümünle +${BOLUM_XP} XP kazan`}</div>
      <details><summary>XP nasıl kazanılır?</summary>
        <p>Bir bölümün en az %95’ini okuduğunda ${BOLUM_XP} XP kazanırsın. Aynı bölüm günde bir kez sayılır.
          Her ${SEVIYE_XP} XP bir seviye eder. Haftalık görev puanların otomatik eklenir.</p>
        <p>Toplamda bölümlerden ${o.bolumXP} XP, görevlerden ${o.gorevXP} XP kazandın.</p>
      </details>
    </div>
    <div class="om-hafta">
      <div class="om-satir"><h2>Haftalık görevler</h2>
        <span>${tarihKisa(hafta[0].t)} – ${tarihKisa(hafta[6].t)}</span>
      </div>
      <small>Okuduğun günler art arda olmak zorunda değil.</small>
      <ol class="om-hafta-gun">${hafta.map(g => html`<li class="${g.okudu ? "okudu" : g.gelecek ? "gelecek" : ""}"
        aria-current="${g.bugun ? "date" : "false"}">
        <span>${g.ad}</span><i>${g.okudu ? ik("tamam") : new Date(g.t).getUTCDate()}</i>
        <span class="sr">${tarihKisa(g.t)} · ${g.okudu ? "Okundu" : g.gelecek ? "Gelecek gün" : "Okunmadı"}</span>
      </li>`)}</ol>
      ${o.gorevler.map(g => html`<div class="om-esik ${!g.kalan ? "bitti" : ""}">
        <div><b>${g.gun} farklı gün oku</b><span>${!g.kalan ? "Tamamlandı" : g.yetisir ? `${o.haftaGun}/${g.gun} gün` : "Yeni hafta pazartesi"}</span>
          ${cubuk(g.gun + " günlük görev", o.haftaGun, g.gun)}</div>
        <strong>${!g.kalan ? ik("tamam") : ""}+${g.xp} XP</strong>
      </div>`)}
      <div class="om-adim">
        ${ik(o.siradaki ? "takvim" : "hediye")}<div>${gorevMesaji(o)}
          ${!o.bugun ? html`<a class="om-link" href="${devam.url}">${devam.eylem} ${ik("sag")}</a>` : ""}
        </div>
      </div>
      <details class="om-kisisel"><summary>Haftalık okuma özeti</summary>
        <div class="om-satir"><span>3 bölüm bitir</span><b>${o.haftaBolum} / 3 bölüm ${o.haftaBolum >= 3 ? "✓" : ""}</b></div>
        <div class="om-satir"><span>Süre hedefin</span><b>${o.haftaDk} / ${o.haftaHedef} dk ${o.haftaDk >= o.haftaHedef ? "✓" : ""}</b></div>
        <small>Görevler pazartesi 00.00’da Türkiye saatine göre yenilenir. Kazandığın XP ve seviyen korunur.</small>
      </details>
    </div>
  </section>`;
}

function bildirimler(c, o) {
  const anahtar = pushAnahtari(c.env);
  return html`<section class="panel" id="bildirimler"><h2>Yeni bölüm bildirimleri</h2>
    <p>${o.abonelik ? html`<a class="vurgu" href="/kitaplik?sekme=abone">${o.abonelik} seri takip ediyorsun.</a>` : html`Önce <a class="vurgu" href="/kesfet">bir seriye abone ol.</a>`} Abone olduğun serilerde erken erişim başladığında ve açmadığın bölümler ücretsiz olduğunda haber al.</p>
    <div class="kanal"><div><b>Bu cihaz</b><small data-push-durum role="status">${anahtar ? "Tarayıcı desteği kontrol ediliyor…" : "Bildirimler henüz kullanıma açık değil."}</small></div>
      ${anahtar ? html`<button class="btn btn-ikinci btn-kucuk" data-push="${anahtar}" type="button" disabled>Bildirimleri aç</button>` : ""}
    </div>
    ${o.cihaz ? html`<button type="button" class="vurgu" data-tum-kapat>${o.cihaz} cihazda bildirimleri kapat</button>` : ""}
    <div class="kanal"><div><b>E-posta</b>
      <small>${!postaAcik(c.env) ? "E-posta bildirimleri şu an kapalı." :
        o.posta === 1 ? "Açık" : o.posta === 0 ? "Onay bekleniyor. Gelen kutunu kontrol et." : "Açmak için adresini doğrula."}</small></div>
      ${postaAcik(c.env) ? html`<form method="post" action="/bildirim/eposta">
        ${o.posta !== 1 ? html`<button class="btn btn-ikinci btn-kucuk" name="islem" value="ac">${o.posta === 0 ? "Tekrar gönder" : "Onay bağlantısı gönder"}</button>` : ""}
        ${o.posta != null ? html`<button class="btn btn-ikinci btn-kucuk" name="islem" value="kapat">Kapat</button>` : ""}
      </form>` : ""}
    </div>
  </section>`;
}

export async function odulSayfasi(c) {
  if (!c.kullanici) return yonlendir(c, "/giris?devam=/oduller");
  const t = Date.now();
  const [okuma, devam] = await Promise.all([okumaOzeti(c, t), devamBilgisi(c, t)]);
  const [o, odul, discord] = await Promise.all([
    okurOzeti(c, okuma),
    c.ozellik.jeton ? kazanimlar(c) : null,
    discordBagDurumu(c, t)
  ]);
  return sayfa(c, { baslik: "Ödüller", robots: "noindex", govde: html`
    <div class="kap okur-merkez">
      ${merkezBasligi(o, true)}
      <div class="om-izgara">
        ${odul ? damgalar(o, odul.durum.sonDamga === trGunAnahtari(t)) : ""}
        ${gunlukKart(o, devam)}
        ${!odul ? rozetler(o) : ""}
      </div>
      ${gorevler(o, devam)}
      ${discordKarti(discord, o, t)}
      ${odul ? html`<div class="om-izgara">${sonKazanimlar(odul.gecmis)}${rozetler(o)}</div>
        ${davet(c, o, odul.durum)}` : ""}
      ${bildirimler(c, o)}
      <div class="panel kanal"><div><b>Vertales’i ana ekrana ekle</b><small>Tek dokunuşla okumaya dön.</small></div>
        <button type="button" class="btn btn-ikinci btn-kucuk" data-kur>Uygulamayı yükle</button></div>
    </div>` });
}
