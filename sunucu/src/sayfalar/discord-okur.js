import { html } from "../html.js";
import { ik } from "./bilesenler.js";
import { aktifRol, okurRolleri, okurUnvanlari } from "../discord-okur.js";
import { tarihKisa, GUN_MS, trGun } from "../yardimci.js";

function hesap({ bag, kod, url }, rol) {
  if (bag) {
    const guncel = bag.son && bag.unvan === rol.unvan.anahtar && Boolean(bag.aktif) === rol.aktif;
    return html`<div class="dc-durum">
      <b>Discord bağlı · ••••${bag.uye.slice(-4)}</b>
      <p>${bag.hata ? "Roller güncellenemedi. Otomatik olarak yeniden deneyeceğiz." :
        guncel ? "Rollerin güncel. Yeni kazanımların otomatik eşitlenir." : "Rol güncellemesi sırada. Genellikle birkaç dakika sürer."}</p>
      <a class="om-link" href="${url}" target="_blank" rel="noreferrer">Discord’u aç ${ik("sag")}</a>
      <form method="post" action="/discord/okur">
        <input type="hidden" name="onay" value="${bag.bag}">
        <button class="om-link" name="islem" value="ayir" data-onay="Discord bağlantın kesilsin mi? Okur rollerin kaldırılacak. XP ve seviyen korunacak.">Bağlantıyı kes</button>
      </form></div>`;
  }
  if (kod) {
    return html`<div class="dc-durum"><h3>Bu Discord hesabı sana mı ait?</h3>
      <b>@${kod.ad} · ••••${kod.uye.slice(-4)}</b>
      <p>Onayladığında seviye ve aktif okur rollerin Discord sunucusunda görünür. Okuduğun seriler ve bölüm geçmişin paylaşılmaz.</p>
      <form method="post" action="/discord/okur">
        <input type="hidden" name="onay" value="${kod.ozet}">
        <button class="btn btn-ana" name="islem" value="onayla">Hesabımı bağla</button>
        <button class="btn btn-ikinci" name="islem" value="iptal">Vazgeç</button>
      </form>
    </div>`;
  }
  return html`<div class="dc-durum">
    <p>Sunucudaki <b>Okur avantajları</b> düğmesine dokun. Sana özel bağlantıdan hesabını bir kez onayla.</p>
    <a class="btn btn-ana" href="${url}" target="_blank" rel="noreferrer">${ik("yorum")}Discord hesabını bağla</a>
    <details><summary>Farklı cihazda kodla bağla</summary>
      <form method="post" action="/discord/okur">
        <input type="hidden" name="islem" value="kontrol">
        <input aria-label="Discord bağlantı kodu" name="kod" placeholder="Tek kullanımlık kod" required minlength="16" maxlength="16" pattern="[A-Za-z0-9_\\-]{16}" autocomplete="off" autocapitalize="none" spellcheck="false">
        <button class="btn btn-ikinci">Devam et</button>
      </form>
      <small>Discord’da yalnızca sana görünen kod 10 dakika geçerli. Kimseyle paylaşma.</small>
    </details>
  </div>`;
}

export function discordKarti(durum, o, simdi) {
  if (!durum) return "";
  const rol = okurRolleri(o);
  const pazar = simdi + ((7 - trGun(simdi)) % 7 + (o.haftaGun >= 3 ? 7 : 0)) * GUN_MS;
  return html`<section class="panel dc-okur" id="discord">
    <div>
      <div class="om-satir"><h2>Discord avantajları</h2><span class="dc-etiket">${ik("elmas")}Seviye ${o.seviye}</span></div>
      <p>Vertales’te okudukça sunucudaki rolün otomatik güncellenir.</p>
      <div class="dc-roller">${okurUnvanlari.map(r => html`<span class="${rol.unvan === r ? "secili" : ""}">
        ${rol.unvan === r ? ik("tamam") : ""}${r.ad}<small>Seviye ${r.seviye}</small>
      </span>`)}</div>
      <div class="dc-aktif"><b>${ik("simsek")}${aktifRol.ad}</b><span>${Math.min(o.haftaGun, 3)}/3 gün</span></div>
      <small>${rol.aktif ? `${tarihKisa(pazar)} Pazar gün sonuna kadar geçerli.` : "Haftada 3 farklı gün en az birer bölüm bitir. Rolün sonraki pazarın sonuna kadar geçerli olsun."}</small>
      ${rol.aktif && o.haftaGun < 3 ? html`<small>Bu hafta 3 güne ulaşınca bir hafta daha uzar.</small>` : ""}
    </div>
    ${hesap(durum, rol)}
  </section>`;
}
