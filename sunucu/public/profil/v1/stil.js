(() => {
  "use strict";
  const editor = document.querySelector("[data-stil]");
  if (!editor) return;
  const bul = s => editor.querySelector(s);
  const hepsi = s => Array.from(editor.querySelectorAll(s));
  const kaydet = bul("[data-stil-kaydet]"), vazgec = bul("[data-vazgec]");
  const ornek = bul(".pv-ornek .pv-portre"), mesaj = bul("[data-stil-mesaj]");
  const fotograf = bul("[data-foto]"), yukle = bul("[data-yukle]");
  const { ilkKarakter, ilkCerceve, simge, harf } = editor.dataset;
  let kayit = { karakter: ilkKarakter, cerceve: ilkCerceve, avatar: fotograf.getAttribute("src") || simge };
  let secim = { ...kayit }, sekme = "karakter";
  const farkli = () => Object.keys(kayit).some(k => kayit[k] !== secim[k]);

  function goster() {
    const { karakter, cerceve, avatar } = secim;
    const portre = hepsi("[data-karakter]").find(b => b.dataset.karakter === karakter);
    const halka = hepsi("[data-cerceve]").find(b => b.dataset.cerceve === cerceve);
    const foto = avatar.startsWith("data:");
    const resim = portre?.querySelector("img") || (foto ? fotograf : null);
    const yuz = ornek.querySelector(".pv-yuz");
    yuz.replaceChildren(resim ? resim.cloneNode() : avatar || harf);
    const img = yuz.querySelector("img");
    if (img) {
      img.removeAttribute("data-foto");
      img.loading = "eager";
    }
    ornek.querySelector(".pv-halka")?.remove();
    if (cerceve) ornek.append(halka.querySelector(".pv-halka").cloneNode());
    for (const b of hepsi("[data-cerceve]")) {
      b.querySelector(".pv-yuz").replaceWith(yuz.cloneNode(true));
      b.setAttribute("aria-pressed", String(b === halka));
    }
    for (const b of hepsi("[data-karakter]")) b.setAttribute("aria-pressed", String(b === portre));
    for (const b of hepsi("[data-kendi]")) {
      b.setAttribute("aria-pressed", String(!karakter && b.dataset.kendi === (foto ? "foto" : avatar)));
    }
    for (const b of hepsi("[data-sekme]")) b.setAttribute("aria-pressed", String(b.dataset.sekme === sekme));
    for (const g of hepsi("[data-grup]")) g.hidden = g.dataset.grup !== sekme;
    const isim = portre?.textContent.trim() || (foto ? "Fotoğrafım" : avatar || harf);
    bul("[data-stil-ad]").textContent = isim + " · " + halka.lastElementChild.textContent;
    bul("[data-stil-seri]").textContent = sekme === "cerceve"
      ? halka.dataset.seri || "Bir çerçeve seçerek avatarında dene."
      : sekme === "karakter" ? portre?.dataset.seri || "Bir karakter seçerek önizle." : "";
    kaydet.disabled = vazgec.hidden = !farkli();
  }

  function fotografGoster(src) {
    const varMi = src.startsWith("data:");
    bul('[data-kendi="foto"]').hidden = !varMi;
    if (varMi) fotograf.src = src;
    else fotograf.removeAttribute("src");
  }

  editor.addEventListener("click", e => {
    const b = e.target.closest("button");
    if (!b || b === kaydet) return;
    const d = b.dataset;
    if (b === vazgec) {
      secim = { ...kayit };
      fotografGoster(kayit.avatar);
    } else if ("sekme" in d) sekme = d.sekme;
    else if ("karakter" in d) {
      secim.karakter = d.karakter;
      secim.avatar = kayit.avatar;
      fotografGoster(kayit.avatar);
    }
    else if ("cerceve" in d) secim.cerceve = d.cerceve;
    else if ("kendi" in d) {
      secim.karakter = "";
      secim.avatar = d.kendi === "foto" ? fotograf.src : d.kendi;
    }
    mesaj.textContent = "";
    goster();
  });

  yukle.addEventListener("change", async () => {
    const f = yukle.files[0];
    if (!f) return;
    yukle.value = "";
    editor.inert = true;
    try {
      if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size > 5000000) throw Error();
      const a = await createImageBitmap(f), d = Math.min(a.width, a.height);
      const c = document.createElement("canvas");
      c.width = c.height = 96;
      c.getContext("2d").drawImage(a, (a.width - d) / 2, (a.height - d) / 2, d, d, 0, 0, 96, 96);
      a.close();
      secim.avatar = c.toDataURL("image/jpeg", .82);
      secim.karakter = "";
      fotografGoster(secim.avatar);
      mesaj.textContent = "";
      goster();
    } catch {
      mesaj.textContent = "5 MB altında bir JPG, PNG veya WebP seç.";
    } finally {
      editor.inert = false;
    }
  });

  kaydet.addEventListener("click", async () => {
    if (!farkli() || kaydet.disabled) return;
    editor.inert = kaydet.disabled = true;
    mesaj.textContent = "Kaydediliyor…";
    try {
      const veri = { karakter: secim.karakter, cerceve: secim.cerceve };
      if (secim.avatar !== kayit.avatar) veri.avatar = secim.avatar;
      const r = await fetch("/api/okur/avatar", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(veri)
      });
      const sonuc = await r.json();
      if (!r.ok || !sonuc.tamam) throw Error(sonuc.hata || "Kaydedilemedi.");
      kayit = { ...secim };
      fotografGoster(kayit.avatar);
      document.querySelector("[data-acilir-dugme].avatar")?.replaceChildren(ornek.cloneNode(true));
      mesaj.textContent = "Görünüm kaydedildi.";
    } catch (err) {
      mesaj.textContent = err instanceof TypeError || err instanceof SyntaxError ? "Kaydedilemedi. Tekrar dene." : err.message;
    } finally {
      editor.inert = false;
      goster();
    }
  });
  goster();
})();
