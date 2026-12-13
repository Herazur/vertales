-- Google tarafından doğrulanan sipariş no. Ham satın alma belirteci saklanmaz.
CREATE TABLE IF NOT EXISTS play_siparis (
  ozet TEXT PRIMARY KEY REFERENCES mobil_makbuz(ozet) ON DELETE CASCADE,
  siparis TEXT NOT NULL UNIQUE,
  kontrol INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS play_siparis_kontrol ON play_siparis(kontrol,ozet);