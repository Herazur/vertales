import { html } from "../html.js";
import { yonlendir, SURUM } from "../cekirdek.js";
import { sayfa, hataSayfasi } from "./kabuk.js";
import { ik } from "./bilesenler.js";
import { tarihKisa } from "../yardimci.js";
import { FIYATLAR, MODELLER, DURUMLAR, yonetici, incelemeMi, duzenler, gorunen, projeSec, projeBul, projeYolu, bolumler } from "../creator.js";

const GIRIS="/giris?devam=";
const ALAN="/creator";
const ADMIN="/yonetim/creator";
const durum = (p,admin=false) => html`<span class="cr-durum" data-durum="${p.durum}">${admin && p.durum==="teslim"?"Müşteri inceliyor":DURUMLAR[p.durum]}</span>`;
const baslik = html`<span class="cr-marka">${ik("duzenle")} Vertales Creator</span>`;
const dugme = (kod, ad, ikincil=false) => html`<button type="submit" class="btn ${ikincil?"btn-ikinci":"btn-ana"}" name="islem" value="${kod}">${ad}</button>`;
const onay = metin => html`<label class="cr-onay"><input type="checkbox" name="onay" value="1" required>${metin}</label>`;
const secenek = (v,ad,s) => html`<option value="${v}" ${v===s?"selected":""}>${ad}</option>`;

function kabuk(c,bas,govde) {
  c.aktif="studio";
  const tanitim=!c.kullanici && c.url.pathname===ALAN;
  const r=sayfa(c,{ baslik:bas,robots:tanitim?"":"noindex",
    aciklama:tanitim?"Kendi webtoonunu yükle veya hikâyeni Vertales Studio ile çizdir. Eserini özel sakla ya da yayın için başvur.":"",
    ekBas:html`<link rel="stylesheet" href="/css/creator.css?v=${SURUM}-2">
    <script src="/js/creator.js?v=${SURUM}-2" defer></script>`,govde:html`<div class="kap cr">${govde}</div>` });
  r.headers.set("cache-control","private, no-store");
  return r;
}

function tanitim(c) {
  const giris=GIRIS+encodeURIComponent(ALAN);
  return kabuk(c,"Vertales Creator Program",html`
    <section class="cr-hero cr-tanitim">
      <div>${baslik}<h1>Hikâyeni çiz.<br><em>Okurlarla buluştur.</em></h1>
        <p>Çizimlerini yükle veya hikâyeni Studio ekibine çizdir. Eserini özel sakla ya da Vertales’te yayımlamak için başvur.</p>
        <div class="cr-row">
          <a class="btn btn-ana" href="${giris}">${ik("yukle")} Webtoon yükle</a>
          <a class="btn btn-ikinci" href="/studio">Studio’da oluştur ${ik("sag")}</a>
        </div>
        <a class="cr-kaydol" href="/kayit?devam=%2Fcreator">Hesabın yok mu? <u>Ücretsiz kaydol</u></a>
      </div>
    </section>
    <div class="cr-bas"><h2>İlk bölümden yayına</h2></div>
    <div class="cr-grid cr-akin">
      <article class="cr-kutu"><div class="cr-cizim"></div><h3>Panellerini yükle</h3>
        <p>Çizimlerin hazırsa JPEG veya PNG dosyalarını bölüm bölüm ekle. İlk taslağını yalnızca sen görebilirsin.</p>
        <a class="cr-link" href="${giris}">Üretici paneline gir ${ik("sag")}</a></article>
      <article class="cr-kutu"><div class="cr-cizim"></div><h3>Çizimleri incele</h3>
        <p>Studio siparişini ekip kontrol edip özel paneline teslim eder. Bir panelin değişmesini veya silinmesini isteyebilirsin.</p>
        <a class="cr-link" href="/studio#proje">Üretim fiyatını hesapla ${ik("sag")}</a></article>
      <article class="cr-kutu"><div class="cr-cizim"></div><h3>Yayın için başvur</h3>
        <p>Son sürümü onayla, imzanı ve bölüm fiyatlarını seç. Başvurun yönetici onayıyla okurlara açılır.</p>
        <a class="cr-link" href="#yayin">Yayın seçenekleri ${ik("sag")}</a></article>
    </div>
    <section class="cr-kutu" id="yayin"><h3>Bölüm fiyatı sana ait</h3>
      <p>${FIYATLAR.map(x=>html`<span class="cr-bedel">${x?x+" jeton":"Ücretsiz"}</span>`)}</p>
      <p>Varsayılan Premium + Jeton modelinde aboneler üyelikleri boyunca okur. Diğer okurlar bölümü jetonla açar. Ücretsiz, sadece jeton ve erken erişim seçenekleri de var.</p>
      <p>Gelir paylaşımı ve para çekme henüz açık değil.</p>
    </section>`);
}

