-- İzin dilim sırasına değil, seçilen görselin kendisine aittir.
CREATE TABLE sahne_kartlari (
  bolum_id INTEGER NOT NULL,
  sira INTEGER NOT NULL,
  anahtar TEXT NOT NULL,
  PRIMARY KEY (bolum_id, sira),
  FOREIGN KEY (bolum_id, sira) REFERENCES bolum_sayfalari (bolum_id, sira) ON DELETE CASCADE
);
