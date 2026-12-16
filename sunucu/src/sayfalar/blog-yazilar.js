import { html } from "../html.js";
import { ornekPanel } from "../veri.js";
import { bolumDilimUrl, ik } from "./bilesenler.js";

export const yeniYazilar = [
  {
    yol: "/blog/npc-ne-demek",
    etiket: "Oyun terimleri",
    ad: "NPC Ne Demek? Oyunlarda ve Webtoonlarda NPC",
    aciklama: "NPC açılımı nedir, bir karakteri NPC yapan ne? Oyuncu, NPC ve boss farkını bir kapı bekçisinin gözünden öğren. Tuna’nın hikâyesini Türkçe oku.",
    resim: "/rehber/afis-165479d253.webp", kucuk: "/secim/kapak-b287b62c03.webp",
    tarih: "2026-12-16",
    govde: npcAnlatimi
  },
  {
    yol: "/blog/zaman-dongusu",
    etiket: "Tür rehberi",
    ad: "Zaman Döngüsü Nedir? En İyi Zaman Döngüsü Filmleri, Dizileri ve Webtoonları",
    aciklama: "Aynı günü tekrar tekrar yaşayan karakterler: Bugün Aslında Dündü’den Re:Zero’ya zaman döngüsü filmleri, dizileri, animeleri ve Türkçe bir webtoon önerisi.",
    resim: "/rehber/afis-dfe620a2a7.webp", kucuk: "/secim/kapak-516fae8b9e.webp",
    tarih: "2026-12-14",
    govde: yazi_zaman_dongusu
  },
  {
    yol: "/blog/regresyon-nedir",
    etiket: "Tür rehberi",
    ad: "Regresör Ne Demek? Manhwa ve Webtoonlarda Regresyon",
    aciklama: "Geçmişine dönen bir karaktere neden regresör denir? Regresyon, reenkarnasyon ve zaman döngüsü arasındaki farkı kısa örneklerle öğren.",
    resim: "/rehber/afis-dfe620a2a7.webp", kucuk: "/secim/kapak-516fae8b9e.webp",
    guncelleme: "2026-12-16", tarih: "2026-12-14",
    govde: yazi_regresyon_nedir
  },
  {
    yol: "/blog/webtoon-nereden-okunur",
    etiket: "Okuma rehberi",
    ad: "Webtoon Nereden Okunur? Yasal ve Ücretsiz Türkçe Okuma Yolları",
    aciklama: "Türkçe webtoon’u nereden okuyabilirsin, webtoon ücretsiz mi? Vertales, Toonoku, LOKMA, WEBTOON CANVAS ve basılı ciltleri karşılaştır, sana uyanı seç.",
    resim: "/rehber/afis-6983367e00.webp", kucuk: "/secim/kapak-db7dde380a.webp",
    tarih: "2026-12-14",
    govde: yazi_webtoon_nereden_okunur
  },
  {
    yol: "/blog/manga-manhwa-manhua-farki",
    etiket: "Başlangıç rehberi",
    ad: "Manga, Manhwa ve Manhua Arasındaki Fark Nedir?",
    aciklama: "Manga Japonya’dan, manhwa Kore’den, manhua Çin’den gelir. Okuma yönü, renk ve yayın biçimi farklarını tek tabloda gör, sana uyan çizgi romanla başla.",
    resim: "/rehber/afis-b50854af93.webp", kucuk: "/secim/kapak-85a2b63ab4.webp",
    tarih: "2026-12-14",
    govde: yazi_manga_manhwa_manhua_farki
  },
  {
    yol: "/blog/manhwa-nedir",
    etiket: "Başlangıç rehberi",
    ad: "Manhwa Nedir, Ne Demek? Kore Çizgi Romanına Başlangıç Rehberi",
    aciklama: "Manhwa ne demek, nasıl okunur, neden telefonda dikey okunuyor? Kore çizgi romanının kısa tarihini, sık geçen türleri ve nereden başlayacağını öğren.",
    resim: "/rehber/afis-8c17dd5531.webp", kucuk: "/secim/kapak-cd331ec447.webp",
    tarih: "2026-12-14",
    govde: yazi_manhwa_nedir
  },
  {
    yol: "/blog/webtoon-nasil-yapilir",
    etiket: "Yaratıcı rehberi",
    ad: "Webtoon Nasıl Yapılır? Fikirden Yayına Adım Adım Rehber",
    aciklama: "Webtoon nasıl yapılır, hangi boyutta çizilir, nerede yayımlanır? Fikir, senaryo, taslak, çizim, dilimleme ve yayın adımlarını ölçüleriyle birlikte öğren.",
    resim: "/rehber/afis-ce09fe065a.webp", kucuk: "/secim/kapak-5a32cdb2fe.webp",
    tarih: "2026-12-14",
    govde: yazi_webtoon_nasil_yapilir
  },
  {
    yol: "/blog/kotu-kadin-manhwa",
    etiket: "Tür rehberi",
    ad: "Kötü Kadın (Villainess) Manhwa Nedir? Türün Kuralları ve Öneriler",
    aciklama: "Villainess manhwa nedir, kahraman neden romandaki kötü kadının bedeninde uyanır? Türün kurallarını, bilinen örneklerini ve kötü adam romansını öğren.",
    resim: "/rehber/afis-8c17dd5531.webp", kucuk: "/secim/kapak-cd331ec447.webp",
    tarih: "2026-12-14",
    govde: yazi_kotu_kadin_manhwa
  },
  {
    yol: "/blog/isekai-nedir",
    etiket: "Tür rehberi",
    ad: "Isekai Nedir? Başka Dünyaya Düşme Hikâyeleri İçin Rehber",
    aciklama: "Isekai ne demek, başka dünyaya ışınlanma ile yeniden doğuş arasındaki fark ne? Türün alt türlerini, kalıplarını, bilinen anime ve manhwa örneklerini öğren.",
    resim: "/rehber/afis-ce09fe065a.webp", kucuk: "/secim/kapak-5a32cdb2fe.webp",
    tarih: "2026-12-14",
    govde: yazi_isekai_nedir
  },
  {
    yol: "/blog/ofis-romantizmi-webtoon",
    etiket: "Okuma listesi",
    ad: "Ofis Romantizmi Webtoon Önerileri: Diziye Uyarlanan İş Yeri Aşkları",
    aciklama: "Patron, sekreter ve sahte görücü: Secretary Kim’den A Business Proposal’a diziye uyarlanan ofis romantizmi webtoonları, türün kalıpları ve Türkçe bir iş yeri komedisi.",
    resim: "/rehber/afis-78c1e73749.webp", kucuk: "/secim/kapak-419224e75d.webp",
    tarih: "2026-12-14",
    govde: yazi_ofis_romantizmi_webtoon
  },
  {
    yol: "/blog/webtoon-nasil-okunur",
    etiket: "Okuma rehberi",
    ad: "Webtoon Nasıl Okunur? Telefonda Dikey Okuma Rehberi",
    aciklama: "Webtoon nasıl okunur, balonlar hangi sırayla okunur, Türkçe webtoon nerede okunur? Telefonda dikey okumanın inceliklerini öğren ve ilk bölüme ücretsiz başla.",
    resim: "/rehber/afis-6983367e00.webp", kucuk: "/secim/kapak-db7dde380a.webp",
    tarih: "2026-12-14",
    govde: yazi_webtoon_nasil_okunur
  },
  {
    yol: "/blog/manhwa-terimleri",
    etiket: "Başlangıç rehberi",
    ad: "Manhwa Terimleri Sözlüğü | Sunbae, Hoobae ve Oppa",
    aciklama: "Hoobae ne demek, sunbae kime denir? Korece hitapların anlamını örneklerle öğren. Oppa, noona, hunter, gate ve rank terimlerine göz at.",
    resim: "/rehber/afis-b50854af93.webp", kucuk: "/secim/kapak-85a2b63ab4.webp",
    guncelleme: "2026-12-16", tarih: "2026-12-14",
    govde: yazi_manhwa_terimleri
  },
  {
    yol: "/blog/webtoon-cizim-uygulamalari",
    etiket: "Yaratıcı rehberi",
    ad: "Webtoon Çizmek İçin En İyi Uygulamalar: Ücretsiz ve Ücretli Seçenekler",
    aciklama: "Webtoon hangi programla çizilir? Clip Studio Paint, Procreate, Krita, MediBang Paint ve ibis Paint X’i fiyat, cihaz ve çizgi roman araçlarına göre karşılaştır.",
    resim: "/rehber/afis-78c1e73749.webp", kucuk: "/secim/kapak-419224e75d.webp",
    tarih: "2026-12-14",
    govde: yazi_webtoon_cizim_uygulamalari
  }
];
async function npcAnlatimi(c) {
  const panel = await ornekPanel(c.env, "tanrilar-beni-npc-saniyor");
  return html`
    <p><strong>NPC</strong>, İngilizce <em>non-player character</em> ifadesinin kısaltmasıdır. Türkçede “oyuncu olmayan karakter” anlamına gelir. Bir oyunda yol tarifi aldığın kapı bekçisi, sana iksir satan tüccar ve peşine düşen bir yaratık NPC olabilir.</p>
    <h2>Bir karakterin NPC olduğunu nasıl anlarsın?</h2>
    <p>Bir kalenin önündesin. Bekçi, içeri girmen için bir mühür getirmeni istiyor. Onunla konuşmayı seçiyorsun. Mührü aramaya gidebilir, başka bir giriş deneyebilir veya kaleden uzaklaşabilirsin. Senin yönettiğin karakter oyuncu karakteri, bekçi ise NPC.</p>
    <p>Peki aynı sahnede bir arkadaşın bekçi rolünü üstlense ve seni içeri alıp almamaya kendisi karar verse? Bu kez kapının iki yanında da birer oyuncu karakteri olur. Bekçinin kıyafeti, gücü ve konuşma biçimi aynı kalabilir. Ayrımı hangi karakteri kimin yönettiğine bakarak yapabilirsin.</p>
    <h2>NPC, oyuncu karakteri ve boss arasındaki fark</h2>
    <dl class="yazi-sozluk">
      <div><dt>Oyuncu karakteri (PC)</dt><dd>Oyuncunun yönettiği karakter. PC burada İngilizce <em>player character</em> anlamında kullanılır.</dd></div>
      <div><dt>NPC</dt><dd>Dijital oyunlarda davranışlarını oyun sistemi belirler. Masaüstü rol yapma oyunlarında bu karakterleri genellikle oyun yöneticisi canlandırır.</dd></div>
      <div><dt>Boss</dt><dd>Oyuncunun bir aşamayı geçmek için karşılaştığı güçlü rakip. Oyunun yönettiği zindan patronu aynı zamanda bir NPC olabilir.</dd></div>
    </dl>
    <h2>NPC hep aynı şeyi mi söyler?</h2>
    <p>Bir köylünün her sabah aynı selamı vermesi akılda kalır. Oysa bir NPC, tamamladığın görevlere göre farklı konuşabilir. Örneğin bekçi, mührü getirmeden önce seni geri çevirirken ertesi gün sana kalenin gizli yolunu gösterebilir. İki durumda da onu oyun yönetir.</p>
    <h2>Bir webtoonun başkahramanı NPC olabilir mi?</h2>
    <p><a href="/seri/tanrilar-beni-npc-saniyor">Tanrılar Beni NPC Sanıyor</a> bu soruyu kapının öteki tarafından anlatıyor. Tanrılar dünyayı oyun sanıyor. Bir oyuncu için kapı bekçisinin repliğini duymak birkaç saniye sürüyor. O repliği her gün söylemek zorunda kalan Tuna içinse rolünden çıkmanın bedeli silinmek.</p>
    ${panel ? html`<figure>
      <a href="/seri/tanrilar-beni-npc-saniyor/1"><img src="${bolumDilimUrl(panel.anahtar)}" alt="Tanrılar Beni NPC Sanıyor ilk bölümünün açılışı" width="${panel.genislik}" height="${panel.yukseklik}" loading="lazy" decoding="async"></a>
      <figcaption>Tanrılar Beni NPC Sanıyor · Bölüm 1</figcaption>
    </figure>
    <p>İlk bölümü okurken Tuna’nın sesli söylediği sözlerle kendi içinden geçirdiklerini karşılaştır. Oyuncunun duyduğu kısa cümlelerin ardında nasıl bir hayat var?</p>
    <a class="btn btn-ana" href="/seri/tanrilar-beni-npc-saniyor/1">${ik("oku")}Tuna’nın ilk bölümünü ücretsiz oku</a>` : ""}
    <h2>Oyun dünyasında başka ne okuyabilirim?</h2>
    <p>Zindanın sonuna ulaşan oyuncunun amacı kazanmak. Peki ya son kattaki patronun tek isteği yenilip emekli olmaksa? <a href="/seri/son-boss-emekli-olmak-istiyor/1">Son Boss Emekli Olmak İstiyor’un ilk bölümünde</a> Zarkhul’un emeklilik dilekçesine ne yanıt geldiğini gör.</p>
    <p>Seviye, lonca ve görev penceresi gibi kavramlar için <a href="/blog/manhwa-terimleri#oyun-terimleri">oyun terimleri sözlüğüne</a>, daha fazla hikâye için <a href="/webtoon/fantastik">fantastik webtoon seçkisine</a> göz at.</p>`;
}