export const panel = c => c.kullanici ? liste(c,false) : tanitim(c);
export const yonetim = c => liste(c,true);
async function liste(c,admin) {
  if (!c.kullanici) return yonlendir(c,GIRIS+encodeURIComponent(ALAN));
  const db=c.env.DB;
  const yol=admin?ADMIN:ALAN;
  const filtre=admin?"(p.talep IS NOT NULL OR p.durum IN ('basvuru','yayinda'))":"p.sahip=?";
  const args=admin?[]:[c.kullanici.id];
  const n=Math.max(1,Math.min(100000,parseInt(c.sorgu.get("sayfa"),10)||1));
  const durumlar=(await db.prepare(`SELECT p.durum, COUNT(*) adet FROM creator_projeler p WHERE ${filtre} GROUP BY p.durum`)
    .bind(...args).all()).results;
  const kod=c.sorgu.get("durum");
  const secili=Object.hasOwn(DURUMLAR,kod)?kod:"";
  const {results}=await db.prepare(`SELECT d.*, (SELECT COUNT(*) FROM creator_bolumler WHERE proje=d.id) adet,
      (SELECT a.id FROM creator_paneller a JOIN creator_bolumler b ON b.id=a.bolum
        WHERE b.proje=d.id AND a.surum=CASE WHEN d.talep IS NULL OR ? THEN d.surum ELSE d.teslim END
        ORDER BY b.no,a.sira LIMIT 1) kapak
    FROM (${projeSec} WHERE ${filtre} ${secili?"AND p.durum=?":""}
      ORDER BY p.zaman DESC,p.id DESC LIMIT 13 OFFSET ?) d`)
    .bind(Number(admin),...args,...(secili?[secili]:[]),(n-1)*12).all();
  const bekleyen=await db.prepare(`SELECT COUNT(*) adet FROM studio_talepler t
    JOIN studio_siparisler o ON o.istek=t.istek AND o.kullanici_id=t.kullanici_id
    WHERE o.durum='odendi' AND NOT EXISTS (SELECT 1 FROM creator_projeler p WHERE p.talep=t.id)
    ${admin?"":"AND t.kullanici_id=?"}`).bind(...args).first();
  const adet=durumlar.reduce((v,x)=>v+x.adet,0);
  const bas=admin?"İnceleme masası":"Üretici paneli";
  const sayfaUrl=i=>`${yol}?durum=${secili}&sayfa=${i}`;
  return kabuk(c,bas,html`
    <section class="cr-hero">
      <div>${baslik}<h1>${bas}</h1>
        <p>${admin?"Studio teslimatlarını yönet, revizyonları incele ve yayın başvurularını değerlendir.":"Kendi çizimlerini yükle veya Studio’nun hazırladığı bölümleri incele. Eserini özel tutabilir veya yayın için başvurabilirsin."}</p>
        <div class="cr-row">
          ${admin?html`<a class="btn btn-ana" href="/yonetim/studio">Studio siparişleri ${ik("sag")}</a>
            <a href="${ADMIN}?durum=basvuru">Yayın başvuruları</a>`
          :html`<a class="btn btn-ana" href="#yukle" data-yeni>${ik("yukle")} Webtoon yükle</a>
            <a class="btn btn-ikinci" href="/studio">Studio’da oluştur</a>
            ${yonetici(c) && html`<a class="btn btn-ikinci" href="${ADMIN}">İnceleme masası</a>`}`}
        </div>
      </div>
    </section>
    ${bekleyen.adet>0 && html`<a class="cr-kutu cr-bekleyen" href="${admin?"/yonetim/studio?durum=bekleyen":"/studio/taleplerim?durum=bekleyen"}">
      ${ik("saat")} ${bekleyen.adet} ödenmiş sipariş üretime alınmayı bekliyor. <span class="cr-link">Siparişleri gör ${ik("sag")}</span></a>`}
    <div class="cr-bas"><h2>${admin?"Projeler":"Eserlerim"} <span>${adet}</span></h2>
      <a class="cr-link" href="${admin?"/yonetim":"/studio/taleplerim"}">${admin?"Yönetim":"Siparişlerim"} ${ik("sag")}</a></div>
    <nav class="cr-filtre" aria-label="Proje durumu">
      <a href="${yol}" aria-current="${!secili?"page":"false"}">Tümü</a>
      ${durumlar.map(x=>html`<a href="${yol}?durum=${x.durum}" aria-current="${secili===x.durum?"page":"false"}">${admin && x.durum==="teslim"?"Müşteri inceliyor":DURUMLAR[x.durum]} · ${x.adet}</a>`)}
    </nav>
    <div class="cr-grid">${results.slice(0,12).map(p=>html`<a class="cr-kart" href="${projeYolu(p.id,admin && p.durum==='basvuru')}">
      <div class="cr-kapak">${p.kapak?html`<img loading="lazy" src="/creator/panel/${p.kapak}" alt="">`:ik("oku")}${durum(p,admin)}</div>
      <div><small>${p.talep?"STUDIO":"BAĞIMSIZ"} · ${tarihKisa(p.zaman)}</small>
        <h3>${p.ad}</h3><div class="cr-row">${p.adet} bölüm ${p.kalite?" · "+p.kalite:""} ${ik("sag")}</div>
      </div></a>`)}</div>
    ${!results.length && html`<div class="cr-kutu"><p>${admin||secili?"Bu görünümde henüz proje yok.":"İlk bölümünü aşağıdan yükleyebilirsin. Studio siparişin üretime alındığında burada görünür."}</p></div>`}
    <div class="cr-row">${n>1 && html`<a href="${sayfaUrl(n-1)}">Önceki</a>`}
      ${results.length>12 && html`<a href="${sayfaUrl(n+1)}">Sonraki</a>`}</div>
    ${!admin && html`<div class="cr-alt">
      <details id="yukle" class="cr-kutu" ${!adet?"open":""}>
        <summary>${ik("yukle")} Bağımsız webtoon yükle</summary>
        <form method="post" action="/creator">
          <label>Seri adı<input name="ad" maxlength="100" placeholder="Eserinin adını yaz" required></label>
          <label class="cr-onay"><input type="checkbox" name="hak" value="1" required>Bu eseri yüklemek için gerekli haklara sahibim.</label>
          <button class="btn btn-ana" type="submit">Özel taslak oluştur</button>
        </form>
      </details>
      <div class="cr-kutu"><h3>Gelir programı</h3><p>Gelir paylaşımı ve para çekme henüz açık değil. Okunma ve satış sayılarını yayımlanan eserlerinde görebilirsin.</p></div>
    </div>`}`);
}

