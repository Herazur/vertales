import { discordIstegi, discordKimligi } from "./discord-api.js";
import { secilebilirRol } from "./discord-roller.js";
import { okurRolleriAcik, okurRolleri, okurUnvanlari, aktifRol } from "./discord-okur.js";
import { seviyeHesapla } from "./okur-seviyesi.js";
import { GUN_MS, trGun, trGunAnahtari, TR_FARK } from "./yardimci.js";

// Discord'un beş dakikalık mevcut görev kilidi altında çalışır.
// Yalnızca bu entegrasyonun oluşturup kimliğini kaydettiği rollere dokunur.
async function hazirla(env) {
  const yol = `/guilds/${env.DISCORD_SUNUCU_ID}/roles`;
  const [mevcut, kayit] = await Promise.all([
    discordIstegi(env, yol), env.DB.prepare("SELECT anahtar,rol FROM discord_okur_rolleri").all()
  ]);
  const ids = new Map(kayit.results.map(x => [x.anahtar, x.rol]));
  for (const r of [...okurUnvanlari, aktifRol]) {
    let rol = mevcut.find(x => x.id === ids.get(r.anahtar));
    if (!rol) {
      rol = await discordIstegi(env, yol, "POST", {
        name: r.ad, permissions: "0", hoist: false, mentionable: false,
        colors: { primary_color: r.renk, secondary_color: null, tertiary_color: null }
      });
      if (!discordKimligi(rol?.id)) throw Error("Discord rolü oluşturulamadı.");
      await env.DB.prepare(`INSERT INTO discord_okur_rolleri(anahtar,rol) VALUES(?,?)
        ON CONFLICT(anahtar) DO UPDATE SET rol=excluded.rol`).bind(r.anahtar, rol.id).run();
      ids.set(r.anahtar, rol.id);
    }
    if (!secilebilirRol(rol, env.DISCORD_SUNUCU_ID) || rol.name !== r.ad) throw Error("Okur rolünün yetkileri veya adı değişti.");
  }
  return ids;
}

async function uyeRolleri(env, bag, roller, simdi) {
  if (!discordKimligi(bag.uye)) throw Error("Geçersiz Discord üyesi.");
  const yol = `/guilds/${env.DISCORD_SUNUCU_ID}/members/${bag.uye}`;
  let uye;
  try { uye = await discordIstegi(env, yol); }
  catch (hata) {
    if (hata.durum === 404 && hata.kod === 10007) return null;
    throw hata;
  }
  if (uye.user?.id !== bag.uye || !Array.isArray(uye.roles)) throw Error("Üye doğrulanamadı.");
  const hedef = new Set();
  let unvan, aktif;
  if (bag.okur) {
    const { results } = await env.DB.prepare(`SELECT gun,COUNT(*) n FROM okuma_gunleri
      WHERE kullanici_id=? AND gun<=? GROUP BY gun`).bind(bag.okur, trGunAnahtari(simdi)).all();
    const o = seviyeHesapla(new Map(results.map(r => [r.gun, r.n])), simdi);
    ({ unvan, aktif } = okurRolleri(o));
    hedef.add(roller.get(unvan.anahtar));
    if (aktif) hedef.add(roller.get(aktifRol.anahtar));
  }
  for (const rol of hedef) {
    if (!uye.roles.includes(rol)) await discordIstegi(env, `${yol}/roles/${rol}`, "PUT");
  }
  for (const rol of roller.values()) {
    if (!hedef.has(rol) && uye.roles.includes(rol)) await discordIstegi(env, `${yol}/roles/${rol}`, "DELETE");
  }
  return bag.okur ? { unvan: unvan.anahtar, aktif: Number(aktif) } : null;
}

export async function discordOkurlariEsitle(env, simdi) {
  if (!okurRolleriAcik(env)) return;
  const db = env.DB;
  await db.prepare("DELETE FROM discord_okur_kodlari WHERE bitis<=?").bind(simdi).run();
  const roller = await hazirla(env);
  const { results } = await db.prepare(`SELECT uye,okur,bag,sonraki FROM discord_okur_baglari
    WHERE sonraki<=? ORDER BY sonraki,son LIMIT 6`).bind(simdi).all();
  const pazartesi = Date.parse(trGunAnahtari(simdi)) - TR_FARK + (7 - (trGun(simdi) + 6) % 7) * GUN_MS;
  for (const bag of results) {
    // İşlem sırasında gelen okuma veya bağlantı kesme işlemi sıradan silinmesin.
    const kilit = simdi + 240000;
    const r = await db.prepare("UPDATE discord_okur_baglari SET sonraki=? WHERE bag=? AND sonraki=? AND okur IS ?")
      .bind(kilit, bag.bag, bag.sonraki, bag.okur).run();
    if (!r.meta.changes) continue;
    try {
      const sonuc = await uyeRolleri(env, bag, roller, simdi);
      if (!sonuc) {
        await db.prepare("DELETE FROM discord_okur_baglari WHERE bag=? AND okur IS ?").bind(bag.bag, bag.okur).run();
      } else {
        await db.prepare(`UPDATE discord_okur_baglari SET son=?,sonraki=?,unvan=?,aktif=?,hata=0
          WHERE bag=? AND sonraki=? AND okur=?`)
          .bind(simdi, Math.min(simdi + GUN_MS, pazartesi), sonuc.unvan, sonuc.aktif, bag.bag, kilit, bag.okur).run();
      }
    } catch (hata) {
      await db.prepare("UPDATE discord_okur_baglari SET hata=1,sonraki=? WHERE bag=? AND sonraki=?")
        .bind(simdi + Math.max(300000, hata.bekleme || 0), bag.bag, kilit).run();
      console.warn(JSON.stringify({ olay: "discord_okur_rol_hatasi", durum: hata.durum || "baglanti" }));
      if (hata.durum === 429) break;
    }
  }
}