function yazi_zaman_dongusu() {
  return html`
    <p>Zaman döngüsü, bir karakterin aynı günü ya da aynı olayları tekrar tekrar yaşadığı hikâyelere verilen addır. Belli bir an geldiğinde dünya başa sarılır. Herkes her şeyi unutur. Döngüdeki karakter ise her şeyi hatırlar. Ne kadar bilgi biriktirirse biriktirsin, aynı sabaha uyanır.</p>
    <p>Her zaman döngüsü hikâyesi üç soruya bir cevap verir:</p>
    <ol><li><strong>Döngüyü ne başlatıyor?</strong> Bazen gece yarısı, bazen uyumak, çoğu zaman da ölmek.</li>
      <li><strong>Kim hatırlıyor?</strong> Genellikle tek bir kişi. Hatırlayan ikinci biri çıkınca hikâye değişir.</li>
      <li><strong>Bedeli ne?</strong> İyi döngü hikâyeleri tekrarın ücretsiz olmadığını gösterir. Bedel yorgunluk, yalnızlık ya da başka birinin hayatı olabilir.</li></ol>
    <h2>Zaman döngüsü filmleri</h2>
    <div class="yazi-tablo"><table>
        <thead><tr><th scope="col">Film</th><th scope="col">Yıl</th><th scope="col">Döngüyü başlatan</th></tr></thead>
        <tbody><tr><td>Bugün Aslında Dündü (<em>Groundhog Day</em>)</td><td>1993</td><td>Gün bitince</td></tr>
        <tr><td>Yaşam Şifresi (<em>Source Code</em>)</td><td>2011</td><td>Sekiz dakika dolunca</td></tr>
        <tr><td>Yarının Sınırında (<em>Edge of Tomorrow</em>)</td><td>2014</td><td>Ölünce</td></tr>
        <tr><td>Ölüm Günün Kutlu Olsun (<em>Happy Death Day</em>)</td><td>2017</td><td>Ölünce</td></tr>
        <tr><td>Palm Springs</td><td>2020</td><td>Uyuyunca ya da ölünce</td></tr></tbody>
      </table></div>
    <ul><li><strong>Bugün Aslında Dündü:</strong> Kendini beğenmiş bir hava durumu sunucusu, haber yapmaya gittiği küçük kasabada 2 Şubat’ı tekrar tekrar yaşar. Türün ölçüsü sayılan bu filmde döngü bir ceza gibi başlar ve bir karakter değişimine dönüşür.</li>
      <li><strong>Yaşam Şifresi:</strong> Bir asker, patlamadan önceki son sekiz dakikayı tekrar tekrar yaşayarak trendeki bombacıyı bulmaya çalışır. Her denemede biraz daha fazla şey öğrenir.</li>
      <li><strong>Yarının Sınırında:</strong> Savaş deneyimi olmayan bir subay, uzaylılara karşı yapılan bir çıkarmada her öldüğünde aynı güne uyanır. Filmin keyfi, ölümü bir antrenman aracına dönüştürmesinden gelir.</li>
      <li><strong>Ölüm Günün Kutlu Olsun:</strong> Bir üniversite öğrencisi doğum gününde maskeli bir katil tarafından öldürülür ve aynı sabaha uyanır. Döngüden çıkmak için katilin kim olduğunu bulması gerekir. Gerilim ve komedi bir arada.</li>
      <li><strong>Palm Springs:</strong> Bir düğünde tanışan iki kişi aynı güne birlikte sıkışır. Döngüde tek başına olmamak hikâyeyi bir romantik komediye çeviriyor.</li></ul>
    <p>Daha uzun bir liste istersen <a href="https://en.wikipedia.org/wiki/List_of_films_featuring_time_loops">Wikipedia’daki zaman döngüsü filmleri listesine</a> bakabilirsin.</p>
    <h2>Zaman döngüsü dizileri ve animeler</h2>
    <ul><li><strong>Russian Doll (2019):</strong> New York’ta kendi doğum günü partisinde ölen bir kadın, her seferinde partideki banyo aynasının karşısına geri döner. Netflix dizisi.</li>
      <li><strong>Re:Zero (2016):</strong> Başka bir dünyaya düşen bir genç, öldüğünde zamanın belli bir noktasına geri döner. Bunu kimseye anlatamaz. Döngünün karakterin aklına verdiği zarar, hikâyenin merkezinde.</li>
      <li><strong>Steins;Gate (2011):</strong> Anıları geçmişe gönderen bir makine yapan bir grup arkadaştan biri, çocukluk arkadaşının ölümünü önlemek için aynı günleri tekrar tekrar yaşar.</li>
      <li><strong>Summer Time Rendering (2022):</strong> Bir genç, çocukluk arkadaşının cenazesi için büyüdüğü adaya döner ve adada dönen tuhaf olayların içinde öldükçe başa sarılır.</li></ul>
    <h2>Webtoon ve manhwa’da zaman döngüsü</h2>
    <p>Kore webtoon’larında zaman döngüsü, kardeş türü regresyonla sık sık karışır. Regresyonda karakter genellikle bir kez, yıllar öncesine geri döner. Döngüde ise aynı kısa dönem defalarca tekrarlanır. İkisinin farkını <a href="/blog/regresyon-nedir">regresyon rehberinde</a> ayrıntılı anlattık.</p>
    <p>Dikey biçim döngü hikâyelerine çok yakışıyor. Okur aynı sahneyi yeniden kaydırdığında küçük farkları kendisi yakalar. Bir paneldeki tek bir ayrıntı, döngünün kaçıncı kez yaşandığını anlatmaya yeter.</p>
    <h2>Kahraman Her Öldüğünde: Döngünün bedelini ödeyen kişi</h2>
    <p>Çoğu döngü hikâyesi döngüye sıkışan kişiyi izler. <em>Kahraman Her Öldüğünde</em> ise kameranın yönünü değiştiriyor. Kutsanmış kahraman Aurel öldükçe dünya Kutsama Günü’nün sabahına geri sarılıyor. Aurel bunu tanrıların bir hediyesi sanıyor ve “bir sonrakinde düzeltirim” diyerek ölümü bir deneme hakkına çeviriyor.</p>
    <p>Döngüyü hatırlayan bir kişi daha var: Kahramanlık Bürosu’nun kâtibi Maren. Her geri sarma Maren’in ömründen bir yıl alıyor. Bileğindeki kum saati izi, kalan süreyi gösteriyor.</p>
    <figure><a href="/seri/kahraman-her-oldugunde/1"><img src="/medya/s/2/b/4/017-f079120706.jpg" width="800" height="1280" loading="lazy" alt="Arşivde el aynasıyla saçındaki gri tutama bakan kâtip Maren ve altında “Kahraman her öldüğünde dünya geri sarılır. O bunu tanrıların bir hediyesi sanıyor.” yazan anlatı kutuları"></a>
      <figcaption>Kahraman Her Öldüğünde · 1. bölüm</figcaption></figure>
    <p>Seri, zaman döngüsü hikâyelerinin en sık atlanan sorusunu soruyor: Biri aynı günü tekrar tekrar yaşarken bunun bedelini kim ödüyor?</p>
    <a class="btn btn-ana" href="/seri/kahraman-her-oldugunde/1">${ik("oku")}Kahraman Her Öldüğünde’yi 1. bölümden ücretsiz oku</a>
    <h2>Bir döngü hikâyesinde neye bakmalı?</h2>
    <ul><li><strong>Kurallar tutarlı mı?</strong> Döngünün nasıl başladığı ve neyin sıfırlandığı baştan belli olmalı. Kurallar bir kez açıklandıktan sonra hikâye onlara uymalı.</li>
      <li><strong>Tekrar sıkıcı mı, yoksa her seferinde yeni bir şey mi öğreniyoruz?</strong> İyi örnekler aynı sahneyi her seferinde farklı bir açıdan gösterir.</li>
      <li><strong>Bedel var mı?</strong> Tekrar ücretsizse gerilim kısa sürede düşer.</li></ul>
    <p>Benzer temalarda başka seriler arıyorsan <a href="/blog/webtoon-onerileri">ücretsiz başlayabileceğin 5 Türkçe webtoon</a> listesine göz at.</p>`;
}

function yazi_regresyon_nedir() {
  return html`
    <p><strong>Regresör</strong>, bir manhwa veya webtoonda gelecekte yaşadıklarını hatırlayarak kendi geçmişine dönen karakterdir. Bu geri dönüşe <strong>regresyon</strong> denir. Karakter, ilk seferinde verdiği kararların sonuçlarını bildiği için olayların akışını değiştirebilir.</p>
    <h2 id="regresor">Bir karakterin regresör olduğunu nasıl anlarsın?</h2>
    <p>Bir kâtibin, kalesinin düştüğü günü yaşadıktan sonra beş yıl önceki ilk iş gününde uyandığını düşün. Saldırının hangi kapıdan geleceğini hatırlıyor ve o kapının nöbetçilerini uyarıyor. Kâtip kendi hayatının eski bir anına döndüğü için bir regresör.</p>
    <p>Aynı saldırıyı bir rüyada görüp uyansaydı bu bir önsezi olabilirdi. İki sahneyi ayıran ipucu, kâtibin o günü daha önce gerçekten yaşamış olması.</p>
    <p>Regresyon kelimesi istatistikte ve psikolojide başka anlamlarda da kullanılıyor. Bu yazı yalnızca webtoon ve manhwa türünü anlatıyor.</p>
    <h2>Regresyon, reenkarnasyon ve beden değiştirme farkı</h2>
    <p>Korece web romanlarında ve manhwa’larda bu üç kalıp çok sık görülür ve birbirine karıştırılır. Korecede her birinin ayrı bir adı var.</p>
    <div class="yazi-tablo"><table>
        <thead><tr><th scope="col">Tür</th><th scope="col">Korecesi</th><th scope="col">Kimin bedeninde uyanır?</th><th scope="col">Ne zaman?</th></tr></thead>
        <tbody><tr><td>Regresyon</td><td>회귀 (hoegwi)</td><td>Kendi bedeninde</td><td>Kendi geçmişinde</td></tr>
        <tr><td>Reenkarnasyon</td><td>환생 (hwansaeng)</td><td>Yeni doğan biri olarak</td><td>Yeni bir hayatın başında</td></tr>
        <tr><td>Beden değiştirme</td><td>빙의 (bingui)</td><td>Başka birinin bedeninde</td><td>O kişinin hayatının ortasında</td></tr></tbody>
      </table></div>
    <p>Regresörün avantajı, kendi hayatını ve dünyanın geleceğini bilmesidir. Reenkarne olan karakter yeni bir hayata sıfırdan başlar. Beden değiştiren karakter ise başkasının bıraktığı dağınıklığı toparlamak zorunda kalır. <em>Kötü kadın</em> manhwa’larındaki “okuduğum romanın kötü karakterinin bedeninde uyandım” kalıbı da bu üçüncü türe girer.</p>
    <p>Pratikte birçok hikâye bu kalıpları karıştırır. Örneğin Kore dizisi <em>Reborn Rich</em>’te öldürülen bir çalışan, yıllar öncesinde patronunun ailesinin en küçük torunu olarak uyanır. Yani hem geçmişe döner hem de başka birinin hayatına girer.</p>
    <h2>Regresyon hikâyelerinde sık görülen kalıplar</h2>
    <ul><li><strong>Başarısızlığı düzeltmek:</strong> Karakter ilk hayatında kaybetmiştir: savaşı, ailesini ya da kendini. İkinci şansında aynı hataları yapmamaya çalışır.</li>
      <li><strong>İntikam:</strong> Karakteri öldüren ya da ona ihanet eden kişiler, onun geçmişe döndüğünü bilmez. Karakter ise hepsinin ne yapacağını bilir.</li>
      <li><strong>Felaketi önlemek:</strong> Dünyanın sonunu getirecek bir olay yaklaşıyordur. Bunu bilen tek kişi regresördür.</li>
      <li><strong>Bedel:</strong> Geri dönüşün bir bedeli varsa hikâye gerilim kazanır. Bedelsiz regresyon, karakteri kısa sürede yenilmez yapar.</li>
      <li><strong>Kaçıncı dönüş?</strong> Bazı regresörler bir kez değil defalarca geri döner. Bu hikâyeler zaman döngüsüne yaklaşır. <em>Omniscient Reader’s Viewpoint</em>’teki Yoo Joonghyuk, defalarca geri dönmüş bir regresör olarak türün en çok konuşulan karakterlerinden biri.</li></ul>
    <h2>Regresyon ile zaman döngüsü arasındaki fark</h2>
    <p>İkisi de geçmişe dönmeyi anlatır, ama tempoları farklıdır. Regresyonda karakter genellikle bir kez, yıllar öncesine döner ve hikâye o noktadan ileriye doğru akar. Zaman döngüsünde aynı gün ya da aynı kısa dönem defalarca tekrarlanır ve hikâyenin merkezinde tekrarın kendisi durur. Döngü hikâyelerinin film ve dizi örneklerini <a href="/blog/zaman-dongusu">zaman döngüsü rehberinde</a> derledik.</p>
    <h2>Regresyon neden bu kadar sevilir?</h2>
    <p>Okur, karakterle birlikte gelecekten haber almanın keyfini yaşar. Kimin hain çıkacağını, hangi kapının açılmaması gerektiğini bilirsin ve karakterin bu bilgiyi nasıl kullandığını izlersin.</p>
    <p>Biçim de bu türe uygun. Telefonda birkaç dakikada okunan haftalık bölümler, her bölümde küçük bir zafer ister. Geleceği bilen bir karakter bu zaferi hemen verir. Geri dönüş hikâyelerinin web romanları ve webtoon’larla birlikte 2010’larda yayılması bu yüzden şaşırtıcı değil.</p>
    <h2>Türkçe bir öneri: Kahraman Her Öldüğünde</h2>
    <p><em>Kahraman Her Öldüğünde</em> regresyonu ve zaman döngüsünü birleştiriyor, ama regresörü değil bedeli ödeyen kişiyi izliyor. Kahraman Aurel her öldüğünde dünya Kutsama Günü’ne geri sarılıyor. Aurel döngüleri hatırlıyor ve bunu bilen tek kişinin kendisi olduğunu sanıyor.</p>
    <p>Oysa kâtip Maren de her şeyi hatırlıyor. Her geri dönüş Maren’in ömründen bir yıl alıyor ve Maren’in iki yılı kaldı.</p>
    <figure><a href="/seri/kahraman-her-oldugunde/1"><img src="/medya/s/2/b/4/019-2989164336.jpg" width="800" height="1280" loading="lazy" alt="Kâtip cübbeli Maren’in arşivdeki yakın planı ve altında “Kutsama Günü · Döngü 48 · Çapa: Maren · Kalan ömür: 2 yıl 0 ay” yazan kayıt defteri penceresi"></a>
      <figcaption>Kahraman Her Öldüğünde · 1. bölüm</figcaption></figure>
    <a class="btn btn-ana" href="/seri/kahraman-her-oldugunde/1">${ik("oku")}Kahraman Her Öldüğünde’yi 1. bölümden ücretsiz oku</a>
    <p>Manhwa’da sık geçen diğer türleri merak ediyorsan <a href="/blog/manhwa-nedir">manhwa rehberine</a> göz at.</p>
    <h2>Kaynaklar</h2>
    <ul><li><a href="https://www.inverse.com/entertainment/transmigration-dramas-chinese-korean-time-travel">Inverse: zaman yolculuğu türlerinin kuralları</a></li>
      <li><a href="https://www.koreajoongangdaily.com/entertainment/reincarnation-and-revenge-are-the-perfect-pairing-in-reborn-rich/11651205">Korea JoongAng Daily</a></li></ul>`;
}

