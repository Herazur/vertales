// PNG yalnızca okurun cihazında üretilir. Paylaşım, ikinci dokunuşta hazır bir dosya kullanır.
(() => {
  "use strict";
  const arac = document.querySelector("[data-kart]");
  const dialog = arac.closest("dialog");
  const bul = ad => arac.querySelector("[data-" + ad + "]");
  const onizle = bul("onizle"), durum = bul("durum"), gonder = bul("gonder"), png = bul("png");
  const geri = bul("geri"), ileri = bul("ileri"), bag = bul("bag"), adres = bul("adres"), yenile = bul("yenile");
  const linkler = bul("linkler"), linkPaylas = bul("link-paylas");
  let veri, secim = 0, is = 0, dosya;

  function gorsel(src) {
    const resim = new Image();
    resim.src = src;
    return resim.decode().then(() => resim);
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

  function ciz(resim, logo, { ad, no, yazar, qr, url }) {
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

    // Dilimi kesmeden veya oranını bozmadan çerçevele.
    const oran = Math.min(936 / resim.naturalWidth, 1300 / resim.naturalHeight);
    const w = Math.round(resim.naturalWidth * oran), h = Math.round(resim.naturalHeight * oran);
    const x = Math.round((1080 - w) / 2), y = Math.round(860 - h / 2);
    ctx.fillStyle = "#100823";
    ctx.fillRect(x + 6, y + 10, w + 16, h + 16);
    ctx.fillStyle = "#fff";
    ctx.fillRect(x - 8, y - 8, w + 16, h + 16);
    ctx.drawImage(resim, x, y, w, h);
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

  async function goster(i) {
    temizle();
    const siraNo = is;
    secim = i;
    const { src, sira } = veri.sahneler[i];
    const sayi = veri.sahneler.length;
    geri.hidden = ileri.hidden = sayi === 1;
    durum.textContent = "Kart hazırlanıyor…";
    try {
      const [resim, logo] = await Promise.all([
        gorsel(src), gorsel("/favicon.svg"),
        document.fonts.load('800 64px "Plus Jakarta Sans"', veri.ad + " BÖLÜM Vertales"),
        document.fonts.load('600 34px "Plus Jakarta Sans"', veri.yazar)
      ]);
      if (is !== siraNo) return;
      const blob = await ciz(resim, logo, veri);
      if (is !== siraNo) return;
      if (!blob) throw Error();
      png.download = "vertales-" + arac.dataset.kart + "-" + sira + ".png";
      onizle.alt = veri.ad + " · Bölüm " + veri.no + " · Sahne " + (i + 1);
      onizle.src = png.href = URL.createObjectURL(blob);
      onizle.hidden = png.hidden = false;
      durum.textContent = "Sahne " + (i + 1) + " / " + sayi + " · Tek sayfalık kart";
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
    if (!dialog) return Number(location.hash.slice(1)) || 1;
    const mesafe = el => {
      const { top, bottom } = el.getBoundingClientRect();
      return Math.max(0, top - innerHeight / 2, innerHeight / 2 - bottom);
    };
    const resimler = [...document.querySelectorAll("[data-kart-sira]")];
    return Number(resimler.sort((a, b) => mesafe(a) - mesafe(b))[0]?.dataset.kartSira) || 1;
  }

  async function ac(hedef) {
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
      const fark = p => Math.abs(p.sira - hedef);
      const i = veri.sahneler.reduce((n, p, j) => fark(p) < fark(veri.sahneler[n]) ? j : n, 0);
      await goster(i);
    } catch {
      if (is !== siraNo) return;
      durum.textContent = "Sahneler yüklenemedi.";
      yenile.hidden = false;
    }
  }

  geri.onclick = () => goster((secim + veri.sahneler.length - 1) % veri.sahneler.length);
  ileri.onclick = () => goster((secim + 1) % veri.sahneler.length);
  yenile.onclick = () => ac(veri?.sahneler[secim]?.sira ?? enYakin());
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
    dialog.addEventListener("close", temizle);
  }
})();
