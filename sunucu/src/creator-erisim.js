// Creator Premium erişimi üyeliğin süresiyle sınırlıdır ve günlük hakkı tüketmez.
// Parametreler kod içindeki sabit SQL sütunları veya numaralı sorgu değişkenleridir.
export const creatorErisim = (bolum, okur, zaman) => `EXISTS (
  SELECT 1 FROM creator_bolumler cb WHERE cb.yayin_id=${bolum} AND cb.model IN ('premium','erken')
  AND (EXISTS (SELECT 1 FROM web_premium wp WHERE wp.okur=${okur} AND wp.durum='active' AND wp.bitis>${zaman})
    OR EXISTS (SELECT 1 FROM mobil_premium mp WHERE mp.okur=${okur} AND mp.bitis>${zaman}))
)`;