function yazi_webtoon_nereden_okunur() {
  return html`
    <p>Türkçe webtoon’u yasal yollardan okuyabileceğin birkaç yer var. Tarayıcıda okumak istersen Vertales ve Toonoku’yu deneyebilirsin. Uygulama istersen LOKMA’ya bakabilirsin. WEBTOON’un CANVAS bölümünde Türkçe yayımlayan bağımsız çizerler de var. Basılı ciltleri ise kitapçılarda bulursun. Aşağıda her birinin neler sunduğunu ve neye para ödediğini anlattık.</p>
    <h2>Webtoon ücretsiz mi?</h2>
    <p>Çoğu zaman evet, ama her bölüm değil. Webtoon platformlarının çoğu bölümlerin önemli bir kısmını ücretsiz açar ve parayı başka yollarla kazanır:</p>
    <ul><li><strong>Erken erişim:</strong> Yeni bölümü herkesten önce okumak için jeton ödersin. Bölüm bir süre sonra herkese ücretsiz açılır.</li>
      <li><strong>Bekle-ücretsiz:</strong> Kilitli bir bölümü belirli bir süre bekleyerek ücretsiz açarsın.</li>
      <li><strong>Jetonla açma:</strong> Beklemek istemezsen bölümü jetonla hemen açarsın.</li></ul>
    <p>Yani bir seriyi sabırla, hiç para vermeden takip etmek genellikle mümkün.</p>
    <h2>Yasal okuma yolları bir bakışta</h2>
    <div class="yazi-tablo"><table>
        <thead><tr><th scope="col">Nerede?</th><th scope="col">Ne var?</th><th scope="col">Ücret</th><th scope="col">Nasıl okunur?</th></tr></thead>
        <tbody><tr><td>Vertales</td><td>Türkiye’de üretilen orijinal seriler</td><td>Her serinin ilk bölümü ücretsiz</td><td>Tarayıcı; ana ekrana uygulama gibi eklenebilir</td></tr>
        <tr><td>Toonoku</td><td>Türkçe webtoon ve manga; çizerler kendi serilerini yayımlayabilir</td><td>Kendini ücretsiz okuma platformu olarak tanıtıyor</td><td>Tarayıcı</td></tr>
        <tr><td>LOKMA</td><td>Türkçe webtoon uygulaması</td><td>İndirmesi ücretsiz; bazı bölümler bekleyerek ya da jetonla açılıyor</td><td>iOS ve Android</td></tr>
        <tr><td>WEBTOON CANVAS</td><td>Bağımsız çizerlerin serileri; aralarında Türkçe olanlar da var</td><td>CANVAS serileri ücretsiz</td><td>Tarayıcı ve uygulama</td></tr>
        <tr><td>Basılı ciltler</td><td>Solo Leveling gibi popüler serilerin Türkçe baskıları</td><td>Satın alınır</td><td>Kitap</td></tr></tbody>
      </table></div>
    <h2>Vertales</h2>
    <p>Vertales, Türkiye’de üretilen dikey çizgi romanları yayımlıyor. Seriler doğrudan Türkçe yazılıyor ve çiziliyor. Her serinin ilk bölümü ücretsiz ve tarayıcıda açılıyor. Hangi gün hangi serinin yeni bölümünün geleceğini <a href="/takvim">yayın takviminde</a> görebilirsin. Seriyi kitaplığına ekleyip kaldığın yerden devam edebilirsin.</p>
    <h2>Toonoku</h2>
    <p>Toonoku kendini Türkçe webtoon ve manga serilerini ücretsiz okuyabileceğin yerli bir çizgi roman platformu olarak tanıtıyor. Sitede çizerler “Serini Yayınla” bölümünden kendi serilerini açabiliyor. Bu yüzden katalog, bağımsız Türk çizerlerin işlerini keşfetmek için iyi bir yer.</p>
    <h2>LOKMA</h2>
    <p>LOKMA, Türkiye’de büyüyen iki Koreli girişimcinin 2022’de açtığı Türkçe bir webtoon uygulaması. Uygulamayı indirmek ücretsiz. App Store açıklamasına göre bazı bölümler “Bekle Bedava” ile bekleyerek, bazıları da jetonla açılıyor.</p>
    <h2>WEBTOON ve CANVAS</h2>
    <p>WEBTOON dünyanın en büyük webtoon platformlarından biri. Ama site ve uygulamada henüz Türkçe dil seçeneği yok. Dil menüsünde İngilizce, Çince, Tayca, Endonezce, İspanyolca, Fransızca ve Almanca bulunuyor.</p>
    <p>Türkçe okumak istiyorsan WEBTOON’un herkese açık bölümü CANVAS’a bakabilirsin. Burada çizerler serilerini kendileri yayımlıyor ve aralarında Türkçe yayımlayanlar da var. Örneğin <em>No:82</em>, bir aile apartmanının günlük maceralarını anlatan Türkçe bir komedi.</p>
    <h2>Basılı ciltler</h2>
    <p>Bazı popüler webtoon’lar Türkçe kitap olarak da basılıyor. Örneğin <em>Solo Leveling</em>’in webtoon ciltlerini Komik Şeyler yayımlıyor. Basılı cilt pahalıya gelebilir, ama bitmiş bir seriyi rafında tutmak istersen en kalıcı yol bu.</p>
    <h2>Korsan sitelerden neden uzak durmalısın?</h2>
    <p>Arama sonuçlarında “webtoon oku” diye çıkan sitelerin çoğu serileri izinsiz çevirip yayımlıyor. Bu sitelerde okumanın bedelini önce çizer öder, çünkü hiçbir şey kazanmaz. Kazanamayan çizer de serisini yarıda bırakabilir. Okur olarak da yoğun reklamlarla, seni başka sitelere atan bağlantılarla ve her an kapanabilecek sayfalarla uğraşırsın. Bir seriyi sevdiysen onu yayımlandığı yerde okumak, devam etmesini sağlamanın en kolay yolu.</p>
    <h2>İlk okuyacağın seriyi seç</h2>
    <p>Hangi seriyle başlayacağını bilmiyorsan Vertales’te ücretsiz açılan şu ilk bölümlerden birini dene:</p>
    <ul><li><strong>Fincana değil göze bakan bir falcı:</strong> Kadıköy’de kahve falı bakan Nil herkesin geleceğini görüyor ama kendisininkini göremiyor. Bir gün bir itfaiyecinin gözüne bakınca yalnızca kar görüyor. <a href="/seri/herkesin-gelecegini-gorebiliyorum-kendiminki-haric/1">Herkesin Geleceğini Görebiliyorum, Kendiminki Hariç, 1. bölüm</a></li>
      <li><strong>Cehennemde iş hayatı:</strong> “Sizi arayacağız” deyip kimseyi aramayan bir insan kaynakları uzmanından toplu istifaları durdurması isteniyor. <a href="/seri/cehennemin-insan-kaynaklari-muduru/1">Cehennemin İnsan Kaynakları Müdürü, 1. bölüm</a></li>
      <li><strong>Zaman döngüsü:</strong> <a href="/seri/kahraman-her-oldugunde/1">Kahraman Her Öldüğünde, 1. bölüm</a></li></ul>
    <p>Daha fazla öneri için <a href="/blog/webtoon-onerileri">ücretsiz başlayabileceğin 5 Türkçe webtoon</a> listesine göz at.</p>
    <h2>Kaynaklar</h2>
    <ul><li><a href="https://toonoku.com/hakkimizda">Toonoku hakkında</a></li>
      <li><a href="https://www.ntv.com.tr/teknoloji/turkiyenin-ilk-yerli-webtoon-platformu-lokma-acildi,6L64d4P1nk28AvhEEVmDWw">NTV</a></li>
      <li><a href="https://lokmastudio.com/">LOKMA</a></li>
      <li><a href="https://www.webtoons.com/en/">WEBTOON</a></li>
      <li><a href="https://www.webtoons.com/en/canvas/no82-t%C3%BCrk%C3%A7e/list?title_no=774498">No:82 (Türkçe)</a></li>
      <li><a href="https://www.kitapyurdu.com/yayinevi/komik-seyler-yayincilik/1253.html">Kitapyurdu: Komik Şeyler</a></li></ul>`;
}

