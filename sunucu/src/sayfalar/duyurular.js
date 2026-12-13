import { html } from "../html.js";
import { tamSayi, tarihUzun } from "../yardimci.js";
import { hataSayfasi, sayfa } from "./kabuk.js";
import { bosDurum } from "./bilesenler.js";

export async function duyurularSayfasi(c) {
  const { results } = await c.env.DB.prepare(`SELECT id, baslik, yayin FROM duyurular
    WHERE kaldirildi IS NULL AND yayin <= ? ORDER BY yayin DESC, id DESC LIMIT 50`).bind(Date.now()).all();
  return sayfa(c, {
    baslik: "Duyurular", kanonik: "/duyurular", aciklama: "Vertales’ten haberler ve yenilikler.",
    robots: results.length ? "" : "noindex",
    govde: html`<div class="kap"><div class="sayfa-bas"><h1>Duyurular</h1></div>
      ${results.length ? html`<ul class="duyuru-listesi">${results.map(d => html`<li><a href="/duyurular/${d.id}">${d.baslik}</a><small>${tarihUzun(d.yayin)}</small></li>`)}</ul>`
        : bosDurum("zil", "Henüz duyuru yok", "Yeni duyurular burada yayımlanacak.")}</div>`
  });
}

export async function duyuruSayfasi(c, { id }) {
  const d = await c.env.DB.prepare(`SELECT id, baslik, metin, yayin FROM duyurular
    WHERE id = ? AND kaldirildi IS NULL AND yayin <= ?`).bind(tamSayi(id, -1), Date.now()).first();
  if (!d) return hataSayfasi(c, 404);
  return sayfa(c, {
    baslik: d.baslik, kanonik: `/duyurular/${d.id}`, aciklama: d.metin.slice(0, 155),
    ustler: [["Duyurular", "/duyurular"]],
    govde: html`<article class="kap"><div class="sayfa-bas"><a class="geri-link" href="/duyurular">Duyurular</a>
      <h1>${d.baslik}</h1><p>${tarihUzun(d.yayin)}</p></div><div class="panel duyuru-metni">${d.metin}</div></article>`
  });
}
