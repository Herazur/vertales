-- Studio talepleri özeldir. Seri, bölüm ve cüzdan kayıtlarından bağımsızdır.
CREATE TABLE studio_talepler (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kullanici_id INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
  istek TEXT NOT NULL,
  tarz TEXT NOT NULL CHECK(tarz IN ('webtoon','manga','cizgi')),
  bolum INTEGER NOT NULL CHECK(bolum BETWEEN 1 AND 100),
  panel INTEGER NOT NULL CHECK(panel BETWEEN 1 AND 200),
  baslik TEXT NOT NULL,
  hikaye TEXT NOT NULL,
  notlar TEXT NOT NULL DEFAULT '',
  durum TEXT NOT NULL DEFAULT 'yeni' CHECK(durum IN ('yeni','incelemede','yanitlandi')),
  yanit TEXT NOT NULL DEFAULT '',
  olusturma INTEGER NOT NULL,
  guncelleme INTEGER NOT NULL,
  UNIQUE(kullanici_id, istek)
);
CREATE INDEX studio_sahip ON studio_talepler(kullanici_id, id DESC);
CREATE INDEX studio_durum ON studio_talepler(durum, id DESC);