function yazi_manga_manhwa_manhua_farki() {
  return html`
    <p>Üçü de çizgi roman demek. Aralarındaki asıl fark geldikleri ülke: Manga Japon, manhwa Kore, manhua Çin çizgi romanıdır. Üç kelime de aynı kökten gelir. Çincede 漫畫 diye yazılan bu sözcüğü Japonca “manga”, Korece “manhwa”, Çince “manhua” diye okur.</p>
    <h2>Tek tabloda farklar</h2>
    <div class="yazi-tablo"><table>
        <thead><tr><th scope="col"></th><th scope="col">Manga</th><th scope="col">Manhwa</th><th scope="col">Manhua</th></tr></thead>
        <tbody><tr><td>Geldiği yer</td><td>Japonya</td><td>Güney Kore</td><td>Çin, Tayvan ve Hong Kong</td></tr>
        <tr><td>Basılı okuma yönü</td><td>Sağdan sola</td><td>Soldan sağa</td><td>Çoğunlukla soldan sağa</td></tr>
        <tr><td>Dijitalde</td><td>Çoğunlukla sayfa düzeni</td><td>Çoğunlukla dikey kaydırma</td><td>Çoğunlukla dikey kaydırma</td></tr>
        <tr><td>Renk</td><td>Genellikle siyah beyaz</td><td>Dijitalde genellikle renkli</td><td>Dijitalde genellikle renkli</td></tr>
        <tr><td>Sık görülen temalar</td><td>Okur yaşına göre ayrılan shōnen, shōjo, seinen serileri</td><td>Regresyon, oyun sistemi, kötü kadın, ofis romantizmi</td><td>Kultivasyon, dövüş sanatları, ölümsüzlük arayışı</td></tr></tbody>
      </table></div>
    <p>Tablodaki “sık görülen temalar” satırı bir kural değil, bir eğilim. Her ülkeden her türde seri çıkabilir.</p>
    <h2>Manga nedir?</h2>
    <p>Manga, Japon çizgi romanıdır. Kelime 18. yüzyılın sonunda yaygınlaşmaya başladı. En bilinen erken örnek, 1814 ile 1834 arasında yayımlanan <em>Hokusai Manga</em> eskiz kitaplarıdır.</p>
    <p>Basılı manga sağdan sola okunur. Sayfanın sağ üst köşesinden başlarsın ve kitap, Türkçe kitaplara göre arka kapaktan açılır. Seriler genellikle önce dergilerde bölüm bölüm çıkar, sonra ciltler halinde toplanır. Çoğu siyah beyazdır.</p>
    <h2>Manhwa nedir?</h2>
    <p>Manhwa, Kore çizgi romanıdır. Kore’de bu kelime, nereden gelirse gelsin her çizgi roman için kullanılır. Kore dışında ise Kore yapımı çizgi romanların adı olmuştur. Basılı manhwa soldan sağa okunur.</p>
    <p>2000’lerde Kore’nin büyük internet portalları Daum ve Naver, telefonda aşağı kaydırarak okunan çizgi romanlar yayımlamaya başladı. Bugün manhwa denince çoğu okurun aklına bu renkli, dikey seriler geliyor. Daha ayrıntılı bir giriş için <a href="/blog/manhwa-nedir">manhwa rehberine</a> bak.</p>
    <h2>Manhua nedir?</h2>
    <p>Manhua, Çin çizgi romanıdır. Tayvan ve Hong Kong yapımı çizgi romanlar da bu adla anılır. Dijitalde yayımlanan manhua’lar da çoğunlukla renkli ve dikeydir.</p>
    <p>Manhua’da en sık karşına çıkacak tema kultivasyondur. Bu hikâyelerde karakter çalışarak, savaşarak ya da ilaçlar bularak güç basamaklarını tek tek tırmanır. Dövüş sanatları ve ölümsüzlük arayışı da sık görülür.</p>
    <h2>Webtoon bunların neresinde?</h2>
    <p>Webtoon bir ülkenin değil, bir biçimin adıdır. Dikey kaydırmalı, telefonda okunmak için çizilmiş çizgi romanlara webtoon denir. Kore’de üretilen dikey bir seri hem manhwa hem webtoon olabilir. Türkiye’de üretilen dikey bir seri ise webtoon’dur ama manhwa değildir. Biçimin nasıl okunduğunu <a href="/blog/webtoon-nedir">webtoon rehberinde</a> bir sahne üzerinden görebilirsin.</p>
    <h2>Hangisinden başlamalısın?</h2>
    <ul><li><strong>Bitmiş, ciltleri basılmış bir seri istiyorsan</strong> mangaya bak. Kitapçıda bulması en kolay olanı odur.</li>
      <li><strong>Telefonda kısa oturumlarla okumak istiyorsan</strong> dikey manhwa ya da webtoon seç. Bir bölümü birkaç dakikada bitirirsin.</li>
      <li><strong>Türkçe yazılmış, yasal ve ücretsiz bir ilk bölüm istiyorsan</strong> Vertales Orijinallerinden birini dene:<ul><li><strong>Zaman döngüsü:</strong> Kahraman her öldüğünde dünya geri sarılıyor ve bedelini kâtip Maren’in ömrü ödüyor. <a href="/seri/kahraman-her-oldugunde/1">Kahraman Her Öldüğünde, 1. bölüm</a></li><li><strong>Zindan komedisi:</strong> 612 yıldır yenilmeyen Son Boss tek bir şey istiyor: emekli olmak. <a href="/seri/son-boss-emekli-olmak-istiyor/1">Son Boss Emekli Olmak İstiyor, 1. bölüm</a></li><li><strong>Romantik fantezi:</strong> Doksan dokuz kez ölmesi gereken bir aktüer, onu kimin kurtardığını öğreniyor: Ölüm’ün kendisi. <a href="/seri/olum-bana-asik-oldu/1">Ölüm Bana Âşık Oldu, 1. bölüm</a></li></ul></li></ul>
    <p>Nerede okuyabileceğini merak ediyorsan <a href="/blog/webtoon-nereden-okunur">yasal ve ücretsiz Türkçe okuma yollarını</a> derlediğimiz yazıya göz at.</p>
    <h2>Kaynaklar</h2>
    <ul><li><a href="https://tr.wikipedia.org/wiki/Manhwa">Vikipedi: Manhwa</a></li>
      <li><a href="https://en.wikipedia.org/wiki/Manga">Wikipedia: Manga</a></li>
      <li><a href="https://en.wikipedia.org/wiki/Webtoon">Wikipedia: Webtoon</a></li>
      <li><a href="https://tr.wikipedia.org/wiki/Manhua">Vikipedi: Manhua</a></li></ul>`;
}

function yazi_manhwa_nedir() {
  return html`
    <p>Manhwa, Kore çizgi romanı demektir. Kelime Korecede 만화 diye yazılır. Kore’de nereden gelirse gelsin her çizgi roman için kullanılır. Kore dışında ise Güney Kore’de üretilen çizgi romanların adı olmuştur.</p>
    <p>Bugün manhwa denince çoğu okurun aklına telefonda aşağı kaydırarak okunan renkli seriler gelir. Bu biçimin adı webtoon’dur. Kore’de üretilen dikey bir seri hem manhwa hem de webtoon’dur. <a href="/blog/webtoon-nedir">Webtoon nedir?</a></p>
    <h2>Manhwa nasıl okunur, nasıl telaffuz edilir?</h2>
    <p>Türkçede çoğu okur “manhva” der. Korece söyleyişte h sesi çok hafif duyulur, bu yüzden “manva”ya yakın da çıkabilir. İki söyleyiş de anlaşılır.</p>
    <p>Basılı manhwa soldan sağa okunur, yani Türkçe bir kitap gibi. Dijital manhwa’da ise sayfa yoktur. Paneller tek bir dikey şerit üzerinde dizilir ve sen yukarıdan aşağı kaydırırsın. Balonları da aynı sırayla, yukarıdan aşağı ve soldan sağa takip edersin.</p>
    <h2>Manhwa Kore’ye mi ait?</h2>
    <p>Evet. Manhwa, Güney Kore çizgi romanının adıdır. Japonya’nınkine manga, Çin’inkine manhua denir. Üçünün farkını <a href="/blog/manga-manhwa-manhua-farki">manga, manhwa ve manhua karşılaştırmasında</a> tek tabloda görebilirsin.</p>
    <h2>Manhwa neden telefonda dikey okunuyor?</h2>
    <p>Basılı manhwa’nın uzun bir geçmişi var. Bugünkü dikey biçim ise 2000’lerde Kore’nin internet portallarında doğdu. Daum 2003’te çizgi roman yayımlamaya başladı ve onu birkaç yıl içinde Naver izledi.</p>
    <p>Bilgisayar ekranında aşağı kaydırmak, sayfa çevirmekten daha doğal geliyordu. Akıllı telefonlar yaygınlaşınca bu biçim telefona da kusursuz uydu. Seriler haftalık bölümlerle yayımlandı ve okurlar her hafta yeni bölümü beklemeye alıştı.</p>
    <h2>Hangi manhwa’lar dizi ya da anime oldu?</h2>
    <p>Pek çok sevilen Kore dizisi ve animesi bir manhwa’dan uyarlandı. Birkaç örnek:</p>
    <ul><li><strong>Solo Leveling:</strong> En zayıf avcının tek başına güçlenmesini anlatan bu seri, 2024’te anime oldu. Türkçe basılı ciltlerini Komik Şeyler yayımlıyor.</li>
      <li><strong>Itaewon Class:</strong> Önce webtoon olarak yayımlandı, ardından Kore dizisine uyarlandı.</li></ul>
    <h2>Manhwa’da sık karşılaşacağın türler</h2>
    <div class="yazi-tablo"><table>
        <thead><tr><th scope="col">Tür</th><th scope="col">Kısaca</th></tr></thead>
        <tbody><tr><td>Regresyon</td><td>Karakter ölür ya da yenilir, sonra geçmişe ve kendi bedenine anılarıyla döner. <a href="/blog/regresyon-nedir">Regresyon nedir?</a></td></tr>
        <tr><td>Zaman döngüsü</td><td>Aynı gün ya da aynı dönem defalarca tekrarlanır. <a href="/blog/zaman-dongusu">Zaman döngüsü hikâyeleri</a></td></tr>
        <tr><td>Sistem</td><td>Karakter, bir oyundaki gibi seviye, görev ve durum pencereleri görür.</td></tr>
        <tr><td>Isekai</td><td>Karakter başka bir dünyaya düşer ya da orada yeniden doğar.</td></tr>
        <tr><td>Kötü kadın (villainess)</td><td>Karakter, okuduğu bir romandaki kötü kadının bedeninde uyanır ve kötü sonunu değiştirmeye çalışır.</td></tr>
        <tr><td>Murim</td><td>Dövüş sanatları tarikatlarının ve ustalarının dünyasında geçer.</td></tr></tbody>
      </table></div>
    <h2>Manhwa’yı nereden okuyabilirsin?</h2>
    <p>Yasal seçeneklerin bir kısmı Türkçe, bir kısmı İngilizce. Ücretsiz bölümleri, uygulamaları ve basılı ciltleri <a href="/blog/webtoon-nereden-okunur">webtoon nereden okunur</a> yazısında derledik. Korsan siteleri önermiyoruz. O sitelerde okuduğunda seriyi çizen kişi hiçbir şey kazanmıyor.</p>
    <h2>Türkçe yazılmış dikey bir seriyle başla</h2>
    <p>Vertales’teki seriler Kore’de değil Türkiye’de üretiliyor, yani teknik olarak manhwa değil. Ama okuma biçimleri manhwa ile aynı: telefonda, dikey ve haftalık. Her serinin ilk bölümü ücretsiz.</p>
    <ul><li><strong>Regresyon ve zaman döngüsü seviyorsan:</strong> <a href="/seri/kahraman-her-oldugunde/1">Kahraman Her Öldüğünde, 1. bölüm</a></li>
      <li><strong>Oyun sistemi ve zindan komedisi seviyorsan:</strong> <a href="/seri/son-boss-emekli-olmak-istiyor/1">Son Boss Emekli Olmak İstiyor, 1. bölüm</a></li>
      <li><strong>Kötü adam romantizmi seviyorsan:</strong> On yıl önce sahte bir kehanetle bir çocuğu kötü adam yapan kâhin, şimdi o kötü adam tarafından kaçırılıyor. <a href="/seri/kotu-adamin-kehaneti/1">Kötü Adamın Kehaneti, 1. bölüm</a></li></ul>
    <h2>Kaynaklar</h2>
    <ul><li><a href="https://tr.wikipedia.org/wiki/Manhwa">Vikipedi: Manhwa</a></li>
      <li><a href="https://en.wikipedia.org/wiki/Webtoon">Wikipedia: Webtoon</a></li>
      <li><a href="https://www.vam.ac.uk/articles/a-brief-history-of-webtoons-accessible-version">V&amp;A: Webtoon’un kısa tarihi</a></li>
      <li><a href="https://en.wikipedia.org/wiki/Solo_Leveling">Wikipedia: Solo Leveling</a></li>
      <li><a href="https://www.kitapyurdu.com/yayinevi/komik-seyler-yayincilik/1253.html">Kitapyurdu: Komik Şeyler</a></li>
      <li><a href="https://www.koreaherald.com/article/2301931">Korea Herald</a></li></ul>`;
}

