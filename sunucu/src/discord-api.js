export const discordKimligi = deger => typeof deger === "string" && /^[1-9]\d{16,19}$/.test(deger);
export const etiketsiz = { parse: [] };

export class DiscordHatasi extends Error {
  constructor(durum, bekleme = 0, kod = undefined) {
    super(`Discord HTTP ${durum}`);
    this.durum = durum;
    this.bekleme = bekleme;
    this.kod = kod;
  }
}

export async function discordIstegi(env, yol, method = "GET", veri) {
  for (let deneme = 0; ; deneme++) {
    const yanit = await fetch(`https://discord.com/api/v10${yol}`, {
      method,
      headers: { Authorization: `Bot ${env.DISCORD_BOT_TOKEN}`, "Content-Type": "application/json",
        "User-Agent": "DiscordBot (https://vertales.com, 1.0)" },
      body: veri === undefined ? undefined : JSON.stringify(veri),
      redirect: "manual",
      signal: AbortSignal.timeout(4000)
    });
    if (yanit.ok) return yanit.status === 204 ? null : yanit.json();
    const govde = await yanit.json().catch(() => ({}));
    if (yanit.status !== 429) throw new DiscordHatasi(yanit.status, 0, govde?.code);
    const saniye = Number(govde.retry_after ?? yanit.headers.get("retry-after") ?? 60);
    const bekleme = (Number.isFinite(saniye) ? Math.max(0.1, saniye) : 60) * 1000;
    if (deneme || bekleme > 1500) throw new DiscordHatasi(429, bekleme);
    await new Promise(resolve => setTimeout(resolve, bekleme));
  }
}

export async function discordNonce(anahtar) {
  const ozet = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(anahtar));
  return Array.from(new Uint8Array(ozet, 0, 12), byte => byte.toString(16).padStart(2, "0")).join("");
}

export const mesajYolu = (kanal, mesaj) => `/channels/${kanal}/messages${mesaj ? `/${mesaj}` : ""}`;

// @everyone rolüne kanal düzeyinde Görüntüle izni açıkça kapalı olmalı.
export const ekipKanaliMi = (kanal, sunucu) => kanal?.guild_id === sunucu && kanal.permission_overwrites?.some(
  kural => kural.id === sunucu && kural.type === 0 && (BigInt(kural.deny) & 1024n) !== 0n
);

export async function discordMesajiSil(env, kanal, mesaj) {
  try { await discordIstegi(env, mesajYolu(kanal, mesaj), "DELETE"); }
  catch (hata) { if (hata.durum !== 404) throw hata; }
}
