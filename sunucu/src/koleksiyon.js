export const profilStilleri = [
  {"id": "taht", "ad": "Mor Taht", "seri": "Son Boss Emekli Olmak İstiyor", "karakterler": [{"id": "kahya", "ad": "Kâhya"}, {"id": "boss", "ad": "Son Boss"}], "slug": "son-boss-emekli-olmak-istiyor", "unvan": "Zindanın Efendisi"},
  {"id": "kum", "ad": "Kum Saati", "seri": "Kahraman Her Öldüğünde", "karakterler": [{"id": "kahraman", "ad": "Kahraman"}, {"id": "yazman", "ad": "Yazman"}], "slug": "kahraman-her-oldugunde", "unvan": "Zamanın Bekçisi"},
  {"id": "kor", "ad": "Cehennem Ateşi", "seri": "Cehennemin İnsan Kaynakları Müdürü", "karakterler": [{"id": "selin", "ad": "Selin"}, {"id": "iblis", "ad": "İblis"}], "slug": "cehennemin-insan-kaynaklari-muduru", "unvan": "Cehennemin Müdürü"},
  {"id": "yagmur", "ad": "Gece Yağmuru", "seri": "Ölüm Bana Âşık Oldu", "karakterler": [{"id": "defne", "ad": "Defne"}, {"id": "olum", "ad": "Ölüm"}], "slug": "olum-bana-asik-oldu", "unvan": "Kaderin İstisnası"},
  {"id": "guz", "ad": "Sonbahar", "seri": "Herkesin Geleceğini Görebiliyorum, Kendiminki Hariç", "karakterler": [{"id": "gozcu", "ad": "Gözlemci"}, {"id": "itfaiyeci", "ad": "İtfaiyeci"}], "slug": "herkesin-gelecegini-gorebiliyorum-kendiminki-haric", "unvan": "Geleceğin Tanığı"},
  {"id": "gunes", "ad": "Kehanet Güneşi", "seri": "Kötü Adamın Kehaneti", "karakterler": [{"id": "rahibe", "ad": "Rahibe"}, {"id": "kotu-adam", "ad": "Kötü Adam"}], "slug": "kotu-adamin-kehaneti", "unvan": "Kehanet Ustası"},
  {"id": "gorev", "ad": "Gizli Görev", "seri": "Tanrılar Beni NPC Sanıyor", "karakterler": [{"id": "muhafiz", "ad": "Muhafız"}, {"id": "tanrica", "ad": "Tanrıça"}], "slug": "tanrilar-beni-npc-saniyor", "unvan": "Kader Yazarı"}
];

export const profilTemelleri = [
  { id: "leylak", ad: "Leylak", acik: true },
  { id: "deniz", ad: "Deniz", acik: true }
];

const profilSerisi = /^seri-([1-9][0-9]{0,9})(?:-(kapak|afis))?$/;
export const portreYolu = id => profilSerisi.test(id) ? "/profil/seri/" + id : "/profil/v1/" + id + ".webp";
export function halkaYolu(id) {
  const ad = id.replace(/^final-/, "");
  if (profilSerisi.test(ad)) return "/profil/seri/" + ad;
  return (profilTemelleri.some(s => s.id === ad) ? "/profil/v2/" : "/profil/v1/") + ad + ".svg";
}
export function profilUnvani(id) {
  if (typeof id !== "string" || !id.startsWith("final-")) return "";
  return profilStilleri.find(s => s.id === id.slice(6))?.unvan || "Efsanevi Okur";
}

// Yeni webtoonlar yayına girince seri görselleriyle başlar. Özel çizimler
// hazırlandığında seri ve aşama numarasıyla kazanılan haklar korunur.
function seriStili(s) {
  const stil = profilStilleri.find(x => x.slug === s.slug);
  if (stil) return stil;
  const id = "seri-" + s.id;
  return { id, ad: s.ad, unvan: "Efsanevi Okur",
    karakterler: [{ id: id + "-kapak", ad: "Kapak" }, { id: id + "-afis", ad: "Afiş" }] };
}

