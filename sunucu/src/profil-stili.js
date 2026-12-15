import { html } from "./html.js";

import { profilStilleri, profilKoleksiyonu, profilTemelleri, portreYolu, halkaYolu, profilUnvani } from "./koleksiyon.js";
export { profilStilleri } from "./koleksiyon.js";

const simgeler = ["🌙", "🌊", "🦊", "🌿", "🐈", "🪐"];
const portreBul = id => profilStilleri.some(s => s.karakterler.some(k => k.id === id)) ||
  /^seri-[1-9][0-9]{0,9}-(kapak|afis)$/.test(id);
const cerceveBul = id => profilTemelleri.some(s => s.id === id) ||
  profilStilleri.some(s => s.id === id || "final-" + s.id === id) ||
  /^(final-)?seri-[1-9][0-9]{0,9}$/.test(id);

// Eski istemciler sadece avatar gönderir. Karakter seçimi kayıtlı fotoğrafı silmez.
export async function stilKaydet(db, id, v) {
  const { avatar: resim, karakter, cerceve, yorumStili } = v;
  if (resim !== undefined && (typeof resim !== "string" || resim.length > 28000 ||
      !(resim === "" || simgeler.includes(resim) || /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(resim)))) return false;
  if (yorumStili !== undefined && typeof yorumStili !== "boolean") return false;
  if ([karakter, cerceve].some(x => x !== undefined && typeof x !== "string")) return false;
  if ([resim, karakter, cerceve, yorumStili].every(x => x === undefined)) return false;
  if (karakter || cerceve) {
    const stiller = await profilKoleksiyonu(db, id);
    const portreler = stiller.flatMap(s => s.karakterler);
    const halkalar = [...profilTemelleri, ...stiller, ...stiller.map(s => s.final)];
    if (karakter && !portreler.some(k => k.id === karakter && k.acik)) return false;
    if (cerceve && !halkalar.some(k => k.id === cerceve && k.acik)) return false;
  }
  const yama = JSON.stringify({ karakter: karakter ?? (resim !== undefined ? "" : undefined), cerceve, yorumStili });
  await db.prepare(`INSERT INTO okur_ayar(okur,avatar,veri) VALUES(?,?,?)
    ON CONFLICT(okur) DO UPDATE SET avatar=coalesce(excluded.avatar,okur_ayar.avatar),
    veri=json_patch(okur_ayar.veri,excluded.veri)`).bind(id, resim ?? null, yama).run();
  return true;
}

export function avatar(profil, ad) {
  const resim = profil?.avatar || "";
  const karakter = portreBul(profil?.karakter) && profil.karakter;
  const cerceve = cerceveBul(profil?.cerceve) && profil.cerceve;
  const src = karakter ? portreYolu(karakter) : resim.startsWith("data:image/jpeg;base64,") ? resim : "";
  return html`<span class="pv-portre${profilUnvani(cerceve) ? " pv-final" : ""}" aria-hidden="true">
    <span class="pv-yuz">${src ? html`<img src="${src}" alt="">` : simgeler.includes(resim) ? resim : ad.charAt(0).toLocaleUpperCase("tr")}</span>
    ${cerceve ? html`<img class="pv-halka" alt="" src="${halkaYolu(cerceve)}">` : ""}
  </span>`;
}

function odulDugmesi(s, odul, tur, secili) {
  const portre = tur === "karakter";
  const hedef = s?.siradaki != null ? "/seri/" + s.slug + "/" + s.siradaki : "";
  const etiket = [odul.ad, s?.seri, odul.acik ? "" : "Kilitli · " + odul.kosul].filter(Boolean).join(" · ");
  return html`<button type="button" class="pv-kutu" aria-label="${etiket}" title="${etiket}"
    ${portre ? html`data-karakter="${odul.id}"` : html`data-cerceve="${odul.id}"`}
    data-seri="${s?.seri}" data-ad="${odul.ad}" data-unvan="${odul.unvan && !odul.karakterler ? odul.unvan : ""}"
    data-kosul="${odul.kosul}" data-kilit="${odul.acik ? "0" : "1"}" data-okunan="${s?.okunan}"
    data-toplam="${s?.toplam}" data-hedef="${hedef}" aria-pressed="${String(odul.id === secili)}">
    ${portre ? html`<img width="76" height="76" loading="lazy" src="${portreYolu(odul.id)}" alt="">` :
      html`<span class="pv-portre${tur === "final" ? " pv-final" : ""}"><span class="pv-yuz"></span>
        ${odul.id ? html`<img class="pv-halka" src="${halkaYolu(odul.id)}" alt="">` : ""}</span>`}
    <span>${odul.ad}</span>${tur === "final" ? html`<span class="pv-unvan">✦ ${odul.unvan}</span>` : ""}
    ${odul.acik ? "" : html`<span class="pv-kilit" aria-hidden="true"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.3"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3"/></svg></span>`}
  </button>`;
}

