ALTER TABLE odemeler ADD COLUMN test INTEGER NOT NULL DEFAULT 0 CHECK (test IN (0, 1));
ALTER TABLE odemeler ADD COLUMN devam TEXT NOT NULL DEFAULT '';
UPDATE odemeler SET test = 1 WHERE oturum GLOB 'cs_test_*';