export async function seriStilGorseli(c, { kod }) {
  const [, id, tur] = profilSerisi.exec(kod) || [];
  const s = id && await c.env.DB.prepare(`SELECT ad,renk,kare,kapak,afis FROM seriler s
    WHERE id=? AND bicim='webtoon' AND durum IN ('devam','tamamlandi')
    AND EXISTS (SELECT 1 FROM bolumler WHERE seri_id=s.id AND durum='yayinda' AND yayin<=? AND sayfa_sayisi>0)`)
    .bind(Number(id), Date.now()).first();
  if (!s) return new Response(null, { status: 404 });
  const medya = tur === "kapak" ? (s.kare || s.kapak) : tur === "afis" ? s.afis : null;
  if (medya && /^s\/\d+\/[a-z0-9_-]+\.(jpg|png|webp|jpeg)$/i.test(medya)) {
    return Response.redirect(c.url.origin + "/medya/" + medya, 302);
  }
  const renk = /^#[0-9a-f]{6}$/i.test(s.renk) ? s.renk : "#9966ff";
  const sembol = tur === "kapak" ? "M24 55L44 76L84 34" : "M54 14L65 41L94 55L65 67L54 94L42 67L14 55L42 41Z";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108" width="324" height="324">
    ${tur ? `<rect fill="${renk}" width="108" height="108"/><path fill="none" d="${sembol}" stroke="#fff" stroke-width="6"/>`
      : `<g fill="none"><circle cx="54" cy="54" r="44" stroke="${renk}" stroke-width="7"/>
      <circle cx="54" cy="54" r="47" stroke="#fff" stroke-width="2" stroke-dasharray="14 4.46"/>
      <path fill="${renk}" stroke="white" d="M54 0L63 9L54 16L45 9Z M54 108L63 99L54 92L45 99Z"/></g>`}
  </svg>`;
  return new Response(svg, { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=3600" } });
}

export async function profilKoleksiyonu(db, okur, seriId = 0) {
  // İlk bölümü sıradan, diğer eşikleri farklı bölüm sayısından belirle.
  const [bolumler, oduller] = await Promise.all([
    db.prepare(`SELECT s.id,s.ad,s.slug,s.durum,COUNT(*) toplam,COUNT(p.bolum_id) okunan,
      MIN(b.no)=MIN(CASE WHEN p.bolum_id IS NOT NULL THEN b.no END) ilk,
      MIN(CASE WHEN p.bolum_id IS NULL THEN b.no END) siradaki
      FROM seriler s JOIN bolumler b ON b.seri_id=s.id
      LEFT JOIN (SELECT bolum_id FROM okuma_gunleri WHERE kullanici_id=?1
        UNION SELECT bolum_id FROM ilerleme WHERE kullanici_id=?1 AND en_fazla>=0.95) p ON p.bolum_id=b.id
      WHERE s.bicim='webtoon' AND s.durum IN ('devam','tamamlandi') AND b.durum='yayinda'
      AND b.yayin<=?2 AND b.sayfa_sayisi>0 AND (?3=0 OR s.id=?3)
      GROUP BY s.id ORDER BY s.id`).bind(okur, Date.now(), seriId).all(),
    db.prepare("SELECT odul FROM profil_odulleri WHERE okur=?").bind(okur).all()
  ]);
  const eski = new Set(oduller.results.map(o => o.odul));
  const yeni = [];
  const stiller = bolumler.results.map(s => {
    const stil = seriStili(s);
    const tam = s.okunan === s.toplam;
    const final = s.durum === "tamamlandi";
    const acik = (asama, id, hak) => {
      const anahtar = s.id + ":" + asama;
      if (hak && !eski.has(anahtar)) yeni.push(anahtar);
      return hak || eski.has(anahtar) || eski.has(id);
    };
    const [bir, iki] = stil.karakterler;
    return {
      id: stil.id, ad: stil.ad, seri: s.ad, seriId: s.id, slug: s.slug,
      okunan: s.okunan, toplam: s.toplam, siradaki: s.siradaki,
      acik: acik(3, stil.id, tam), kosul: "Yayımlanan tüm bölümleri bitir.",
      karakterler: [
        { ...bir, acik: acik(1, bir.id, !!s.ilk), kosul: "İlk bölümü bitir." },
        { ...iki, acik: acik(2, iki.id, s.okunan * 2 >= s.toplam),
          kosul: "Serinin en az yarısını bitir (" + Math.ceil(s.toplam / 2) + " bölüm)." }
      ],
      final: { id: "final-" + stil.id, ad: stil.id === "taht" ? "Karanlık Taht" : stil.ad + " · Final",
        unvan: stil.unvan, acik: acik(4, "final-" + stil.id, final && tam),
        kosul: final ? "Final dâhil tüm bölümleri bitir." : "Seri devam ediyor. Final yayımlanınca tüm bölümleri bitir." }
    };
  });
  if (yeni.length) await db.prepare(`INSERT OR IGNORE INTO profil_odulleri(okur,odul)
    SELECT ?,value FROM json_each(?)`).bind(okur, JSON.stringify(yeni)).run();
  return stiller;
}