function yazi_webtoon_nasil_yapilir() {
  return html`
    <p>Bir webtoon yedi adımda hazırlanır:</p>
    <ol><li>Fikrini tek cümleye indir.</li>
      <li>İlk bölümü planla.</li>
      <li>Senaryoyu ve kaba taslağı çıkar.</li>
      <li>Karakter sayfalarını hazırla.</li>
      <li>Dikey tuvalde çiz.</li>
      <li>Bölümü dilimle ve küçük resimleri hazırla.</li>
      <li>Yayımla.</li></ol>
    <p>Aşağıda her adımı, platformların istediği ölçülerle birlikte anlattık.</p>
    <h2>1. Fikrini tek cümleye indir</h2>
    <p>Hikâyeni tek cümlede anlatamıyorsan okura da anlatamazsın. Bu cümle karakteri, istediği şeyi ve önündeki engeli içermeli. Örneğin <em>Son Boss Emekli Olmak İstiyor</em>’un cümlesi şu: “612 yıldır kimse onu yenemedi. Sorun da bu: Son Boss görevden ancak yenilerek ayrılabiliyor.”</p>
    <p>Bu cümle kapak yazısı, seri açıklaması ve sosyal medya tanıtımı için de işine yarar.</p>
    <h2>2. İlk bölümü planla</h2>
    <p>Okur seriye devam edip etmeyeceğine çoğu zaman ilk bölümde karar verir. Bu yüzden ilk bölüm üç işi birden yapmalı:</p>
    <ul><li>Ana karakteri ve onun asıl derdini göstermeli.</li>
      <li>Dünyanın en önemli kuralını anlatmalı.</li>
      <li>Okuru bir soruyla bırakmalı. Son panel, “sonra ne olacak?” diye merak ettirmeli.</li></ul>
    <p>Bölümü baştan sona yazmadan önce sahneleri kısa maddeler halinde sırala. Hangi sahnenin nerede biteceğini bilmek, çizime geçince çok zaman kazandırır.</p>
    <h2>3. Senaryo ve kaba taslak</h2>
    <p>Senaryoda her panel için kısa bir satır yaz: Kim var, ne yapıyor, ne söylüyor? Sonra bunları kaba çizgilerle bir dikey şeride diz. Bu taslakta güzel çizime gerek yok. Amaç panellerin sırasını, büyüklüğünü ve balonların yerini görmek.</p>
    <p>Dikey biçimde balonlar yukarıdan aşağı okunur. Aynı yükseklikteki iki balondan soldaki önce okunur. Bir karakterin cevabı her zaman sorunun altında durmalı.</p>
    <h2>4. Karakter sayfaları</h2>
    <p>Haftalık bir seride aynı karakteri yüzlerce kez çizeceksin. Bu yüzden her ana karakter için önden, yandan ve arkadan görünüşü, kıyafeti ve ayırt edici işaretleri gösteren bir sayfa hazırla. Her karaktere bir renk ailesi vermek, okurun onları tek bakışta tanımasını kolaylaştırır. Örneğin <em>Kahraman Her Öldüğünde</em>’de kahraman Aurel altın, kâtip Maren gri ve kum rengiyle çiziliyor.</p>
    <h2>5. Dikey tuvalde çiz: hangi boyut?</h2>
    <p>WEBTOON, yüklenen her görselin 800×1280 pikselin içine sığmasını öneriyor ve yalnızca JPG ile PNG kabul ediyor. Yayın öncesi kontrol listesine göre bir görsel en fazla 2 MB olabiliyor. Bir yüklemede de en fazla 20 MB ve 100 görsel gönderebiliyorsun.</p>
    <p>Birçok çizer daha yüksek çözünürlükte çizip yayın için 800 piksel genişliğe küçültür. Böylece ileride basılı ya da daha büyük bir sürüm gerekirse elinde net bir dosya kalır.</p>
    <p>Dikey çizerken ritim, panel arasındaki boşlukla kurulur:</p>
    <ul><li><strong>Uzun boşluk:</strong> Bir duraklama, sessizlik ya da zamanın geçtiğini anlatır.</li>
      <li><strong>Peş peşe kısa paneller:</strong> Aksiyonu ve hızlı konuşmayı anlatır.</li>
      <li><strong>Ekran boyu tek panel:</strong> Büyük bir manzara ya da bir dönüm noktası için saklanır.</li></ul>
    <p>Okur telefonda aynı anda yaklaşık bir ekran görür. Bir sürprizi, okurun bir sonraki kaydırmada göreceği yere koy.</p>
    <h2>6. Dilimleme ve küçük resimler</h2>
    <p>Bitmiş uzun şeridi 800×1280 boyutundaki parçalara böl. Örneğin Vertales’te yayımlanan ilk bölümler 38 ile 47 dilim arasında tutuyor.</p>
    <p>Küçük resimler de ayrı ölçülerde istenir. WEBTOON bölüm küçük resmi için 160×151 piksel ve 500 KB altı bir dosya istiyor. CANVAS seri küçük resimleri için ise 1080×1080 piksel kare ve 1080×1920 piksel dikey ölçüler veriliyor.</p>
    <h2>7. Yayımla</h2>
    <p>Webtoon’unu yayımlayabileceğin birkaç yer var:</p>
    <ul><li><strong>WEBTOON CANVAS:</strong> Herkes kendi serisini yükleyebilir. Türkçe yayımlayan çizerler de var, ama site ve uygulamada Türkçe dil seçeneği yok.</li>
      <li><strong>Toonoku:</strong> Türkçe bir platform. Çizerler “Serini Yayınla” bölümünden kendi serilerini açabiliyor.</li>
      <li><strong>Vertales:</strong> Türkçe dikey seriler yayımlıyor. Kendi webtoonunu <a href="/sayfa/yaraticilar">Vertales Creator</a> üzerinden yükleyip yayın için başvurabilirsin.</li></ul>
    <p>Haftalık yayına başlamadan önce birkaç bölümlük stok biriktir. Hastalık, sınav ya da yoğun bir hafta yayın takvimini bozmaz. Okurlar düzenli gelen seriye daha kolay bağlanır.</p>
    <h2>Webtoon hangi programla çizilir?</h2>
    <p>Hangi programla çizdiğinden çok, dikey bir tuvalde rahat çalışabilmen önemli. Sık kullanılan seçenekler:</p>
    <ul><li><strong>Clip Studio Paint:</strong> Uzun dikey tuval ve webtoon önizlemesi sunuyor.</li>
      <li><strong>Krita:</strong> Ücretsiz ve açık kaynaklı.</li>
      <li><strong>MediBang Paint:</strong> Ücretsiz, bilgisayarda ve telefonda çalışıyor.</li>
      <li><strong>Procreate:</strong> iPad için ücretli bir çizim uygulaması.</li></ul>
    <h2>Çizemiyorsam webtoon yazarı olabilir miyim?</h2>
    <p>Evet. Birçok webtoon bir senarist ile bir çizerin ortak işidir. Senarist hikâyeyi, bölüm planını ve panel panel senaryoyu yazar. Çizer bunu görsele döker. Senarist olarak başlamak istiyorsan ilk bölümün senaryosunu ve birkaç bölümlük bir planı hazırla. Bir çizere hikâyeni anlatırken bunlar en güçlü portfolyon olur.</p>
    <p>Okur gözüyle biçimi tanımak için <a href="/blog/webtoon-nedir">webtoon rehberine</a> göz at ya da dikey anlatımın nasıl çalıştığını görmek için bir ilk bölüm oku: <a href="/seri/son-boss-emekli-olmak-istiyor/1">Son Boss Emekli Olmak İstiyor, 1. bölüm</a></p>
    <h2>Kaynaklar</h2>
    <ul><li><a href="https://webtoons-static.pstatic.net/creator101/en/pdf/Creators-Resource-Handbook-Updated.pdf">WEBTOON yaratıcı el kitabı</a></li>
      <li><a href="https://webtoons-static.pstatic.net/creator101/en/pdf/Before-you-publish-Checklist-Updated.pdf">WEBTOON kontrol listesi</a></li>
      <li><a href="https://webtooncanvas.zendesk.com/hc/en-us/articles/32913712749588">WEBTOON CANVAS yardım sayfası</a></li>
      <li><a href="https://toonoku.com/hakkimizda">Toonoku</a></li>
      <li><a href="https://www.clipstudio.net/how-to-draw/archives/157055">Clip Studio: Dikey webtoon ipuçları</a></li></ul>`;
}

function yazi_kotu_kadin_manhwa() {
  return html`
    <p>Villainess, yani kötü kadın hikâyelerinde kahraman okuduğu bir romanın ya da oynadığı bir oyunun içinde uyanır. Uyandığı beden, hikâyenin kötü kadınına aittir. Kahraman romanın sonunu bildiği için kendi kaderini de bilir: Kötü kadın sonunda sürgün edilecek, idam edilecek ya da öldürülecektir. Hikâyenin geri kalanı, bilinen bu sondan kaçma çabasıdır.</p>
    <p>Kore’de bu hikâyeler genellikle <em>rofan</em> yani romantik fantastik türünün içinde anlatılır. Dükler, veliahtlar, balolar ve saray entrikaları türün olağan dekorudur.</p>
    <h2>Tür nereden çıktı?</h2>
    <p>Tür Japonya’da, internet romanlarında doğdu. Japoncada bu karakterin adı <em>akuyaku reijō</em>: “kötü rol oynayan soylu genç hanım”. İlk örnekler, bir kızın okuduğu bir şōjo mangasının kötü kadını olarak yeniden doğmasını anlatıyordu. Sonradan otome oyunlarının, yani kızlara yönelik romantik seçimli oyunların mekanikleri eklendi: ölüm bayrakları, dallanan yollar ve birden fazla aşk adayı.</p>
    <p>Kore’nin web romanı ve webtoon platformlarında bu kurgu kısa sürede romantik fantastiğin en sevilen başlangıçlarından biri oldu.</p>
    <h2>Türün kuralları</h2>
    <ol><li><strong>Uyanış:</strong> Kahraman kendi dünyasında bir kazayla ya da uykusunda ölür. Hikâyenin başlamasından birkaç yıl önce kötü kadının bedeninde gözlerini açar.</li>
      <li><strong>Ölüm bayrakları:</strong> Kötü kadını kötü sona götüren olaylar bellidir. Kahraman bunları tek tek atlatmaya çalışır.</li>
      <li><strong>Nişan bozma:</strong> Orijinal hikâyede kötü kadının veliahtla nişanı, asıl kahramana kötü davrandığı için bozulur. Birçok villainess hikâyesi bu sahneyle ya da ondan kaçma çabasıyla başlar.</li>
      <li><strong>Asıl kahraman:</strong> Romanın orijinal kahramanı ya gerçekten iyi kalplidir ya da göründüğü gibi değildir. İyi seriler onu karton bir rakibe çevirmez.</li>
      <li><strong>Değişen aşklar:</strong> Kahraman kötü kadın gibi davranmayı bırakınca romanın erkek başrolleri ona ilgi duymaya başlar.</li>
      <li><strong>Kötü adam romansı:</strong> Bazı seriler kötü kadını romanın asıl kötü adamıyla buluşturur. İki “kötü” karakter, herkesin onlardan beklediği sona birlikte karşı çıkar.</li></ol>
    <p>Kahramanın başka bir romanın içinde uyanması, Korecede <em>bingui</em> (빙의) diye bilinen beden değiştirme kurgusudur. Bunun regresyon ve reenkarnasyondan farkını <a href="/blog/regresyon-nedir">regresyon rehberinde</a> anlattık.</p>
    <h2>Türün bilinen örnekleri</h2>
    <div class="yazi-tablo"><table>
        <thead><tr><th scope="col">Eser</th><th scope="col">Köken</th><th scope="col">Kurulum</th></tr></thead>
        <tbody><tr><td>My Next Life as a Villainess: All Routes Lead to Doom!</td><td>Japon hafif romanı, 2020’de animesi yayımlandı</td><td>Bir kız, oynadığı otome oyununun kötü kadını olarak uyanır ve oyunun bütün kötü sonlarından kaçmaya çalışır.</td></tr>
        <tr><td>Villains Are Destined to Die</td><td>Kore web romanı, webtoon’unu SUOL çizdi</td><td>Bir üniversite öğrencisi, oynadığı otome oyununun en zor modunda dükün evlatlık kızı olarak uyanır. Her yanlış cevap ölüm demektir.</td></tr>
        <tr><td>Why Raeliana Ended Up at the Duke’s Mansion</td><td>Kore web romanı ve webtoon’u, 2023’te animesi yayımlandı</td><td>Kahraman, okuduğu romanda öldürülmesi gereken bir karakter olarak uyanır ve hayatta kalmak için bir dükle sahte nişan anlaşması yapar.</td></tr>
        <tr><td>7th Time Loop</td><td>Japon hafif romanı, 2024’te animesi yayımlandı</td><td>Kötü kadın ve zaman döngüsü bir arada: Kahraman yedinci hayatında, önceki hayatında onu öldüren veliahtla evlenmeyi kabul eder.</td></tr></tbody>
      </table></div>
    <p><em>Villains Are Destined to Die</em>’ın Korece webtoon’u ana hikâyesini 214. bölümle tamamladı. İngilizce ciltlerini Yen Press basıyor ve seri için bir anime de duyuruldu. <em>Raeliana</em> ise aslında bir kötü kadın değil. Ama aynı kurguyu bir yan karakter üzerinden kurduğu için türün okurları onu da sever.</p>
    <p>Aynı günü tekrar yaşayan karakterleri seviyorsan <a href="/blog/zaman-dongusu">zaman döngüsü rehberimize</a> de göz at.</p>
    <h2>Kötü kadın değil, kötü adam: Kötü Adamın Kehaneti</h2>
    <p>Villainess hikâyelerinin temel sorusu şu: Sonu yazılmış bir hikâyeyi değiştirebilir misin? <em>Kötü Adamın Kehaneti</em> bu soruyu öbür taraftan soruyor.</p>
    <p>Seren, Şafak Tapınağı’nın kâhini. Ama hiçbir şey görmüyor. Kehanetleri başrahip yazıyor, Seren de onları ezberleyip törende gözü bağlı okuyor. On yıl önce okuduğu tek bir kehanet, Karanis ailesinin küçük varisini kötü adam yaptı. Bugün o çocuk Gece Dükü Corvin. Seren’i kaçırıyor ve ondan yeni bir kehanet istiyor: “Beni tek bir cümleyle kötü adam yaptın. Şimdi bana yeni bir cümle borçlusun.”</p>
    <figure><a href="/seri/kotu-adamin-kehaneti/1"><img src="/medya/s/6/b/8/015-331a6f2418.jpg" width="800" height="1280" loading="lazy" alt="Tapınak meydanında tören kıyafetiyle gözü bağlı duran Kâhin Seren ve arkasında gölgelerin arasından beliren, omzunda kuzgun olan Gece Dükü Corvin; altta gözündeki bağı çıkmış, şaşkınlıkla bakan Seren"></a>
      <figcaption>Kötü Adamın Kehaneti · 1. bölüm</figcaption></figure>
    <p>Seri karanlık bir romantik fantastik. Kötü adamı bir kehanet yarattıysa, gerçek bir kehanet onu kurtarabilir mi?</p>
    <a class="btn btn-ana" href="/seri/kotu-adamin-kehaneti/1">${ik("oku")}Kötü Adamın Kehaneti’ni 1. bölümden ücretsiz oku</a>
    <h2>Bir villainess hikâyesinde neye bakmalı?</h2>
    <ul><li><strong>Bilgi bedava mı?</strong> Kahramanın geleceği bilmesi işini her seferinde kolaylaştırıyorsa gerilim çabuk düşer. İyi seriler bu bilgiyi giderek eskitir.</li>
      <li><strong>Orijinal kahraman bir karakter mi?</strong> Asıl kahraman yalnızca kötü kadına engel olmak için varsa hikâye tek boyutlu kalır.</li>
      <li><strong>Son gerçekten değişiyor mu?</strong> Kahramanın her seçimi bilinen sonu biraz daha değiştirmeli. Aksi halde okur da kahraman gibi sonu ezbere bilir.</li></ul>
    <p>Türde sık geçen ML, ikinci erkek başrol ve rofan gibi kelimelerin anlamlarını <a href="/blog/manhwa-terimleri">manhwa terimleri sözlüğünde</a> bulabilirsin.</p>
    <h2>Kaynaklar</h2>
    <ul><li><a href="https://www.animenewsnetwork.com/feature/2020-06-12/welcome-to-the-isekai-otome-game-villainesses/.159287">Anime News Network: Otome oyunu kötü kadınları</a></li>
      <li><a href="https://www.animenewsnetwork.com/news/2026-08-09/villains-are-destined-to-die-webtoon-gets-tv-anime/.240411">Anime News Network: Villains Are Destined to Die animesi</a></li>
      <li><a href="https://en.wikipedia.org/wiki/Why_Raeliana_Ended_Up_at_the_Duke%27s_Mansion">Wikipedia: Why Raeliana Ended Up at the Duke’s Mansion</a></li></ul>`;
}