const gizli = (p,b) => html`<input type="hidden" name="adim" value="${p.adim}">
  <input type="hidden" name="bolum" value="${b.no}">`;

function ayarlar(p,bs,b) {
  return html`<details class="cr-kutu cr-basvuru" id="basvuru">
    <summary>${ik("kitap")} Yayın başvurusu yap</summary>
    <p>İlk üç bölümü ücretsiz sunmanı öneriyoruz. Her bölüm için fiyatı sen belirlersin. Gelir paylaşımı ve para çekme henüz etkin değil.</p>
    <form method="post">${gizli(p,b)}
      <label>Yayımlanacak imza<input name="imza" maxlength="60" required value="${p.imza}" placeholder="Adın veya rumuzun"></label>
      <label>Seri özeti<textarea rows="3" maxlength="1000" name="ozet" required>${p.ozet}</textarea></label>
      <details><summary>Okurlar nasıl erişir?</summary>
        <p>Premium + Jeton modelinde aktif aboneler üyelikleri süresince okur, diğer okurlar jetonla açar. Sadece jeton modelinde herkes jeton harcar. Erken erişimde aboneler hemen okur, diğerleri bekler veya jeton kullanır.</p>
      </details>
      ${bs.map(x=>html`<fieldset class="cr-model"><legend>${x.no}. bölüm</legend>
        <label>Bölüm adı<input name="ad${x.no}" value="${x.ad}" maxlength="100" placeholder="İsteğe bağlı"></label>
        <div class="cr-fiyat"><label>Model<select name="model${x.no}" data-model>
          ${Object.entries(MODELLER).map(([k,v])=>secenek(k,v,x.model))}</select></label>
          <label>Jeton<select name="fiyat${x.no}" data-fiyat>${FIYATLAR.map(f=>secenek(f,String(f),x.fiyat))}</select></label></div>
        <label data-gun>Erken erişim süresi (gün)<input type="number" min="1" max="365" name="gun${x.no}" value="${x.gun}"></label>
      </fieldset>`)}
      ${onay("Eserin yayın hakkına sahibim ve yönetici onayından sonra seçtiğim koşullarla yayımlanmasına izin veriyorum.")}
      ${dugme("basvuru","Yöneticiye gönder")}
    </form>
  </details>`;
}

