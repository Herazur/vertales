CREATE TABLE creator_projeler (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sahip INTEGER REFERENCES kullanicilar(id) ON DELETE SET NULL,
  talep INTEGER UNIQUE REFERENCES studio_talepler(id) ON DELETE SET NULL,
  ad TEXT NOT NULL,
  imza TEXT NOT NULL DEFAULT '',
  ozet TEXT NOT NULL DEFAULT '',
  durum TEXT NOT NULL CHECK(durum IN ('taslak','uretim','teslim','revizyon','onay','ozel','basvuru','ret','yayinda')),
  surum INTEGER NOT NULL DEFAULT 1,
  teslim INTEGER NOT NULL DEFAULT 0,
  adim INTEGER NOT NULL DEFAULT 0,
  islem TEXT NOT NULL UNIQUE,
  seri INTEGER UNIQUE REFERENCES seriler(id) ON DELETE SET NULL,
  zaman INTEGER NOT NULL
);
CREATE INDEX creator_sahip ON creator_projeler(sahip,zaman);
CREATE TABLE creator_bolumler (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  proje INTEGER NOT NULL REFERENCES creator_projeler(id) ON DELETE CASCADE,
  no INTEGER NOT NULL CHECK(no BETWEEN 1 AND 100),
  ad TEXT NOT NULL DEFAULT '',
  model TEXT NOT NULL DEFAULT 'premium' CHECK(model IN ('ucretsiz','premium','jeton','erken')),
  fiyat INTEGER NOT NULL DEFAULT 5 CHECK(fiyat IN (0,5,10,15,20,30)),
  gun INTEGER NOT NULL DEFAULT 7 CHECK(gun BETWEEN 1 AND 365),
  yayin_id INTEGER UNIQUE REFERENCES bolumler(id) ON DELETE SET NULL,
  UNIQUE(proje,no),
  CHECK((model='ucretsiz')=(fiyat=0))
);
CREATE TABLE creator_paneller (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  bolum INTEGER NOT NULL REFERENCES creator_bolumler(id) ON DELETE CASCADE,
  surum INTEGER NOT NULL,
  sira INTEGER NOT NULL,
  anahtar TEXT NOT NULL,
  genislik INTEGER NOT NULL,
  yukseklik INTEGER NOT NULL,
  boyut INTEGER NOT NULL,
  UNIQUE(bolum,surum,sira)
);
CREATE INDEX creator_dosya ON creator_paneller(anahtar);
CREATE TABLE creator_gecmis (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  proje INTEGER NOT NULL REFERENCES creator_projeler(id) ON DELETE CASCADE,
  surum INTEGER NOT NULL,
  islem TEXT NOT NULL,
  aciklama TEXT NOT NULL,
  zaman INTEGER NOT NULL
);
CREATE INDEX creator_gecmis_proje ON creator_gecmis(proje,id);

-- Yalnızca muhasebe taslağı. Cüzdan bağlantısı veya ödeme emri yoktur.
CREATE TABLE creator_gelir_taslak (
  kaynak TEXT NOT NULL CHECK(kaynak IN ('jeton','premium')),
  olay TEXT NOT NULL,
  seri INTEGER NOT NULL REFERENCES seriler(id) ON DELETE CASCADE,
  uretici INTEGER REFERENCES kullanicilar(id) ON DELETE SET NULL,
  donem TEXT NOT NULL,
  net_kurus INTEGER NOT NULL CHECK(net_kurus>=0),
  sahip_kurus INTEGER NOT NULL CHECK(sahip_kurus BETWEEN 0 AND net_kurus),
  vertales_kurus INTEGER NOT NULL CHECK(vertales_kurus=net_kurus-sahip_kurus),
  inceleme_sonu INTEGER NOT NULL,
  PRIMARY KEY(kaynak,olay,seri)
);
CREATE UNIQUE INDEX creator_tek_satis ON creator_gelir_taslak(olay) WHERE kaynak='jeton';

-- Hesap silinirken aynı panel birden fazla sürümde bulunabilir.
-- D1 işlemi tamamlandıktan sonra R2 temizliği, kalan referansları tekrar denetler.
CREATE TABLE creator_silinecek (anahtar TEXT PRIMARY KEY);
CREATE TRIGGER creator_panel_sil AFTER DELETE ON creator_paneller
WHEN NOT EXISTS(SELECT 1 FROM creator_paneller WHERE anahtar=OLD.anahtar)
BEGIN
  INSERT OR IGNORE INTO creator_silinecek(anahtar) VALUES(OLD.anahtar);
END;
CREATE TRIGGER creator_panel_degistir AFTER UPDATE OF anahtar ON creator_paneller
WHEN OLD.anahtar!=NEW.anahtar AND NOT EXISTS(SELECT 1 FROM creator_paneller WHERE anahtar=OLD.anahtar)
BEGIN
  INSERT OR IGNORE INTO creator_silinecek(anahtar) VALUES(OLD.anahtar);
END;
CREATE TRIGGER creator_hesap_sil AFTER UPDATE OF sahip ON creator_projeler
WHEN NEW.sahip IS NULL AND NEW.durum!='yayinda'
BEGIN
  DELETE FROM creator_projeler WHERE id=NEW.id;
END;
