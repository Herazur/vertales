(() => {
  "use strict";
  const $ = s => document.querySelector(s);
  const $$ = s => document.querySelectorAll(s);
  const takvim = $("[data-takvim]");
  if ($(".okur-merkez")) {
    // Bölümden geri dönüldüğünde tarayıcı eski hedef ve seri kartını geri getirebilir.
    window.addEventListener("pageshow", e => {
      if (e.persisted && navigator.onLine && !$("#hedefler details[open]")) location.reload();
    });
  }
  if (takvim) {
    const gunler = [...takvim.querySelectorAll("[data-gun]")];
    const sec = gun => {
      for (const g of gunler) g.setAttribute("aria-pressed", String(g === gun));
      takvim.querySelector("output").textContent = gun.dataset.gun;
    };
    takvim.addEventListener("click", e => {
      const gun = e.target.closest("[data-gun]");
      if (gun) {
        sec(gun);
        const ozet = takvim.querySelector("output");
        const altMenu = $(".alt-sekme")?.offsetHeight || 0;
        const fark = ozet.getBoundingClientRect().bottom + altMenu + 12 - innerHeight;
        if (fark > 0 && gun.getBoundingClientRect().top - fark > 80) window.scrollBy(0, fark);
      }
      const donem = e.target.closest("[data-aralik]");
      if (!donem) return;
      for (const d of takvim.querySelectorAll("[data-aralik]")) d.setAttribute("aria-pressed", String(d === donem));
      takvim.querySelector("[data-toplam]").textContent = donem.dataset.ozet;
      takvim.querySelector("[data-tarih-araligi]").hidden = donem.dataset.aralik !== "30";
      gunler.forEach((g, i) => { g.hidden = i < gunler.length - Number(donem.dataset.aralik); });
      if (takvim.querySelector("[data-gun][aria-pressed=true]").hidden) sec(gunler.at(-1));
    });
    takvim.addEventListener("keydown", e => {
      const fark = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
      if (!fark || !gunler.includes(e.target)) return;
      e.preventDefault();
      const gun = gunler[gunler.indexOf(e.target) + fark];
      if (gun && !gun.hidden) { gun.focus(); sec(gun); }
    });
  }
  const hedefAc = () => {
    if (location.hash === "#hedefler") $("#hedefler details")?.setAttribute("open", "");
  };
  hedefAc();
  window.addEventListener("hashchange", hedefAc);
  $('a[href="/okur#hedefler"]')?.addEventListener("click", hedefAc);
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const kurulu = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  const sw = "serviceWorker" in navigator && window.isSecureContext
    ? navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready).catch(() => null)
    : Promise.resolve(null);
  let kurulum;
  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault();
    kurulum = e;
  });
  const kuruldu = () => $$("[data-kur]").forEach(b => { b.textContent = "Uygulama yüklendi"; b.disabled = true; });
  if (kurulu()) kuruldu();
  window.addEventListener("appinstalled", kuruldu);
  const dialog = $("[data-kur-dialog]");
  $("[data-kur-kapat]")?.addEventListener("click", () => dialog.close());
  $$("[data-kur]").forEach(b => b.addEventListener("click", async () => {
    if (kurulum) {
      const pencere = kurulum;
      kurulum = null;
      try {
        await pencere.prompt();
        if ((await pencere.userChoice).outcome === "accepted") kuruldu();
        return;
      } catch { /* Tarayıcının menüsünden yükleme seçeneği */ }
    }
    $("[data-kur-yardim]").textContent = ios
      ? "Safari’de Paylaş düğmesine dokun. Ana Ekrana Ekle’yi seç ve Ekle’ye dokun. Bildirimleri açmak için Vertales’i ana ekrandan başlat."
      : "Tarayıcı menüsünde Uygulamayı yükle veya Ana ekrana ekle seçeneğini kullan. Bu seçenek yoksa siteyi Chrome ya da Edge’de aç.";
    dialog.showModal();
  }));

  const link = $("[data-davet]");
  if (link) {
    const kopyala = $("[data-kopyala]");
    kopyala.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(link.value);
        kopyala.textContent = "Kopyalandı";
        setTimeout(() => { kopyala.textContent = "Kopyala"; }, 2200);
      } catch { link.focus(); link.select(); kopyala.textContent = "Elle kopyala"; }
    });
    if (navigator.share) {
      const paylas = $("[data-davet-paylas]");
      paylas.hidden = false;
      paylas.addEventListener("click", () => navigator.share({ title: "Vertales", text: "Birlikte webtoon okuyalım!", url: link.value }).catch(() => {}));
    }
  }

  $$("[data-sayac]").forEach(el => {
    const bitis = Number(el.dataset.sayac);
    const fark = Number(el.dataset.simdi) - Date.now();
    function guncelle() {
      const sn = Math.ceil((bitis - Date.now() - fark) / 1000);
      if (sn <= 0) {
        clearInterval(saat);
        const kutu = el.closest("[data-yayin]");
        if (kutu) {
          kutu.querySelector(".od-tarih").hidden = true;
          kutu.querySelector("[data-takvime-ekle]").hidden = true;
          const kart = kutu.closest("[data-siradaki]");
          kart.querySelector("small").textContent = "Sıradaki bölüm";
          kart.querySelector("[data-sonraki-oku]")?.remove();
          kart.dataset.tur = "yayinda";
        } else el.parentElement.querySelector("span").hidden = true;
        el.hidden = true;
        el.nextElementSibling.hidden = false;
        return;
      }
      const z = n => String(n).padStart(2, "0");
      const gun = Math.floor(sn / 86400);
      el.textContent = (gun ? gun + " gün " : "") + [Math.floor(sn / 3600) % 24, Math.floor(sn / 60) % 60, sn % 60].map(z).join(":");
    }
    const saat = setInterval(guncelle, 1000);
    guncelle();
  });

  const dugme = $("[data-push]");
  const durum = $("[data-push-durum]");
  const tum = $("[data-tum-kapat]");
  async function tercih(islem, abonelik) {
    const r = await fetch("/api/bildirim", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ islem, ...abonelik?.toJSON() }) });
    if (r.status === 401) location.assign("/giris?devam=/oduller");
    if (!r.ok) throw new Error();
    return r.json();
  }
  tum?.addEventListener("click", async () => {
    tum.disabled = true;
    try {
      await tercih("hepsini-kapat");
      location.reload();
    } catch { durum.textContent = "Ayar kaydedilemedi."; tum.disabled = false; }
  });
  if (!dugme) return;
  if (ios && !kurulu()) {
    durum.textContent = "Önce Vertales’i ana ekranına ekle, sonra oradan aç.";
    dugme.textContent = "Nasıl eklerim?";
    dugme.disabled = false;
    dugme.onclick = () => $("[data-kur]").click();
    return;
  }
  if (!("Notification" in window && "PushManager" in window && "serviceWorker" in navigator)) {
    dugme.hidden = true;
    durum.textContent = "Bu tarayıcı bildirimleri desteklemiyor.";
    return;
  }
  async function baslat() {
    const kayit = await sw;
    if (!kayit) throw new Error();
    let abone = await kayit.pushManager.getSubscription();
    let acik = abone && (await tercih("durum", abone)).acik;
    function goster() {
      const engelli = Notification.permission === "denied" && !acik;
      dugme.disabled = engelli;
      if (dugme.closest("[data-takip-kanal]")) dugme.hidden = Boolean(acik);
      dugme.textContent = acik ? "Bildirimleri kapat" : "Bildirimleri aç";
      durum.textContent = acik ? "Bildirimler açık. Çıkış yaptığında bu cihazda durur." : engelli ? "Tarayıcının site ayarlarından bildirim izni ver." : "Bu tarayıcıda bildirimler kapalı.";
    }
    goster();
    dugme.onclick = async () => {
      dugme.disabled = true;
      try {
        if (acik) {
          await tercih("kapat", abone);
          await abone.unsubscribe().catch(() => {});
        } else {
          const once = Notification.permission;
          const izin = await Notification.requestPermission();
          if (izin !== "granted") { goster(); return; }
          if (once !== "granted") document.dispatchEvent(new Event("vt:izin"));
          const anahtar = dugme.dataset.push.replace(/-/g, "+").replace(/_/g, "/");
          abone = await kayit.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(anahtar), k => k.charCodeAt(0)) });
          if (!(await tercih("ac", abone)).acik) throw new Error();
          document.dispatchEvent(new Event("vt:bildirim"));
          if (dugme.closest("[data-takip-kanal]")) {
            acik = true;
            goster();
            return;
          }
        }
        location.reload();
      } catch { goster(); durum.textContent = "Ayar kaydedilemedi. Bağlantını ve tarayıcı iznini kontrol et."; }
    };
  }
  baslat().catch(() => { durum.textContent = "Bildirim bağlantısı kurulamadı. Sayfayı yenile."; });
})();
