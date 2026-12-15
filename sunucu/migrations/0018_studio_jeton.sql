-- Önceki kart siparişlerini 1K olarak koru. Jeton siparişinde tutar eşdeğer
-- kart liste fiyatıdır, cüzdandan çekilen miktar yalnızca jeton alanındadır.
ALTER TABLE studio_siparisler ADD COLUMN kalite TEXT NOT NULL DEFAULT '1K' CHECK(kalite IN ('1K','2K','4K','8K'));
ALTER TABLE studio_siparisler ADD COLUMN yontem TEXT NOT NULL DEFAULT 'kart' CHECK(yontem IN ('kart','jeton'));
ALTER TABLE studio_siparisler ADD COLUMN jeton INTEGER NOT NULL DEFAULT 0 CHECK(jeton >= 0);
CREATE UNIQUE INDEX cuzdan_studio ON cuzdan(referans) WHERE neden='duzeltme' AND referans GLOB 'studio:*';