function panelAraclari(p,b,a,n) {
  return html`<details><summary>${ik("duzenle")} Panel ${n} · Düzenle</summary>
    <form method="post" enctype="multipart/form-data">${gizli(p,b)}
      <input type="hidden" name="panel" value="${a.id}">
      <input type="file" name="gorsel" accept="image/png,image/jpeg" required aria-label="Yeni görsel">
      ${dugme("yukle","Paneli değiştir",true)}
    </form>
    <form method="post">${gizli(p,b)}<input type="hidden" name="panel" value="${a.id}">
      ${onay("Bu paneli taslaktan kaldırmak istiyorum.")}${dugme("sil","Paneli sil",true)}
    </form>
  </details>`;
}

function secimler(c,p,b,bs,paneller) {
  const sahip=p.sahip===c.kullanici.id && !incelemeMi(c);
  const duzenle=duzenler(c,p);
  const giz=gizli(p,b);
  return html`
    ${duzenle && html`<section class="cr-kutu"><h3>${b.no}. bölüme panel ekle</h3>
      <p>JPEG veya PNG yükle. Dosyalar seçtiğin sırada eklenir. Her dosya en fazla 16 MB olabilir.</p>
      <form method="post" enctype="multipart/form-data">${giz}
        <label class="cr-dosya">${ik("yukle")} Panel dosyalarını seç
          <input type="file" accept="image/jpeg,image/png" multiple required name="gorsel"></label>
        <small>En fazla 30 dosya · Toplam 32 MB</small>
        ${dugme("yukle","Panelleri yükle")}</form>
      ${!p.talep && bs.length<100 && bs.every(x=>x.adet) && html`<form method="post">${giz}${dugme("bolum","Yeni bölüm ekle",true)}</form>`}
      ${!p.talep && !b.adet && b.no>1 && bs.length===b.no && html`<form method="post">${giz}${dugme("bos-bolum-sil","Boş bölümü kaldır",true)}</form>`}
    </section>`}
    ${duzenle && p.talep && html`<section class="cr-kutu"><h3>Özel teslimat</h3>
      <p>${bs.map(x=>`${x.no}. bölüm · ${x.adet}/${p.hedef} panel`).join("\n")}</p>
      <form method="post">${giz}
        <label>Teslim notu<textarea name="not" maxlength="1500" rows="2"></textarea></label>
        ${onay("Tüm bölümleri kontrol ettim. Bu sürümü müşteriye teslim ediyorum.")}
        ${dugme("teslim","Özel olarak teslim et")}
      </form></section>`}
    ${sahip && p.talep && ["teslim","ret"].includes(p.durum) && html`<details class="cr-kutu" id="revizyon"><summary>${ik("duzenle")} Revizyon iste</summary>
      <form method="post">${giz}
        <label>${b.no}. bölümden panel seç<select name="panel">${paneller.map((a,i)=>secenek(a.id,"Panel "+(i+1),null))}</select></label>
        <label>İşlem<select name="tur"><option value="degistir">Paneli değiştir</option><option value="sil">Paneli sil</option></select></label>
        <label>Açıklama<textarea name="not" rows="3" maxlength="1500" required></textarea></label>
        <small>Talep ekibe iletilir. Bu adımda ücret alınmaz ve paneller değişmez.</small>
        ${dugme("revizyon","Talebi gönder")}
      </form></details>`}
    ${sahip && ["teslim","taslak"].includes(p.durum) && html`<section class="cr-kutu"><h3>Son sürümü onayla</h3>
      <form method="post">${giz}${onay("Tüm bölümleri inceledim ve bu sürümü onaylıyorum.")}
      ${dugme("onay","Sürümü onayla")}<small>Onayladığında eser özel kalır.</small></form></section>`}
    ${sahip && ["onay","ozel","ret"].includes(p.durum) && ayarlar(p,bs,b)}
    ${sahip && ["onay","basvuru","ret"].includes(p.durum) && html`<form class="cr-kutu" method="post">${giz}
      ${dugme("ozel",p.durum==="basvuru"?"Başvuruyu geri çek":"Özel sakla",true)}</form>`}
    ${sahip && !p.talep && ["onay","ozel","ret"].includes(p.durum) && html`<form method="post">${giz}${dugme("duzenle","Taslağa dön",true)}</form>`}
    ${["basvuru","yayinda"].includes(p.durum) && html`<div class="cr-kutu"><h3>Yayın bilgileri</h3>
      <p>${p.imza} · ${p.ozet}</p>
      ${bs.map(x=>html`<p><b>${x.no}. bölüm ${x.ad}</b><br>${MODELLER[x.model]} · ${x.fiyat} jeton ${x.model==="erken"?" · "+x.gun+" gün":""}</p>`)}
    </div>`}
    ${sahip && yonetici(c) && p.durum==="basvuru" && html`<a class="btn btn-ikinci" href="${projeYolu(p.id,true)}">Yönetici olarak incele ${ik("sag")}</a>`}
    ${!sahip && yonetici(c) && p.durum==="basvuru" && html`<section class="cr-kutu"><h3>Yayın kararı</h3>
      <form method="post">${giz}
        <label>Yaş grubu<select name="yas" required><option value="">Seç</option>${["7+","13+","16+","18+"].map(y=>secenek(y,y,null))}</select></label>
        ${onay("İçeriği ve bölüm fiyatlarını kontrol ettim. Bu sürümü herkese açık katalogda yayımlıyorum.")}
        ${dugme("yayimla","Onayla ve yayımla")}
      </form>
      <form method="post">${giz}<label>Değişiklik gerekçesi<textarea name="not" rows="3" maxlength="1500" required></textarea></label>
        ${dugme("ret","Değişiklik iste",true)}</form>
    </section>`}
    ${p.slug && yonetici(c) && html`<a class="btn btn-ikinci" href="/yonetim/seri/${p.seri}">Seri kapağını ve türlerini düzenle</a>`}
    ${p.slug && html`<a class="btn btn-ana" href="/seri/${p.slug}">Yayımlanan seriyi aç ${ik("sag")}</a>`}`;
}

