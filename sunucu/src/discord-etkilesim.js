import { ozellikler } from "./cekirdek.js";
import { discordSite, seriKarti } from "./discord.js";
import { discordIstegi, discordKimligi, etiketsiz } from "./discord-api.js";
import { discordRolunuDegistir, rolMenusu } from "./discord-roller.js";
import { okurEtkilesimi } from "./discord-okur.js";
import { erisimDurumu } from "./erisim.js";
import { seriler } from "./veri.js";
import { GUNLER, kucukHarf } from "./yardimci.js";

export const discordKomutlari = [
  { name: "son-bolumler", description: "Vertales’te yayına giren son bölümleri gösterir." },
  { name: "seri", description: "Bir Vertales serisinin kartını gösterir.", options: [
    { type: 3, name: "ad", description: "Seri adı", required: true, autocomplete: true }
  ] },
  { name: "takvim", description: "Vertales’in haftalık yayın takvimini gösterir." }
];

const karakterler = new TextEncoder();
const hexBayt = metin => Uint8Array.from(metin.match(/../g), byte => parseInt(byte, 16));
const yanit = (type, data) => Response.json({ type, data });
const mesaj = (data, gizli = false) => yanit(4, { ...data, ...(gizli ? { flags: 64 } : {}), allowed_mentions: etiketsiz });

async function imzaliGovde(istek, publicKey, simdi) {
  const imza = istek.headers.get("x-signature-ed25519") || "";
  const zaman = istek.headers.get("x-signature-timestamp") || "";
  if (!/^[a-f0-9]{64}$/i.test(publicKey || "") || !/^[a-f0-9]{128}$/i.test(imza) || !/^\d{10}$/.test(zaman)) return null;
  if (Math.abs(simdi - Number(zaman) * 1000) > 300e3 || Number(istek.headers.get("content-length")) > 65_536) return null;
  const govde = new Uint8Array(await istek.arrayBuffer());
  if (govde.length > 65_536) return null;
  const zamanBaytlari = karakterler.encode(zaman);
  const veri = new Uint8Array(zamanBaytlari.length + govde.length);
  veri.set(zamanBaytlari);
  veri.set(govde, zamanBaytlari.length);
  const anahtar = await crypto.subtle.importKey("raw", hexBayt(publicKey), "Ed25519", false, ["verify"]);
  return await crypto.subtle.verify("Ed25519", anahtar, hexBayt(imza), veri) ? new TextDecoder().decode(govde) : null;
}

const seriSirasi = (a, b) => a.ad.localeCompare(b.ad, "tr");
function seriAra(liste, deger) {
  const q = kucukHarf(deger).trim();
  return liste.filter(s => kucukHarf(s.ad).includes(q) || s.slug.includes(q)).sort(seriSirasi);
}

async function komut(env, i, simdi) {
  const ozellik = ozellikler(env);
  const liste = await seriler(env, ozellik, simdi);
  const ad = i.data?.options?.find(o => o.name === "ad")?.value;
  const site = discordSite(env);
  if (i.type === 4) {
    return yanit(8, { choices: i.data?.name === "seri" ? seriAra(liste, ad).slice(0, 25).map(s => ({ name: s.ad.slice(0, 100), value: s.slug })) : [] });
  }
  switch (i.data?.name) {
    case "seri": {
      const s = typeof ad === "string" && ad.trim() ? liste.find(s => s.slug === ad) || seriAra(liste, ad)[0] : null;
      return s ? mesaj({ embeds: [seriKarti(env, s)] }) : mesaj({ content: "Bu adda bir seri bulunamadı." }, true);
    }
    case "son-bolumler": {
      const harita = new Map(liste.map(s => [s.id, s]));
      const { results } = await env.DB.prepare(`SELECT b.id, b.seri_id, b.no, b.ad, b.erisim, b.yayin, b.serbest, b.kucuk, b.fiyat
        FROM bolumler b JOIN seriler s ON s.id = b.seri_id
        WHERE b.durum = 'yayinda' AND b.yayin <= ?1 AND s.durum != 'taslak'
          AND ((s.bicim = 'webtoon' AND b.sayfa_sayisi > 0) OR (?2 = 1 AND s.bicim = 'dikey-dizi' AND b.video_url != ''))
          AND (?3 = 1 OR (b.erisim != 'ucretli' AND (b.erisim != 'erken' OR COALESCE(b.serbest, b.yayin) <= ?1)))
        ORDER BY b.yayin DESC, b.id DESC LIMIT 5`).bind(simdi, Number(ozellik.dikeyDizi), Number(ozellik.jeton)).all();
      const embeds = results.filter(b => harita.has(b.seri_id)).map(b => {
        const erisim = erisimDurumu(b, { simdi, ozellik });
        return seriKarti(env, harita.get(b.seri_id), b, erisim.tur === "erken" ? "erken" : "bolum");
      });
      return mesaj(embeds.length ? { embeds } : { content: "Henüz yayında bir bölüm yok." });
    }
    case "takvim": {
      const fields = [1, 2, 3, 4, 5, 6, 0].flatMap(gun => {
        const gunSerileri = liste.filter(s => s.gun === gun && s.durum === "devam").sort(seriSirasi);
        if (!gunSerileri.length) return [];
        let value = "";
        for (const s of gunSerileri) {
          const satir = `[${s.ad.replace(/[\[\]\\]/g, "\\$&")}](${site}/seri/${s.slug})\n`;
          if (value.length + satir.length > 720) { value += "[Tümünü gör](" + site + "/takvim)"; break; }
          value += satir;
        }
        return [{ name: GUNLER[gun], value }];
      });
      return mesaj({ embeds: [{ title: "Vertales yayın takvimi", url: `${site}/takvim`, color: 0x8b5cff,
        ...(fields.length ? { fields } : { description: "Henüz düzenli yayın günü açıklanan bir seri yok." }) }] });
    }
    default:
      return mesaj({ content: "Bu komut bulunamadı." }, true);
  }
}

