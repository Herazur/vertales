(() => {
  const yukle = document.querySelector("#yukle");
  document.querySelector("[data-yeni]")?.addEventListener("click", () => {
    yukle.open = true;
    yukle.querySelector("input").focus({preventScroll:true});
  });
  const revizyon = document.querySelector("#revizyon");
  if (revizyon) {
    for (const link of document.querySelectorAll("[data-revizyon]")) {
      link.addEventListener("click", () => {
        revizyon.open = true;
        revizyon.querySelector("[name=panel]").value = link.dataset.revizyon;
        revizyon.querySelector("[name=tur]").focus({preventScroll:true});
      });
    }
  }
  for (const grup of document.querySelectorAll(".cr-model")) {
    const model = grup.querySelector("[data-model]");
    const fiyat = grup.querySelector("[data-fiyat]");
    const gun = grup.querySelector("[data-gun]");
    function guncelle(e) {
      if (e?.target === fiyat) {
        if (fiyat.value === "0") model.value = "ucretsiz";
        else if (model.value === "ucretsiz") model.value = "premium";
      } else if (model.value === "ucretsiz") fiyat.value = "0";
      else if (fiyat.value === "0") fiyat.value = "5";
      gun.hidden = model.value !== "erken";
      gun.querySelector("input").disabled = gun.hidden;
    }
    grup.addEventListener("change", guncelle);
    guncelle();
  }
  for (const input of document.querySelectorAll(".cr input[type=file]")) {
    input.addEventListener("change", () => {
      const files = [...input.files];
      input.setCustomValidity(files.length > 30 || files.reduce((n,x)=>n+x.size,0)>33554432 ||
        files.some(f=>f.size>16777216) ? "En fazla 30 dosya, tek dosya 16 MB, toplam 32 MB." : "");
      input.reportValidity();
    });
  }
})();
