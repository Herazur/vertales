// Yönetim paneli: kapak/küçük resim yükleme ve bölüm dilimlerini denetleyip sırayla yükleme.
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const MB = 1048576;
  const kac = v => String(v).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  async function yukle(url, dosya) {
    const yanit = await fetch(url, { method: "POST", body: dosya, headers: { "content-type": dosya.type || "application/octet-stream" }, credentials: "same-origin" });
    const veri = await yanit.json().catch(() => ({}));
    if (!yanit.ok) throw new Error(veri.hata || `Yükleme başarısız (${yanit.status})`);
    return veri;
  }

  // Tek görsel (kapak, kare, afiş, bölüm küçük resmi)
  document.querySelectorAll("[data-gorsel-yukle]").forEach(girdi => girdi.addEventListener("change", async () => {
    const dosya = girdi.files[0];
    if (!dosya) return;
    const etiket = girdi.closest("label");
    etiket.classList.add("yukleniyor");
    try {
      await yukle(girdi.dataset.gorselYukle, dosya);
      location.reload();
    } catch (hata) {
      alert(hata.message);
      etiket.classList.remove("yukleniyor");
    }
  }));

  // Bölüm dilimleri
  const kutu = $("[data-sayfa-yukleyici]");
  if (!kutu) return;
  const k = {
    genislik: Number(kutu.dataset.genislik), maksYukseklik: Number(kutu.dataset.maksYukseklik),
    maksDosya: Number(kutu.dataset.maksDosya), maksToplam: Number(kutu.dataset.maksToplam), maksGorsel: Number(kutu.dataset.maksGorsel)
  };
  const girdi = $("[data-dosyalar]", kutu), birak = $("[data-birak]", kutu), denetim = $("[data-denetim]", kutu);
  let secilenler = [];

  async function denetle(dosyalar) {
    const liste = [...dosyalar].sort((a, b) => a.name.localeCompare(b.name, "tr", { numeric: true }));
    const satirlar = [];
    let toplam = 0;
    for (const f of liste) {
      toplam += f.size;
      const sorun = [];
      let w = 0, h = 0;
      if (!/^image\/(jpeg|png)$/.test(f.type)) sorun.push("JPG/PNG değil");
      else {
        try { const bmp = await createImageBitmap(f); w = bmp.width; h = bmp.height; bmp.close?.(); }
        catch { sorun.push("okunamadı"); }
      }
      if (w && w !== k.genislik) sorun.push(`genişlik ${w} px`);
      if (h > k.maksYukseklik) sorun.push(`yükseklik ${h} px`);
      if (f.size > k.maksDosya) sorun.push(`${(f.size / MB).toFixed(1)} MB`);
      satirlar.push({ f, w, h, sorun });
    }
    const genel = [];
    if (liste.length > k.maksGorsel) genel.push(`${liste.length} görsel (en fazla ${k.maksGorsel})`);
    if (toplam > k.maksToplam) genel.push(`toplam ${(toplam / MB).toFixed(1)} MB (en fazla ${k.maksToplam / MB})`);
    return { satirlar, toplam, genel };
  }

  function goster(r) {
    const hatali = r.satirlar.filter(x => x.sorun.length).length;
    const tamam = !hatali && !r.genel.length && r.satirlar.length;
    denetim.innerHTML = `
      <div class="ozet-satir"><span class="erisim ${tamam ? "ucretsiz" : "erken"}">${tamam ? "Yüklemeye hazır" : "Düzeltilmesi gerekenler var"}</span>
        <span>${r.satirlar.length} görsel</span><span>${(r.toplam / MB).toFixed(1)} MB</span>
        ${hatali ? `<span style="color:var(--hot)">${hatali} hatalı dilim</span>` : ""}${r.genel.map(g => `<span style="color:var(--hot)">${kac(g)}</span>`).join("")}</div>
      <div class="tablo-kap" style="max-height:260px;overflow:auto;margin-top:10px"><table class="tablo"><thead><tr><th>Sıra</th><th>Dosya</th><th>Boyut</th><th>MB</th><th>Durum</th></tr></thead><tbody>
        ${r.satirlar.map((x, i) => `<tr data-satir="${i}"><td>${i + 1}</td><td>${kac(x.f.name)}</td><td>${x.w ? `${x.w}×${x.h}` : "-"}</td><td>${(x.f.size / MB).toFixed(2)}</td>
          <td class="${x.sorun.length ? "kotu" : "iyi"}">${x.sorun.length ? kac(x.sorun.join(", ")) : "Uygun"}</td></tr>`).join("")}
      </tbody></table></div>
      ${tamam ? `<div class="form-eylem" style="margin-top:12px"><button class="btn btn-ana" type="button" data-baslat>Yükle (${r.satirlar.length} dilim)</button></div>
        <div class="yukleme-cubugu" hidden><i></i></div><p class="kucuk-not" data-durum></p>` : ""}`;
    secilenler = tamam ? r.satirlar.map(x => x.f) : [];
  }

  async function isle(dosyalar) {
    denetim.innerHTML = '<p class="kucuk-not">Dilimler denetleniyor…</p>';
    goster(await denetle(dosyalar));
  }

  denetim.addEventListener("click", async e => {
    const btn = e.target.closest("[data-baslat]");
    if (!btn || !secilenler.length) return;
    btn.disabled = true;
    const bolum = kutu.dataset.bolum;
    const cubuk = $(".yukleme-cubugu", denetim), dolgu = $(".yukleme-cubugu i", denetim), durum = $("[data-durum]", denetim);
    cubuk.hidden = false;
    try {
      durum.textContent = "Eski dilimler kaldırılıyor…";
      const sifirla = await fetch(`/yonetim/api/bolum/${bolum}/sayfalar/sifirla`, { method: "POST", credentials: "same-origin" });
      if (!sifirla.ok) throw new Error("Eski dilimler kaldırılamadı");
      for (let i = 0; i < secilenler.length; i++) {
        durum.textContent = `${i + 1} / ${secilenler.length} yükleniyor: ${secilenler[i].name}`;
        await yukle(`/yonetim/api/bolum/${bolum}/sayfa?sira=${i + 1}`, secilenler[i]);
        dolgu.style.width = `${((i + 1) / secilenler.length) * 100}%`;
        $(`[data-satir="${i}"] td:last-child`, denetim).textContent = "Yüklendi";
      }
      durum.textContent = "Tamamlandı. Sayfa yenileniyor…";
      setTimeout(() => location.reload(), 600);
    } catch (hata) {
      durum.textContent = `Hata: ${hata.message}. Dilimleri yeniden seçip tekrar dene.`;
      durum.style.color = "var(--hot)";
      btn.disabled = false;
    }
  });

  girdi.addEventListener("change", () => girdi.files.length && isle(girdi.files));
  birak.addEventListener("dragover", e => { e.preventDefault(); birak.classList.add("uzerinde"); });
  birak.addEventListener("dragleave", () => birak.classList.remove("uzerinde"));
  birak.addEventListener("drop", e => { e.preventDefault(); birak.classList.remove("uzerinde"); if (e.dataTransfer.files.length) isle(e.dataTransfer.files); });
})();