async function rolEtkilesimi(env, ctx, i, simdi) {
  const sunucu = env.DISCORD_SUNUCU_ID;
  const customId = i.data?.custom_id || "";
  if ((i.channel?.id ?? i.channel_id) !== env.DISCORD_ROL_KANALI_ID || !env.DISCORD_BOT_TOKEN) return mesaj({ content: "Rol menüsünü #rol-seç kanalında aç." }, true);
  if (customId === "vertales:okur" || customId.startsWith("vertales:ayir:")) {
    return mesaj(await okurEtkilesimi(env, i, simdi), true);
  }
  const liste = (await seriler(env, ozellikler(env), simdi)).sort((a, b) => a.id - b.id);
  const duyuruRolu = env.DISCORD_DUYURU_ROL_ID;
  if (discordKimligi(duyuruRolu) && !liste.some(s => s.discord_rol_id === duyuruRolu)) {
    liste.unshift({ ad: "Duyurular", discord_rol_id: duyuruRolu });
  }
  const sayfa = /^vertales:roller:(\d{1,5})$/.exec(customId);
  if (sayfa) return mesaj(rolMenusu(liste, Number(sayfa[1])), true);
  const [rol] = i.data?.values || [];
  if (customId !== "vertales:rol" || !discordKimligi(rol) || !liste.some(s => s.discord_rol_id === rol) ||
      !Array.isArray(i.member?.roles) || !discordKimligi(i.member?.user?.id) || !discordKimligi(i.application_id) ||
      typeof i.token !== "string" || !/^[A-Za-z0-9_.-]{1,300}$/.test(i.token)) return mesaj({ content: "Bu rol şu anda seçilemiyor." }, true);
  const yol = `/webhooks/${i.application_id}/${i.token}/messages/@original`;
  ctx.waitUntil((async () => {
    let content;
    try { content = await discordRolunuDegistir(env, sunucu, rol, i.member); }
    catch { content = "Rol değiştirilemedi. Biraz sonra tekrar dene."; }
    await discordIstegi(env, yol, "PATCH", { content, allowed_mentions: etiketsiz });
  })().catch(() => console.warn(JSON.stringify({ olay: "discord_rol_yaniti_hatasi" }))));
  return yanit(5, { flags: 64 });
}

export async function discordEtkilesimi(istek, env, ctx, simdi = Date.now()) {
  if (istek.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });
  const govde = await imzaliGovde(istek, env.DISCORD_PUBLIC_KEY, simdi).catch(() => null);
  if (!govde) return new Response("Geçersiz Discord imzası", { status: 401 });
  let i;
  try { i = JSON.parse(govde); }
  catch { return new Response(null, { status: 400 }); }
  if (i?.type === 1) return yanit(1);
  if (!discordKimligi(env.DISCORD_SUNUCU_ID) || i?.guild_id !== env.DISCORD_SUNUCU_ID) {
    return i?.type === 4 ? yanit(8, { choices: [] }) : mesaj({ content: "Bu işlem Vertales sunucusunda kullanılabilir." }, true);
  }
  try {
    if (i.type === 2 || i.type === 4) return await komut(env, i, simdi);
    if (i.type === 3) return await rolEtkilesimi(env, ctx, i, simdi);
    return new Response(null, { status: 400 });
  } catch {
    console.warn(JSON.stringify({ olay: "discord_etkilesim_hatasi", tur: i.type }));
    return i.type === 4 ? yanit(8, { choices: [] }) : mesaj({ content: "İşlem tamamlanamadı. Biraz sonra tekrar dene." }, true);
  }
}
