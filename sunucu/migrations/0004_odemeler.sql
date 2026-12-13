-- Jeton satışları (Stripe). Kayıt hesap silinse de kalır; kullanıcı bağı boşalır, e-posta satış anındaki hâliyle saklanır.
CREATE TABLE odemeler (
  id            TEXT PRIMARY KEY,
  kullanici_id  INTEGER REFERENCES kullanicilar(id) ON DELETE SET NULL,
  eposta        TEXT NOT NULL,
  paket         TEXT NOT NULL,
  jeton         INTEGER NOT NULL,          -- bonus dahil yüklenecek jeton
  tutar         INTEGER NOT NULL,          -- kuruş
  para_birimi   TEXT NOT NULL,
  saglayici     TEXT NOT NULL DEFAULT 'stripe',
  oturum        TEXT,                      -- Stripe Checkout Session
  odeme         TEXT,                      -- Stripe PaymentIntent
  durum         TEXT NOT NULL DEFAULT 'bekliyor' CHECK (durum IN ('bekliyor', 'odendi', 'iptal', 'iade', 'itiraz')),
  onay          TEXT NOT NULL,             -- okurun onayladığı satış metni sürümü
  olusturma     INTEGER NOT NULL,
  odeme_zamani  INTEGER,
  iade_zamani   INTEGER
);
CREATE INDEX odemeler_kullanici ON odemeler (kullanici_id);
CREATE INDEX odemeler_olusturma ON odemeler (olusturma);
CREATE UNIQUE INDEX odemeler_oturum ON odemeler (oturum);
CREATE UNIQUE INDEX odemeler_odeme ON odemeler (odeme);

-- Bir ödeme cüzdana yalnızca bir kez yüklenir ve yalnızca bir kez geri alınır
CREATE UNIQUE INDEX cuzdan_odeme ON cuzdan (neden, referans) WHERE neden IN ('satin_alma', 'iade');
