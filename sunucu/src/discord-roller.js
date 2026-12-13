import { discordIstegi, discordKimligi, discordMesajiSil, discordNonce, etiketsiz, mesajYolu } from "./discord-api.js";

import { okurRolleriAcik } from "./discord-okur.js";

const SAYFA_BOYUTU = 25;
const rolYolu = sunucu => `/guilds/${sunucu}/roles`;
export const secilebilirRol = (rol, sunucu) => rol && rol.id !== sunucu && !rol.managed && rol.permissions === "0";

export function rolMenusu(seriler, sayfa = 0) {
  const roller = seriler.filter(s => discordKimligi(s.discord_rol_id));
  const sonSayfa = Math.max(0, Math.ceil(roller.length / SAYFA_BOYUTU) - 1);
  const sayfaNo = Math.min(Math.max(sayfa, 0), sonSayfa);
  const secenekler = roller.slice(sayfaNo * SAYFA_BOYUTU, (sayfaNo + 1) * SAYFA_BOYUTU);
  if (!secenekler.length) return { content: "Seri rolleri henüz hazır değil.", components: [], allowed_mentions: etiketsiz };
  const components = [{ type: 1, components: [{ type: 3, custom_id: "vertales:rol", placeholder: "Bir seri seç",
    options: secenekler.map(s => ({ label: s.ad.slice(0, 100), value: s.discord_rol_id })) }] }];
  if (sonSayfa) {
    components.push({ type: 1, components: [
      { type: 2, style: 2, label: "Önceki", custom_id: `vertales:roller:${sayfaNo - 1}`, disabled: sayfaNo === 0 },
      { type: 2, style: 2, label: "Sonraki", custom_id: `vertales:roller:${sayfaNo + 1}`, disabled: sayfaNo === sonSayfa }
    ] });
  }
  return { content: `Hangi serileri takip ediyorsun? Rolü almak veya bırakmak için bir seri seç.${sonSayfa ? ` (${sayfaNo + 1}/${sonSayfa + 1})` : ""}`,
    components, allowed_mentions: etiketsiz };
}

export async function discordRolleriniEsitle(env, ayar, seriler) {
  const sunucu = env.DISCORD_SUNUCU_ID;
  const kanal = env.DISCORD_ROL_KANALI_ID;
  if (!discordKimligi(sunucu) || !discordKimligi(kanal)) return;
  const roller = new Map((await discordIstegi(env, rolYolu(sunucu))).map(r => [r.id, r]));
  let olusturulan = 0;
  for (const seri of seriler) {
    const mevcut = roller.get(seri.discord_rol_id);
    if (mevcut) {
      if (!secilebilirRol(mevcut, sunucu)) seri.discord_rol_id = null;
      continue;
    }
    if (olusturulan >= 4) continue;
    const onceki = seri.discord_rol_id;
    seri.discord_rol_id = null;
    const rol = await discordIstegi(env, rolYolu(sunucu), "POST", { name: seri.ad.slice(0, 100), permissions: "0", mentionable: false });
    olusturulan++;
    const { meta } = await env.DB.prepare("UPDATE seriler SET discord_rol_id = ? WHERE id = ? AND discord_rol_id IS ?")
      .bind(rol.id, seri.id, onceki).run();
    if (meta.changes) seri.discord_rol_id = rol.id;
    else await discordIstegi(env, `${rolYolu(sunucu)}/${rol.id}`, "DELETE");
  }
  const menu = {
    content: "Hangi serileri takip ediyorsun? Bildirim rollerini almak veya bırakmak için menüyü aç.",
    components: [{ type: 1, components: [{ type: 2, style: 1, label: "Seri rollerini yönet", custom_id: "vertales:roller:0" }] }],
    allowed_mentions: etiketsiz
  };
  if (okurRolleriAcik(env)) {
    menu.content += "\nVertales hesabını bağla, seviye ve haftalık okur rollerini otomatik kazan.";
    menu.components[0].components.push({ type: 2, style: 2, label: "Okur avantajları", custom_id: "vertales:okur" });
  }
  const icerik = JSON.stringify(menu);
  let mesaj = ayar.menu_mesaj_id;
  if (mesaj && ayar.menu_kanal_id !== kanal) {
    await discordMesajiSil(env, ayar.menu_kanal_id, mesaj);
    mesaj = null;
  }
  if (mesaj && ayar.menu_icerik === icerik) return;
  if (mesaj) {
    try { await discordIstegi(env, mesajYolu(kanal, mesaj), "PATCH", menu); }
    catch (hata) {
      if (hata.durum !== 404) throw hata;
      mesaj = null;
    }
  }
  if (!mesaj) {
    const nonce = await discordNonce(`roller:${sunucu}:${kanal}:${ayar.menu_mesaj_id || "ilk"}`);
    mesaj = (await discordIstegi(env, mesajYolu(kanal), "POST", { ...menu, nonce, enforce_nonce: true })).id;
  }
  await env.DB.prepare("UPDATE discord_ayarlar SET menu_mesaj_id = ?, menu_kanal_id = ?, menu_icerik = ? WHERE id = 1")
    .bind(mesaj, kanal, icerik).run();
}

export async function discordRolunuDegistir(env, sunucu, rolId, uye) {
  const rol = (await discordIstegi(env, rolYolu(sunucu))).find(r => r.id === rolId);
  if (!secilebilirRol(rol, sunucu)) return "Bu rol şu anda seçilemiyor.";
  const almis = uye.roles.includes(rolId);
  await discordIstegi(env, `/guilds/${sunucu}/members/${uye.user.id}/roles/${rolId}`, almis ? "DELETE" : "PUT");
  return almis ? `${rol.name} rolünü bıraktın.` : `${rol.name} rolünü aldın.`;
}
