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

## Mobil

```sh
cd mobil
npm install
cp .env.example .env   # yerel Worker için EXPO_PUBLIC_API_URL ayarla
npx expo start
npm test
```

Ayrıntılar: [mobil/README.md](mobil/README.md).

## Paylaşılabilir sahne kartları

Önce D1 için `0016_sahne_kartlari.sql` geçişini uygula, sonra Worker ve mobil uygulamayı güncelle. Mevcut ve yeni görseller için paylaşım başlangıçta kapalıdır.

1. Yönetici veya seri sahibi olarak bölüm düzenleme ekranında **Dilimler → Paylaşılabilir sahne kartları** alanına git. Paylaşım izni aldığın görselleri seçip **Kart izinlerini kaydet** düğmesine bas. Bir görseli değiştirdiğinde yeni görsel için yeniden izin ver.
2. Okur, web okuyucunun paylaş düğmesinden veya bölüm sonundan, mobilde yer iminin yanındaki paylaş simgesinden kartı açar. Yalnızca yayımlanmış, herkese ücretsiz webtoon bölümleri desteklenir. Erken erişim bittiğinde seçilen görseller kullanılabilir.
3. İzinler kart ekranı açıldığında çevrimiçi kontrol edilir. Mobil uygulama aynı ekranı uygulama içi tarayıcıda açar. Kart, seri ve yazar adı, bölüm numarası ve bölüm bağlantısına ait QR koduyla cihazda üretilir. Okur 1080 × 1920 PNG dosyasını indirebilir veya desteklenen cihazlarda doğrudan paylaşabilir.

Bir izni geri almak için ilgili görselin işaretini kaldırıp kaydet. Daha önce indirilmiş veya paylaşılmış kartlar okurlarda kalır.

## Lisans

Kod [MIT](LICENSE) lisanslıdır. Webtoon içerikleri, karakterler, kapak ve afiş görselleri ile Vertales adı ve logosu lisansa dahil değildir; tüm hakları saklıdır.