function yazi_isekai_nedir() {
  return html`
    <p>Isekai (異世界), Japoncada “başka dünya” demek. Bir karakterin kendi dünyasından koparılıp başka, çoğu zaman fantastik bir dünyaya düştüğü hikâyelere bu ad verilir. Karakter oraya ışınlanabilir, çağrılabilir ya da ölüp yeniden doğabilir.</p>
    <p>Batı edebiyatında bu tür hikâyelere <em>portal fantazi</em> denir. <em>Alis Harikalar Diyarında</em>, <em>Oz Büyücüsü</em> ve <em>Narnia Günlükleri</em> bu geleneğin bilinen örnekleri. Isekai, portal fantazinin Japon anime, manga ve hafif romanlarında gelişmiş bir koludur. Kelime o kadar yaygınlaştı ki 2024’te Oxford İngilizce Sözlüğü’ne girdi.</p>
    <h2>Isekai türleri</h2>
    <div class="yazi-tablo"><table>
        <thead><tr><th scope="col">Tür</th><th scope="col">Adı</th><th scope="col">Ne olur?</th></tr></thead>
        <tbody><tr><td>Geçiş</td><td>Isekai ten’i (異世界転移)</td><td>Karakter kendi bedeniyle başka dünyaya geçer.</td></tr>
        <tr><td>Yeniden doğuş</td><td>Isekai tensei (異世界転生)</td><td>Karakter ölür ve başka dünyada yeniden doğar.</td></tr>
        <tr><td>Çağrılma</td><td>Shōkan (召喚)</td><td>Bir tanrı, kral ya da büyücü karakteri o dünyaya çağırır.</td></tr>
        <tr><td>Ters isekai</td><td>Reverse isekai</td><td>Fantastik bir dünyadan biri bizim dünyamıza düşer.</td></tr></tbody>
      </table></div>
    <p>Kore’de bir dal daha çok yaygın: Karakterin okuduğu romandaki birinin bedeninde uyanması. Korecede buna <em>bingui</em> (빙의) denir. Romandaki kötü kadının bedeninde uyanan kahramanlar bu dalın en sevilen örnekleri. <a href="/blog/kotu-kadin-manhwa">Villainess manhwa nedir?</a></p>
    <p>Isekai geçmişe dönüş hikâyeleriyle de karıştırılır. Regresyonda karakter başka bir dünyaya değil, kendi geçmişine döner. İkisinin farkını <a href="/blog/regresyon-nedir">regresyon rehberinde</a> anlattık.</p>
    <h2>Türün kalıpları</h2>
    <ul><li><strong>Kamyon kazası:</strong> Japonya’daki birçok isekai’de kahraman bir kamyon kazasında ölüp başka dünyada uyanır. Okurlar bu kalıba şaka yollu <em>Truck-kun</em> der.</li>
      <li><strong>Hile güç:</strong> Yeni dünyada kahramana olağanüstü bir yetenek verilir. Hikâye çoğu zaman bu gücün ne kadar abartılı olduğuyla eğlenir.</li>
      <li><strong>Oyun sistemi:</strong> Seviyeler, beceriler ve gözün önünde beliren durum pencereleri dünyanın kuralıdır.</li>
      <li><strong>Modern bilgi:</strong> Kahraman bizim dünyamızdan getirdiği bilgiyle, yani tarımla, tıpla ya da yemek tarifleriyle öne geçer.</li>
      <li><strong>Yavaş yaşam:</strong> Kahraman savaşmak yerine çiftlik, dükkân ya da lokanta açıp sakin bir hayat kurar.</li></ul>
    <h2>Bilinen isekai animeleri</h2>
    <ul><li><strong>Re:Zero (2016):</strong> Başka dünyaya düşen bir genç, her öldüğünde zamanın belli bir noktasına geri döner. Isekai ile <a href="/blog/zaman-dongusu">zaman döngüsünü</a> birleştiren en bilinen örnek.</li>
      <li><strong>KonoSuba (2016):</strong> Ölen bir genç, yeni dünyaya yanında götüreceği şey olarak onu karşılayan tanrıçayı seçer. Türü tiye alan bir komedi.</li>
      <li><strong>That Time I Got Reincarnated as a Slime (2018):</strong> Bir şirket çalışanı ölür ve başka dünyada bir balçık yaratık olarak yeniden doğar.</li>
      <li><strong>Mushoku Tensei (2021):</strong> Yeniden doğuş dalını yaygınlaştıran eser sayılan romanın uyarlaması. Kahraman yeni dünyada bebek olarak doğar ve hayatını baştan kurar.</li>
      <li><strong>The Devil Is a Part-Timer! (2013):</strong> Ters isekai’nin bilinen örneği. Fantastik dünyanın şeytan lordu Tokyo’ya düşer ve bir hamburgercide çalışmaya başlar.</li></ul>
    <h2>Manhwa’da isekai</h2>
    <p>Kore webtoon’larında isekai çoğu zaman bir romanın ya da oyunun içine girme biçiminde anlatılır. En bilinen örneklerden <em>Omniscient Reader’s Viewpoint</em>’te Kim Dokja, yıllardır okuduğu bir romanın tek okurudur. Bir gün romanın dünyası gerçeğe dönüşür ve sonunu bilen tek kişi odur. Webtoon’u WEBTOON’da <em>Omniscient Reader</em> adıyla yayımlanıyor. 2025’te de <em>Omniscient Reader: The Prophecy</em> adıyla sinemaya uyarlandı.</p>
    <h2>Isekai sevenlere: Son Boss Emekli Olmak İstiyor</h2>
    <p><em>Son Boss Emekli Olmak İstiyor</em>’da kimse başka dünyaya düşmüyor. Ama isekai okurlarının sevdiği şeylerin çoğu burada: seviyeler, ekranda beliren sistem pencereleri, yüz katlı bir zindan ve bir final boss. Üstelik hikâyeyi final boss’un gözünden izliyoruz.</p>
    <p>Zarkhul 612 yıldır Son Zindan’ın 100. katında. Görevden ancak yenilerek ayrılabiliyor, ama seviye 999 olduğu için kimse onu yenemiyor. Bir gün zindanın dibine seviye 1 bir hamal düşüyor: Ela. Tek silahı bir dökme demir tava.</p>
    <figure><a href="/seri/son-boss-emekli-olmak-istiyor/1"><img src="/medya/s/1/b/1/031-8eb98ff103.jpg" width="800" height="1280" loading="lazy" alt="Seviye 1 hamal Ela, Son Boss Zarkhul’a dökme demir tavayla vuruyor; Zarkhul’un gözlüğü havaya uçuyor ve “TANGGG!!” yazısı patlıyor"></a>
      <figcaption>Son Boss Emekli Olmak İstiyor · 1. bölüm</figcaption></figure>
    <p>Bu vuruş, 612 yılda Son Boss’a verilen ilk hasar oluyor: 1 puan.</p>
    <a class="btn btn-ana" href="/seri/son-boss-emekli-olmak-istiyor/1">${ik("oku")}Son Boss Emekli Olmak İstiyor’u 1. bölümden ücretsiz oku</a>
    <p>Hunter, gate ve SSS rank gibi terimlerin anlamlarını <a href="/blog/manhwa-terimleri">manhwa terimleri sözlüğünde</a> bulabilirsin.</p>
    <h2>Kaynaklar</h2>
    <ul><li><a href="https://www.merriam-webster.com/slang/isekai">Merriam-Webster: isekai</a></li>
      <li><a href="https://en.wikipedia.org/wiki/Isekai">Wikipedia: Isekai</a></li>
      <li><a href="https://en.wikipedia.org/wiki/Omniscient_Reader%27s_Viewpoint">Wikipedia: Omniscient Reader’s Viewpoint</a></li></ul>`;
}

