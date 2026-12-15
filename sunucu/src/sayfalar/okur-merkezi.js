import { creatorErisim } from "../creator-erisim.js";
import { html } from "../html.js";
import { GUN_MS, GUN_KISA, trGun, trGunAnahtari, tarihKisa, tarihUzun } from "../yardimci.js";
import { seriHesapla } from "../oduller.js";
import { seviyeHesapla } from "../okur-seviyesi.js";
import { erisimDurumu } from "../erisim.js";
import { ik, kapakUrl, bolumUrl } from "./bilesenler.js";

// Bölüm sayacı ve seri aynı, cihazlar arasında tekilleştirilmiş günlük kayıtlara dayanır.
export async function okumaOzeti(c, zaman) {
  const db = c.env.DB, id = c.kullanici.id;
  const gun = n => trGunAnahtari(zaman - n * GUN_MS);
  const bugun = gun(0), pazartesi = gun((trGun(zaman) + 6) % 7), aybasi = bugun.slice(0, 8) + "01";
  const [ayar, okumalar, sure] = await db.batch([
    db.prepare(`SELECT (SELECT hedef FROM okur_ayar WHERE okur=?1) hedef,
      (SELECT hafta FROM okur_tercih WHERE okur=?1) hafta, (SELECT ay FROM okur_tercih WHERE okur=?1) ay`).bind(id),
    db.prepare(`SELECT gun, COUNT(*) n FROM okuma_gunleri WHERE kullanici_id=? AND gun<=?
      GROUP BY gun ORDER BY gun`).bind(id, bugun),
    db.prepare(`SELECT gun, saniye FROM okur_toplam WHERE okur=? AND gun BETWEEN ? AND ?`)
      .bind(id, gun(30), bugun)
  ]);
  const a = ayar.results[0];
  const bolum = new Map(okumalar.results.map(r => [r.gun, r.n]));
  const saniye = new Map(sure.results.map(r => [r.gun, r.saniye]));
  const gunler = Array.from({ length: 30 }, (_, i) => {
    const tarih = gun(29 - i);
    return { tarih, zaman: zaman - (29 - i) * GUN_MS, n: bolum.get(tarih) || 0, sn: saniye.get(tarih) || 0 };
  });
  const dakika = ilk => Math.floor(sure.results.reduce((s, r) => s + (r.gun >= ilk ? r.saniye : 0), 0) / 60);
  return {
    ...seriHesapla([...bolum.keys()], zaman), ...seviyeHesapla(bolum, zaman), gunler,
    hedef: a.hedef || 1, bugunku: bolum.get(bugun) || 0,
    haftaDk: dakika(pazartesi), haftaHedef: a.hafta || 60, ayDk: dakika(aybasi), ayHedef: a.ay || 240
  };
}

