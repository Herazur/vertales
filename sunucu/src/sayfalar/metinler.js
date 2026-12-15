// Sabit sayfa metinleri. Yasal metinler TASLAKTIR: yayından önce bir hukukçuya okutulmalıdır.
// Hizmeti sunan kişi/şirket bilgileri wrangler.jsonc → vars (YASAL_UNVAN, YASAL_ADRES, YASAL_IL) üzerinden gelir;
// boşken metin site adıyla yazılır, sayfada yer tutucu görünmez.
import { html } from "../html.js";
import { PAKETLER, tutarYaz } from "../odeme.js";

const GUNCELLEME = "13 Aralık 2026";

const yasal = env => ({
  unvan: String(env.YASAL_UNVAN || "").trim(),
  adres: String(env.YASAL_ADRES || "").trim(),
  il: String(env.YASAL_IL || "").trim()
});
// "Ad Soyad, adres" ya da yalnızca site adı
const sunan = env => {
  const { unvan, adres } = yasal(env);
  return unvan ? (adres ? `${unvan}, ${adres}` : unvan) : env.SITE_ADI;
};
const stripeAcik = env => Boolean(env.STRIPE_SECRET_KEY);

// Ön bilgilendirme ve mesafeli satış sözleşmesi. Ödeme sayfasında siparişin paketi ve alıcısıyla,
// /sayfa/mesafeli adresinde bütün paketlerle gösterilir. Değişince odeme.js → SATIS_METNI_SURUM güncellenir.
export function mesafeliSozlesme(c, { paket = null, eposta = "" } = {}) {
  const site = c.env.SITE_ADI;
  const posta = c.env.ILETISIM_EPOSTA;
  const paketAdi = p => (p.bonus ? `${p.jeton + p.bonus} jeton (${p.jeton} + ${p.bonus} bonus)` : `${p.jeton} jeton`);
  return html`
    <h2>1. Taraflar</h2>
    <p><b>Satıcı:</b> ${sunan(c.env)}. E-posta: <a class="vurgu" href="mailto:${posta}">${posta}</a></p>
    <p><b>Alıcı:</b> ${eposta ? `${eposta} e-posta adresiyle kayıtlı ${site} kullanıcısı.` : `${site} üzerinde hesabıyla jeton satın alan kullanıcı.`}</p>
    <h2>2. Konu</h2>
    <p>Bu sözleşme, ${site} içinde kullanılabilen jetonların satışını kapsar. Jetonlar bölüm açmada kullanılabilir. Satın alınan jetonlar ve satın alma sırasında verilen bonuslar ayrıca Vertales Studio hizmetlerinde geçerlidir. Ücretsiz ödüller Studio’da kullanılamaz. Jetonlar elektronik para değildir.</p>
    <h2>3. Ürün ve fiyat</h2>
    ${paket
      ? html`<p>${paketAdi(paket)}. Toplam bedel: <b>${tutarYaz(paket.tutar)}</b>, vergiler dahil. Başka bir ücret alınmaz.</p>`
      : html`<p>Paketler ve vergiler dahil fiyatları:</p><ul>${PAKETLER.map(p => html`<li>${paketAdi(p)}: ${tutarYaz(p.tutar)}</li>`)}</ul>`}
    <h2>4. Ödeme</h2>
    <p>Bedel banka ya da kredi kartıyla, ödeme hizmet sağlayıcısı Stripe'ın güvenli ödeme sayfasında Türk lirası olarak alınır. Kart bilgileri ${site}'e iletilmez ve saklanmaz. Kartı veren banka işlemi yurt dışı işlem olarak değerlendirip ayrıca ücret alabilir.</p>
    <h2>5. Teslim</h2>
    <p>Jetonlar ödeme onaylandığı anda alıcının hesabına tanımlanır ve Jeton sayfasında görünür. Teknik bir sorun nedeniyle 24 saat içinde tanımlanmazsa alıcı <a class="vurgu" href="mailto:${posta}">${posta}</a> adresine yazabilir; jetonlar tanımlanır ya da bedel iade edilir.</p>
    <h2>6. Cayma hakkı</h2>
    <p>Mesafeli Sözleşmeler Yönetmeliği'nin 15. maddesinin birinci fıkrasının (ğ) bendi uyarınca elektronik ortamda anında ifa edilen hizmetlerde ve tüketiciye anında teslim edilen gayrimaddi mallarda cayma hakkı kullanılamaz. Alıcı, satın almadan önce jetonların hemen tanımlanacağını ve bu nedenle cayma hakkı olmadığını ayrıca onaylar.</p>
    <h2>7. Jetonların kullanımı</h2>
    <p>Jetonlar nakde çevrilemez, başka hesaba devredilemez ve ${site} dışında kullanılamaz. Hesap açık kaldıkça geçerlidir; alıcı hesabını silerse kullanılmamış jetonlar da silinir. Mükerrer ya da hatalı çekimlerde bedel iade edilir. İade edilen ya da bankası üzerinden itiraz edilen ödemenin jetonları hesaptan düşülür.</p>
    <h2>8. Şikâyet ve uyuşmazlık</h2>
    <p>Şikâyetler için <a class="vurgu" href="mailto:${posta}">${posta}</a> adresine yazılabilir. Alıcı, 6502 sayılı Tüketicinin Korunması Hakkında Kanun uyarınca parasal sınırlar içinde yerleşim yerindeki tüketici hakem heyetine, sınırı aşan uyuşmazlıklarda tüketici mahkemesine başvurabilir.</p>
    <h2>9. Yürürlük</h2>
    <p>Alıcı, ödeme sayfasına geçmeden önce bu metni onaylar; sözleşme ödemenin onaylanmasıyla kurulur. Satıcı sipariş kaydını ve onaylanan metnin sürümünü saklar. Bu metne her zaman ${site} sitesinin alt bölümündeki Mesafeli satış bağlantısından ulaşılabilir.</p>`;
}

