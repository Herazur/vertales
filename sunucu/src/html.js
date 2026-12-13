// Güvenli HTML üretimi: html`` içindeki her değer kaçışlanır, yalnızca ham() ile işaretlenenler olduğu gibi kalır.
const KACIS = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export class Ham {
  constructor(metin) { this.metin = metin; }
  toString() { return this.metin; }
}

export const ham = metin => new Ham(String(metin));
export const kac = deger => String(deger ?? "").replace(/[&<>"']/g, c => KACIS[c]);

function yaz(deger) {
  if (deger == null || deger === false || deger === true) return "";
  if (deger instanceof Ham) return deger.metin;
  if (Array.isArray(deger)) return deger.map(yaz).join("");
  return kac(deger);
}

export function html(parcalar, ...degerler) {
  let sonuc = parcalar[0];
  for (let i = 0; i < degerler.length; i++) sonuc += yaz(degerler[i]) + parcalar[i + 1];
  return new Ham(sonuc);
}

// <script type="application/ld+json"> içine güvenle gömülecek JSON
export const jsonGom = nesne => ham(JSON.stringify(nesne).replace(/</g, "\\u003c"));