function yazi_ofis_romantizmi_webtoon() {
  return html`
    <p>Ofis romantizmi, aşkın iş yerinde başladığı hikâyelerdir. Kore’de bu hikâyelerin çoğu önce web romanı olarak yazılır, sonra webtoon’a dönüşür, en sevilenleri de diziye uyarlanır. Aşağıdaki üç seri bu yolu baştan sona yürüdü.</p>
    <h2>Türün sevilen kalıpları</h2>
    <ul><li><strong>Patron ve çalışan:</strong> Soğuk, mükemmeliyetçi bir yönetici ve onun karşısında geri adım atmayan bir çalışan. Yönetici çoğu zaman bir <em>chaebol</em>, yani büyük bir aile holdinginin varisidir.</li>
      <li><strong>Sahte ilişki:</strong> İki karakter bir sorunu çözmek için sevgili rolü yapar. Rol, bir noktada gerçeğe dönüşür.</li>
      <li><strong>Gizli kimlik:</strong> Biri, iş yerinde kim olduğunu saklar. Hikâyenin gerilimi, gerçeğin ne zaman ortaya çıkacağıdır.</li>
      <li><strong>İstifa mektubu:</strong> Hikâye çoğu zaman birinin işi bırakmak istemesiyle başlar.</li></ul>
    <p>Chaebol, sunbae ve -nim gibi sık geçen kelimelerin anlamlarını <a href="/blog/manhwa-terimleri">manhwa terimleri sözlüğünde</a> bulabilirsin.</p>
    <h2>Diziye uyarlanan ofis romantizmi webtoonları</h2>
    <div class="yazi-tablo"><table>
        <thead><tr><th scope="col">Seri</th><th scope="col">Webtoon</th><th scope="col">Dizi</th></tr></thead>
        <tbody><tr><td>What’s Wrong with Secretary Kim</td><td>KakaoPage</td><td>tvN, 2018</td></tr>
        <tr><td>A Business Proposal</td><td>KakaoPage</td><td>SBS, 2022</td></tr>
        <tr><td>Marry My Husband</td><td>Naver Webtoon</td><td>tvN, 2024</td></tr></tbody>
      </table></div>
    <h3>What’s Wrong with Secretary Kim</h3>
    <p>Kim Mi-so dokuz yıldır kusursuz bir sekreter. Bir gün istifa edeceğini söyler. Kendine hayran patronu Lee Young-joon, onu bırakmamak için elinden geleni yapar. Seri Jung Kyung-yoon’un romanından webtoon’a, oradan da 2018’de Park Seo-joon ile Park Min-young’un oynadığı diziye uyarlandı.</p>
    <h3>A Business Proposal</h3>
    <p>Shin Ha-ri, zengin arkadaşının yerine görücüye çıkar. Amacı adamı ilk buluşmada kaçırmaktır. Karşısına oturan kişi ise çalıştığı şirketin genç CEO’su Kang Tae-mu çıkar. HaeHwa’nın web romanını Narak webtoon’a çevirdi. 12 bölümlük dizi 2022’de SBS’te yayımlandı ve bazı ülkelerde Netflix’te izlenebiliyor.</p>
    <h3>Marry My Husband</h3>
    <p>Kang Ji-won ağır hastadır. Kocasının en yakın arkadaşıyla ilişkisi olduğunu öğrendiği gün kocasının elinde ölür ve on yıl öncesine uyanır. İkinci hayatında hem intikamını planlar hem de iş yerindeki yöneticisi Yoo Ji-hyuk ile yeni bir hayat kurar. Seri ofis romantizmini <a href="/blog/regresyon-nedir">regresyon</a> ile birleştiriyor. Sungsojak’ın web romanı Naver Webtoon’da çizgi romana dönüştü. Park Min-young ile Na In-woo’nun oynadığı dizi 2024’te Prime Video’da Kore ve Çin dışındaki çoğu ülkede yayımlandı.</p>
    <p>Romantizm aramıyor ama iş hayatını gerçekçi anlatan bir hikâye istiyorsan, ofis hayatının klasiği sayılan <em>Misaeng</em>’e de bakabilirsin. Webtoon’u 2014’te tvN’de diziye uyarlandı.</p>
    <h2>Cehennemde bir iş yeri: Cehennemin İnsan Kaynakları Müdürü</h2>
    <p>Selin Yalçın İstanbul’da bir İK uzmanı. Hayatı boyunca 3.417 adaya “Sizi arayacağız” dedi ve hiçbirini aramadı. Fazla mesaiden ölünce cezası belli oluyor: Hiç çalmayacak bir telefonun başında sonsuza dek beklemek.</p>
    <p>Ama cehennem toplu istifayla çöküyor. Bu ay 66.666 şeytan işi bıraktı. Cehennemin genel müdürü Azer, Selin’e bir iş teklif ediyor: Bir yıl içinde istifaları durdurursa sicili silinecek.</p>
    <figure><a href="/seri/cehennemin-insan-kaynaklari-muduru/1"><img src="/medya/s/3/b/5/035-3558611e58.jpg" width="800" height="1280" loading="lazy" alt="Alevler içindeki şehre bakan pencerenin önünde masasında ellerini kenetlemiş boynuzlu Azer “Cehennemin İnsan Kaynakları Müdürü ol.” diyor, altta Selin şaşkınlıkla “Ben mi?!” diye bağırıyor"></a>
      <figcaption>Cehennemin İnsan Kaynakları Müdürü · 1. bölüm</figcaption></figure>
    <p>Seri öncelikle bir iş yeri komedisi: İşkence yerine iş yükü, zincir yerine evrak var. Romantizm ikinci planda. Patron ve çalışan kalıbını sevdiysen bir de cehennemdeki halini dene.</p>
    <a class="btn btn-ana" href="/seri/cehennemin-insan-kaynaklari-muduru/1">${ik("oku")}Cehennemin İnsan Kaynakları Müdürü’nü 1. bölümden ücretsiz oku</a>
    <h2>İyi bir ofis romantizmini ne belirler?</h2>
    <ul><li><strong>Sınırlar ciddiye alınıyor mu?</strong> Patron ve çalışan arasında güç farkı var. İyi seriler bunu görmezden gelmez, çalışanın “hayır” deme hakkını korur.</li>
      <li><strong>İş gerçekten var mı?</strong> Ofis yalnızca bir dekorsa hikâye çabuk tükenir. En sevilen seriler toplantıyı, terfiyi ve iş arkadaşlarını da hikâyenin parçası yapar.</li>
      <li><strong>Yan karakterler yaşıyor mu?</strong> Dedikoducu iş arkadaşları ve kıskanç rakipler türün tuzu biberidir.</li></ul>
    <p>Webtoon’a yeni başlıyorsan önce <a href="/blog/webtoon-nasil-okunur">webtoon nasıl okunur rehberine</a> göz atabilirsin.</p>
    <h2>Kaynaklar</h2>
    <ul><li><a href="https://en.wikipedia.org/wiki/What%27s_Wrong_with_Secretary_Kim">Wikipedia: What’s Wrong with Secretary Kim</a></li>
      <li><a href="https://en.wikipedia.org/wiki/Business_Proposal">Wikipedia: Business Proposal</a></li>
      <li><a href="https://mb.com.ph/2023/12/10/revenge-korean-drama-marry-my-husband-to-stream-exclusively-on-prime-video">Manila Bulletin: Marry My Husband Prime Video’da</a></li></ul>`;
}

function yazi_webtoon_nasil_okunur() {
  return html`
    <p>Webtoon yukarıdan aşağı okunur. Bölümü açarsın ve ekranı kaydırarak aşağı inersin. Sayfa çevirmek yok; bir bölüm baştan sona tek ve uzun bir şerittir. Paneller arasındaki boşluklar da hikâyenin parçasıdır. Uzun bir boşluk sessizliği ya da geçen zamanı anlatır.</p>
    <p>Manga sağdan sola, Batı çizgi romanları soldan sağa okunur. Webtoon’da tek bir yön var: aşağı. Bu yüzden ilk kez okuyan biri bile birkaç kaydırmada alışır. Biçimin kendisini merak ediyorsan önce <a href="/blog/webtoon-nedir">webtoon nedir rehberine</a> göz at.</p>
    <h2>Balonlar hangi sırayla okunur?</h2>
    <ul><li>Yukarıdaki balon, aşağıdakinden önce okunur.</li>
      <li>Aynı yükseklikte iki balon varsa önce soldakini oku.</li>
      <li>Kuyruklu, düz çizgili balon konuşmadır. Bulut biçimli balon, karakterin içinden geçirdiği düşüncedir.</li>
      <li>Köşeli kutular anlatıcının sesidir. Karakterin iç sesi de çoğu zaman bu kutularla verilir.</li>
      <li>Balonun dışında, büyük ve renkli harflerle yazılan sözcükler ses efektidir: “GÜM!”, “ÇAT!”</li></ul>
    <p>Bir karakterin cevabı her zaman sorunun altında durur. Bir balonu kaçırdığını hissedersen bir ekran yukarı çıkman yeter.</p>
    <h2>Telefonda daha rahat okumak için</h2>
    <ul><li><strong>Telefonu dik tut.</strong> Webtoon dikey ekran için çizilir. Yan çevirince paneller küçülür ve bir ekrana daha az sahne sığar. Otomatik döndürmeyi kapatmak işini kolaylaştırır.</li>
      <li><strong>Kaydırırken acele etme.</strong> Çizerler sürprizi çoğu zaman bir sonraki ekrana saklar. Bir ekranı bitirmeden sonrakine atlarsan şakanın zamanlaması kaçar.</li>
      <li><strong>Mobil veriyi hesaba kat.</strong> Bir bölüm onlarca görselden oluşur. Kotan azsa bölümleri Wi-Fi’deyken aç.</li>
      <li><strong>Ekran parlaklığını ayarla.</strong> Gece sahneleri koyu renklerle çizilir. Ekran çok karanlıksa ayrıntılar kaybolur.</li></ul>
    <h2>Webtoon bilgisayarda okunur mu?</h2>
    <p>Okunur. Tarayıcıda açtığında bölüm, ekranın ortasında dar ve uzun bir şerit olarak görünür. Fare tekerleğiyle ya da klavyedeki boşluk tuşuyla aşağı inebilirsin. Boşluk tuşu sayfayı yaklaşık bir ekran kaydırır, bu da telefondaki kaydırma ritmine en yakın yoldur.</p>
    <p>Yine de webtoon’lar telefon için çizilir. Panellerin büyüklüğü ve aralarındaki boşluklar, bir telefon ekranına göre hesaplanır. Bir seriyi ilk kez okuyorsan telefonda başlamanı öneririz.</p>
    <h2>Webtoon ücretsiz mi?</h2>
    <p>Platformların çoğu ilk bölümleri ücretsiz açar. Sonraki bölümler için jeton, reklam izleme ya da bekleme süresi isteyenler var. Hangi platformun nasıl çalıştığını <a href="/blog/webtoon-nereden-okunur">webtoon nereden okunur rehberinde</a> karşılaştırdık.</p>
    <p>Resmî olmayan çeviri sitelerinde okunan bölümlerden çizere gelir gitmez. Sevdiğin bir seriyi yasal yoldan okumak, o serinin devam etmesine doğrudan katkıdır.</p>
    <h2>Türkçe webtoon nasıl okunur?</h2>
    <p>WEBTOON’un sitesinde ve uygulamasında Türkçe dil seçeneği yok. Türkçe okumak istiyorsan Türkçe yayın yapan platformlara bakmalısın. Tarayıcıda Vertales ve Toonoku’yu, uygulama olarak LOKMA’yı deneyebilirsin. WEBTOON’un CANVAS bölümünde Türkçe yayımlayan bağımsız çizerler de var.</p>
    <h2>Vertales’te okurken işine yarayacaklar</h2>
    <ul><li><strong>Abone ol:</strong> Seri sayfasındaki “Abone ol” düğmesine bastığında seri kitaplığına eklenir.</li>
      <li><strong>Kitaplık:</strong> Okuduğun bölümler kitaplığında görünür. Misafir olarak okursan geçmişin yalnızca o tarayıcıda saklanır. Ücretsiz hesap açarsan başka cihazda da kaldığın yerden devam edersin.</li>
      <li><strong>Sıradaki bölüm:</strong> Bölümün sonundaki düğme seni doğrudan bir sonraki bölüme götürür.</li>
      <li><strong>Yayın takvimi:</strong> Her serinin hangi gün güncellendiği takvimde yazar. Örneğin <em>Kahraman Her Öldüğünde</em> her çarşamba yeni bölüm alıyor.</li>
      <li><strong>Uygulama gibi kullan:</strong> Menüdeki “Uygulamayı yükle” seçeneğiyle Vertales’i telefonunun ana ekranına ekleyebilirsin.</li>
      <li><strong>Yorumlar:</strong> Giriş yaptıktan sonra her bölümün altına yorum yazabilirsin.</li></ul>
    <p>Dikey okumayı denemenin en kolay yolu kısa bir ilk bölüm. Emekli olmak isteyen bir zindan patronuyla başlayabilirsin:</p>
    <a class="btn btn-ana" href="/seri/son-boss-emekli-olmak-istiyor/1">${ik("oku")}Son Boss Emekli Olmak İstiyor’u 1. bölümden ücretsiz oku</a>`;
}