export async function devamBilgisi(c, zaman) {
  const db = c.env.DB, id = c.kullanici.id;
  const alanlar = `b.no,b.erisim,b.fiyat,b.serbest,b.yayin,
    (EXISTS(SELECT 1 FROM kilitler k WHERE k.kullanici_id=?1 AND k.bolum_id=b.id) OR ${creatorErisim("b.id","?1","?2")}) acildi`;
  const yayin = "b.durum='yayinda' AND b.yayin<=?2 AND b.sayfa_sayisi>0";
  const son = await db.prepare(`SELECT s.id,s.ad,s.slug,s.renk,s.kapak,i.konum,${alanlar}
    FROM ilerleme i JOIN bolumler b ON b.id=i.bolum_id JOIN seriler s ON s.id=b.seri_id
    WHERE i.kullanici_id=?1 AND i.konum>0.03 AND s.bicim='webtoon'
    AND s.durum IN ('devam','tamamlandi') AND ${yayin}
    ORDER BY i.guncelleme DESC, b.id DESC LIMIT 1`).bind(id, zaman).first();
  if (!son) return { url: "/kesfet", eylem: "Serileri keşfet", ikon: "pusula" };
  const bitti = son.konum >= .95;
  const sonraki = bitti && await db.prepare(`SELECT ${alanlar} FROM bolumler b
    WHERE b.seri_id=?3 AND b.no>?4 AND ${yayin} ORDER BY b.no LIMIT 1`).bind(id, zaman, son.id, son.no).first();
  const b = sonraki || son;
  const durum = erisimDurumu(b, { simdi: zaman, ozellik: c.ozellik, acildi: Boolean(b.acildi) });
  const kosul = {
    erken: `${durum.fiyat} jeton · ${tarihKisa(durum.zaman || zaman)} tarihinde ücretsiz`,
    ucretli: `${durum.fiyat} jeton`,
    bekle: "Biletle aç" + (c.ozellik.jeton && durum.fiyat ? ` veya ${durum.fiyat} jeton kullan` : ""),
    yakinda: `${tarihKisa(durum.zaman || zaman)} tarihinde ücretsiz`,
    kapali: "Şu anda erişime kapalı"
  }[durum.tur];
  const seriyeGit = ["yakinda", "kapali"].includes(durum.tur);
  const eylem = seriyeGit ? "Seriyi incele" : !durum.acik ? "Erişim seçenekleri" :
    sonraki ? "Sıradaki bölümü oku" : bitti ? "Tekrar oku" : "Okumaya devam et";
  return {
    ad: son.ad, no: b.no, kapak: kapakUrl(c, son), kosul, eylem,
    baslik: sonraki ? "Sıradaki bölüm" : bitti ? "Son yayını bitirdin" : "Kaldığın yer",
    oran: sonraki ? 0 : bitti ? 100 : Math.min(94, Math.round(son.konum * 100)),
    url: seriyeGit ? "/seri/" + son.slug : bolumUrl(son, b), ikon: durum.acik ? "oku" : "kilit"
  };
}

export function merkezBasligi(o, oduller = false) {
  const sekme = (yol, ad, ikon, aktif) => html`<a href="${yol}" aria-current="${aktif ? "page" : "false"}">${ik(ikon)}${ad}</a>`;
  return html`<header class="om-bas">
    <nav aria-label="Okur sekmeleri">
      ${sekme("/okur", "Okur Merkezi", "oku", !oduller)}${sekme("/oduller", "Ödüller", "hediye", oduller)}
    </nav>
    <a class="om-seviye" href="/oduller#gorevler">${ik("elmas")}Seviye ${o.seviye}<span> · ${o.xp} XP</span></a>
    <h1 class="sr">${oduller ? "Ödüller" : "Okur Merkezi"}</h1>
  </header>`;
}

export function cubuk(ad, n, hedef) {
  return html`<progress aria-label="${ad}" value="${Math.min(n, hedef)}" max="${hedef}"></progress>`;
}

export function devamKarti(d) {
  return html`<section class="panel om-devam">
    ${d.ad ? html`<img src="${d.kapak}" alt="" fetchpriority="high">` : html`<div class="om-ilk">${ik("oku")}</div>`}
    <div>
      <span class="om-etiket">${d.baslik || "İlk adım"}</span>
      <h2>${d.ad || "İlk serini bul"}</h2>
      ${d.ad ? html`<p>Bölüm ${d.no}${d.oran ? " · %" + d.oran : ""}</p>
        ${d.oran ? cubuk("Bölüm ilerlemesi", d.oran, 100) : ""}
        ${d.kosul ? html`<small>${d.kosul}</small>` : ""}` :
        html`<p>Okumaya başladığında kaldığın bölüm burada görünecek.</p>`}
    </div>
    <a class="btn" href="${d.url}">${ik(d.ikon)}${d.eylem}</a>
  </section>`;
}

