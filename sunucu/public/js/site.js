// Vertales okur tarafı. Sayfalar sunucuda hazırlanır; bu dosya yalnızca etkileşimi ekler.
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const girisli = document.body.dataset.giris === "1";
  const analitikPaneli = $("[data-analitik]");
  const tercihAnahtari = "vt-analitik-tercihi";
  let analitikAktif = false;
  function gtag() { window.dataLayer.push(arguments); }
  const olay = (ad, veri = {}) => { if (analitikAktif) gtag("event", ad, veri); };

  if (analitikPaneli) {
    const kimlik = analitikPaneli.dataset.analitik;
    const kapaliAnahtar = `ga-disable-${kimlik}`;
    const ayarDugmesi = $("[data-analitik-ayar]");
    const tercihOku = () => {
      try {
        const tercih = JSON.parse(localStorage.getItem(tercihAnahtari));
        if (tercih?.bitis > Date.now()) return tercih.secim;
      } catch { /* depolama kapalı veya tercih okunamadı */ }
      return null;
    };

    const baslat = () => {
      if (analitikAktif) return;
      const sayfaAdresi = new URL(location.pathname, location.origin);
      const parametreler = new URLSearchParams(location.search);
      for (const ad of ["utm_source", "utm_medium", "utm_campaign", "utm_id", "utm_content", "utm_term"]) {
        const deger = parametreler.get(ad);
        if (deger && /^[a-zA-Z0-9_.-]{1,80}$/.test(deger)) sayfaAdresi.searchParams.set(ad, deger);
      }
      const onceki = document.referrer ? new URL(document.referrer) : null;
      window.dataLayer = window.dataLayer || [];
      window[kapaliAnahtar] = false;
      const varsayilan = { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" };
      gtag("consent", "default", varsayilan);
      gtag("consent", "update", { ...varsayilan, analytics_storage: "granted" });
      gtag("js", new Date());
      gtag("config", kimlik, {
        page_location: sayfaAdresi.href,
        page_referrer: onceki ? (onceki.origin === location.origin ? onceki.origin + onceki.pathname : onceki.origin + "/") : "",
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        cookie_domain: "none",
        cookie_expires: 180 * 86400,
        cookie_update: false,
        cookie_flags: "SameSite=Lax;Secure"
      });
      analitikAktif = true;
      const betik = document.createElement("script");
      betik.async = true;
      betik.referrerPolicy = "no-referrer";
      betik.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(kimlik)}`;
      document.head.append(betik);
      const okuyucu = $("[data-okuyucu]:not([data-onizleme])");
      const panel = okuyucu && $("[data-sayfalar] img", okuyucu);
      if (!panel || !window.IntersectionObserver) return;
      const { bolum, seri, erisim, bolumNo } = okuyucu.dataset;
      const anahtar = `vt-baslangic:${seri}:${bolum}`;
      try { if (sessionStorage.getItem(anahtar)) return; } catch { /* Depolama kapalı. */ }
      let gorunur = false;
      const kontrol = () => {
        if (!analitikAktif || document.hidden || !gorunur || !panel.complete || !panel.naturalWidth) return;
        gozlem.disconnect();
        panel.removeEventListener("load", kontrol);
        document.removeEventListener("visibilitychange", kontrol);
        try { sessionStorage.setItem(anahtar, "1"); } catch { /* Yalnızca bu sayfada tekilleştir. */ }
        olay("bolum_basladi", { bolum, seri, erisim, bolum_no: Number(bolumNo) });
      };
      const gozlem = new IntersectionObserver(kayitlar => {
        const son = kayitlar[kayitlar.length - 1];
        gorunur = son.isIntersecting && son.intersectionRect.height > 0;
        kontrol();
      }, { threshold: [0, 0.001] });
      panel.addEventListener("load", kontrol);
      document.addEventListener("visibilitychange", kontrol);
      gozlem.observe(panel);
    };

    const durdur = () => {
      window[kapaliAnahtar] = true;
      for (const cerez of document.cookie.split(/;\s*/)) {
        const ad = cerez.split("=")[0];
        if (ad === "_ga" || /^_ga_[A-Z0-9]+$/.test(ad)) {
          document.cookie = `${ad}=; Path=/; Max-Age=0; SameSite=Lax; Secure`;
        }
      }
      if (analitikAktif) {
        analitikAktif = false;
        location.reload();
      }
    };

    const tercih = tercihOku();
    analitikPaneli.hidden = tercih === "izin" || tercih === "reddet";
    if (tercih === "izin") baslat();
    else durdur();

    if (ayarDugmesi) {
      ayarDugmesi.hidden = false;
      ayarDugmesi.addEventListener("click", () => {
        analitikPaneli.hidden = false;
        $("[data-analitik-secim]", analitikPaneli).focus();
      });
    }
    for (const dugme of $$("[data-analitik-secim]", analitikPaneli)) {
      dugme.addEventListener("click", () => {
        const secim = dugme.dataset.analitikSecim;
        try { localStorage.setItem(tercihAnahtari, JSON.stringify({ secim, bitis: Date.now() + 180 * 86400_000 })); } catch { /* tercih bu sayfada geçerli */ }
        analitikPaneli.hidden = true;
        ayarDugmesi?.focus();
        if (secim === "izin") baslat();
        else durdur();
      });
    }
    addEventListener("storage", e => {
      if (e.key !== tercihAnahtari && e.key !== null) return;
      if (tercihOku() !== "izin") durdur();
    });
  }

  // ---------- Bildirim ----------
  let bildirimSayaci = 0;
  function bildir(metin) {
    let el = $(".bildirim");
    if (!el) {
      el = document.createElement("div");
      el.className = "bildirim";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = metin;
    clearTimeout(bildirimSayaci);
    bildirimSayaci = setTimeout(() => el.remove(), 3200);
  }
  const ilk = $("[data-bildirim]");
  if (ilk) bildirimSayaci = setTimeout(() => ilk.remove(), 3500);

  // ---------- Sunucuya istek ----------
  async function gonder(yol, veri, ek = {}) {
    const yanit = await fetch(yol, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(veri),
      credentials: "same-origin",
      ...ek
    });
    if (yanit.status === 401) {
      location.href = `/giris?devam=${encodeURIComponent(location.pathname + location.search)}`;
      return null;
    }
    return yanit.ok ? yanit.json() : null;
  }

  // ---------- Tema ----------
  const GUNES = '<svg class="ikon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  const AY = '<svg class="ikon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>';
  $$("[data-tema]").forEach(btn => btn.addEventListener("click", () => {
    const acik = document.documentElement.dataset.theme !== "light";
    document.documentElement.dataset.theme = acik ? "light" : "dark";
    document.cookie = `tema=${acik ? "acik" : "koyu"}; Path=/; Max-Age=31536000; SameSite=Lax`;
    btn.innerHTML = acik ? AY : GUNES;
    $('meta[name="theme-color"]')?.setAttribute("content", acik ? "#f6f5fa" : "#0b0a10");
  }));

  // ---------- Açılır menü ----------
  document.addEventListener("click", e => {
    const dugme = e.target.closest("[data-acilir-dugme]");
    $$("[data-acilir].acik").forEach(m => { if (!m.contains(e.target)) m.classList.remove("acik"); });
    if (dugme) {
      const kutu = dugme.closest("[data-acilir]");
      kutu.classList.toggle("acik");
      dugme.setAttribute("aria-expanded", kutu.classList.contains("acik") ? "true" : "false");
    }
  });
  document.addEventListener("keydown", e => { if (e.key === "Escape") $$("[data-acilir].acik").forEach(m => m.classList.remove("acik")); });

  // Vitrin otomatik ilerlemez. İlk seri JavaScript kapalıyken de okunabilir.
  function vitrinKur() {
    const vitrin = $(".vitrin");
    const gezinme = vitrin && $(".vitrin-gez", vitrin);
    if (!gezinme) return;
    const slaytlar = $$("[data-slayt]", vitrin);
    const dugmeler = $$("[data-sec]", gezinme);
    let sira = 0;
    function goster(i) {
      vitrin.classList.add("degisti");
      sira = (i + slaytlar.length) % slaytlar.length;
      slaytlar.forEach((el, j) => { el.hidden = j !== sira; });
      dugmeler.forEach((el, j) => el.setAttribute("aria-pressed", String(j === sira)));
    }
    gezinme.hidden = false;
    gezinme.addEventListener("click", e => {
      const btn = e.target.closest("button");
      if (btn) goster(btn.hasAttribute("data-sec") ? Number(btn.dataset.sec) : sira + Number(btn.dataset.adim));
    });
    gezinme.addEventListener("keydown", e => {
      if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
      e.preventDefault();
      goster(sira + (e.key === "ArrowRight" ? 1 : -1));
      dugmeler[sira].focus({ preventScroll: true });
    });
    let baslangic;
    vitrin.addEventListener("touchstart", e => {
      baslangic = e.touches.length === 1 ? e.touches[0] : null;
    }, { passive: true });
    vitrin.addEventListener("touchend", e => {
      if (!baslangic) return;
      const dx = e.changedTouches[0].clientX - baslangic.clientX;
      const dy = e.changedTouches[0].clientY - baslangic.clientY;
      if (Math.abs(dx) > Math.max(48, Math.abs(dy) * 1.6)) goster(sira + (dx < 0 ? 1 : -1));
      baslangic = null;
    }, { passive: true });
  }

  document.addEventListener("keydown", e => {
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || e.target.isContentEditable ||
        e.target.closest("input, textarea, select") || $("dialog[open], .perde")) return;
    const alan = $(".arama input");
    if (!alan?.getClientRects().length) return;
    e.preventDefault();
    alan.focus();
    alan.select();
  });

  vitrinKur();

  // ---------- Gün sekmeleri ----------
  $$(".gunler").forEach(grup => {
    const sekmeler = $$("[data-gun]", grup);
    const paneller = $$("[data-gun-panel]", grup.parentElement);
    const sec = hedef => {
      sekmeler.forEach(btn => {
        const secili = btn === hedef;
        btn.setAttribute("aria-selected", String(secili));
        btn.tabIndex = secili ? 0 : -1;
      });
      paneller.forEach(panel => { panel.hidden = panel.dataset.gunPanel !== hedef.dataset.gun; });
    };
    grup.parentElement.addEventListener("click", e => {
      const gun = e.target.closest("[data-sonraki-gun]")?.dataset.sonrakiGun;
      const btn = sekmeler.find(x => x.dataset.gun === gun);
      if (btn) { sec(btn); btn.focus({ preventScroll: true }); }
    });
    grup.addEventListener("click", e => {
      const btn = e.target.closest("[data-gun]");
      if (btn) sec(btn);
    });
    grup.addEventListener("keydown", e => {
      const sira = sekmeler.indexOf(e.target);
      const hedef = {
        ArrowLeft: (sira + sekmeler.length - 1) % sekmeler.length,
        ArrowRight: (sira + 1) % sekmeler.length,
        Home: 0,
        End: sekmeler.length - 1
      }[e.key];
      if (sira < 0 || hedef == null) return;
      e.preventDefault();
      sec(sekmeler[hedef]);
      sekmeler[hedef].focus();
    });
  });

  // ---------- Abone ol / beğen / paylaş ----------
  const ZIL = '<svg class="ikon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16v-5a6 6 0 1 1 12 0v5l2 2H4z"/><path d="M10 21h4"/></svg>';
  const TAMAM = '<svg class="ikon" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>';
  document.addEventListener("click", async e => {
    const abone = e.target.closest("[data-abone]");
    if (abone) {
      const id = abone.dataset.abone;
      abone.disabled = true;
      const sonuc = await gonder("/api/abone", { seri_id: Number(id) });
      abone.disabled = false;
      if (!sonuc) return;
      $$(`[data-abone="${id}"]`).forEach(b => {
        b.classList.toggle("secili", sonuc.abone);
        b.innerHTML = `${sonuc.abone ? TAMAM : ZIL}<span>${sonuc.abone ? "Abonesin" : "Abone ol"}</span>`;
      });
      $$(`[data-abone-sayi="${id}"]`).forEach(s => { s.textContent = sonuc.sayi; });
      bildir(sonuc.abone ? "Abone oldun. Yeni bölümler kitaplığında görünecek." : "Abonelikten çıktın.");
      if (sonuc.abone) olay("abone_oldu", { seri: id });
      return;
    }
    const begen = e.target.closest("[data-begen]");
    if (begen) {
      const id = begen.dataset.begen;
      const sonuc = await gonder("/api/begen", { bolum_id: Number(id) });
      if (!sonuc) return;
      $$(`[data-begen="${id}"]`).forEach(b => b.classList.toggle("secili", sonuc.begendi));
      $$("[data-begen-sayi]").forEach(s => { s.textContent = sonuc.sayi; });
      if (sonuc.begendi) olay("bolum_begenildi", { bolum: id });
      return;
    }
    if (e.target.closest("[data-paylas]")) {
      try {
        if (navigator.share) await navigator.share({ title: document.title, url: location.href });
        else { await navigator.clipboard.writeText(location.href); bildir("Bağlantı kopyalandı"); }
      } catch { /* paylaşım iptal edildi */ }
      return;
    }
    if (e.target.closest("[data-liste-ac]")) {
      const d = $("[data-bolum-listesi]");
      if (d?.showModal) { d.showModal(); $(".su-an", d)?.scrollIntoView({ block: "center" }); }
      return;
    }
    if (e.target.closest("[data-kapat]")) e.target.closest("dialog")?.close();
  });
  $$("dialog").forEach(d => d.addEventListener("click", e => { if (e.target === d) d.close(); }));

  // ---------- Okuma ilerlemesi (girişsiz okurda tarayıcıda tutulur) ----------
  const YEREL = "vt-ilerleme";
  const yerelOku = () => { try { return JSON.parse(localStorage.getItem(YEREL) || "{}"); } catch { return {}; } };
  // Giriş yapmayan okuru da kaldığı bölüme götür. Adresler yalnızca sunucunun
  // yayımladığı bölüm numaralarından oluşturulur.
  function devamGuncelle() {
    const durum = yerelOku();
    $$("[data-ilerleme]").forEach(satir => {
      const oran = durum?.[satir.dataset.ilerleme]?.en_fazla;
      if (!Number.isFinite(oran) || oran <= .02) return;
      const bitti = oran >= .95;
      satir.classList.toggle("okundu", bitti);
      $(".satir-erisim", satir).innerHTML = bitti
        ? `<span class="erisim okundu">${TAMAM}Okundu</span>`
        : `<span class="erisim">%${Math.round(oran * 100)}</span>`;
      $(".ilerleme", satir)?.remove();
      if (!bitti) {
        const cubuk = document.createElement("div");
        cubuk.className = "ilerleme";
        cubuk.appendChild(document.createElement("i")).style.width = `${oran * 100}%`;
        $(".satir-metin", satir).append(cubuk);
      }
    });
    $$("[data-devam]").forEach(link => {
      const bolumler = JSON.parse(link.dataset.devam);
      let son = -1, zaman = 0;
      bolumler.forEach(([id], i) => {
        const kayit = durum?.[id];
        if (kayit?.t > zaman && kayit.en_fazla > .03) { zaman = kayit.t; son = i; }
      });
      if (son < 0) return;
      const kayit = durum[bolumler[son][0]];
      const tekrar = kayit.konum >= .95 && son === bolumler.length - 1;
      if (kayit.konum >= .95 && !tekrar) son++;
      const no = bolumler[son][1];
      link.href = link.href.replace(/\/\d+$/, "/" + no);
      $("span", link).textContent = `${tekrar ? "Yeniden oku" : "Devam et"} · Bölüm ${no}`;
    });
  }
  if (!girisli && $("[data-devam]")) {
    devamGuncelle();
    addEventListener("pageshow", e => { if (e.persisted) devamGuncelle(); });
  }
  const yerelYaz = (bolum, oran) => {
    try {
      const d = yerelOku();
      const eski = d[bolum] || { en_fazla: 0 };
      d[bolum] = { konum: oran, en_fazla: Math.max(eski.en_fazla, oran), t: Date.now() };
      localStorage.setItem(YEREL, JSON.stringify(d));
    } catch { /* depolama kapalı */ }
  };
  function okunduSay(bolum) {
    const anahtar = `vt-okundu-${bolum}`;
    try { if (sessionStorage.getItem(anahtar)) return; sessionStorage.setItem(anahtar, "1"); } catch { /* yok */ }
    void gonder("/api/okundu", { bolum_id: Number(bolum) }, { keepalive: true }).catch(() => {
      try { sessionStorage.removeItem(anahtar); } catch { /* depolama kapalı */ }
    });
  }

  // ---------- Webtoon okuyucu ----------
  const okuyucu = $("[data-okuyucu]");
  if (okuyucu) {
    const bolum = okuyucu.dataset.bolum;
    const onizleme = "onizleme" in okuyucu.dataset;
    const cubuk = $("[data-ok-cubuk]", okuyucu);
    const yuzde = $("[data-ok-yuzde]", okuyucu);
    const alan = $("[data-sayfalar]", okuyucu);
    const esikler = new Set();
    let sonY = scrollY, kare = 0, sonGonderilen = -1, sonGonderimZamani = 0, oran = 0;
    let bekleyenBitis = 0, degisti = false;
    const toplam = () => Math.max(1, alan.offsetTop + alan.offsetHeight - innerHeight);

    const ilerlemeGonder = (zorla = false) => {
      if (onizleme) return;
      if (!girisli) { yerelYaz(bolum, oran); degisti = false; return; }
      if (Math.abs(oran - sonGonderilen) < 0.02 && !zorla) return;
      if (!zorla && Date.now() - sonGonderimZamani < 4000) return;
      sonGonderilen = oran; sonGonderimZamani = Date.now(); degisti = false;
      const kayit = { bolum_id: Number(bolum), oran };
      if (bekleyenBitis > oran) kayit.en_fazla = bekleyenBitis;
      const enFazla = Math.max(oran, bekleyenBitis);
      gonder("/api/ilerleme", kayit, { keepalive: true }).then(yanit => {
        if (!yanit?.tamam) throw Error();
        if (enFazla >= bekleyenBitis) bekleyenBitis = 0;
      }).catch(() => {
        degisti = true;
        if (enFazla >= .95) bekleyenBitis = Math.max(bekleyenBitis, enFazla);
      });
    };

    const guncelle = () => {
      kare = 0;
      const y = scrollY;
      const onceki = oran;
      oran = Math.min(1, Math.max(0, y / toplam()));
      if (onceki !== oran) degisti = true;
      cubuk.style.width = `${oran * 100}%`;
      yuzde.textContent = `%${Math.round(oran * 100)}`;
      if (y > sonY + 8 && y > 140) okuyucu.classList.add("sakli");
      else if (y < sonY - 8 || oran >= 1) okuyucu.classList.remove("sakli");
      sonY = y;
      if (oran >= 0.1 && !onizleme) okunduSay(bolum);
      for (const e of [25, 50, 75, 100]) {
        if (oran * 100 >= e && !esikler.has(e)) {
          esikler.add(e);
          olay(e === 100 ? "bolum_bitti" : "kaydirma_derinligi", { bolum, seri: okuyucu.dataset.seri, yuzde: e });
        }
      }
      // %95'e ilk geçişi dört saniyelik kayıt aralığına takılmadan gönder.
      if (degisti) ilerlemeGonder((onceki < .95 && oran >= .95) || (onceki < 1 && oran === 1));
    };
    addEventListener("scroll", () => { if (!kare) kare = requestAnimationFrame(guncelle); }, { passive: true });
    alan.addEventListener("click", () => okuyucu.classList.toggle("sakli"));
    const sonKonumuKaydet = () => {
      if (kare) { cancelAnimationFrame(kare); guncelle(); }
      if (degisti) ilerlemeGonder(true);
    };
    document.addEventListener("visibilitychange", () => { if (document.hidden) sonKonumuKaydet(); });
    addEventListener("pagehide", sonKonumuKaydet);
    addEventListener("online", sonKonumuKaydet);

    // Kaldığın yerden devam
    const konum = girisli ? Number(okuyucu.dataset.konum) || 0 : yerelOku()[bolum]?.konum || 0;
    if (!onizleme && konum > 0.03 && konum < 0.95) {
      requestAnimationFrame(() => {
        scrollTo({ top: konum * toplam(), behavior: "instant" });
        bildir("Kaldığın yerden devam ediyorsun");
      });
    }
  }

  // ---------- Dikey dizi oynatıcı ----------
  const oynatici = $("[data-oynatici]");
  if (oynatici) {
    const { bolum, onceki, sonraki } = oynatici.dataset;
    const acilis = Date.now();
    const git = yon => {
      if (Date.now() - acilis < 700) return;
      const hedef = yon > 0 ? sonraki : onceki;
      if (hedef) location.href = hedef;
      else bildir(yon > 0 ? "Son bölümdesin" : "İlk bölümdesin");
    };
    const ekran = $(".ekran", oynatici);
    let y0 = null;
    ekran.addEventListener("wheel", e => { if (Math.abs(e.deltaY) > 30) git(Math.sign(e.deltaY)); }, { passive: true });
    ekran.addEventListener("touchstart", e => { y0 = e.touches[0].clientY; }, { passive: true });
    ekran.addEventListener("touchend", e => {
      if (y0 === null) return;
      const dy = y0 - e.changedTouches[0].clientY;
      if (Math.abs(dy) > 60) git(Math.sign(dy));
      y0 = null;
    });
    addEventListener("keydown", e => { if (e.key === "ArrowDown") git(1); else if (e.key === "ArrowUp") git(-1); });

    const cubuk = $("[data-iz-cubuk]", oynatici);
    const bitti = () => {
      if (girisli) void gonder("/api/ilerleme", { bolum_id: Number(bolum), oran: 1 }, { keepalive: true });
      else yerelYaz(bolum, 1);
      olay("bolum_bitti", { bolum });
      if (sonraki) { bildir("Sıradaki bölüm başlıyor"); setTimeout(() => { location.href = sonraki; }, 1200); }
    };
    $("[data-oynat]", oynatici)?.addEventListener("click", () => {
      $("[data-yer-tutucu]", oynatici)?.classList.add("gizli");
      okunduSay(bolum);
      olay("bolum_basladi", { bolum });
      const video = $("[data-video]", oynatici);
      if (!video) { bildir("Bu bölümün videosu henüz eklenmedi"); return; }
      void video.play();
      video.addEventListener("timeupdate", () => { if (video.duration) cubuk.style.width = `${(video.currentTime / video.duration) * 100}%`; });
      video.addEventListener("ended", bitti);
    });
  }
})();
