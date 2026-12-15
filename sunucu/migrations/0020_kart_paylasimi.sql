-- Önceden seçilen sayfaların izni korunur. Kayıt yoksa seri türü belirler.
ALTER TABLE sahne_kartlari ADD COLUMN paylas INTEGER NOT NULL DEFAULT 1 CHECK (paylas IN (0, 1));
