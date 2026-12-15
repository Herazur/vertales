-- Sipariş ve üretim talebi ayrıdır. Taslak sadece ödeme doğrulanınca talebe dönüşür.
CREATE TABLE studio_siparisler (
  id TEXT PRIMARY KEY,
  kullanici_id INTEGER REFERENCES kullanicilar(id) ON DELETE SET NULL,
  istek TEXT NOT NULL,
  taslak TEXT,
  tutar INTEGER NOT NULL CHECK(tutar > 0),
  tarife TEXT NOT NULL,
  test INTEGER NOT NULL CHECK(test IN (0,1)),
  oturum TEXT UNIQUE,
  odeme TEXT UNIQUE,
  durum TEXT NOT NULL DEFAULT 'bekliyor' CHECK(durum IN ('bekliyor','isleniyor','odendi','iptal','iade','itiraz')),
  olusturma INTEGER NOT NULL,
  kontrol INTEGER NOT NULL DEFAULT 0,
  odeme_zamani INTEGER,
  UNIQUE(kullanici_id, istek)
);
CREATE INDEX studio_odeme_durum ON studio_siparisler(durum, olusturma);
CREATE TRIGGER studio_hesap_sil AFTER UPDATE OF kullanici_id ON studio_siparisler
WHEN NEW.kullanici_id IS NULL
BEGIN
  UPDATE studio_siparisler SET taslak=NULL WHERE id=NEW.id;
END;
