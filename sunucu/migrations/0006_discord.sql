ALTER TABLE seriler ADD COLUMN discord_rol_id TEXT;
CREATE UNIQUE INDEX seriler_discord_rol ON seriler (discord_rol_id) WHERE discord_rol_id IS NOT NULL;
ALTER TABLE yorumlar ADD COLUMN onay_bekliyor INTEGER NOT NULL DEFAULT 0 CHECK (onay_bekliyor IN (0, 1));

CREATE TABLE duyurular (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  baslik      TEXT NOT NULL,
  metin       TEXT NOT NULL,
  yayin       INTEGER NOT NULL,
  kaldirildi  INTEGER
);

CREATE TABLE discord_ayarlar (
  id             INTEGER PRIMARY KEY CHECK (id = 1),
  baslangic      INTEGER,
  kilit          INTEGER NOT NULL DEFAULT 0,
  menu_mesaj_id  TEXT,
  menu_kanal_id  TEXT,
  menu_icerik    TEXT
);
INSERT INTO discord_ayarlar (id) VALUES (1);

CREATE TABLE discord_bildirimleri (
  olay          TEXT PRIMARY KEY,
  tur           TEXT NOT NULL,
  kanal_id      TEXT,
  mesaj_id      TEXT,
  icerik        TEXT,
  atlandi       INTEGER NOT NULL DEFAULT 0,
  yayimlandi    INTEGER NOT NULL DEFAULT 0,
  surum         INTEGER NOT NULL DEFAULT 0,
  deneme        INTEGER NOT NULL DEFAULT 0,
  tekrar        INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE discord_site_hatalari (
  zaman   INTEGER PRIMARY KEY,
  adet    INTEGER NOT NULL DEFAULT 1
);
