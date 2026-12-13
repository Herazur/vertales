-- Tarayıcıdaki onaydan uygulamaya yalnızca tek kullanımlık kod döner.
CREATE TABLE mobil_kodlar (
  ozet TEXT PRIMARY KEY,
  kanit TEXT NOT NULL,
  kullanici_id INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
  bitis INTEGER NOT NULL
);
CREATE INDEX mobil_sure ON mobil_kodlar(bitis);
ALTER TABLE okur_iletileri ADD COLUMN expo_bilet TEXT;
ALTER TABLE okur_iletileri ADD COLUMN kontrol INTEGER;
CREATE INDEX expo_kontrol ON okur_iletileri(kontrol) WHERE expo_bilet IS NOT NULL;
