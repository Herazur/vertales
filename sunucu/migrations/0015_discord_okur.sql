-- Tek kullanımlık eşleştirme kodunun yalnızca özeti saklanır.
CREATE TABLE discord_okur_kodlari (
  uye TEXT PRIMARY KEY,
  ad TEXT NOT NULL,
  ozet TEXT UNIQUE NOT NULL,
  bitis INTEGER NOT NULL,
  okur INTEGER UNIQUE REFERENCES kullanicilar(id) ON DELETE CASCADE
);
CREATE INDEX discord_okur_sure ON discord_okur_kodlari(bitis);

-- Sadece botun bu özellik için oluşturduğu roller yönetilir.
CREATE TABLE discord_okur_rolleri (
  anahtar TEXT PRIMARY KEY,
  rol TEXT UNIQUE NOT NULL
);

CREATE TABLE discord_okur_baglari (
  uye TEXT PRIMARY KEY,
  okur INTEGER UNIQUE REFERENCES kullanicilar(id) ON DELETE SET NULL,
  bag TEXT UNIQUE NOT NULL,
  sonraki INTEGER NOT NULL DEFAULT 0,
  son INTEGER,
  hata INTEGER NOT NULL DEFAULT 0,
  unvan TEXT,
  aktif INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX discord_okur_sira ON discord_okur_baglari(sonraki);

-- Hem web hem mobil taraftaki hesap silme işlemi rol temizliğini sıraya alır.
CREATE TRIGGER discord_okur_ayir AFTER UPDATE OF okur ON discord_okur_baglari
WHEN NEW.okur IS NULL
BEGIN
  UPDATE discord_okur_baglari SET sonraki=0, son=NULL, hata=0, unvan=NULL, aktif=0 WHERE uye=NEW.uye;
END;

CREATE TRIGGER discord_okur_guncelle AFTER INSERT ON okuma_gunleri
BEGIN
  UPDATE discord_okur_baglari SET sonraki=0 WHERE okur=NEW.kullanici_id;
END;
