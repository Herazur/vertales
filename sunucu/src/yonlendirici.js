// Küçük yönlendirici: "/seri/:slug/:no" gibi desenler, "/medya/:anahtar+" ile kalan yolun tamamı.
export function yonlendirici() {
  const rotalar = [];
  const ekle = (yontem, desen, isleyici) => {
    const anahtarlar = [];
    const kaynak = desen.replace(/\/:(\w+)(\+?)/g, (_, ad, hepsi) => {
      anahtarlar.push(ad);
      return hepsi ? "/(.+)" : "/([^/]+)";
    });
    rotalar.push({ yontem, re: new RegExp(`^${kaynak}/?$`), anahtarlar, isleyici });
  };
  return {
    get: (desen, isleyici) => ekle("GET", desen, isleyici),
    post: (desen, isleyici) => ekle("POST", desen, isleyici),
    bul(yontem, yol) {
      const aranan = yontem === "HEAD" ? "GET" : yontem;
      for (const r of rotalar) {
        if (r.yontem !== aranan) continue;
        const m = r.re.exec(yol);
        if (!m) continue;
        try {
          return { isleyici: r.isleyici, params: Object.fromEntries(r.anahtarlar.map((k, i) => [k, decodeURIComponent(m[i + 1])])) };
        } catch {
          return null;
        }
      }
      return null;
    }
  };
}
