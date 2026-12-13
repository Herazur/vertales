import { html } from "./html.js";
import { sayfa } from "./sayfalar/kabuk.js";
export function mobilSayfa(c,{ konu }){
  const mail=c.env.ILETISIM_EPOSTA;
  const destek=html`<p>Destek ve veri talepleri için <a href="mailto:${mail}">${mail}</a> adresine yazabilirsin. Parolanı veya ödeme bilgilerini paylaşma.</p>`;
  const sil=html`<h2>Vertales hesabını sil</h2>
  <p>Uygulamada Profil → Hesabımı sil bölümüne git. Hesabını doğrula ve kalıcı silmeyi onayla.</p>
  <p>Tarayıcıda <a href="/giris?devam=/hesap">giriş yap</a>, <a href="/hesap">Hesabım</a> sayfasından “Hesabı sil” bölümüne git. Şifreni girip onayla. Hesabına erişemiyorsan kayıtlı e-posta adresinden “Vertales hesap silme” konusuyla destek iste. Hesap sahipliğinin doğrulanması gerekir.</p>
  <p>Silme işlemi geri alınamaz. Hesap, oturumlar, yorumlar, takipler, okuma geçmişi, bildirim kayıtları ve kullanılmayan jetonlar kaldırılır. Başka cihazdaki çevrimdışı kopyaları kaldırmak için uygulamanın verilerini de sil. Yasal saklama yükümlülüğüne tabi ödeme kayıtları ilgili süre için saklanabilir. Tekrar kullanımı önlemek için mağaza işlem özeti hesap bağlantısı kaldırılarak tutulur.</p>
  <p>Yalnızca okuma konumlarını kaldırmak istersen Profil → Okuma ve depolama → Okuma geçmişini temizle yolunu izle. Tamamlanmış bölüm istatistikleri ve ödüller korunur.</p>`;
  const privacy=html`<p>Bu açıklama ${c.env.YASAL_UNVAN||"Vertales"} tarafından sunulan Vertales Android ve iOS uygulamaları için geçerlidir. <a href="/sayfa/kvkk">KVKK aydınlatma metni</a> ile birlikte değerlendirilir.</p>
  <h2>Hesap ve okuma</h2>
  <p>Misafir kitaplığı ve indirmeler cihazda tutulur. Giriş yaparsan e-posta, görünen ad, şifre özeti veya bağlı giriş sağlayıcısının kimliği, okuma konumları, okuma günleri, beğeniler, yorumlar, takipler, ödüller, davetler ve bakiye hesap hizmeti için işlenir. Yayımlanan yorumların ve görünen adın diğer okurlara gösterilir.</p>
  <p>Şifre yenileme e-postalarında alıcı adresi ve tek kullanımlık bağlantı Resend üzerinden iletilir.</p><p>İçerik ve oturum hizmetlerinde Cloudflare kullanılır. Bağlantı sırasında IP adresi ve teknik istek bilgileri sunucu ve güvenlik altyapısı tarafından işlenebilir. Apple veya Google ile giriş seçildiğinde ilgili sağlayıcı kimlik doğrulamasına katılır. Mağaza satın almalarında ürün, işlem doğrulama verisi ve hesaba özgü kod kullanılır. Kart bilgileri uygulamaya iletilmez.</p>
  <h2>Tercihler</h2>
  <p>Günlük hatırlatıcı cihazda çalışır. Yeni bölüm uyarıları için izin verirsen cihaz bildirim anahtarı hesabına bağlanır. Teslim için platforma göre Firebase Cloud Messaging, Expo ve Apple kullanılır. Profil → Bildirimler üzerinden kapatabilirsin. Çıkış yaptığında cihazın hesapla bildirim bağlantısı kaldırılır.</p>
  <p>Öneriler cihazda hesaplanır. İsteğe bağlı kullanım ve hata ölçümü varsayılan olarak kapalıdır. Açarsan gün, işletim sistemi ve sürüm bazında açılış, okuma, indirme ve hata sayıları toplanır. Ölçüm tablosu kullanıcı kimliği içermez. Profil → Okuma ve depolama üzerinden kapatabilirsin.</p>
  <p>İndirilen bölümleri cihazında kaldırana veya çıkış yapana kadar okuyabilirsin. Hesap verilerin hesabını kullanmaya devam ettiğin sürece hizmetin sağlanması için saklanır.</p>`;
  const baslik=konu==="gizlilik"?"Vertales mobil gizlilik politikası":konu==="hesap-sil"?"Vertales hesap silme":"Vertales mobil destek";
  return sayfa(c,{baslik,govde:html`<main class="kap dar"><div class="sayfa-bas"><h1>${baslik}</h1></div><div class="panel">
    ${konu==="gizlilik"?privacy:konu==="destek"?html`<h2>Okuma ve indirme</h2><p>Bölümleri seri sayfasından indir. Bağlantı yokken Kitaplık → İndirilenler bölümünden aç. Okuma konumlarını yenilemek için ekranı aşağı çek.</p>
    <h2>Yorumları bildir</h2><p>Okur köşesinde ilgili yorumun altındaki Bildir seçeneğine dokun. Yazarı engelleyebilir ve engelleri Profil → Okuma ve depolama bölümünden yönetebilirsin.</p>
    <h2>Giriş ve bakiye</h2><p>Web ve uygulamada aynı hesabı kullan. Bakiyen beklediğin gibi görünmüyorsa cüzdanı yenile ve varsa bekleyen işlemleri kontrol et.</p>`:""}
    ${sil}${destek}<p><a href="/mobil/gizlilik">Gizlilik</a> · <a href="/sayfa/kosullar">Kullanım koşulları</a></p>
  </div></main>`});
}
