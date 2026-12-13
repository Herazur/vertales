import { ayniKaynak, bildir, formOku, yonlendir, htmlYanit, SURUM } from "./cekirdek.js";
import { html } from "./html.js";
import { rastgeleJeton, sha256Hex } from "./oturum.js";
import { discordKimligi } from "./discord-api.js";

export const okurUnvanlari = [
  { anahtar: "okur", seviye: 1, ad: "Vertales Okuru", renk: 0x91a4ff },
  { anahtar: "duzenli", seviye: 2, ad: "Düzenli Okur", renk: 0x4fccb1 },
  { anahtar: "kitap", seviye: 5, ad: "Kitap Kurdu", renk: 0xb48aff },
  { anahtar: "efsane", seviye: 10, ad: "Efsane Okur", renk: 0xffb548 }
];
export const aktifRol = { anahtar: "aktif", ad: "Haftanın Aktif Okuru", renk: 0xf47eb8 };
export const okurRolleriAcik = env => env.DISCORD_OKUR_ROLLERI !== "0" && Boolean(env.DISCORD_BOT_TOKEN) &&
  discordKimligi(env.DISCORD_SUNUCU_ID) && discordKimligi(env.DISCORD_ROL_KANALI_ID) &&
  /^[a-f0-9]{64}$/i.test(env.DISCORD_PUBLIC_KEY || "");

export function okurRolleri(o) {
  const unvan = okurUnvanlari.filter(r => r.seviye <= o.seviye).at(-1);
  const sonraki = okurUnvanlari.find(r => r.seviye > o.seviye);
  return { unvan, sonraki, aktif: o.haftaGun >= 3 || o.oncekiHaftaGun >= 3 };
}

const ayir = (db, bag, uye) => db.prepare("UPDATE discord_okur_baglari SET okur=NULL WHERE uye=? AND bag=? AND okur IS NOT NULL")
  .bind(uye, bag).run();

// Bu işleyici yalnızca Discord imzası, sunucu ve kanal denetiminden sonra çağrılır.
export async function okurEtkilesimi(env, i, simdi) {
  const db = env.DB, uye = i.member?.user?.id, islem = i.data.custom_id;
  if (!okurRolleriAcik(env) || !discordKimligi(uye) || i.member.user.bot || i.guild_id !== env.DISCORD_SUNUCU_ID ||
      (i.channel?.id ?? i.channel_id) !== env.DISCORD_ROL_KANALI_ID)
    return { content: "Sunucudaki rol kanalını kullan." };
  const bag = await db.prepare("SELECT bag,okur FROM discord_okur_baglari WHERE uye=?").bind(uye).first();
  if (islem.startsWith("vertales:ayir:")) {
    const sonuc = await ayir(db, islem.slice("vertales:ayir:".length), uye);
    return { content: sonuc.meta.changes ? "Bağlantı kesildi. Okur rollerin sıradaki güncellemede kaldırılacak." : "Bu bağlantı artık geçerli değil." };
  }
  if (islem !== "vertales:okur") return { content: "Rol menüsünü tekrar aç." };
  const site = { type: 2, style: 5, label: "Vertales’te aç", url: "https://vertales.com/oduller#discord" };
  if (bag) {
    if (!bag.okur) return { content: "Eski rollerin kaldırılıyor. Birkaç dakika sonra yeniden dene." };
    return {
      content: "Vertales hesabın bağlı. Okur seviyeni ve haftalık rolünü Ödüller’de görebilirsin. Bağlantıyı kesersen okur rollerin kaldırılır.",
      components: [{ type: 1, components: [site, { type: 2, style: 4, label: "Bağlantıyı kes", custom_id: "vertales:ayir:" + bag.bag }] }]
    };
  }
  const kod = rastgeleJeton().slice(0, 16);
  const ad = String(i.member.user.username || "").slice(0, 40);
  await db.prepare(`INSERT INTO discord_okur_kodlari (uye,ad,ozet,bitis) VALUES(?,?,?,?)
    ON CONFLICT(uye) DO UPDATE SET ad=excluded.ad, ozet=excluded.ozet, bitis=excluded.bitis, okur=NULL`)
    .bind(uye, ad, await sha256Hex(kod), simdi + 600000).run();
  return {
    content: `**Okur avantajları**\nVertales hesabını bir kez onayla. Seviyene göre rolün otomatik güncellenir. Haftada 3 ayrı gün okuyunca Haftanın Aktif Okuru rolünü de kazanırsın.\n\nBağlantı 10 dakika geçerli. Kimseyle paylaşma.\nFarklı cihazda bağlanmak için Ödüller’de kullanabileceğin kod ||\`${kod}\`||`,
    components: [{ type: 1, components: [{ ...site, label: "Vertales hesabımı bağla", url: `https://vertales.com/discord/bagla#${kod}` }] }]
  };
}

