import { GUN_MS, GUN_KISA, trGun, trGunAnahtari } from "./yardimci.js";

export const BOLUM_XP = 10;
export const SEVIYE_XP = 100;
const GOREVLER = [{ gun: 3, xp: 20 }, { gun: 5, xp: 30 }];

const haftaBasi = t => trGunAnahtari(t - ((trGun(t) + 6) % 7) * GUN_MS);

// Map içinde her Türkiye günü için bitirilen bölüm sayısı var.
// Geçmiş haftaların puanı da aynı kuralla hesaplanır. Para veya ödül kaydı yazılmaz.
export function seviyeHesapla(bolumler, zaman) {
  const buHafta = haftaBasi(zaman);
  const bugun = trGunAnahtari(zaman);
  const haftalar = new Map();
  let bolumXP = 0, gorevXP = 0, haftaBolum = 0, haftaBonus = 0;
  for (const [tarih, adet] of bolumler) {
    if (tarih > bugun || adet <= 0) continue;
    const hafta = haftaBasi(Date.parse(tarih));
    const gun = (haftalar.get(hafta) || 0) + 1;
    haftalar.set(hafta, gun);
    const ek = GOREVLER.find(g => g.gun === gun)?.xp || 0;
    bolumXP += adet * BOLUM_XP;
    gorevXP += ek;
    if (hafta === buHafta) {
      haftaBolum += adet;
      haftaBonus += ek;
    }
  }

  const xp = bolumXP + gorevXP;
  const haftaGun = haftalar.get(buHafta) || 0;
  const oncekiHaftaGun = haftalar.get(haftaBasi(zaman - 7 * GUN_MS)) || 0;
  const haftaGunleri = Array.from({ length: 7 }, (_, i) => {
    const t = Date.parse(buHafta) + i * GUN_MS;
    const tarih = trGunAnahtari(t);
    return { t, ad: GUN_KISA[trGun(t)], bugun: tarih === bugun,
      okudu: tarih <= bugun && bolumler.get(tarih) > 0, gelecek: tarih > bugun };
  });
  const uygunGun = haftaGunleri.filter(g => !g.okudu && (g.bugun || g.gelecek)).length;
  const gorevler = GOREVLER.map(g => ({
    ...g, kalan: Math.max(0, g.gun - haftaGun), yetisir: haftaGun + uygunGun >= g.gun
  }));
  const siradaki = gorevler.find(g => g.kalan > 0);
  const haftaXP = haftaBolum * BOLUM_XP + haftaBonus;
  const seviye = Math.floor(xp / SEVIYE_XP) + 1;
  const bugunkuBolum = bolumler.get(bugun) || 0;
  const bugunXP = bugunkuBolum ? bugunkuBolum * BOLUM_XP + (GOREVLER.find(g => g.gun === haftaGun)?.xp || 0) : 0;
  return {
    xp, seviye, bolumXP, gorevXP, haftaXP, haftaBonus, haftaBolum, haftaGun, haftaGunleri, gorevler, siradaki,
    oncekiHaftaGun, seviyeAtladi: bugunXP > xp % SEVIYE_XP,
    seviyeIlerleme: xp % SEVIYE_XP, seviyeKalan: SEVIYE_XP - (xp % SEVIYE_XP)
  };
}

export function gorevMesaji(o) {
  const g = o.siradaki;
  if (!g) return "Bu haftanın iki görevini de tamamladın. Yeni görevler pazartesi başlıyor.";
  if (!g.yetisir) return "Bu haftaki XP’n sende kalır. Pazartesi yeni görevlerle başlayabilirsin.";
  if (o.bugun) return g.kalan === 1
    ? `Yarın bir bölüm bitirerek +${g.xp} XP kazanabilirsin.`
    : `Bugünkü okuman kaydedildi. +${g.xp} XP için ${g.kalan} farklı gün daha oku.`;
  if (g.kalan === 1) return `Bugün bir bölüm bitir, +${g.xp} XP kazan.`;
  return `Bugün bir bölüm bitir. +${g.xp} XP için ${g.kalan} ayrı günde okuman yeterli.`;
}
