-- Günleri Türkiye saatine göre kaydet. Aynı gün, cihaz sayısından bağımsız olarak tek damga kazandırır.
CREATE TABLE giris_gunleri (
  kullanici_id INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
  gun TEXT NOT NULL,
  PRIMARY KEY (kullanici_id, gun)
);
CREATE TABLE okuma_gunleri (
  kullanici_id INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
  gun TEXT NOT NULL,
  bolum_id INTEGER NOT NULL REFERENCES bolumler(id) ON DELETE CASCADE,
  PRIMARY KEY (kullanici_id, gun, bolum_id)
);
CREATE TABLE davet_kodlari (
  kullanici_id INTEGER PRIMARY KEY REFERENCES kullanicilar(id) ON DELETE CASCADE,
  kod TEXT NOT NULL UNIQUE
);
CREATE TABLE davetler (
  yeni INTEGER PRIMARY KEY REFERENCES kullanicilar(id) ON DELETE CASCADE,
  davetci INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
  kimlik TEXT NOT NULL UNIQUE,
  odul_zamani INTEGER,
  CHECK (davetci != yeni)
);
CREATE INDEX davetler_davetci ON davetler(davetci);
CREATE UNIQUE INDEX cuzdan_okur_odulu ON cuzdan(kullanici_id, referans)
  WHERE neden = 'bonus' AND (referans GLOB 'davet:*' OR referans GLOB 'damga:*');

-- Günler önce oluşturulan taslak ilk yayımlandığında da abonelere duyurulur.
ALTER TABLE bolumler ADD COLUMN ilk_yayim INTEGER;

-- Bir tarayıcı yalnızca bir hesap için bildirim alır.
CREATE TABLE okur_kanallari (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kullanici_id INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
  tur TEXT NOT NULL CHECK (tur IN ('push', 'eposta')),
  adres TEXT NOT NULL UNIQUE,
  anahtarlar TEXT,
  oturum TEXT REFERENCES oturumlar(kimlik) ON DELETE CASCADE,
  onay TEXT,
  baslangic INTEGER NOT NULL
);
CREATE INDEX kanallar_oturum ON okur_kanallari(oturum);
CREATE INDEX kanallar_okur ON okur_kanallari(kullanici_id, tur);
CREATE TABLE okur_iletileri (
  kanal INTEGER NOT NULL REFERENCES okur_kanallari(id) ON DELETE CASCADE,
  bolum_id INTEGER NOT NULL REFERENCES bolumler(id) ON DELETE CASCADE,
  tur TEXT NOT NULL,
  deneme INTEGER NOT NULL DEFAULT 1,
  tekrar INTEGER,
  PRIMARY KEY(kanal, bolum_id, tur)
);
