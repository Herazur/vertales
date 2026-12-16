(() => {
  "use strict";
  const form = document.getElementById("proje");
  if (!form) return;
  const { tarz, bolum, panel, hikaye, baslik, notlar, kalite, yontem } = form.elements;
  const sec = s => document.querySelector(s);
  const tarzAdi = () => form.querySelector("input[name=tarz]:checked").closest("label").querySelector("strong").textContent;
  const sayac = sec("[data-say]");
  const adimlar = form.querySelectorAll("[data-adim]");

  const hesap = sec(".st-hesap").dataset;
  const tl = kurus => (kurus / 100).toLocaleString("tr-TR") + " TL";
  function guncelle() {
    const gecerli = bolum.validity.valid && panel.validity.valid;
    sayac.textContent = `${hikaye.value.length.toLocaleString("tr")} / 10.000`;
    sec("[data-tur]").textContent = tarzAdi();
    sec("[data-plan]").textContent = gecerli ? `${bolum.value} × ${panel.value} panel` : "—";
    sec("[data-toplam]").textContent = gecerli ? `${(bolum.value * panel.value).toLocaleString("tr")} panel` : "—";
    const ek = bolum.value * Math.max(0, panel.value - Number(hesap.dahil));
    const oran = form.querySelector("input[name=kalite]:checked").dataset;
    const fiyat = bolum.value * oran.taban + ek * oran.ek;
    const jeton = bolum.value * oran.jeton + ek * oran.ekJeton;
    const say = n => Number(n).toLocaleString("tr-TR");
    sec("[data-coz]").textContent = kalite.value;
    sec("[data-birim]").textContent = `Her bölümde ilk ${hesap.dahil} panel ${tl(oran.taban)} veya ${say(oran.jeton)} jeton. Ek panel ${tl(oran.ek)} veya ${say(oran.ekJeton)} jeton.`;
    for (const el of form.querySelectorAll("[data-jeton-fiyat]")) el.textContent = gecerli ? "◆ " + say(jeton) : "—";
    const kalan = sec("[data-kalan]");
    if (kalan) {
      const fark = Number(hesap.uygun) - jeton;
      kalan.textContent = !gecerli ? "" : fark < 0 ? "Bu proje için " + say(-fark) + " jeton eksik." : "Jetonla ödersen " + say(fark) + " jeton kalır.";
      sec("[data-yukle]").hidden = !gecerli || fark >= 0;
    }
    sec("[data-kalem]").textContent = gecerli
      ? bolum.value + " bölüm" + (ek ? " + " + ek + " ek panel" : " · Taban ücret") : "Bölüm ve panel sayılarını kontrol et";
    for (const el of form.querySelectorAll("[data-fiyat]")) el.textContent = gecerli ? tl(fiyat) : "—";
    for (const b of adimlar) {
      const input = b.parentElement.querySelector("input");
      b.disabled = input.value !== "" && (b.dataset.adim === "1"
        ? input.valueAsNumber >= Number(input.max) : input.valueAsNumber <= Number(input.min));
    }
  }

  for (const b of adimlar) {
    b.hidden = false;
    b.addEventListener("click", () => {
      const input = b.parentElement.querySelector("input");
      if (b.dataset.adim === "1") input.stepUp();
      else input.stepDown();
      guncelle();
    });
  }
  sayac.hidden = false;
  form.addEventListener("input", guncelle);
  window.addEventListener("pageshow", guncelle);

  const pencere = sec(".st-ornek");
  const kesit = sec(".st-kesit");
  const goster = t => {
    kesit.dataset.tarz = t;
    for (const b of pencere.querySelectorAll("[data-goster]")) b.setAttribute("aria-pressed", String(b.dataset.goster === t));
  };
  if (pencere.showModal) {
    const ornek = sec("[data-ornek]");
    ornek.hidden = false;
    ornek.addEventListener("click", () => {
      goster(tarz.value);
      pencere.showModal();
    });
    for (const b of pencere.querySelectorAll("[data-goster]")) b.addEventListener("click", () => goster(b.dataset.goster));
    sec("[data-sec]").addEventListener("click", () => {
      tarz.value = kesit.dataset.tarz;
      pencere.close();
      guncelle();
      form.querySelector("input:checked").focus({ preventScroll: true });
      form.scrollIntoView();
    });
  }

  const indir = sec("[data-indir]");
  indir.hidden = false;
  indir.addEventListener("click", () => {
    const metin = ["Vertales Studio", baslik.value.trim() || "Adsız proje", tarzAdi() + " · " + kalite.value,
      sec("[data-plan]").textContent + " · " + sec("[data-toplam]").textContent, sec("[data-fiyat]").textContent + " / " + sec("[data-jeton-fiyat]").textContent, "Hikâye", hikaye.value.trim(),
      "Çizim notları", notlar.value.trim()].join("\n\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([metin], { type: "text/plain;charset=utf-8" }));
    a.download = "vertales-studio-taslak.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  });

  // Metni URL'ye koyma. Yalnızca girişe geçerken, bu sekme için tek kullanımlık taslak.
  if (sec(".st-uyari[role=alert]")) form.scrollIntoView();
  const giris = sec("[data-giris-link]");
  const anahtar = "vt-studio-taslak";
  const alanlar = [tarz, bolum, panel, baslik, hikaye, notlar, kalite, yontem];
  if (giris) {
    form.addEventListener("submit", e => e.preventDefault());
    sec("[data-uyari]").hidden = false;
    for (const link of [giris, sec('.ust a[href^="/giris?"]')].filter(Boolean)) {
      link.addEventListener("click", taslagiSakla);
    }
    function taslagiSakla(e) {
      try {
        const id = crypto.randomUUID();
        sessionStorage.setItem(anahtar, JSON.stringify({ id, zaman: Date.now(), veri: alanlar.map(a => a.value) }));
        e.currentTarget.href = "/giris?devam=" + encodeURIComponent("/studio#taslak-" + id);
      } catch {
        if (e.currentTarget === giris && (baslik.value || hikaye.value || notlar.value)) {
          e.preventDefault();
          sec("[data-uyari]").textContent = "Tarayıcın taslağı saklayamadı. Önce taslağı indir, ardından üst menüden giriş yap.";
        }
      }
    }
  } else if (location.hash.startsWith("#taslak-")) {
    try {
      const kayit = JSON.parse(sessionStorage.getItem(anahtar));
      if (kayit && "#taslak-" + kayit.id === location.hash) {
        sessionStorage.removeItem(anahtar);
        if (Date.now() - kayit.zaman < 3600000) {
          alanlar.forEach((a, i) => { if (kayit.veri[i] != null) a.value = kayit.veri[i]; });
        }
      }
    } catch { /* Depolama kapalıyken de form kullanılabilir. */ }
    history.replaceState(null, "", "/studio#proje");
    form.scrollIntoView();
  }
  guncelle();
})();
