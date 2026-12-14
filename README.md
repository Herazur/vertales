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

`/studio` sayfasında ziyaretçiler örnekleri karşılaştırabilir, bir proje planlayabilir ve taslağı metin dosyası olarak indirebilir. Teklif isteği, üye giriş yaptıktan ve uyarlama hakkını onayladıktan sonra kaydedilir. Üye `/studio/taleplerim` üzerinden yanıtı görebilir veya talebini silebilir. Yönetici `/yonetim/studio` üzerinden talebi inceler ve yazılı teklif verir. Bu işlemler ödeme, otomatik üretim veya yayın başlatmaz.

Worker güncellenmeden önce hedef D1 veritabanına `sunucu/migrations/0016_studio.sql` uygulanmalıdır. Studio testlerini `sunucu` dizininde `node --test tests/studio.test.mjs` ile çalıştırabilirsin.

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
