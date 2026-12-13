(() => {
  const kod = location.hash.slice(1);
  history.replaceState(null, "", location.pathname);
  if (!/^[\w-]{16}$/.test(kod)) return location.replace("/oduller#discord");
  const form = document.querySelector('form[action="/discord/okur"]');
  form.elements.kod.value = kod;
  form.submit();
})();
