// Runs in <head> before paint: apply the stored theme and navigation mode (allow-listed values only, SEC-10).
(function () {
  var root = document.documentElement;
  var app = root.getAttribute("data-app") || "app";
  try {
    var t = localStorage.getItem(app + ":theme");
    if (t === "light" || t === "dark") root.setAttribute("data-theme", t);
    else root.setAttribute("data-theme", matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    var n = localStorage.getItem(app + ":nav");
    if (n === "rail") root.setAttribute("data-nav", "rail");
  } catch (e) {
    root.setAttribute("data-theme", "light");
  }
})();
