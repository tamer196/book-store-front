// Runs in <head> before the first paint: apply the stored theme so a dark-mode user never sees a white flash.
// Allow-listed values only. Same storage key as src/app/shared/theme.service.ts.
(function () {
  var root = document.documentElement;
  var theme = 'light';
  try {
    var stored = localStorage.getItem('book-store-front:theme');
    if (stored === 'light' || stored === 'dark') {
      theme = stored;
    } else if (matchMedia('(prefers-color-scheme: dark)').matches) {
      theme = 'dark';
    }
  } catch (e) {
    /* storage blocked: keep the light default */
  }
  root.setAttribute('data-theme', theme);
  root.setAttribute('data-bs-theme', theme);
})();