export const METINLER = {
  hakkimizda: {
    baslik: "Hakkımızda",
    aciklama: "Vertales’i ve telefon ekranında dikey kaydırarak okuyabileceğin orijinal Türkçe webtoonları tanı.",
    govde: c => html`
      <p>${c.env.SITE_ADI}, telefon ekranı için anlatılan hikâyelerin evi. Her seri dikey kaydırmaya göre çizilir, her bölüm bir sonrakini merak ettirecek şekilde biter.</p>
      <p>Bugün kendi ürettiğimiz webtoon'ları yayınlıyoruz. Yakında başka çizerlerin serilerine ve aynı evrenlerin dikey dizilerine de yer açacağız.</p>
      <p>Bize ulaşmak için: <a class="vurgu" href="mailto:${c.env.ILETISIM_EPOSTA}">${c.env.ILETISIM_EPOSTA}</a></p>`
  },
  yaraticilar: {
    baslik: "Yaratıcılar için",
    aciklama: "Webtoonunu yükle veya hikâyeni Vertales Studio ile çizdir. Son sürümü onayladıktan sonra yayın için başvur.",
    govde: c => html`
      <p>Çizimlerin hazırsa <a class="vurgu" href="/creator">Vertales Creator</a> üzerinden bölümlerini özel taslak olarak yükleyebilirsin. Hikâyeni ekibimize çizdirmek için <a class="vurgu" href="/studio">Vertales Studio</a> üzerinden sipariş verebilirsin.</p>
      <p>Teslim edilen eseri incele ve gerekirse panel değişikliği iste. Son sürümü onayladıktan sonra eseri özel saklayabilir veya imzanı ve bölüm fiyatlarını seçerek yayın için başvurabilirsin.</p>
      <p>Yayın için yönetici onayı gerekir. Gelir paylaşımı ve para çekme henüz açık değil.</p>
      <p><a class="btn btn-ana" href="/creator">Creator Program’a git</a></p>`
  },
  iletisim: {
    baslik: "İletişim",
    aciklama: "Okuma desteği, iş birliği, basın ve telif bildirimleri için Vertales ekibine ulaş.",
    govde: c => html`
      <p>Okur desteği, iş birlikleri, basın ve telif bildirimleri için: <a class="vurgu" href="mailto:${c.env.ILETISIM_EPOSTA}">${c.env.ILETISIM_EPOSTA}</a></p>
      <p>İzinsiz bir kopya gördüysen <a class="vurgu" href="/sayfa/telif">telif bildirimi sayfasını</a> kullan.</p>`
  },
  telif: {
    baslik: "Telif ve kullanım izni",
    aciklama: "Vertales webtoonlarını paylaşma koşullarını incele, kullanım izni iste veya izinsiz bir kopyayı bildir.",
    govde: c => html`
      <p>Yasal istisnalar saklıdır. Bölümlerin telifle korunan kısımlarını kopyalamak, çevirmek, başka bir yerde yayımlamak veya ticari amaçla kullanmak için hak sahibinden yazılı izin gerekir. Okurları bölüme yönlendirmek için orijinal yayın bağlantısını paylaşabilirsin.</p>
      <h2>İzinsiz kullanım bildir</h2>
      <p>Bir Vertales bölümünün başka bir yerde izinsiz yayımlandığını gördüysen, orijinal bölümle birlikte kopyanın tam bağlantısını gönder. Varsa gördüğün tarihi ve ekran görüntüsünü ekle.</p>
      <p>Vertales’teki bir içeriğin haklarını ihlal ettiğini düşünüyorsan, eserin adını, ilgili Vertales bağlantısını, ihlal açıklamasını ve hak sahipliğini veya temsil yetkini destekleyen bilgileri paylaş.</p>
      <p><a class="btn btn-ikinci" href="mailto:${c.env.ILETISIM_EPOSTA}?subject=Telif%20bildirimi">Telif bildirimi gönder</a></p>
      <h2>Kullanım izni iste</h2>
      <p>Kullanmak istediğin bölümün bağlantısını ve kullanım amacını <a class="vurgu" href="mailto:${c.env.ILETISIM_EPOSTA}?subject=Kullan%C4%B1m%20izni">${c.env.ILETISIM_EPOSTA}</a> adresine gönder.</p>`
  },
  kosullar: {
    baslik: "Kullanım koşulları",
    aciklama: "Vertales üyeliği, webtoon okuma, yorumlar ve ücretli özellikler için kullanım koşullarını incele.",
    govde: c => html`
      <p class="kucuk-not">Son güncelleme: ${GUNCELLEME}</p>
      <h2>1. Taraflar</h2>
      <p>Bu koşullar, ${yasal(c.env).unvan ? `${c.env.SITE_ADI} hizmetini sunan ${sunan(c.env)} ("${c.env.SITE_ADI}")` : c.env.SITE_ADI} ile siteyi kullanan herkes arasında geçerlidir. Siteyi kullanarak bu koşulları kabul etmiş olursun.</p>
      <h2>2. Hesap</h2>
      <p>Hesap açmak için en az 13 yaşında olmalısın; 18 yaşından küçüksen velinin onayı gerekir. Hesap bilgilerinin doğruluğundan ve şifrenin gizliliğinden sen sorumlusun.</p>
      <h2>3. İçerik ve telif hakları</h2>
      <p>Sitedeki seriler, görseller ve metinler üzerindeki telif hakları ilgili hak sahiplerine aittir. Yasal istisnalar saklıdır. Telifle korunan içerikleri kopyalamak, çevirmek, başka yerde yayımlamak veya ticari amaçla kullanmak için yazılı izin gerekir. <a class="vurgu" href="/sayfa/telif">Telif bildirimi ve kullanım izni</a></p>
      <h2>4. Yorumlar</h2>
      <p>Hakaret, nefret söylemi, kişisel veri paylaşımı, reklam ve sürpriz bozan (spoiler) içerik yasaktır. Bu kurallara uymayan yorumlar uyarı yapılmadan kaldırılabilir, tekrarında hesap kapatılabilir.</p>
      <h2>5. Ücretli özellikler</h2>
      <p>Jeton ve benzeri ücretli özellikler açıldığında satın alma koşulları Mesafeli Satış Sözleşmesi'nde düzenlenir.</p>
      <h2>6. Hizmetin değişmesi</h2>
      <p>${c.env.SITE_ADI} hizmeti, serileri ve bu koşulları değiştirebilir. Önemli değişiklikler sitede duyurulur.</p>
      <h2>7. Uygulanacak hukuk</h2>
      <p>Bu koşullara Türkiye Cumhuriyeti hukuku uygulanır.${yasal(c.env).il ? ` Uyuşmazlıklarda ${yasal(c.env).il} mahkemeleri ve icra daireleri yetkilidir.` : ""} Tüketicilerin, 6502 sayılı Kanun uyarınca yerleşim yerlerindeki tüketici hakem heyetlerine ve tüketici mahkemelerine başvuru hakkı saklıdır.</p>`
  },
  kvkk: {
    baslik: "KVKK aydınlatma metni",
    aciklama: "Vertales’te hangi kişisel verilerin işlendiğini ve bu verilerle ilgili taleplerini nasıl iletebileceğini öğren.",
    govde: c => html`
      <p class="kucuk-not">Son güncelleme: 12 Aralık 2026</p>
      <h2>Veri sorumlusu</h2>
      <p>${sunan(c.env)}. İletişim: <a class="vurgu" href="mailto:${c.env.ILETISIM_EPOSTA}">${c.env.ILETISIM_EPOSTA}</a></p>
      <h2>İşlenen kişisel veriler</h2>
      <p>Hesap bilgileri (ad, e-posta, şifrenin geri döndürülemez özeti, Google ile giriş yaptıysan Google hesap kimliği), okuma geçmişi ve ilerlemesi, abonelikler, beğeniler ve yorumlar, oturum ve güvenlik kayıtları (IP adresi, giriş denemeleri)${stripeAcik(c.env) ? ", jeton satın aldıysan sipariş kayıtları (sipariş numarası, paket, tutar, tarih, ödeme durumu ve satın alma anındaki e-posta adresin). Kart bilgilerin bize ulaşmaz" : ""}.</p>
      ${c.env.GOOGLE_CLIENT_ID && c.env.GOOGLE_CLIENT_SECRET ? html`<p>Google ile giriş yapmayı seçersen Google’dan doğrulanmış e-posta adresin ve hesabına ait benzersiz Google kimliği alınır. Bu bilgiler Vertales hesabını açmak veya bağlı hesabına giriş yapmak için kullanılır.</p>` : ""}
      <p>Okuma serini, rozetlerini ve ödüllerini hesaplamak için giriş günlerini, bitirdiğin bölümleri ve davet bağlantınla oluşan hesap ilişkisini kaydederiz. Davet eden kişi yalnızca davet sayısını ve ödül durumunu görür.</p>
      <p>İzin verdiğinde bildirim için tarayıcının abonelik adresini ve anahtarlarını saklarız. Bildirimler tarayıcı sağlayıcının hizmeti üzerinden iletilir. <a class="vurgu" href="/oduller#bildirimler">Okur merkezinden</a> kapattığında ilgili abonelik verilerini sileriz.</p>
      <h2>İşleme amaçları ve hukuki sebepler</h2>
      <p>Hesabın açılması ve hizmetin sunulması${stripeAcik(c.env) ? ", jeton satışlarının yürütülmesi" : ""} (sözleşmenin ifası), güvenliğin sağlanması ve kötüye kullanımın önlenmesi (meşru menfaat), yasal yükümlülüklerin yerine getirilmesi (kanuni yükümlülük).</p>
      <h2>Aktarım</h2>
      <p>Şifre yenileme talebinde e-posta adresi ve tek kullanımlık bağlantı Resend üzerinden iletilir. Google veya Apple ile giriş seçildiğinde sağlayıcı kimliği ve paylaşılan e-posta işlenir. İsteğe bağlı okur listelerinde seçilen seriler ve rumuz diğer okurlara görünür. Avatar, hedef, okuma süresi, sahneler ve okuma tercihleri hesapta tutulur. Çevrimdışı kaydedilen ücretsiz bölümler bu tarayıcıdaki diğer kişilerce de okunabilir. İndirilenler ekranından kaldırabilirsin.</p>
      <p>Veriler, barındırma ve altyapı hizmeti aldığımız Cloudflare, Inc. (ABD) sunucularında saklanır; bu nedenle yurt dışına aktarılır. Google ile giriş yaparsan Google, giriş sırasında e-posta adresini doğrular.${stripeAcik(c.env) ? " Jeton satın alırsan ödeme Stripe, Inc. (ABD) tarafından işlenir; e-posta adresin ve sipariş bilgilerin Stripe'a iletilir, kart bilgilerini doğrudan Stripe'ın ödeme sayfasına girersin." : ""} Analitik çerezlerine izin verirsen ölçüm verileri Google LLC'ye (ABD) iletilir. Yasal zorunluluk hâlinde veriler yetkili kurumlarla paylaşılabilir.</p>
      <h2>Saklama süresi</h2>
      <p>Hesap verileri hesap silinene kadar saklanır. Giriş denemesi kayıtları en fazla 1 gün, oturum kayıtları oturum bitene kadar (en fazla 30 gün) tutulur. Hesabını "Hesabım" sayfasından istediğin zaman silebilirsin; silinen hesabın okuma geçmişi, abonelikleri, beğenileri ve yorumları da silinir.${stripeAcik(c.env) ? " Satın alma kayıtları, hesabını silsen bile yasal saklama süreleri boyunca saklanır." : ""}</p>
      <h2>Haklarınız</h2>
      <p>KVKK'nın 11. maddesi uyarınca verilerinin işlenip işlenmediğini öğrenme, düzeltilmesini veya silinmesini isteme ve diğer haklarını kullanmak için <a class="vurgu" href="mailto:${c.env.ILETISIM_EPOSTA}">${c.env.ILETISIM_EPOSTA}</a> adresine yazabilirsin.</p>`
  },
  cerez: {
    baslik: "Çerez politikası",
    aciklama: "Vertales’in çerez ve tarayıcı depolaması kullanımını incele. Google Analytics için ölçüm tercihini buradan değiştir.",
    govde: c => html`
      <p class="kucuk-not">Son güncelleme: 12 Aralık 2026</p>
      <h2>Zorunlu çerezler ve yerel depolama</h2>
      <ul>
        <li><b>vt_oturum</b>: giriş yaptığını hatırlar (30 gün).</li>
        ${c.env.GOOGLE_CLIENT_ID && c.env.GOOGLE_CLIENT_SECRET ? html`<li><b>__Host-vt_google</b> Google ile giriş veya kayıt isteğini doğrular (en fazla 10 dakika).</li>` : ""}
        <li><b>vt_davet</b> bir arkadaşının bağlantısıyla geldiğinde davet kodunu en fazla 7 gün hatırlar.</li>
        <li><b>tema</b>: açık ya da koyu tema tercihin (1 yıl).</li>
        <li><b>vt_bildirim</b>: bir işlemden sonra gösterilen kısa mesaj (1 dakika).</li>
      </ul>
      <p>Giriş yapmadıysan okuma ilerlemen tarayıcında saklanır. Analitik tercihin tarayıcında 180 gün hatırlanır.</p>
      <h2>Çerezsiz ölçüm</h2>
      <p>Herkese açık sayfalarda ziyaret sayısını ve yükleme sürelerini Cloudflare Web Analytics ile ölçüyoruz. Bu ölçüm çerez veya yerel depolama kullanmaz. Aşağıdaki çerez tercihi Google Analytics için geçerlidir.</p>
      <h2>İsteğe bağlı analitik çerezleri</h2>
      <p>İzin verirsen Google Analytics, ziyaretleri ve bölüm okuma etkileşimlerini ölçer. Bu ölçümde <code>_ga</code> ve <code>_ga_*</code> çerezleri 180 gün kullanılır. E-posta adresin, arama metnin ve yorumların ölçüm kapsamında gönderilmez. Tercihini bu sayfadan değiştirebilirsin.</p>
      <button class="btn btn-ikinci" type="button" data-analitik-ayar hidden>Çerez tercihlerini değiştir</button>`
  },
  mesafeli: {
    baslik: "Ön bilgilendirme ve mesafeli satış sözleşmesi",
    govde: c => html`<p class="kucuk-not">Son güncelleme: ${GUNCELLEME}</p>${mesafeliSozlesme(c)}<h2>Premium üyeliği</h2><p>Aylık 99,99 TL, vergiler dahil. Stripe üzerinden her ay otomatik yenilenir. Türkiye saatiyle her gün uygun bir kilitli bölüm açma hakkı verir. Kullanılmayan hak devretmez. Yenilemeyi Premium sayfasından durdurabilirsin. İptal ödenen dönem sonunda geçerli olur. Destek ve iade talepleri için iletisim@vertales.com adresine yazabilirsin.</p>`
  }
};
