import { html } from "./html.js";

export const profilStilleri = [
  {"id":"taht","ad":"Mor Taht","seri":"Son Boss Emekli Olmak İstiyor","karakterler":[{"id":"boss","ad":"Son Boss"},{"id":"kahya","ad":"Kâhya"}]},
  {"id":"kum","ad":"Kum Saati","seri":"Kahraman Her Öldüğünde","karakterler":[{"id":"kahraman","ad":"Kahraman"},{"id":"yazman","ad":"Yazman"}]},
  {"id":"kor","ad":"Cehennem Ateşi","seri":"Cehennemin İnsan Kaynakları Müdürü","karakterler":[{"id":"selin","ad":"Selin"},{"id":"iblis","ad":"İblis"}]},
  {"id":"yagmur","ad":"Gece Yağmuru","seri":"Ölüm Bana Âşık Oldu","karakterler":[{"id":"defne","ad":"Defne"},{"id":"olum","ad":"Ölüm"}]},
  {"id":"guz","ad":"Sonbahar","seri":"Herkesin Geleceğini Görebiliyorum, Kendiminki Hariç","karakterler":[{"id":"gozcu","ad":"Gözlemci"},{"id":"itfaiyeci","ad":"İtfaiyeci"}]},
  {"id":"gunes","ad":"Kehanet Güneşi","seri":"Kötü Adamın Kehaneti","karakterler":[{"id":"rahibe","ad":"Rahibe"},{"id":"kotu-adam","ad":"Kötü Adam"}]},
  {"id":"gorev","ad":"Gizli Görev","seri":"Tanrılar Beni NPC Sanıyor","karakterler":[{"id":"muhafiz","ad":"Muhafız"},{"id":"tanrica","ad":"Tanrıça"}]}
];

const simgeler = ["🌙", "🌊", "🦊", "🌿", "🐈", "🪐"];
const portreler = profilStilleri.flatMap(s => s.karakterler);
const portreBul = id => portreler.find(p => p.id === id);
const cerceveBul = id => profilStilleri.find(s => s.id === id);

// Eski istemciler sadece avatar gönderir. Karakter seçimi kayıtlı fotoğrafı silmez.
export async function stilKaydet(run, id, v) {
  const { avatar: resim, karakter, cerceve } = v;
  if (resim !== undefined && (typeof resim !== "string" || resim.length > 28000 ||
      !(resim === "" || simgeler.includes(resim) || /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(resim)))) return false;
  if (karakter !== undefined && karakter !== "" && !portreBul(karakter)) return false;
  if (cerceve !== undefined && cerceve !== "" && !cerceveBul(cerceve)) return false;
  if (resim === undefined && karakter === undefined && cerceve === undefined) return false;
  const yama = JSON.stringify({ karakter: karakter ?? (resim !== undefined ? "" : undefined), cerceve });
  await run(`INSERT INTO okur_ayar(okur,avatar,veri) VALUES(?,?,?)
    ON CONFLICT(okur) DO UPDATE SET avatar=coalesce(excluded.avatar,okur_ayar.avatar),
    veri=json_patch(okur_ayar.veri,excluded.veri)`, id, resim ?? null, yama);
  return true;
}

export function avatar(profil, ad) {
  const resim = profil?.avatar || "";
  const karakter = portreBul(profil?.karakter);
  const cerceve = cerceveBul(profil?.cerceve);
  const src = karakter ? "/profil/v1/" + karakter.id + ".webp" : resim.startsWith("data:image/jpeg;base64,") ? resim : "";
  return html`<span class="pv-portre" aria-hidden="true">
    <span class="pv-yuz">${src ? html`<img src="${src}" alt="">` : simgeler.includes(resim) ? resim : ad.charAt(0).toLocaleUpperCase("tr")}</span>
    ${cerceve ? html`<img class="pv-halka" alt="" src="/profil/v1/${cerceve.id}.svg">` : ""}
  </span>`;
}

export function stilEditoru(c, prem) {
  const p = c.avatar || {}, ad = c.kullanici.ad;
  const harf = ad.charAt(0).toLocaleUpperCase("tr");
  const karakter = portreBul(p.karakter)?.id || "";
  const cerceve = cerceveBul(p.cerceve)?.id || "";
  const foto = p.avatar?.startsWith("data:image/jpeg;base64,") ? p.avatar : "";
  const secenek = (s, k) => html`<button type="button" class="pv-kutu" data-karakter="${k.id}" data-seri="${s.seri}"
    aria-label="${k.ad} · ${s.seri}" aria-pressed="${String(k.id === karakter)}" title="${s.seri}">
    <img width="76" height="76" loading="lazy" src="/profil/v1/${k.id}.webp" alt=""><span>${k.ad}</span></button>`;
  return html`<div class="pv-editor" data-stil data-ilk-karakter="${karakter}" data-ilk-cerceve="${cerceve}" data-harf="${harf}" data-simge="${simgeler.includes(p.avatar) ? p.avatar : ""}">
    <div class="pv-ozet">
      <div class="pv-ornek">${avatar(p, ad)}</div>
      <div><h2>${ad}</h2>${prem ? html`<a class="vt-tag" href="/premium">★ Premium</a>` : ""}
        <p data-stil-ad aria-live="polite"></p>
        <small>Avatarını yalnızca sen görürsün.</small></div>
    </div>
    <div class="pv-secim">
      <div class="pv-sekmeler" role="group" aria-label="Profil görünümü">
        <button type="button" data-sekme="karakter" aria-pressed="true">Karakterler</button>
        <button type="button" data-sekme="cerceve" aria-pressed="false">Çerçeveler</button>
        <button type="button" data-sekme="kisisel" aria-pressed="false">Kişisel</button>
      </div>
      <div class="pv-galeri" data-grup="karakter">${profilStilleri.map(s => s.karakterler.map(k => secenek(s, k)))}</div>
      <div class="pv-galeri pv-cerceve" data-grup="cerceve" hidden>
        ${[{ id: "", ad: "Çerçevesiz", seri: "" }, ...profilStilleri].map(s => html`<button type="button" class="pv-kutu" data-cerceve="${s.id}" data-seri="${s.seri}" title="${s.seri}"
          aria-label="${s.ad}${s.seri ? " · " + s.seri : ""}" aria-pressed="${String(s.id === cerceve)}">
          <span class="pv-portre"><span class="pv-yuz"></span>${s.id ? html`<img class="pv-halka" src="/profil/v1/${s.id}.svg" alt="">` : ""}</span><span>${s.ad}</span>
        </button>`)}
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
      <p data-stil-seri></p>
      <div class="pv-islem">
        <span data-stil-mesaj role="status"></span>
        <button type="button" data-vazgec hidden>Vazgeç</button>
        <button type="button" class="btn btn-ana" data-stil-kaydet disabled>Görünümü kaydet</button>
      </div>
    </div>
  </div>
  <script src="/profil/v1/stil.js" defer></script>
  <h3>Okuma listem</h3><p>Paylaştığın listede yalnızca rumuzun ve seçtiğin seriler görünür.</p>`;
}
