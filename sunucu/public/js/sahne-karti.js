// PNG yalnızca okurun cihazında üretilir. Paylaşım, ikinci dokunuşta hazır bir dosya kullanır.
(() => {
  "use strict";
  const arac = document.querySelector("[data-kart]");
  const dialog = arac.closest("dialog");
  const bul = ad => arac.querySelector("[data-" + ad + "]");
  const onizle = bul("onizle"), durum = bul("durum"), gonder = bul("gonder"), png = bul("png");
  const geri = bul("geri"), ileri = bul("ileri"), bag = bul("bag"), adres = bul("adres"), yenile = bul("yenile");
  const linkler = bul("linkler"), linkPaylas = bul("link-paylas");
  let veri, sec, kare, hedef, is = 0, dosya;

  function gorsel(src) {
    const resim = new Image();
    resim.src = src;
    return resim.decode().then(() => resim);
  }

  // Webtoon dosyaları sabit yükseklikte kesilebilir. Renkten bağımsız olarak
  // enine boş şeritleri bul, çizimin yüksekliğini örneklerken küçültme.
  function dilimiTara(resim, i) {
    const tuval = document.createElement("canvas");
    const w = tuval.width = Math.min(200, resim.naturalWidth);
    const h = tuval.height = resim.naturalHeight;
    const ctx = tuval.getContext("2d");
    ctx.drawImage(resim, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);
    const fark = (a, b) => Math.abs(data[a] - data[b]) + Math.abs(data[a + 1] - data[b + 1])
      + Math.abs(data[a + 2] - data[b + 2]);
    const parcalar = [];
    let ust = 0, bos = 0, oncekiSatir = false;
    function ekle(alt) {
      if (alt <= ust || (ust && alt < h && alt - ust < 10)) return;
      // Başlık ve künye gibi art arda gelen kısa metin satırlarını birlikte tut.
      const son = parcalar.at(-1);
      const satir = alt - ust < resim.naturalWidth / 8 && ust > 0 && alt < h;
      if (satir && oncekiSatir && ust - son.alt < resim.naturalWidth / 6) {
        ust = parcalar.pop().ust;
      }
      oncekiSatir = satir;
      // Beyaz kenar boşluklarını yalnızca çizim boyunca iki kenar da boşsa al.
      let sol = w, sag = 0;
      for (let y = ust; y < alt && (sol || sag < w); y++) {
        const a = y * w * 4;
        if (fark(a, a + 4 * (w - 1)) > 18) {
          sol = 0;
          sag = w;
          break;
        }
        let x = 0;
        while (x < sol && fark(a, a + x * 4) <= 18) x++;
        sol = x;
        x = w;
        while (x > sag && fark(a, a + (x - 1) * 4) <= 18) x--;
        sag = x;
      }
      if (sol >= sag) {
        sol = 0;
        sag = w;
      }
      const oran = resim.naturalWidth / w;
      parcalar.push({ i, resim, ust, alt, sol: Math.max(0, Math.floor((sol - 1) * oran)),
        sag: Math.min(resim.naturalWidth, Math.ceil((sag + 1) * oran)) });
    }
    for (let y = 0; y <= h; y++) {
      const a = y * w * 4;
      let degisen = 0;
      for (let x = 1; y < h && x < w; x++) {
        if (fark(a, a + 4 * x) > 18 && ++degisen >= 2) break;
      }
      if (y < h && degisen < 2) {
        bos++;
        continue;
      }
      if (bos >= 12 || (bos >= 5 && (y === bos || y === h))) {
        ekle(y - bos);
        ust = y;
      }
      bos = 0;
    }
    ekle(h);
    if (parcalar.length) {
      parcalar[0].ilk = true;
      parcalar.at(-1).son = true;
    }
    return { parcalar, ilk: data.slice(0, w * 4), son: data.slice(-w * 4) };
  }

  function sahneSecici(sahneler) {
    const bellek = new Map();
    async function oku(i) {
      if (!bellek.has(i)) {
        const dilim = dilimiTara(await gorsel(sahneler[i].src), i);
        if (bellek.size >= 5) bellek.delete(bellek.keys().next().value);
        bellek.set(i, dilim);
      }
      return bellek.get(i);
    }

    // Bağımsız sayfaları ve paylaşım izni olmayan aralıkları birleştirme.
    async function komsu(p, yon) {
      const i = p.i + yon;
      if ((yon < 0 ? p.ust !== 0 : p.alt !== p.resim.naturalHeight)
          || sahneler[i]?.sira !== sahneler[p.i].sira + yon) return;
      const a = await oku(p.i), b = await oku(i);
      const q = yon < 0 ? b.parcalar.at(-1) : b.parcalar[0];
      if (!q || p.resim.naturalWidth !== q.resim.naturalWidth
          || (yon < 0 ? q.alt !== q.resim.naturalHeight : q.ust !== 0)) return;
      const kenar = yon < 0 ? a.ilk : a.son, diger = yon < 0 ? b.son : b.ilk;
      let fark = 0;
      for (let k = 0; k < kenar.length; k += 4) {
        for (let c = k; c < k + 3; c++) fark += Math.abs(kenar[c] - diger[c]);
      }
      if (fark / (3 * kenar.length / 4) <= 18) return q;
    }

    return async function sec({ i, oran = .5, yon = 0, sinir }) {
      const n = sahneler.length;
      const isNo = is;
      let p;
      for (let adim = 0; adim <= n && !p; adim++) {
        if (isNo !== is) throw Error();
        const { parcalar } = await oku(i);
        if (yon < 0) p = parcalar.findLast(k => sinir == null || k.alt <= sinir);
        else if (yon > 0 || adim) p = parcalar.find(k => sinir == null || k.ust >= sinir);
        else {
          const uzaklik = k => Math.max(k.ust - k.resim.naturalHeight * oran, k.resim.naturalHeight * oran - k.alt);
          p = parcalar.reduce((en, k) => !en || uzaklik(k) < uzaklik(en) ? k : en, null);
        }
        sinir = null;
        i = (i + (yon || 1) + n) % n;
      }
      if (!p) throw Error();
      const kare = [p];
      // Çok uzun, ayraçsız bir bölümün tamamını belleğe alma.
      for (const yon of [-1, 1]) {
        while (true) {
          if (isNo !== is) throw Error();
          const q = await komsu(yon < 0 ? kare[0] : kare.at(-1), yon);
          if (!q) break;
          if (kare.length === 3) return [p];
          if (yon < 0) kare.unshift(q);
          else kare.push(q);
        }
      }
      return kare;
    };
  }

  function baslik(ctx, metin) {
    const kelimeler = metin.trim().split(/\s+/);
    // İki satıra sığan en büyük punto. Uzun tek sözcükleri de QR alanından uzak tut.
    let satirlar;
    for (let px = 64; px >= 40; px -= 4) {
      ctx.font = '800 ' + px + 'px "Plus Jakarta Sans", sans-serif';
      satirlar = [""];
      for (const kelime of kelimeler) {
        const i = satirlar.length - 1;
        const yeni = (satirlar[i] + " " + kelime).trim();
        if (satirlar[i] && ctx.measureText(yeni).width > 660) satirlar.push(kelime);
        else satirlar[i] = yeni;
      }
      if (satirlar.length <= 2) break;
    }
    if (satirlar.length > 2) satirlar[1] += "…";
    satirlar.slice(0, 2).forEach((satir, i) => ctx.fillText(satir, 72, 1612 + i * 76, 660));
  }

  function ciz(parcalar, logo, { ad, no, yazar, qr, url }) {
    const tuval = document.createElement("canvas");
    tuval.width = 1080;
    tuval.height = 1920;
    const ctx = tuval.getContext("2d");
    const zemin = ctx.createLinearGradient(0, 0, 1080, 1920);
    zemin.addColorStop(0, "#100b22");
    zemin.addColorStop(.43, "#6536cc");
    zemin.addColorStop(.81, "#1b1136");
    zemin.addColorStop(1, "#100c1b");
    ctx.fillStyle = zemin;
    ctx.fillRect(0, 0, 1080, 1920);
    ctx.fillStyle = "#ffffff26";
    for (let x = 12; x < 1080; x += 22) {
      for (let y = 220; y < 1510; y += 22) {
        if (x > 160 && x < 920) continue;
        ctx.beginPath();
        ctx.arc(x, y, 4 * (1 - Math.min(x, 1080 - x) / 170), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.drawImage(logo, 66, 96, 106, 80);
    ctx.fillStyle = "#fff";
    ctx.font = '800 60px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("Vertales", 182, 158);
    ctx.textAlign = "right";
    ctx.font = '800 40px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = "#dac8ff";
    ctx.fillText("BÖLÜM " + no, 1008, 152, 400);
    ctx.textAlign = "left";

    const sol = Math.min(...parcalar.map(p => p.sol));
    const en = Math.max(...parcalar.map(p => p.sag)) - sol;
    const yukseklik = parcalar.reduce((h, p) => h + p.alt - p.ust, 0);
    const oran = Math.min(936 / en, 1300 / yukseklik);
    const w = Math.round(en * oran), h = Math.round(yukseklik * oran);
    const x = Math.round((1080 - w) / 2), y = Math.round(860 - h / 2);
    ctx.fillStyle = "#100823";
    ctx.fillRect(x + 6, y + 10, w + 16, h + 16);
    ctx.fillStyle = "#fff";
    ctx.fillRect(x - 8, y - 8, w + 16, h + 16);
    let konum = 0;
    for (const p of parcalar) {
      const ust = Math.round(konum * oran);
      konum += p.alt - p.ust;
      ctx.drawImage(p.resim, sol, p.ust, en, p.alt - p.ust, x, y + ust, w, Math.round(konum * oran) - ust);
    }
    baslik(ctx, ad);
    ctx.font = '600 34px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = "#cbbbe5";
    ctx.fillText(yazar, 72, 1758, 660);
    ctx.fillStyle = "#fff";
    ctx.font = '800 36px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("Bölümü oku · " + new URL(url).host, 72, 1835, 660);
    const birim = Math.floor(250 / qr.length), boy = birim * qr.length;
    ctx.fillRect(1008 - boy, 1800 - boy, boy, boy);
    ctx.fillStyle = "#100c1b";
    qr.forEach((satir, j) => {
      for (let i = 0; i < satir.length; i++) {
        if (satir[i] === "1") ctx.fillRect(1008 - boy + i * birim, 1800 - boy + j * birim, birim, birim);
      }
    });
    return new Promise(resolve => tuval.toBlob(resolve, "image/png"));
  }

  function temizle() {
    is++;
    dosya = null;
    onizle.hidden = png.hidden = gonder.hidden = yenile.hidden = adres.hidden = true;
    onizle.removeAttribute("src");
    if (png.hasAttribute("href")) URL.revokeObjectURL(png.href);
    png.removeAttribute("href");
    durum.textContent = "";
  }

  async function goster(istek) {
    temizle();
    const siraNo = is;
    geri.disabled = ileri.disabled = true;
    durum.textContent = "Kart hazırlanıyor…";
    try {
      const [parcalar, logo] = await Promise.all([
        sec(istek), gorsel("/favicon.svg"),
        document.fonts.load('800 64px "Plus Jakarta Sans"', veri.ad + " BÖLÜM Vertales"),
        document.fonts.load('600 34px "Plus Jakarta Sans"', veri.yazar)
      ]);
      if (is !== siraNo) return;
      const blob = await ciz(parcalar, logo, veri);
      if (is !== siraNo) return;
      if (!blob) throw Error();
      kare = parcalar;
      const ilk = kare[0], son = kare.at(-1);
      const sira = veri.sahneler[ilk.i].sira;
      const sayfa = "Sayfa " + sira + (ilk === son ? "" : "–" + veri.sahneler[son.i].sira);
      geri.hidden = ileri.hidden = ilk.i === 0 && son.i === veri.sahneler.length - 1
        && ilk.ilk && son.son;
      geri.disabled = ileri.disabled = false;
      png.download = "vertales-" + arac.dataset.kart + "-" + sira + "-" + ilk.ust + ".png";
      onizle.alt = veri.ad + " · Bölüm " + veri.no + " · " + sayfa;
      onizle.src = png.href = URL.createObjectURL(blob);
      onizle.hidden = png.hidden = false;
      durum.textContent = sayfa + " · Tek kare";
      if (navigator.share && navigator.canShare && window.File) {
        dosya = new File([blob], png.download, { type: "image/png" });
        gonder.hidden = !navigator.canShare({ files: [dosya] });
      }
    } catch {
      if (is !== siraNo) return;
      durum.textContent = "Kart hazırlanamadı. Bağlantını kontrol edip tekrar dene.";
      yenile.hidden = false;
    }
  }

  function enYakin() {
    if (!dialog) return { sira: Number(location.hash.slice(1)) || 1 };
    const mesafe = el => {
      const { top, bottom } = el.getBoundingClientRect();
      return Math.max(0, top - innerHeight / 2, innerHeight / 2 - bottom);
    };
    const resimler = [...document.querySelectorAll("[data-kart-sira]")];
    const en = resimler.sort((a, b) => mesafe(a) - mesafe(b))[0];
    if (!en) return { sira: 1 };
    const { top, height } = en.getBoundingClientRect();
    return { sira: Number(en.dataset.kartSira), oran: height ? Math.max(0, Math.min(1, (innerHeight / 2 - top) / height)) : .5 };
  }

  async function ac(konum) {
    hedef = konum;
    temizle();
    const siraNo = is;
    geri.hidden = ileri.hidden = true;
    // İzin kalkmış veya bağlantı kesilmiş olsa bile açık bölümün adresini paylaşabil.
    adres.value = dialog ? location.origin + location.pathname : "";
    linkler.hidden = !adres.value;
    linkPaylas.hidden = !navigator.share;
    durum.textContent = "Sahneler yükleniyor…";
    try {
      const yanit = await fetch("/api/sahne-karti/" + arac.dataset.kart, { credentials: "omit" });
      if (is !== siraNo) return;
      if (yanit.status === 404) {
        durum.textContent = "Bu bölümde paylaşıma açık sahne yok.";
        return;
      }
      if (!yanit.ok) throw Error();
      const sonuc = await yanit.json();
      if (is !== siraNo) return;
      veri = sonuc;
      linkler.hidden = false;
      adres.value = veri.url;
      sec = sahneSecici(veri.sahneler);
      const fark = p => Math.abs(p.sira - konum.sira);
      const i = veri.sahneler.reduce((n, p, j) => fark(p) < fark(veri.sahneler[n]) ? j : n, 0);
      await goster({ i, oran: konum.oran });
    } catch {
      if (is !== siraNo) return;
      durum.textContent = "Sahneler yüklenemedi.";
      yenile.hidden = false;
    }
  }

  geri.onclick = () => goster({ i: kare[0].i, yon: -1, sinir: kare[0].ust });
  ileri.onclick = () => goster({ i: kare.at(-1).i, yon: 1, sinir: kare.at(-1).alt });
  yenile.onclick = () => ac(hedef);
  gonder.onclick = async () => {
    const siraNo = is;
    try {
      await navigator.share({ files: [dosya], title: veri.ad + " · Bölüm " + veri.no });
    } catch (hata) {
      if (is === siraNo && hata.name !== "AbortError") durum.textContent = "Paylaşılamadı. PNG indirip paylaşabilirsin.";
    }
  };
  linkPaylas.onclick = async () => {
    try {
      await navigator.share({ title: "Vertales", url: adres.value });
    } catch (hata) {
      if (hata.name !== "AbortError") durum.textContent = "Paylaşılamadı. Bağlantıyı kopyalayabilirsin.";
    }
  };
  bag.onclick = async () => {
    try {
      await navigator.clipboard.writeText(adres.value);
      durum.textContent = "Bölüm bağlantısı kopyalandı.";
    } catch {
      adres.hidden = false;
      adres.select();
      durum.textContent = "Bağlantıyı seçip kopyalayabilirsin.";
    }
  };
  if (!dialog) {
    ac(enYakin());
  } else if (dialog.showModal) {
    document.querySelectorAll("[data-kart-ac]").forEach(dugme => dugme.addEventListener("click", e => {
      e.stopPropagation();
      const hedef = enYakin();
      dialog.showModal();
      ac(hedef);
    }));
    dialog.addEventListener("close", () => {
      temizle();
      sec = kare = null;
    });
  }
})();
