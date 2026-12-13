ALTER TABLE bolumler ADD COLUMN aciklama TEXT NOT NULL DEFAULT '';

UPDATE bolumler
SET aciklama = CASE no
  WHEN 1 THEN 'Son Zindan’ın yüzüncü katında Zarkhul’un bir emeklilik dilekçesi daha reddedilir. Oysa tek hayali deniz kenarında bir çay bahçesi açmaktır.'
  WHEN 2 THEN 'Ela’nın Son Zindan’daki ilk sabahı üç başlı Pamuk’la başlar. Zarkhul’un antrenman programında ise kılıç ve büyü dersleri vardır.'
  WHEN 3 THEN 'Kahraman Kerem, Son Zindan’ın katlarını hızla geçerken Zarkhul emeklilik bavulunu hazırlar. Ela ise bu planın kendisi için ne anlama geldiğini düşünür.'
END
WHERE seri_id = (SELECT id FROM seriler WHERE slug = 'son-boss-emekli-olmak-istiyor')
  AND no IN (1, 2, 3)
  AND aciklama = '';
