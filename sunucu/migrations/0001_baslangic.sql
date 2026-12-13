-- Vertales ilk şema. Zamanlar milisaniye cinsinden Unix zamanı (Date.now()).

CREATE TABLE kullanicilar (
  id          INTEGER PRIMARY KEY,
  eposta      TEXT NOT NULL UNIQUE COLLATE NOCASE,
  ad          TEXT NOT NULL,
  sifre       TEXT NOT NULL,
  rol         TEXT NOT NULL DEFAULT 'okur' CHECK (rol IN ('okur', 'yaratici', 'yonetici')),
  olusturma   INTEGER NOT NULL
);

CREATE TABLE oturumlar (
  kimlik        TEXT PRIMARY KEY,           -- jetonun SHA-256 özeti
  kullanici_id  INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
  bitis         INTEGER NOT NULL,
  olusturma     INTEGER NOT NULL
);
CREATE INDEX oturumlar_kullanici ON oturumlar (kullanici_id);

CREATE TABLE sifre_sifirlama (
  kimlik        TEXT PRIMARY KEY,           -- jetonun SHA-256 özeti
  kullanici_id  INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
  bitis         INTEGER NOT NULL
);

CREATE TABLE giris_denemeleri (
  anahtar  TEXT NOT NULL,
  zaman    INTEGER NOT NULL
);
CREATE INDEX giris_denemeleri_anahtar ON giris_denemeleri (anahtar, zaman);

CREATE TABLE seriler (
  id            INTEGER PRIMARY KEY,
  slug          TEXT NOT NULL UNIQUE,
  bicim         TEXT NOT NULL DEFAULT 'webtoon' CHECK (bicim IN ('webtoon', 'dikey-dizi')),
  ad            TEXT NOT NULL,
  yazar         TEXT NOT NULL,              -- sitede görünen imza
  sahip_id      INTEGER REFERENCES kullanicilar(id) ON DELETE SET NULL,
  ozet          TEXT NOT NULL DEFAULT '',
  aciklama      TEXT NOT NULL DEFAULT '',
  turler        TEXT NOT NULL DEFAULT '[]', -- JSON dizi
  yas           TEXT NOT NULL DEFAULT '13+',
  durum         TEXT NOT NULL DEFAULT 'taslak' CHECK (durum IN ('taslak', 'yakinda', 'devam', 'tamamlandi')),
  gun           INTEGER CHECK (gun BETWEEN 0 AND 6),   -- yayın günü, 0 = Pazar
  orijinal      INTEGER NOT NULL DEFAULT 0,
  one_cikan     INTEGER NOT NULL DEFAULT 0,
  uyarlama_id   INTEGER REFERENCES seriler(id) ON DELETE SET NULL,
  uretim        TEXT NOT NULL DEFAULT '',   -- üretim notu (ör. YZ beyanı); boşsa gösterilmez
  renk          TEXT NOT NULL DEFAULT '#8b5cff',
  kapak         TEXT,                        -- R2 anahtarları
  kare          TEXT,
  afis          TEXT,
  abone_sayisi  INTEGER NOT NULL DEFAULT 0,
  okunma        INTEGER NOT NULL DEFAULT 0,
  olusturma     INTEGER NOT NULL,
  guncelleme    INTEGER NOT NULL
);

CREATE TABLE bolumler (
  id            INTEGER PRIMARY KEY,
  seri_id       INTEGER NOT NULL REFERENCES seriler(id) ON DELETE CASCADE,
  no            INTEGER NOT NULL,
  ad            TEXT NOT NULL DEFAULT '',
  durum         TEXT NOT NULL DEFAULT 'taslak' CHECK (durum IN ('taslak', 'yayinda')),
  yayin         INTEGER NOT NULL,           -- bölümün ilk açıldığı an (erken erişimde jetonla)
  erisim        TEXT NOT NULL DEFAULT 'ucretsiz' CHECK (erisim IN ('ucretsiz', 'erken', 'bekle', 'ucretli')),
  fiyat         INTEGER NOT NULL DEFAULT 0,
  serbest       INTEGER,                    -- erken erişimde herkese ücretsiz olduğu an
  kucuk         TEXT,
  sayfa_sayisi  INTEGER NOT NULL DEFAULT 0,
  video_url     TEXT,
  video_sure    INTEGER,
  begeni        INTEGER NOT NULL DEFAULT 0,
  okunma        INTEGER NOT NULL DEFAULT 0,
  olusturma     INTEGER NOT NULL,
  UNIQUE (seri_id, no)
);
CREATE INDEX bolumler_yayin ON bolumler (durum, yayin);

