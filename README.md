# Vertales

[Vertales](https://vertales.com) için açık kaynak okur platformu: dikey webtoon okuma, jeton ve premium bölümler, Discord topluluğu ve Android/iOS uygulaması.

Open-source reader platform behind vertales.com: a vertical webtoon reader with coins, premium chapters, Discord integration and a native Android/iOS app.

## Yapı

| Klasör | İçerik |
| --- | --- |
| [`sunucu/`](sunucu) | Cloudflare Worker (D1, R2). Web sitesi, okur hesapları, ödemeler, Discord botu ve mobil API v1. |
| [`mobil/`](mobil) | Expo SDK + Expo Router + TypeScript ile tek kaynaktan Android ve iOS uygulaması. |

## Sunucu

```sh
cd sunucu
npm install
cp wrangler.example.jsonc wrangler.jsonc   # kendi Cloudflare hesap, D1 ve R2 bilgilerini gir
npx wrangler d1 migrations apply vertales-db --local
npx wrangler dev
npm test
```

Gizli değerler (`GOOGLE_CLIENT_SECRET`, Discord bot jetonu, Apple anahtarları vb.) depoda yoktur; `wrangler secret put` veya yerelde `.dev.vars` ile verilir.

### Vertales Studio

`/studio` sayfasında ziyaretçiler örnekleri karşılaştırabilir, bir proje planlayabilir ve taslağı metin dosyası olarak indirebilir. Üye sipariş özetini onayladığında sunucu fiyatı kalite, bölüm ve panel sayısına göre tekrar hesaplar. Kart ödemelerinde Stripe Checkout oturumu açılır. Jeton seçildiğinde yalnızca doğrulanmış satın alımlar ve satın alma bonusları kullanılabilir. Okumada önce o anda mevcut ücretsiz bakiye düşülür. Jeton harcaması ve üretim talebi aynı D1 işleminde kaydedilir. Stripe'a hikâye ve çizim notları gönderilmez. Ödeme beklerken özel taslak yalnızca alıcının hesabında görünür. Doğrulanmış ödeme, yönetici için `/yonetim/studio` sayfasında tek talep oluşturur. Üye yanıtı `/studio/taleplerim` üzerinden takip eder.

Worker güncellenmeden önce hedef D1 veritabanına `0016_studio.sql`, `0017_studio_odeme.sql` ve `0018_studio_jeton.sql` uygulanmalıdır. Tarife kuruş ve jeton cinsinden `sunucu/src/studio-odeme.js` içindedir. Satış için mevcut Stripe yapılandırması, satıcı bilgileri ve `STUDIO_SATIS=1` gerekir. Bildirim adresi `/odeme/stripe` olup `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded` ve `charge.dispute.created` olayları izlenir. Dönüş sayfası ve bakım görevi de ödeme durumunu Stripe üzerinden doğrular.

`sunucu` dizininde `node --test tests/studio.test.mjs tests/odeme.test.mjs` komutu sahte Stripe yanıtlarıyla çalışır. Gerçek ödeme oluşturmaz.

### Vertales Creator Program

Ziyaretçiler `/creator` adresinde programı tanıyabilir. Giriş yaptıktan sonra aynı adreste üretici paneli açılır. Yönetici inceleme masası `/yonetim/creator` adresindedir. Sürümü çalıştırmadan önce `0019_creator.sql` geçişini uygula ve `wrangler.example.jsonc` içindeki `CREATOR` bağını ayrı bir özel R2 kovasına yönlendir. Bu kovada genel erişimi ve r2.dev adresini kapalı tut. Proje ve panel istekleri oturumla denetlenir.

- Üretime alınmayı bekleyen ödenmiş siparişler hem üreticinin hem de yöneticinin panelinde görünür. Yönetici ödenen siparişi `/yonetim/studio` üzerinden üretime alır. Bölümleri hazırlayıp panelleri yükler ve kalite kontrolünden sonra özel olarak teslim eder. Müşteri değişiklik veya silme talep ederse yeni sürüm hazırlanırken önceki teslimatı görür.
- Bağımsız üretici özel taslağa JPEG ve PNG paneller yükleyebilir. Bir yüklemede en çok 30 görsel ve toplam 32 MB, dosya başına 16 MB, bölüm başına 200 panel desteklenir.
- Eser sahibi tüm bölümleri onaylayabilir ve özel saklayabilir. Yayın için ayrıca imza, özet ve bölüm ayarlarıyla başvurur. Başvuruyu geri çekebilir. Yönetici değişiklik isteyebilir veya yaş grubunu belirleyip yayını onaylayabilir. Kendi eserini yayımlayan yönetici de önce başvuru yapar, sonra inceleme masasında ayrı bir yayın kararı verir. Otomatik üretim ve yayın yoktur.
- Bölüm başına 0, 5, 10, 15, 20 veya 30 jeton seçilebilir. Varsayılan Premium + Jeton modelinde başlangıç seçimi 5 jetondur. Ücretsiz modelde fiyat 0 olur. Premium + Jeton ve erken erişimde aktif Premium üyeliği günlük hak tüketmeden geçici erişim verir. Sadece jeton modelinde aboneler de jeton kullanır.
- `src/creator-gelir.js` doğrulanmış örnek verilerle net tutarı kuruş cinsinden hesaplar. Satın alınmış jetonların net gelirinden %70 üreticiye, %30 Vertales’e ayrılır. Premium net gelirinin %60’ı her abonenin dönemde okuduğu tekil bölümlere göre içerik sahiplerine, %40’ı Vertales’e ayrılır. Vertales eserlerinin içerik payı platformda kalır. Ücretsiz jetonlar, yinelenen okumalar ve kendi eserini okumak kazanç sağlamaz.
- 30 günlük inceleme tarihi ve iade düzeltmeleri `creator_gelir_taslak` tablosunda tutulabilir. Bu modül gerçek ödeme veya okuma olaylarına bağlı değildir. Cüzdana aktarım, banka ödemesi ve para çekme kapalıdır.

`sunucu` dizininde `node --test tests/creator.test.mjs tests/studio.test.mjs tests/odeme.test.mjs` komutu teslimat, erişim, yayın, gelir hesabı ve ödeme akışlarını sınar.

## Mobil

```sh
cd mobil
npm install
cp .env.example .env   # yerel Worker için EXPO_PUBLIC_API_URL ayarla
npx expo start
npm test
```

Ayrıntılar: [mobil/README.md](mobil/README.md).

## Lisans

Kod [MIT](LICENSE) lisanslıdır. Webtoon içerikleri, karakterler, kapak ve afiş görselleri ile Vertales adı ve logosu lisansa dahil değildir; tüm hakları saklıdır.
