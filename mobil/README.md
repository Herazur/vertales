# Vertales mobil • 1.0.0

Android ve iPhone tek React Native projesinden üretilir. Expo SDK 58, TypeScript ve Expo Router kullanılır. Uygulama kimliği her iki platformda `com.vertales.app`.

## Okur akışı

- Oturum SecureStore içinde tutulur. Web ile mobil aynı okur, jeton, takip, ilerleme, istatistik ve ödül kayıtlarını kullanır. Ödül günü Türkiye saatine göredir.
- Çevrimdışı kopyalar hesaplara göre ayrılır. Tüm paneller alındıktan sonra kayıt tamamlanır. Profil üzerinden geçmiş ve indirmeler yönetilebilir. Çıkışta ilgili hesabın indirmeleri silinir.
- Okuyucuda bir kez dokunmak araç çubuklarını gösterir veya gizler. Otomatik kaydırma ve gece tonu ayarlanabilir. Bölümden çıkış ve uygulamanın ön plana gelmesi eşitlemeyi tetikler.
- Yeni bölüm bildirimi takip edilen serilerde, izin veren kişilere gider. Günlük okuma hatırlatıcısı cihazda zamanlanır. Hesap silme ve yorum bildirimi uygulama içindedir.

## Satın alma ve doğrulama

| Mağaza ürün kimliği | Toplam jeton | Türkiye |
| --- | ---: | ---: |
| com.vertales.app.j30 | 30 | 49,99 TL |
| com.vertales.app.j100 | 110 | 149,99 TL |
| com.vertales.app.j300 | 345 | 399,99 TL |
| com.vertales.app.j600 | 720 | 749,99 TL |

Profil → Jeton cüzdanı ekranı fiyatı yerel mağazadan alır. Tek seferlik satın almalarda sunucu uygulama, ürün, hesap, işlem ve ortam eşleşmesini kontrol eder. Cüzdan kaydı tamamlandıktan sonra uygulama işlemi sonlandırır. Kullanıcı bekleyen işlemleri yeniden kontrol edebilir. Aynı makbuz ikinci kez jeton kazandırmaz.

TestFlight ve Play lisans testi için yalnızca deneme okurunun alışveriş kodu `MAGAZA_TEST_KODLARI` içinde tanımlıdır. Mağaza denemesinde paketi seç, bakiyeyi aynı hesapla web ve mobilde kontrol et, bekleyenleri tekrar işle ve işlemin bir kez kaydedildiğini doğrula. İptal, bağlantı kesilmesi ve iade akışlarını da kontrol et. Simülatördeki ürün ekranı yerel fiyat örneği kullanır. Bu görüntü ödeme kanıtı değildir.

## Geliştirme

Node 22 ile `npm ci` çalıştır. Yerel Worker için `EXPO_PUBLIC_API_URL=http://127.0.0.1:8787` ve Android’de `adb reverse tcp:8787 tcp:8787` kullan. Yerel adresler yalnızca geliştirme derlemelerinde desteklenir. Expo Go yerine yerel modülleri içeren derleme gerekir. Android SDK ve JDK 21 ile `npm run android`, macOS’ta `npm run ios` kullanılabilir.

- `npm run lint`, `npm run typecheck`, `npm test` ve `npx expo-doctor` mobil kontrollerdir. Sunucuda `npm test` ve `npx wrangler deploy --dry-run` çalıştırılır.
- Android yeniden üretiminde Firebase projesinin `google-services.json` dosyasını yerelde sağla. `npx expo prebuild --platform android --no-install` ardından `./scripts/android-test.ps1 -Upload` kullan. Aynı uygulama için mevcut yükleme anahtarını koru ve sonraki Play yüklemesinden önce sürüm kodunu artır.
- `./scripts/ios-store.ps1` üretim derlemesini başlatır. İmzalama dosyaları Windows kullanıcısının özel klasöründe tutulur. Parolalar DPAPI ile korunur. Bunlar kaynak arşivinde bulunmaz.
- `scripts/catalog.mjs` başlangıç kataloğunu, `scripts/icons.mjs` simgeleri, `scripts/store-assets.mjs` Android mağaza görsellerini oluşturur. Son betik `build/release-*.png` ekran çekimlerini kullanır.

## Mobil sürüm kontrolleri

- `npm test`, `npm run typecheck` ve `npm run lint` ile mobil kontrolleri çalıştır. Bildirim arşivini sunucu tarafında sınamak için `sunucu` dizininde `node --test tests/mobil.test.mjs` çalıştır.
- iOS için `applinks:vertales.com` varsayılan olarak açıktır. Üretimde Apple Developer hesabında Associated Domains yetkisini ve yerel imzalama profilinin bu yetkiyi içerdiğini kontrol et. Eski geliştirme profilleri için `VERTALES_IOS_ASSOCIATED_DOMAINS=0` kullanılabilir. İmzalı uygulamada bir `https://vertales.com/seri/...` bağlantısını Mesajlar üzerinden doğrula.
- Uygulama mağazada hedef ülkede yayımlandıktan sonra ilgili sürüm uyarısını aç. Güncelleme bağlantısı 404 veya 410 dönerse uygulama destek seçeneği sunar. Abonelik yenilemesinin iptali satın alma yapılan mağazadan yönetilir.
- Misafir aktarımı son 30 günlük süreyi hesapla eşitler. Bu aralığın dışındaki veya günlük sınıra sığmayan süre cihazdaki misafir günlüğünde kalır. Aktarım ve senkronizasyonu iki cihazda, bildirimleri yeni bir bölüm yayımlandığında sınamak gerekir.