CREATE TABLE bolum_sayfalari (
  bolum_id   INTEGER NOT NULL REFERENCES bolumler(id) ON DELETE CASCADE,
  sira       INTEGER NOT NULL,
  anahtar    TEXT NOT NULL,
  genislik   INTEGER NOT NULL,
  yukseklik  INTEGER NOT NULL,
  boyut      INTEGER NOT NULL,
  PRIMARY KEY (bolum_id, sira)
);

CREATE TABLE ilerleme (
  kullanici_id  INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
  bolum_id      INTEGER NOT NULL REFERENCES bolumler(id) ON DELETE CASCADE,
  seri_id       INTEGER NOT NULL REFERENCES seriler(id) ON DELETE CASCADE,
  konum         REAL NOT NULL DEFAULT 0,
  en_fazla      REAL NOT NULL DEFAULT 0,
  guncelleme    INTEGER NOT NULL,
  PRIMARY KEY (kullanici_id, bolum_id)
);
CREATE INDEX ilerleme_seri ON ilerleme (kullanici_id, seri_id, guncelleme);

CREATE TABLE abonelikler (
  kullanici_id  INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
  seri_id       INTEGER NOT NULL REFERENCES seriler(id) ON DELETE CASCADE,
  olusturma     INTEGER NOT NULL,
  PRIMARY KEY (kullanici_id, seri_id)
);

CREATE TABLE begeniler (
  kullanici_id  INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
  bolum_id      INTEGER NOT NULL REFERENCES bolumler(id) ON DELETE CASCADE,
  olusturma     INTEGER NOT NULL,
  PRIMARY KEY (kullanici_id, bolum_id)
);

CREATE TABLE yorumlar (
  id            INTEGER PRIMARY KEY,
  bolum_id      INTEGER NOT NULL REFERENCES bolumler(id) ON DELETE CASCADE,
  kullanici_id  INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
  metin         TEXT NOT NULL,
  durum         TEXT NOT NULL DEFAULT 'yayinda' CHECK (durum IN ('yayinda', 'gizli')),
  olusturma     INTEGER NOT NULL
);
CREATE INDEX yorumlar_bolum ON yorumlar (bolum_id, durum, olusturma);
CREATE INDEX yorumlar_zaman ON yorumlar (olusturma);

CREATE TABLE gunluk_okunma (
  seri_id  INTEGER NOT NULL REFERENCES seriler(id) ON DELETE CASCADE,
  gun      TEXT NOT NULL,                   -- YYYY-MM-DD (Türkiye saati)
  adet     INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (seri_id, gun)
);

-- Jeton defteri: bakiye = toplam(miktar). Satır silinmez, düzeltme yeni satırla yapılır.
CREATE TABLE cuzdan (
  id            INTEGER PRIMARY KEY,
  kullanici_id  INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
  miktar        INTEGER NOT NULL,
  neden         TEXT NOT NULL CHECK (neden IN ('satin_alma', 'kilit', 'bonus', 'iade', 'duzeltme')),
  referans      TEXT,
  olusturma     INTEGER NOT NULL
);
CREATE INDEX cuzdan_kullanici ON cuzdan (kullanici_id);

CREATE TABLE kilitler (
  kullanici_id  INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
  bolum_id      INTEGER NOT NULL REFERENCES bolumler(id) ON DELETE CASCADE,
  yontem        TEXT NOT NULL CHECK (yontem IN ('jeton', 'bilet', 'reklam', 'abonelik', 'hediye')),
  olusturma     INTEGER NOT NULL,
  PRIMARY KEY (kullanici_id, bolum_id)
);

CREATE TABLE bekle_biletleri (
  kullanici_id  INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
  seri_id       INTEGER NOT NULL REFERENCES seriler(id) ON DELETE CASCADE,
  hazir         INTEGER NOT NULL,
  PRIMARY KEY (kullanici_id, seri_id)
);

CREATE TABLE basvurular (
  id            INTEGER PRIMARY KEY,
  kullanici_id  INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
  portfolyo     TEXT NOT NULL DEFAULT '',
  seri_fikri    TEXT NOT NULL DEFAULT '',
  durum         TEXT NOT NULL DEFAULT 'yeni' CHECK (durum IN ('yeni', 'kabul', 'red')),
  olusturma     INTEGER NOT NULL
);
