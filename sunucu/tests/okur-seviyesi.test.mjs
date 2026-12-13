import { test } from "node:test";
import assert from "node:assert/strict";
import { seviyeHesapla, gorevMesaji } from "../src/okur-seviyesi.js";
import { okumaOzeti } from "../src/sayfalar/okur-merkezi.js";
import { ortamiKur } from "./ortam.mjs";

const gun = n => `2026-12-${14 + n}`;
const tarih = n => Date.parse(gun(n) + "T09:00:00Z");
const ozet = (gunler, zaman = tarih(6)) => seviyeHesapla(new Map(gunler.map(n => [gun(n), 1])), zaman);

test("Aynı sayıda bölümü farklı günlerde okumak haftalık görev kazandırır", () => {
  const tek = seviyeHesapla(new Map([[gun(0), 5]]), tarih(6));
  const uc = ozet([0, 2, 4], tarih(4));
  const bes = ozet([0, 1, 2, 4, 6]);
  assert.deepEqual([tek.haftaGun, tek.xp, tek.gorevXP], [1, 50, 0]);
  assert.deepEqual([uc.haftaGun, uc.xp, uc.gorevXP, uc.siradaki.kalan], [3, 50, 20, 2]);
  assert.deepEqual([bes.xp, bes.gorevXP, bes.seviye, bes.seviyeIlerleme], [100, 50, 2, 0]);
  assert.equal(bes.siradaki, undefined);
  assert.equal(bes.seviyeAtladi, true);
  assert.equal(uc.seviyeAtladi, false);
  assert.match(gorevMesaji(bes), /iki görevini de tamamladın/);
  const yedi = ozet([0, 1, 2, 3, 4, 5, 6]);
  assert.equal(yedi.gorevXP, 50);
  assert.equal(yedi.seviyeKalan, 80);
});

test("Pazar gecesi 00.00 Türkiye saatiyle sadece haftanın sayaçları sıfırlanır", () => {
  const sinir = Date.parse("2026-12-20T21:00:00Z");
  const gunler = [0, 2, 3, 4, 6];
  const pazar = ozet(gunler, sinir - 1), pazartesi = ozet(gunler, sinir);
  assert.equal(pazar.haftaXP, 100);
  assert.equal(pazar.haftaGunleri[6].bugun, true);
  assert.equal(pazartesi.haftaGunleri[0].bugun, true);
  assert.equal(pazartesi.haftaGun, 0);
  assert.equal(pazartesi.haftaXP, 0);
  assert.equal(pazartesi.xp, pazar.xp);
  assert.equal(pazartesi.seviye, 2);
  assert.equal(pazartesi.seviyeAtladi, false);
  assert.equal(pazartesi.siradaki.kalan, 3);
});

test("Yeni yıl haftayı bölmez ve gelecekteki kayıt XP sayılmaz", () => {
  const bolumler = new Map([["2026-12-30", 1], ["2026-12-31", 1], ["2027-01-01", 1], ["2027-01-02", 30]]);
  const o = seviyeHesapla(bolumler, Date.parse("2027-01-01T18:00:00Z"));
  assert.deepEqual([o.xp, o.haftaGun, o.haftaXP], [50, 3, 50]);
  assert.equal(o.haftaGunleri[5].okudu, false);
});

test("Bugün, yarın ve bu haftaya yetişmeyen bir hedef için öneri değişir", () => {
  const ara = ozet([0, 2], tarih(3));
  const tamam = ozet([0, 2], tarih(2));
  assert.match(gorevMesaji({ ...ara, bugun: false }), /Bugün bir bölüm bitir/);
  assert.match(gorevMesaji({ ...tamam, bugun: true }), /Yarın bir bölüm/);
  const sonGun = ozet([0], tarih(6));
  assert.equal(sonGun.siradaki.yetisir, false);
  assert.match(gorevMesaji(sonGun), /Pazartesi/);
  assert.doesNotMatch(gorevMesaji(sonGun), /yarın|daha oku/i);
});

test("Kişisel hedefleri değiştirmek, geçmişi temizlemek veya ekranı yenilemek XP üretmez", async t => {
  const x = await ortamiKur(t);
  x.sqlite.exec(`INSERT INTO seriler(id,slug,ad,yazar,durum,gun,olusturma,guncelleme)
      VALUES(1,'seri','Seri','Yazar','devam',1,0,0);
    INSERT INTO bolumler(id,seri_id,no,durum,yayin,sayfa_sayisi,olusturma) VALUES(1,1,1,'yayinda',1,1,0);
    INSERT INTO ilerleme VALUES(1,1,1,1,1,1);`);
  for (const n of [0, 2, 3, 4, 5]) x.sqlite.prepare("INSERT INTO okuma_gunleri VALUES(1,?,1)").run(gun(n));
  const c = { env: x.env, kullanici: { id: 1 } };
  const ilk = await okumaOzeti(c, tarih(5));
  assert.equal(ilk.xp, 100);
  x.sqlite.exec(`INSERT INTO okur_ayar(okur, hedef) VALUES (1, 15);
      INSERT INTO okur_tercih VALUES(1,1,1); DELETE FROM ilerleme;`);
  for (let n = 0; n < 2; n++) {
    const sonra = await okumaOzeti(c, tarih(5));
    assert.equal(sonra.xp, ilk.xp);
    assert.equal(sonra.haftaBonus, 50);
    assert.equal(sonra.hedef, 15);
  }
  assert.deepEqual(x.cuzdan(), []);
});