export function gunlukKart(o, devam) {
  const kalan = o.hedef - o.bugunku;
  return html`<section class="panel om-gunluk">
    <div class="om-satir"><h2>Günlük hedef</h2><a class="om-link" href="/okur#hedefler">${ik("duzenle")}Düzenle</a></div>
    <strong>${o.bugunku}/${o.hedef} <span>bölüm</span></strong>
    ${cubuk("Günlük bölüm hedefi", o.bugunku, o.hedef)}
    <p>${kalan > 0 ? `Hedefine ${kalan} bölüm kaldı.` : "Günlük hedefini tamamladın!"}</p>
    <div class="om-seri">${ik("simsek")}<div><b>${o.seri} <span>gün</span> · Okuma serisi</b>
      <small>${o.bugun ? (o.seri > 1 ? "Serini sürdürdün." : "Serin başladı.") :
        o.seri ? "Bugün bir bölüm bitir, serini sürdür." : "Seriye başlamak için bir bölüm bitir."}${o.rekor ? ` Rekorun ${o.rekor} gün.` : ""}</small></div></div>
    ${devam ? html`<a class="om-link om-devam-link" href="${devam.url}">${ik(devam.ikon)}${devam.eylem}${ik("sag")}</a>` :
      html`<a class="om-link om-devam-link" href="/oduller#gorevler">${ik("takvim")}
        ${!o.siradaki ? "Haftalık görevler tamamlandı" : o.siradaki.yetisir
          ? `Haftalık görev · ${o.haftaGun}/${o.siradaki.gun} gün · +${o.siradaki.xp} XP`
          : "Bu haftanın özeti"}${ik("sag")}</a>`}
  </section>`;
}

export function hedefKarti(o) {
  const sure = (ad, dk, hedef) => html`<div class="om-sure">
    <div class="om-satir"><b>${ad}</b><span>${dk} / ${hedef} dk ${dk >= hedef ? "✓" : ""}</span></div>
    ${cubuk(ad, dk, hedef)}</div>`;
  return html`<section class="panel om-hedefler" id="hedefler">
    <div class="om-satir"><h2>Okuma hedeflerim</h2>${ik("saat")}</div>
    ${sure("Bu hafta", o.haftaDk, o.haftaHedef)}${sure("Bu ay", o.ayDk, o.ayHedef)}
    <details><summary>Hedefleri düzenle</summary>
      <form data-api="hedefler">
        <label>Günlük bölüm<input required name="hedef" type="number" min="1" max="50" value="${o.hedef}"></label>
        <label>Haftalık dakika<input required name="hafta" type="number" min="1" max="10000" value="${o.haftaHedef}"></label>
        <label>Aylık dakika<input required name="ay" type="number" min="1" max="10000" value="${o.ayHedef}"></label>
        <button class="btn btn-ana">Hedefleri kaydet</button>
      </form>
      <small>Hafta pazartesi başlar. Hedefini değiştirdiğinde okuma serin korunur.</small>
    </details>
  </section>`;
}

export function takvim(o) {
  const ozet = n => {
    const gunler = o.gunler.slice(-n);
    const toplam = alan => gunler.reduce((s, g) => s + g[alan], 0);
    return `${toplam("n")} bölüm · ${Math.floor(toplam("sn") / 60)} dk · ${gunler.filter(g => g.n).length} okuma günü`;
  };
  const detay = g => `${tarihUzun(g.zaman)} · ${g.n} bölüm · ${Math.floor(g.sn / 60)} dk`;
  return html`<section class="panel om-takvim" data-takvim>
    <div class="om-satir"><h2>Okuma takvimi</h2>
      <div class="om-aralik" role="group" aria-label="Gösterilecek dönem">
        ${[7, 30].map(n => html`<button type="button" data-aralik="${n}" aria-pressed="${String(n === 7)}" data-ozet="${ozet(n)}">Son ${n} gün</button>`)}
      </div>
    </div>
    <p data-toplam aria-live="polite">${ozet(7)}</p>
    <small data-tarih-araligi hidden>${tarihKisa(o.gunler[0].zaman)} – ${tarihKisa(o.gunler[29].zaman)}</small>
    <div class="om-gunler">
      ${o.gunler.slice(-7).map(g => html`<span>${GUN_KISA[trGun(g.zaman)]}</span>`)}
      ${o.gunler.map((g, i) => html`<button type="button" data-gun="${detay(g)}" aria-label="${detay(g)}"
        aria-pressed="${String(i === 29)}" ${i < 23 ? "hidden" : ""}
        class="${g.n >= o.hedef ? "tam" : g.n ? "kismi" : ""}">${Number(g.tarih.slice(-2))}</button>`)}
    </div>
    <output>${detay(o.gunler[29])}</output>
    <small>Bir gün seçerek ayrıntıları gör. Süre, etkin okuma tahminidir.</small>
  </section>`;
}