export async function stilEditoru(c, prem) {
  const p = c.avatar || {}, ad = c.kullanici.ad;
  const stiller = await profilKoleksiyonu(c.env.DB, c.kullanici.id);
  const harf = ad.charAt(0).toLocaleUpperCase("tr");
  const karakter = stiller.some(s => s.karakterler.some(k => k.id === p.karakter)) ? p.karakter : "";
  const cerceve = [...profilTemelleri, ...stiller, ...stiller.map(s => s.final)].some(k => k.id === p.cerceve) ? p.cerceve : "";
  const foto = p.avatar?.startsWith("data:image/jpeg;base64,") ? p.avatar : "";
  const tumu = stiller.flatMap(s => [...s.karakterler, s, s.final]);
  return html`<div class="pv-bas"><h2>Profil koleksiyonum</h2><b>${tumu.filter(k => k.acik).length} / ${tumu.length} ödül</b></div>
  <div class="pv-editor" data-stil data-ilk-karakter="${karakter}" data-ilk-cerceve="${cerceve}" data-harf="${harf}" data-simge="${simgeler.includes(p.avatar) ? p.avatar : ""}">
    <div class="pv-ozet">
      <div class="pv-ornek">${avatar(p, ad)}</div>
      <div><h2>${ad}</h2>${prem ? html`<a class="vt-tag" href="/premium">★ Premium</a>` : ""}
        <p data-stil-ad aria-live="polite"></p>
        <span class="pv-unvan" data-rozet hidden></span>
        <small data-onizleme hidden>Kilitli görünüm · Önizleme</small>
      </div>
    </div>
    <div class="pv-secim">
      <div class="pv-sekmeler" role="group" aria-label="Profil görünümü">
        <button type="button" data-sekme="karakter" aria-pressed="true">Karakterler</button>
        <button type="button" data-sekme="cerceve" aria-pressed="false">Çerçeveler</button>
        <button type="button" data-sekme="final" aria-pressed="false">Final</button>
        <button type="button" data-sekme="kisisel" aria-pressed="false">Kişisel</button>
      </div>
      <div class="pv-galeri" data-grup="karakter">${stiller.map(s => s.karakterler.map(k => odulDugmesi(s,k,"karakter",karakter)))}</div>
      <div class="pv-galeri pv-cerceve" data-grup="cerceve" hidden>
        ${[{ id: "", ad: "Çerçevesiz", acik: true }, ...profilTemelleri].map(k => odulDugmesi(null,k,"cerceve",cerceve))}
        ${stiller.map(s => odulDugmesi(s,s,"cerceve",cerceve))}
      </div>
      <div class="pv-galeri pv-cerceve" data-grup="final" hidden>
        ${stiller.map(s => odulDugmesi(s,s.final,"final",cerceve))}
      </div>
      <div data-grup="kisisel" hidden>
        <div class="pv-kisisel">
          <button type="button" data-kendi="foto" ${foto ? "" : "hidden"}><img data-foto alt="" width="44" height="44"${foto ? html` src="${foto}"` : ""}>Fotoğrafım</button>
          <label>Fotoğraf yükle<input class="sr" type="file" accept="image/jpeg,image/png,image/webp" data-yukle></label>
          <button type="button" data-kendi="">${harf} · Baş harfim</button>
        </div>
        <div class="pv-kisisel">${simgeler.map(s => html`<button type="button" data-kendi="${s}" aria-label="${s}">${s}</button>`)}</div>
        <small>Yeni fotoğraf veya simge kaydedersen eski fotoğrafın kaldırılır.</small>
      </div>
      <div class="pv-ilerleme" aria-live="polite">
        <div><strong data-stil-seri></strong><b data-stil-adet></b></div>
        <progress data-oran aria-label="Tamamlanan bölümler" hidden></progress>
        <div><span data-kosul-metin></span><a data-devam hidden>Okumaya devam et →</a></div>
      </div>
      <label class="pv-paylas"><input type="checkbox" data-yorum-stili ${p.yorumStili || (p.yorumStili == null && !karakter && !cerceve) ? "checked" : ""}>
        <span>Karakterimi ve çerçevemi yorumlarda göster<small>Kişisel fotoğrafın ve simgen gizli kalır.</small></span></label>
      <div class="pv-islem">
        <span data-stil-mesaj role="status"></span>
        <button type="button" data-vazgec hidden>Vazgeç</button>
        <button type="button" class="btn btn-ana" data-stil-kaydet disabled>Görünümü kaydet</button>
      </div>
    </div>
  </div>
  <script src="/profil/v2/stil.js?v=2" defer></script>
  <h3>Okuma listem</h3><p>Paylaştığın listede yalnızca rumuzun ve seçtiğin seriler görünür.</p>`;
}
