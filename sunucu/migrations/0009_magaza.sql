ALTER TABLE kullanicilar ADD COLUMN apple_sub TEXT;
ALTER TABLE kullanicilar ADD COLUMN apple_yetki TEXT;
CREATE UNIQUE INDEX kullanicilar_apple_sub ON kullanicilar(apple_sub);

CREATE TABLE mobil_kimlikler (
  ozet TEXT PRIMARY KEY,
  bitis INTEGER NOT NULL
);
CREATE INDEX mobil_kimlik_bitis ON mobil_kimlikler(bitis);
CREATE TABLE mobil_alisveris (
  kullanici_id INTEGER PRIMARY KEY REFERENCES kullanicilar(id) ON DELETE CASCADE,
  kod TEXT NOT NULL UNIQUE
);
-- Hesap silinse bile aynı işlemin başka hesaba aktarılmasını engelle.
CREATE TABLE mobil_makbuz (
  ozet TEXT PRIMARY KEY,
  kullanici_id INTEGER REFERENCES kullanicilar(id) ON DELETE SET NULL,
  platform TEXT NOT NULL CHECK(platform IN ('android','ios')),
  urun TEXT NOT NULL,
  jeton INTEGER NOT NULL CHECK(jeton>0),
  olusturma INTEGER NOT NULL,
  iade INTEGER
);
CREATE INDEX mobil_makbuz_kullanici ON mobil_makbuz(kullanici_id);
CREATE TABLE mobil_engel (
  okur INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
  engel INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
  PRIMARY KEY(okur,engel), CHECK(okur<>engel)
);
CREATE TABLE mobil_sikayet (
  yorum INTEGER NOT NULL REFERENCES yorumlar(id) ON DELETE CASCADE,
  okur INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
  zaman INTEGER NOT NULL,
  cozum INTEGER,
  PRIMARY KEY(yorum,okur)
);
CREATE TABLE mobil_olcum (
  gun TEXT NOT NULL, sistem TEXT NOT NULL, surum TEXT NOT NULL,
  olay TEXT NOT NULL, adet INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY(gun,sistem,surum,olay)
);
