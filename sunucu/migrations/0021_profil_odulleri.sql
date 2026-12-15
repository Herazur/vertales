-- Ödüller okuma geçmişinden bağımsızdır. Hesap silinirse onlar da silinir.
CREATE TABLE IF NOT EXISTS profil_odulleri (
  okur INTEGER NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
  odul TEXT NOT NULL,
  PRIMARY KEY (okur, odul)
);

-- Geçişten önce takılmış bir görünümü kullanmaya devam edebil.
INSERT OR IGNORE INTO profil_odulleri
SELECT okur, json_extract(veri,'$.karakter') FROM okur_ayar WHERE json_extract(veri,'$.karakter') != ''
UNION SELECT okur, json_extract(veri,'$.cerceve') FROM okur_ayar WHERE json_extract(veri,'$.cerceve') != '';

-- Günlük kaydı olmayan eski istemcilerin en yüksek ilerlemesini de say.
INSERT OR IGNORE INTO profil_odulleri
WITH profil_bitenler AS (
  SELECT kullanici_id AS okur, bolum_id FROM okuma_gunleri
  UNION SELECT kullanici_id, bolum_id FROM ilerleme WHERE en_fazla >= 0.95
),

-- İlk dağıtımda, daha sonra yeni bölüm gelse bile mevcut haklar kaybolmasın.
yayinda AS (
  SELECT b.id, b.no, s.id AS seri, s.durum FROM bolumler b JOIN seriler s ON s.id=b.seri_id
  WHERE s.bicim='webtoon' AND s.durum IN ('devam','tamamlandi') AND b.durum='yayinda'
    AND b.yayin <= unixepoch()*1000 AND b.sayfa_sayisi>0
), toplam AS (
  SELECT seri, MIN(no) AS ilk, COUNT(*) AS adet FROM yayinda GROUP BY seri
), okunan AS (
  SELECT p.okur, y.seri, MIN(y.no) AS ilk, COUNT(*) AS adet, y.durum
  FROM profil_bitenler p JOIN yayinda y ON y.id=p.bolum_id GROUP BY p.okur, y.seri
)
SELECT o.okur, o.seri || ':' || a.value FROM okunan o JOIN toplam t ON t.seri=o.seri
CROSS JOIN json_each('[1,2,3,4]') a
WHERE (a.value=1 AND o.ilk=t.ilk) OR (a.value=2 AND 2*o.adet>=t.adet)
 OR (a.value=3 AND o.adet=t.adet) OR (a.value=4 AND o.adet=t.adet AND o.durum='tamamlandi');