export async function detay(c,{id}) {
  if (!c.kullanici) return yonlendir(c,GIRIS+encodeURIComponent(c.url.pathname));
  const p=await projeBul(c,id);
  if (!p) return hataSayfasi(c,404);
  const db=c.env.DB, surum=gorunen(c,p);
  const bs=await bolumler(db,p,surum);
  const b=bs.find(x=>String(x.no)===c.sorgu.get("bolum"))||bs[0];
  if (!b) return hataSayfasi(c,404);
  const {results:paneller}=await db.prepare("SELECT * FROM creator_paneller WHERE bolum=? AND surum=? ORDER BY sira")
    .bind(b.id,surum).all();
  const {results:gecmis}=await db.prepare("SELECT * FROM creator_gecmis WHERE proje=? ORDER BY id DESC")
    .bind(p.id).all();
  const inceleme=incelemeMi(c);
  if (inceleme && !["basvuru","yayinda"].includes(p.durum)) return yonlendir(c,ADMIN);
  const admin=yonetici(c)&&(inceleme || p.sahip!==c.kullanici.id);
  const ist=p.seri && await db.prepare(`SELECT COUNT(DISTINCT i.kullanici_id) okur,
    (SELECT COUNT(*) FROM kilitler k JOIN bolumler b ON b.id=k.bolum_id
      WHERE b.seri_id=?1 AND k.yontem='jeton' AND k.kullanici_id!=?2) satis
    FROM ilerleme i WHERE i.seri_id=?1 AND i.kullanici_id!=?2 AND i.en_fazla>0`).bind(p.seri,p.sahip??0).first();
  return kabuk(c,p.ad,html`
    <a class="cr-link" href="${admin?ADMIN:ALAN}">${ik("geri")} ${admin?"İnceleme masası":"Üretici paneli"}</a>
    <div class="cr-bas"><h1>${p.ad}</h1>${durum(p,admin)}</div>
    <div class="cr-meta">${p.talep?"Studio #"+p.talep+" · "+p.kalite:"Bağımsız eser"} · ${bs.length} bölüm · ${surum?"Sürüm "+surum:"İlk teslim bekleniyor"}</div>
    ${ist && html`<div class="cr-kutu">${ist.okur} tekil okur · ${ist.satis} jetonlu açılış <p>Bu sayılar bilgilendirme amaçlıdır. Gelir paylaşımı henüz başlamadı.</p></div>`}
    <a class="cr-link cr-atla" href="#islemler">Proje işlemlerine geç ↓</a>
    <div class="cr-detay">
      <section id="paneller">
        <nav class="cr-filtre" aria-label="Bölümler">${bs.map(x=>html`<a href="${projeYolu(p.id,inceleme)}?bolum=${x.no}" aria-current="${b.id===x.id?"page":"false"}">Bölüm ${x.no} · ${x.adet} panel</a>`)}</nav>
        ${!paneller.length && html`<div class="cr-bos">${ik(duzenler(c,p)?"yukle":"kilit")}
          <h3>${duzenler(c,p)?"Henüz panel yok":"Üretim devam ediyor"}</h3>
          <p>${duzenler(c,p)?"Panelleri okuma sırasına göre ekle.":"Kontrolü tamamlanan bölüm burada görünecek."}</p></div>`}
        ${paneller.map((a,i)=>html`<figure class="cr-panel" id="panel-${i+1}">
          <figcaption><b>Panel ${i+1}</b> · ${a.genislik} × ${a.yukseklik}
            <a class="cr-link" download="bolum-${b.no}-panel-${i+1}.${a.anahtar.endsWith(".png")?"png":"jpg"}" href="/creator/panel/${a.id}">İndir</a></figcaption>
          <img src="/creator/panel/${a.id}" alt="Bölüm ${b.no}, panel ${i+1}" width="${a.genislik}" height="${a.yukseklik}" loading="lazy">
          ${duzenler(c,p) && panelAraclari(p,b,a,i+1)}
          ${p.sahip===c.kullanici.id && p.talep && ["teslim","ret"].includes(p.durum) && html`<a class="cr-link cr-duzelt" data-revizyon="${a.id}" href="#revizyon">${ik("duzenle")} Panel ${i+1} için revizyon iste</a>`}</figure>`)}
      </section>
      <aside id="islemler" tabindex="-1">
        ${p.talep && html`<details class="cr-kutu"><summary>${ik("oku")} Hikâye ve çizim notları</summary><p>${p.tarz} · ${p.hedef} panel / bölüm</p><p>${p.hikaye}</p><p>${p.notlar}</p></details>`}
        ${p.durum==="revizyon" && html`<div class="cr-kutu cr-vurgu"><b>Revizyon talebi</b><p>${gecmis[0]?.aciklama}</p></div>`}
        ${p.durum==="ret" && html`<div class="cr-kutu cr-vurgu"><b>Yayın için istenen değişiklik</b><p>${gecmis[0]?.aciklama}</p></div>`}
        ${secimler(c,p,b,bs,paneller)}
        <a class="cr-link cr-atla" href="#paneller">Panellere dön ↑</a>
        ${gecmis.length>0 && html`<section class="cr-kutu"><h3>Proje geçmişi</h3>
          ${gecmis.map(x=>html`<div class="cr-olay"><small>${tarihKisa(x.zaman)} · Sürüm ${x.surum}</small><p>${x.aciklama}</p></div>`)}
        </section>`}
      </aside>
    </div>`);
}