// Kod yalnızca URL parçasında gelir. İlk GET, önizleme botları ve sunucu günlükleri kodu görmez.
export function discordGecis(c) {
  if (!okurRolleriAcik(c.env)) return yonlendir(c, "/oduller");
  return htmlYanit(c, html`<!doctype html><html lang="tr"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
    <title>Discord hesabını bağla · Vertales</title><link rel="stylesheet" href="/css/site.css?v=${SURUM}"></head>
    <body><main class="kap dikey-bosluk"><h1>Discord hesabını bağla</h1>
      <form method="post" action="/discord/okur"><input type="hidden" name="islem" value="kontrol"><input type="hidden" name="kod"></form>
      <p>Bağlantı açılmazsa <a class="vurgu" href="/oduller#discord">Ödüller’de</a> Discord kodunu kullanabilirsin.</p>
    </main><script src="/js/discord-bagla.js?v=${SURUM}" defer></script></body></html>`);
}

function geciciCerez(c, ozet) {
  c.ekBasliklar.push(["set-cookie", `vt_discord=${ozet}; HttpOnly; Path=/oduller; SameSite=Lax; Max-Age=${ozet ? 600 : 0}${c.guvenli ? "; Secure" : ""}`]);
}

async function onayaHazirla(db, id, ozet, simdi) {
  const r = await db.prepare(`UPDATE OR REPLACE discord_okur_kodlari SET okur=?1, ozet=?2
    WHERE ozet=?3 AND bitis>?4 AND okur IS NULL
    AND NOT EXISTS(SELECT 1 FROM discord_okur_baglari b WHERE b.okur=?1 OR b.uye=discord_okur_kodlari.uye)`)
    .bind(id, rastgeleJeton(), ozet, simdi).run();
  return r.meta.changes;
}

export async function discordBagDurumu(c, zaman) {
  if (!okurRolleriAcik(c.env)) return null;
  const id = c.kullanici.id, db = c.env.DB;
  const bag = await db.prepare("SELECT uye,bag,son,unvan,aktif,hata FROM discord_okur_baglari WHERE okur=?").bind(id).first();
  if (c.cerezler.vt_discord) {
    geciciCerez(c, "");
    if (!bag && !await onayaHazirla(db, id, c.cerezler.vt_discord, zaman))
      c.cerezler.vt_bildirim = "Bağlantının süresi doldu. Discord’dan yeni bağlantı al.";
  }
  const kod = !bag && await db.prepare("SELECT ad,uye,ozet FROM discord_okur_kodlari WHERE okur=? AND bitis>?").bind(id, zaman).first();
  const menu = await db.prepare("SELECT menu_mesaj_id FROM discord_ayarlar WHERE id=1").first();
  const url = `https://discord.com/channels/${c.env.DISCORD_SUNUCU_ID}/${c.env.DISCORD_ROL_KANALI_ID}`;
  return { bag, kod, url: discordKimligi(menu?.menu_mesaj_id) ? url + "/" + menu.menu_mesaj_id : url };
}

export async function discordHesabi(c) {
  if (!ayniKaynak(c) || !okurRolleriAcik(c.env)) return new Response(null, { status: 403 });
  const id = c.kullanici?.id, db = c.env.DB, simdi = Date.now();
  const form = await formOku(c), islem = form.get("islem"), onay = String(form.get("onay") || "");
  const don = metin => {
    if (metin) bildir(c, metin);
    return yonlendir(c, "/oduller#discord");
  };
  if (!id) {
    const kod = String(form.get("kod") || "").trim();
    if (islem !== "kontrol" || !/^[\w-]{16}$/.test(kod)) return new Response(null, { status: 403 });
    geciciCerez(c, await sha256Hex(kod));
    return yonlendir(c, "/giris?devam=%2Foduller%23discord");
  }
  if (islem === "ayir") {
    const r = await db.prepare("UPDATE discord_okur_baglari SET okur=NULL WHERE okur=? AND bag=?").bind(id, onay).run();
    return don(r.meta.changes ? "Bağlantı kesildi. Okur rolleri kaldırılacak." : "Bağlantı bulunamadı.");
  }
  if (islem === "kontrol") {
    const kod = String(form.get("kod") || "").trim();
    if (/^[A-Za-z0-9_-]{16}$/.test(kod)) {
      if (await onayaHazirla(db, id, await sha256Hex(kod), simdi)) return don();
    }
    return don("Kod geçersiz veya süresi doldu. Discord’dan yeni kod al.");
  }
  if (islem === "iptal") {
    await db.prepare("DELETE FROM discord_okur_kodlari WHERE okur=? AND ozet=?").bind(id, onay).run();
    return don("Bağlama isteği iptal edildi.");
  }
  if (islem !== "onayla" || !/^[\w-]{43}$/.test(onay)) return don("Bağlantı onaylanamadı.");
  const [r] = await db.batch([
    db.prepare(`INSERT OR IGNORE INTO discord_okur_baglari (uye,okur,bag)
      SELECT uye,okur,? FROM discord_okur_kodlari WHERE okur=? AND ozet=? AND bitis>?`)
      .bind(rastgeleJeton(), id, onay, simdi),
    db.prepare("DELETE FROM discord_okur_kodlari WHERE okur=? AND ozet=?").bind(id, onay)
  ]);
  return don(r.meta.changes ? "Discord bağlandı. Roller sıradaki güncellemede verilecek." : "İstek süresi doldu veya hesap zaten bağlı.");
}
