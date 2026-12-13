# Vertales
Bu kaynaklar yerel geliştirme içindir. Canlı Worker, mağaza incelemeleri, 1.0.0 imzalı dosyaları ve ürünler değiştirilmedi. Mobil API v1 ile uyumluluk sürer. Sunucuya ait gizli anahtarları, Firebase dosyasını ve imzalama betiklerini arşivden ayrı tut.

## 1.0.1
Android 3, iOS 8 yerel hedeflerdir. EAS uzak numara sayacını yayımdan önce kontrol et. Şifre bağlantısı için EPOSTA gerekir. Kapalıysa destek kanalı açık kalır. Fiziksel cihazlarda FCM ve APNs bildirimi, oturum değişimi, iptal edilen ve bekleyen mağaza işlemleri ile iadeleri dene. Mağaza test hesabı ve gerçek müşterinin işlemleri ayrı tutulur.

## 1.1.0
Android 4, iOS 9. Favori sahneler cihazda ve hesaba özel tutulur. Wi-Fi kısıtı bölüm indirmelerini kapsar. Tamamlanmış görseller korunur. Canlı sunucu değişikliği gerekmez. Cihazda yakınlaştırma, arka plana alma, indirme kesintisi, kilitli bölüme geçiş ve uzun bölümde bellek tüketimini kontrol et.

## 1.2.0
Android 5, iOS 10. Günlük, rozetler ve süreler cihaza ve kullanıcıya özeldir. Tarih sınırı Türkiye saati ile pazartesi. Bildirim merkezi takip edilen serilerin akışıdır. Geri sayım yalnızca sunucunun planladığı yayın saatini kullanır.

## 1.3.0
Android 6, iOS 11. Önce 0010 geçişi, sonra Worker ve MOBIL_SOSYAL=1 gerekir. Uygulama bağlantıları için public/.well-known ve public/_headers dosyalarını siteye yükleyip HTTPS üzerinde doğrula. Görsel seçici cihazda çalışır. Rumuz ve isteğe bağlı liste yayımlanır. Google ve Apple gizlilik bilgilerini değişikliklere göre incele.

## 1.4.0
Android 7, iOS 12. Kaynak arşivleri geliştirme anlık görüntüleridir. Yerel APK'lar test imzalıdır. Mevcut inceleme ile aynı kimliğe sahip oldukları için ayrı emülatörde çalıştır. Kullanıcının kurulu mağaza sürümünü kaldırma.

- 0011 geçişi ve aşağıdaki sunucu seçenekleri olmadan ticari özellikler devre dışı. MOBIL_PREMIUM=1 için her iki mağazada com.vertales.app.premium.monthly aylık otomatik yenileme ürünü, Google plan adı monthly, Türkiye hedefi 99,99 TL. Fiyat arayüzde mağazadan gelir. Satın alma, geri yükleme ve ücretsiz açma anında mağazadan hesap, iade ve süre doğrulanır. Günlük bir hak Türkiye saatiyle gece yarısı sıfırlanır. Ücretsiz bölüm için satın alınan mağazada oturum gerekir.
- MOBIL_ILK_BONUS=1 mevcut web ve mobil cüzdan geçmişine göre ilk mobil satışta toplam paketin %20'sini verir. 30 → 36, 110 → 132, 345 → 414, 720 → 864. İade bonusu da düşer.
- MOBIL_PROMO=1 kampanya tablosundaki büyük harfli kodun SHA-256 özeti, başlangıç ve bitiş milisaniyeleri, kota ve jeton sayısı ile çalışır. MOBIL_SERI_INDIRIM 1–90 arasında tam yüzdedir. Varsayılan indirim yoktur. Yalnızca yayınlanmış kilitli bölümleri kapsar.
- MOBIL_BAKIM=1 geçici bakım ekranını açar. MOBIL_IOS_SURUM ve MOBIL_ANDROID_SURUM isteğe bağlı sürüm uyarısını açar. Her mağazada sürüm yayımlanmadan kullanma.
- qa-ads/prepare.ps1 rastgele adla ayrı bir test projesi oluşturur. Sadece Google test kimlikleriyle çalışır. Ödül bellek içindedir, sunucuya gitmez. Üretimde reklam SDK'sı ve reklam kimliği yoktur.
- İngilizce arayüz ana ekranlar içindir. Hikâyeler ve bazı dinamik metinler Türkçe kalır. Kullanım izni açılırsa toplu olaylar ve yavaş açılış sayıları gönderilir. JavaScript hata kaydı en iyi çabayla çalışır. Yerel işletim sistemi çökmeleri için mağaza raporlarını da incele.
