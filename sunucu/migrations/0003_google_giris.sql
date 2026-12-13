ALTER TABLE kullanicilar ADD COLUMN google_sub TEXT;
CREATE UNIQUE INDEX kullanicilar_google_sub ON kullanicilar (google_sub);

CREATE TABLE google_islemleri (
  kimlik TEXT PRIMARY KEY,
  asama  TEXT NOT NULL CHECK (asama IN ('giris', 'bagla', 'kayit')),
  veri   TEXT NOT NULL,
  bitis  INTEGER NOT NULL
);
CREATE INDEX google_islemleri_bitis ON google_islemleri (bitis);
