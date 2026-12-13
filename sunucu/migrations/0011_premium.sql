CREATE TABLE mobil_premium (
  ozet TEXT PRIMARY KEY, okur INTEGER REFERENCES kullanicilar(id) ON DELETE SET NULL,
  sistem TEXT NOT NULL, bitis INTEGER NOT NULL, kontrol INTEGER NOT NULL
);
CREATE INDEX mobil_premium_okur ON mobil_premium(okur, bitis);
CREATE TABLE mobil_gunluk (
  okur INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE, gun TEXT NOT NULL,
  bolum INTEGER NOT NULL, zaman INTEGER NOT NULL, PRIMARY KEY (okur,gun)
);
CREATE TABLE mobil_kampanya (
  ozet TEXT PRIMARY KEY, ad TEXT NOT NULL, baslangic INTEGER NOT NULL, bitis INTEGER NOT NULL,
  jeton INTEGER NOT NULL CHECK(jeton BETWEEN 1 AND 10000), kota INTEGER NOT NULL CHECK(kota>0)
);
CREATE TABLE mobil_kod_kullanim (
  ozet TEXT NOT NULL REFERENCES mobil_kampanya(ozet), okur INTEGER REFERENCES kullanicilar(id) ON DELETE SET NULL,
  zaman INTEGER NOT NULL, UNIQUE(ozet,okur)
);
CREATE TABLE mobil_kod_deneme (
  okur INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
  saat INTEGER NOT NULL, adet INTEGER NOT NULL, PRIMARY KEY(okur,saat)
);
