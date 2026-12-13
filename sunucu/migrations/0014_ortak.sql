-- Keep the prior API and all existing records intact.
CREATE TABLE oturum_bilgi(kimlik TEXT PRIMARY KEY REFERENCES oturumlar(kimlik) ON DELETE CASCADE, kanal TEXT NOT NULL, etiket TEXT NOT NULL UNIQUE);
CREATE TABLE okur_tercih(okur INTEGER PRIMARY KEY REFERENCES kullanicilar(id) ON DELETE CASCADE,hafta INTEGER NOT NULL DEFAULT 60, ay INTEGER NOT NULL DEFAULT 240);
CREATE TABLE okur_dakika(okur INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE, cihaz TEXT NOT NULL, gun TEXT NOT NULL, saniye INTEGER NOT NULL, PRIMARY KEY(okur,cihaz,gun));
CREATE INDEX dakika_gun ON okur_dakika(gun,okur);
CREATE VIEW okur_toplam AS SELECT okur,gun,MIN(86400,SUM(saniye)) saniye FROM (SELECT okur,gun,saniye FROM okur_sure UNION ALL SELECT okur,gun,saniye FROM okur_dakika) GROUP BY okur,gun;
CREATE TABLE okur_temizlik(okur INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,bolum INTEGER NOT NULL REFERENCES bolumler(id) ON DELETE CASCADE,zaman INTEGER NOT NULL,PRIMARY KEY(okur,bolum));
CREATE TABLE okur_silinen(okur INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,bolum INTEGER NOT NULL REFERENCES bolumler(id) ON DELETE CASCADE,konum INTEGER NOT NULL,zaman INTEGER NOT NULL,PRIMARY KEY(okur,bolum,konum));
CREATE TABLE web_fatura(kod TEXT PRIMARY KEY,okur INTEGER REFERENCES kullanicilar(id) ON DELETE SET NULL,donem INTEGER NOT NULL,para INTEGER NOT NULL,durum TEXT NOT NULL);
CREATE TABLE web_denetim(id INTEGER PRIMARY KEY,yonetici INTEGER REFERENCES kullanicilar(id) ON DELETE SET NULL,islem TEXT NOT NULL,zaman INTEGER NOT NULL);
CREATE TABLE web_tik(duyuru INTEGER NOT NULL REFERENCES web_bildirim(id) ON DELETE CASCADE,okur INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,PRIMARY KEY(duyuru,okur));
CREATE TABLE web_gorev(ad TEXT PRIMARY KEY, sonuc TEXT NOT NULL,zaman INTEGER NOT NULL);
CREATE INDEX web_okuma_gun ON okuma_gunleri(gun,kullanici_id);
CREATE INDEX okur_goruldu_zaman ON okur_goruldu(okur,zaman);