function yazi_manhwa_terimleri() {
  return html`
    <p>Kore çizgi romanlarının çevirilerinde bazı sözcükler çevrilmeden bırakılır. Bunların bir kısmı Korecedeki hitap biçimleridir. Bir kısmı da türün kendi sözlüğüdür: hunter, gate, regresör gibi. Bu sözlükte en sık karşılaşacağın terimleri gruplara ayırdık.</p>
    <h2>Aile ve yakınlık hitapları: oppa, hyung, noona, unnie</h2>
    <p>Korecede kime nasıl seslendiğin, senin ve karşındakinin cinsiyetine ve yaşına göre değişir. Bu hitaplar kan bağı olmasa da yakın kişiler arasında kullanılır.</p>
    <div class="yazi-tablo"><table>
        <thead><tr><th scope="col">Terim</th><th scope="col">Kim söyler?</th><th scope="col">Kime söyler?</th></tr></thead>
        <tbody><tr><td>Oppa (오빠)</td><td>Kadın</td><td>Kendinden büyük erkeğe</td></tr>
        <tr><td>Hyung (형)</td><td>Erkek</td><td>Kendinden büyük erkeğe</td></tr>
        <tr><td>Noona (누나)</td><td>Erkek</td><td>Kendinden büyük kadına</td></tr>
        <tr><td>Unnie / eonni (언니)</td><td>Kadın</td><td>Kendinden büyük kadına</td></tr>
        <tr><td>Dongsaeng (동생)</td><td>Herkes</td><td>Kendinden küçük kardeşe ya da yakına</td></tr></tbody>
      </table></div>
    <p>Romantik manhwalarda “oppa” sevgiliye de söylenir. Bir kadın karakterin birine ilk kez “oppa” demesi, ilişkinin yakınlaştığını gösteren bir sahnedir.</p>
    <h2 id="hoobae">Hoobae ne demek? Sunbae kime denir?</h2>
    <p><strong>Hoobae (후배)</strong>, aynı okula, kulübe veya mesleğe senden sonra katılan kişidir. <strong>Sunbae (선배)</strong> ise senden önce başlayan kıdemli kişidir. İlişkiyi anlamak için karakterlerin yaşından çok okula ya da işe ne zaman başladıklarına bak.</p>
    <p>Örneğin 24 yaşındaki Jiho bu yıl çizim kulübüne katılsın. 22 yaşındaki Yuna iki yıldır kulüpteyse Jiho’nun sunbae’sidir. Jiho da Yuna’nın hoobae’sidir. Jiho, Yuna’ya saygısını göstermek için <em>sunbaenim</em> diye seslenebilir.</p>
    <h3>Okulda ve işte kullanılan diğer hitaplar</h3>
    <ul><li><strong>-nim (님):</strong> Saygı eki. Unvana ya da ada eklenir: <em>sajangnim</em> (patron), <em>seonsaengnim</em> (öğretmen).</li>
      <li><strong>-ssi (씨):</strong> Ada eklenen kibar ama resmî bir ek. Kabaca Türkçedeki “Bey” ya da “Hanım” gibi düşünebilirsin.</li>
      <li><strong>Chaebol (재벌):</strong> Kore’nin büyük aile holdingleri ve bu ailelerin varisleri. Ofis romantizmlerinin zengin başrolü çoğu zaman bir chaebol varisidir. <a href="/blog/ofis-romantizmi-webtoon">Ofis romantizmi önerileri</a></li></ul>
    <h2>Günlük ünlemler</h2>
    <ul><li><strong>Aigoo (아이고):</strong> “Off”, “Vay başıma gelenler” gibi bir iç çekiş.</li>
      <li><strong>Daebak (대박):</strong> “Müthiş!”, “İnanılmaz!”</li>
      <li><strong>Eomeo / omo (어머):</strong> Şaşkınlık bildiren “Aaa!”</li>
      <li><strong>Hwaiting (화이팅):</strong> “Hadi!”, “Başarabilirsin!” Kökü İngilizce “fighting”.</li>
      <li><strong>Jinjja (진짜):</strong> “Gerçekten mi?”</li></ul>
    <h2 id="oyun-terimleri">Aksiyon manhwalarında hunter, gate ve rank</h2>
    <p>Bir görev veren karakterle oyuncu arasındaki farkı <a href="/blog/npc-ne-demek">NPC ne demek?</a> rehberinde Tuna’nın gözünden inceleyebilirsin.</p>
    <ul><li><strong>Gate (kapı):</strong> Dünyanın ortasında açılan ve içinden canavarların çıktığı geçit.</li>
      <li><strong>Zindan taşması (dungeon break):</strong> Bir kapı zamanında temizlenmezse canavarların dışarı taşması.</li>
      <li><strong>Hunter (avcı):</strong> Kapıları temizleyen, özel güçleri olan insanlar.</li>
      <li><strong>Uyanış:</strong> Sıradan birinin bir gün aniden güç kazanması.</li>
      <li><strong>Rank:</strong> Avcıların E’den S’ye giden güç sıralaması. SSS rank, en üst sınıfın da üstünde olan abartılı bir sınıftır.</li>
      <li><strong>Lonca (guild):</strong> Avcıların birlikte çalıştığı şirket ya da birlik.</li>
      <li><strong>Durum penceresi (status window):</strong> Karakterin gözünün önünde beliren oyun penceresi. Seviyeyi, güçleri ve görevleri gösterir.</li>
      <li><strong>Kule:</strong> Kat kat tırmanılan, her katında bir sınav olan yapı.</li></ul>
    <p>Bu terimlerin çoğunu tek seride görmek istersen en bilinen örnek <em>Solo Leveling</em>.</p>
    <h2>Geçmişe dönüş ve başka dünyalar</h2>
    <ul><li><strong>Regresyon (회귀) ve regresör:</strong> Bir karakterin öldükten sonra kendi geçmişine dönmesi ve dönen kişi. <a href="/blog/regresyon-nedir">Regresyon rehberi</a></li>
      <li><strong>Reenkarnasyon (환생):</strong> Karakterin ölüp başka biri olarak yeniden doğması.</li>
      <li><strong>Beden değiştirme (빙의, bingui):</strong> Karakterin okuduğu romandaki birinin bedeninde uyanması.</li>
      <li><strong>Isekai:</strong> Japoncada “başka dünya”. Karakterin başka bir dünyaya düştüğü hikâyeler. <a href="/blog/isekai-nedir">Isekai nedir?</a></li>
      <li><strong>Murim (무림):</strong> Dövüş sanatları dünyası. Tarikatlar, klanlar ve kılıç ustalarıyla dolu, eski Çin’i andıran bir fantastik evren.</li></ul>
    <h2>Romantik fantastik (rofan) terimleri</h2>
    <ul><li><strong>Rofan:</strong> Romantik fantastiğin Korece kısaltması (로판). Soylular, dükler ve saraylar arasında geçen aşk hikâyeleri.</li>
      <li><strong>Villainess:</strong> Romandaki kötü kadının bedeninde uyanan kahraman. <a href="/blog/kotu-kadin-manhwa">Villainess manhwa nedir?</a></li>
      <li><strong>ML / FL:</strong> Erkek başrol ve kadın başrol (male lead, female lead).</li>
      <li><strong>İkinci erkek başrol (second male lead):</strong> Kızı alamayan ama okurların çoğunun gönlünü çalan karakter.</li>
      <li><strong>Sözleşmeli evlilik:</strong> İki karakterin çıkar için anlaşıp evlendiği, sonra gerçekten âşık olduğu kurgu.</li></ul>
    <h2>Okur sözlüğü</h2>
    <ul><li><strong>Sezon arası:</strong> Kore webtoon’larında seriler genellikle sezonlar halinde yayımlanır. Sezonlar arasında aylarca ara verilebilir.</li>
      <li><strong>Hiatus:</strong> Planlanmamış, uzun bir ara.</li>
      <li><strong>Cliffhanger:</strong> Bölümün tam en heyecanlı yerde bitmesi.</li></ul>
    <p>Manhwa, manga ve manhua’nın farkını da merak ediyorsan <a href="/blog/manga-manhwa-manhua-farki">üçünü tek tabloda karşılaştırdığımız yazıya</a> bak.</p>
    <h2>Sistem pencerelerini iş başında gör</h2>
    <p><em>Son Boss Emekli Olmak İstiyor</em>’da seviyeler, hasar puanları ve sistem pencereleri ekranda görünüyor. Seviye 999 Son Boss Zarkhul 612 yıldır yenilmedi. Görevden ancak yenilerek ayrılabildiği için emeklilik başvurusu 4.112. kez reddediliyor.</p>
    <a class="btn btn-ana" href="/seri/son-boss-emekli-olmak-istiyor/1">${ik("oku")}Son Boss Emekli Olmak İstiyor’u 1. bölümden ücretsiz oku</a>
    <h2>Kaynaklar</h2>
    <ul><li><a href="https://en.wikipedia.org/wiki/Korean_honorifics">Wikipedia: Korean honorifics</a></li></ul>`;
}

function yazi_webtoon_cizim_uygulamalari() {
  return html`
    <p>Kısa cevap şu: Uzun soluklu bir seri çizeceksen ve bütçen varsa Clip Studio Paint. iPad’in varsa Procreate. Para harcamadan bilgisayarda başlamak istiyorsan Krita. Telefonda ya da tablette ücretsiz başlamak istiyorsan ibis Paint X veya MediBang Paint.</p>
    <p>Aşağıda beşini cihaz, fiyat ve çizgi roman araçlarına göre karşılaştırdık. Fiyatlar Aralık 2026’da resmî sayfalardan alındı ve dolar cinsinden. Türkiye’de uygulama mağazaları fiyatı liraya çevirerek gösterir.</p>
    <h2>Karşılaştırma tablosu</h2>
    <div class="yazi-tablo"><table>
        <thead><tr><th scope="col">Uygulama</th><th scope="col">Cihaz</th><th scope="col">Fiyat</th><th scope="col">Öne çıkan</th></tr></thead>
        <tbody><tr><td>Clip Studio Paint</td><td>Bilgisayar, tablet, telefon</td><td>Tek seferlik PRO 63 $, EX 277 $; aylık planlar da var</td><td>Çizgi roman ve webtoon için en kapsamlı araçlar</td></tr>
        <tr><td>Procreate</td><td>Yalnızca iPad</td><td>Tek seferlik 12,99 $</td><td>Sade arayüz, güçlü fırçalar</td></tr>
        <tr><td>Krita</td><td>Windows, macOS, Linux</td><td>Ücretsiz, açık kaynak</td><td>Bilgisayarda ücretsiz en güçlü seçenek</td></tr>
        <tr><td>MediBang Paint</td><td>Bilgisayar, tablet, telefon</td><td>Ücretsiz, isteğe bağlı premium üyelik</td><td>Hazır çizgi roman araçları, bulutta kayıt</td></tr>
        <tr><td>ibis Paint X</td><td>Telefon ve tablet</td><td>Ücretsiz, reklamlı</td><td>Telefonda çizgi roman için yeterli araçlar</td></tr></tbody>
      </table></div>
    <h2>Clip Studio Paint</h2>
    <p>Manga ve webtoon çizerlerinin en çok kullandığı program. Uzun dikey tuvalde çalışabiliyor ve bölümü telefonda nasıl görüneceğine göre önizleyebiliyorsun.</p>
    <p>İki sürümü var. PRO tek sayfalık çizim ve kısa işler için yeterli. EX ise çok sayfalı ve çok bölümlü projeleri yönetmek için tasarlandı. Mart 2026’da çıkan 5.0 sürümüyle tek seferlik lisans fiyatı PRO için 63 dolar, EX için 277 dolar oldu. Tek seferlik ödemek istemiyorsan aylık ve yıllık planlar da var. Resmî satın alma sayfasına göre en ucuz plan ayda 0,99 dolardan başlıyor.</p>
    <h2>Procreate</h2>
    <p>iPad’in ve Apple Pencil’ın varsa en kolay başlangıç. ABD App Store’da tek seferlik 12,99 dolar; abonelik yok.</p>
    <p>Procreate’in webtoon’a özel bir aracı yok. Tuvalin en büyük boyutu da iPad’inin belleğine göre sınırlı. Bu yüzden birçok çizer bölümü birkaç tuvale bölerek çiziyor, sonra şeritleri başka bir programda birleştirip dilimliyor.</p>
    <h2>Krita</h2>
    <p>Tamamen ücretsiz ve açık kaynaklı bir resim programı. Windows, macOS ve Linux’ta çalışıyor. Fırça motoru güçlü. Çizgi roman sayfalarını düzenlemek için bir proje yönetim aracı da içinde geliyor.</p>
    <p>Krita’nın arayüzü ilk başta karmaşık gelebilir. Ama bir kuruş ödemeden, hiçbir özelliği kilitli olmayan bir programla çalışmak istiyorsan en iyi seçenek bu.</p>
    <h2>MediBang Paint</h2>
    <p>Ücretsiz, bilgisayarda, tablette ve telefonda çalışan bir çizim programı. Kare bölme, tram ve yazı gibi hazır çizgi roman araçları var. Ücretsiz bir hesap açarsan çizimlerini bulutta saklayıp bir cihazda başlayıp diğerinde devam edebiliyorsun. Ek özellikler isteyenler için ücretli premium üyelik de var.</p>
    <h2>ibis Paint X</h2>
    <p>Telefonda çizmek istiyorsan en yaygın seçenek bu. Uygulama ücretsiz ama reklam gösteriyor. Reklamları kaldırmak ve ek özellikleri açmak için ücretli seçenekler var. İçinde 46 tram deseni, kare bölme aracı ve konuşma balonu şekilleri bulunuyor.</p>
    <p>Telefon ekranı küçük olduğu için uzun bir bölümü baştan sona telefonda çizmek yorucu olabilir. Taslak ve kısa denemeler için çok iyi bir başlangıç.</p>
    <h2>Hangisini seçmelisin?</h2>
    <ul><li><strong>Bütçen yok, bilgisayarın var:</strong> Krita.</li>
      <li><strong>Bütçen yok, yalnızca telefonun ya da tabletin var:</strong> ibis Paint X ya da MediBang Paint.</li>
      <li><strong>iPad’in var:</strong> Procreate. Dilimleme ve birleştirme için yanına ikinci bir araç gerekebilir.</li>
      <li><strong>Haftalık bir seri planlıyorsun:</strong> Clip Studio Paint. Bölüm yönetimi ve webtoon araçları uzun vadede zaman kazandırır.</li></ul>
    <p>Hangi programı seçersen seç, asıl önemli olan dikey biçimin ölçüleri ve ritmi. Platformların istediği görsel boyutlarını ve fikirden yayına bütün adımları <a href="/blog/webtoon-nasil-yapilir">webtoon nasıl yapılır rehberinde</a> anlattık.</p>
    <p>Kendi webtoonunu <a href="/sayfa/yaraticilar">Vertales Creator</a> üzerinden yükleyebilirsin. Dikey anlatımı incelemek istersen ilk bölümle başla.</p>
    <a class="btn btn-ana" href="/seri/cehennemin-insan-kaynaklari-muduru/1">${ik("oku")}Cehennemin İnsan Kaynakları Müdürü’nü 1. bölümden ücretsiz oku</a>
    <h2>Kaynaklar</h2>
    <ul><li><a href="https://www.clipstudio.net/how-to-draw/archives/157055">Clip Studio: Dikey webtoon ipuçları</a></li>
      <li><a href="https://www.clipstudio.net/en/news/202603/11_01/">Clip Studio: Ver. 5.0 duyurusu</a></li>
      <li><a href="https://www.clipstudio.net/en/purchase/">Clip Studio: Satın alma</a></li>
      <li><a href="https://apps.apple.com/us/app/procreate/id425073498">App Store: Procreate</a></li>
      <li><a href="https://krita.org/en/">Krita</a></li>
      <li><a href="https://medibangpaint.com/en/tutorial/pc/create-comics">MediBang Paint: Çizgi roman oluşturma</a></li>
      <li><a href="https://apps.apple.com/us/app/ibis-paint-x/id450722833">App Store: ibis Paint X</a></li></ul>`;
}
