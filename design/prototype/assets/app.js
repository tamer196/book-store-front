// Prototype behaviour for the wave-2 app kit (PORT-77). Reference only: the Angular apps
// implement the same behaviour with Angular CDK / @angular/aria (see UX Spec — App Kit).
// DOM writes use textContent only.
(function () {
  "use strict";
  var root = document.documentElement;
  var app = root.getAttribute("data-app") || "app";
  var shell = document.querySelector(".app");
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var store = function (k, v) { try { localStorage.setItem(app + ":" + k, v); } catch (e) {} };
  var wide = matchMedia("(min-width: 64rem)");

  // Mirror html[data-nav] (set before paint) onto the shell.
  if (shell && root.getAttribute("data-nav") === "rail") shell.setAttribute("data-nav", "rail");

  // ---- Theme toggle: <button class="theme-toggle" aria-pressed> ----
  $$(".theme-toggle").forEach(function (btn) {
    var sync = function () { btn.setAttribute("aria-pressed", String(root.getAttribute("data-theme") === "dark")); };
    sync();
    btn.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      store("theme", next);
      $$(".theme-toggle").forEach(function (b) { b.setAttribute("aria-pressed", String(next === "dark")); });
    });
  });

  // ---- Navigation: rail toggle (≥ 64rem) or modal drawer (< 64rem) ----
  var navBtn = $("#nav-toggle");
  var nav = $("#sidenav");
  var lastFocus = null;
  function labelNav() {
    if (!navBtn) return;
    if (wide.matches) {
      var rail = shell.getAttribute("data-nav") === "rail";
      navBtn.setAttribute("aria-expanded", String(!rail));
      navBtn.setAttribute("aria-label", rail ? "Expand navigation" : "Collapse navigation");
      if (nav) { nav.removeAttribute("aria-modal"); nav.removeAttribute("role"); }
      closeDrawer(true);
    } else {
      navBtn.setAttribute("aria-expanded", String(shell.getAttribute("data-drawer") === "open"));
      navBtn.setAttribute("aria-label", "Open navigation");
    }
  }
  function openDrawer() {
    lastFocus = document.activeElement;
    shell.setAttribute("data-drawer", "open");
    nav.setAttribute("role", "dialog");
    nav.setAttribute("aria-modal", "true");
    nav.setAttribute("aria-label", nav.getAttribute("data-label") || "Navigation");
    $$("[data-inert-with-drawer]").forEach(function (el) { el.inert = true; });
    navBtn.setAttribute("aria-expanded", "true");
    var first = $("a, button", nav);
    if (first) first.focus();
  }
  function closeDrawer(silent) {
    if (!shell || shell.getAttribute("data-drawer") !== "open") return;
    shell.removeAttribute("data-drawer");
    $$("[data-inert-with-drawer]").forEach(function (el) { el.inert = false; });
    if (nav) { nav.removeAttribute("role"); nav.removeAttribute("aria-modal"); }
    if (navBtn) navBtn.setAttribute("aria-expanded", "false");
    if (!silent && lastFocus) lastFocus.focus();
  }
  if (navBtn && nav && shell) {
    navBtn.addEventListener("click", function () {
      if (wide.matches) {
        var rail = shell.getAttribute("data-nav") !== "rail";
        if (rail) { shell.setAttribute("data-nav", "rail"); root.setAttribute("data-nav", "rail"); }
        else { shell.removeAttribute("data-nav"); root.removeAttribute("data-nav"); }
        store("nav", rail ? "rail" : "full");
        labelNav();
      } else openDrawer();
    });
    $$("[data-close-drawer]").forEach(function (el) { el.addEventListener("click", function () { closeDrawer(); }); });
    nav.addEventListener("keydown", function (e) {
      if (shell.getAttribute("data-drawer") !== "open") return;
      if (e.key === "Escape") { e.preventDefault(); closeDrawer(); }
      if (e.key === "Tab") { // focus trap
        var f = $$("a[href], button:not([disabled]), input, select", nav).filter(function (x) { return x.offsetParent !== null; });
        if (!f.length) return;
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
    wide.addEventListener("change", labelNav);
    labelNav();
  }

  // ---- Toasts ----
  var region = $("#toasts");
  function toast(title, text, kind) {
    if (!region) return;
    var t = document.createElement("div");
    t.className = "toast" + (kind === "error" ? " toast-error" : "");
    if (kind === "error") t.setAttribute("role", "alert"); // success toasts are read by the polite #toasts region
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg"); svg.setAttribute("class", "icon"); svg.setAttribute("aria-hidden", "true");
    var use = document.createElementNS(ns, "use"); use.setAttribute("href", (root.getAttribute("data-assets") || "assets/") + "icons.svg#" + (kind === "error" ? "i-alert" : "i-check-circle"));
    svg.appendChild(use); t.appendChild(svg);
    var body = document.createElement("div");
    var s = document.createElement("strong"); s.textContent = title; body.appendChild(s);
    if (text) { var p = document.createElement("span"); p.textContent = text; body.appendChild(p); }
    t.appendChild(body);
    var x = document.createElement("button"); x.className = "icon-btn"; x.type = "button"; x.setAttribute("aria-label", "Dismiss notification");
    x.textContent = "×"; x.style.fontSize = "1.25rem";
    x.addEventListener("click", function () { t.remove(); });
    t.appendChild(x);
    region.appendChild(t);
    if (kind !== "error") { // success: 5 s, paused while hovered or focused
      var timer, start = function () { timer = setTimeout(function () { t.remove(); }, 5000); };
      t.addEventListener("mouseenter", function () { clearTimeout(timer); });
      t.addEventListener("focusin", function () { clearTimeout(timer); });
      t.addEventListener("mouseleave", start);
      start();
    }
  }
  window.protoToast = toast;
  $$("[data-toast]").forEach(function (el) {
    el.addEventListener("click", function () {
      var parts = el.getAttribute("data-toast").split("|");
      toast(parts[0], parts[1] || "", el.getAttribute("data-toast-kind") || "success");
    });
  });

  // ---- Dialogs: [data-dialog="id"] opens <dialog id>, [data-close] closes ----
  $$("[data-dialog]").forEach(function (el) {
    el.addEventListener("click", function (e) {
      var d = document.getElementById(el.getAttribute("data-dialog"));
      if (!d) return;
      e.preventDefault();
      d._opener = el;
      d.showModal();
      var auto = $("[autofocus]", d); if (auto) auto.focus();
    });
  });
  $$("dialog").forEach(function (d) {
    d.addEventListener("close", function () { if (d._opener) d._opener.focus(); });
    $$("[data-close]", d).forEach(function (b) {
      b.addEventListener("click", function () {
        d.close(b.value || "cancel");
        var msg = b.getAttribute("data-toast-after");
        if (msg) { var p = msg.split("|"); toast(p[0], p[1] || "", b.getAttribute("data-toast-kind") || "success"); }
      });
    });
  });

  // ---- Prototype state switcher: .proto-bar [data-set-state] on [data-state] region ----
  $$(".proto-bar").forEach(function (bar) {
    var target = document.querySelector(bar.getAttribute("data-target"));
    if (!target) return;
    $$("[data-set-state]", bar).forEach(function (b) {
      b.setAttribute("aria-pressed", String(target.getAttribute("data-state") === b.getAttribute("data-set-state")));
      b.addEventListener("click", function () {
        var s = b.getAttribute("data-set-state");
        target.setAttribute("data-state", s);
        target.setAttribute("aria-busy", String(s === "loading"));
        $$("[data-set-state]", bar).forEach(function (o) { o.setAttribute("aria-pressed", String(o === b)); });
        var live = $("#status-live");
        if (live) live.textContent = s === "loading" ? (target.getAttribute("data-loading-text") || "Loading…") : "";
      });
    });
  });

  // ---- Sortable headers (visual only) ----
  $$("th .sort-btn").forEach(function (b) {
    b.addEventListener("click", function () {
      var th = b.closest("th");
      var next = th.getAttribute("aria-sort") === "ascending" ? "descending" : "ascending";
      $$("th[aria-sort]", th.closest("tr")).forEach(function (o) { if (o !== th) o.removeAttribute("aria-sort"); });
      th.setAttribute("aria-sort", next);
      $$("th .sort-btn use", th.closest("tr")).forEach(function (u) { u.setAttribute("href", u.getAttribute("href").replace(/#i-sort.*$/, "#i-sort")); });
      var u = $("use", b); u.setAttribute("href", u.getAttribute("href").replace(/#i-sort.*$/, next === "ascending" ? "#i-sort-asc" : "#i-sort-desc"));
    });
  });

  // ---- Form validation (prototype): form[data-validate] ----
  $$("form[data-validate]").forEach(function (form) {
    form.setAttribute("novalidate", "");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var problems = [];
      $$("[data-error]", form).forEach(function (input) {
        var err = document.getElementById(input.id + "-error");
        var v = (input.value || "").trim();
        var msg = "";
        if (input.type === "checkbox") { if (input.hasAttribute("required") && !input.checked) msg = input.getAttribute("data-error"); }
        else if (input.hasAttribute("required") && !v) msg = input.getAttribute("data-error");
        else if (v && input.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) msg = input.getAttribute("data-error-format");
        else if (v && input.getAttribute("data-taken") && v.toLowerCase() === input.getAttribute("data-taken")) msg = input.getAttribute("data-error-taken");
        else if (v && input.getAttribute("data-min") && Number(v) < Number(input.getAttribute("data-min"))) msg = input.getAttribute("data-error-min");
        if (err) { err.hidden = !msg; var t = $(".msg", err); if (t) t.textContent = msg; }
        if (msg) { input.setAttribute("aria-invalid", "true"); problems.push({ id: input.id, msg: msg }); }
        else input.removeAttribute("aria-invalid");
      });
      var sum = $(".error-summary", form);
      if (problems.length) {
        if (sum) {
          $("h2 .msg", sum).textContent = problems.length === 1 ? "There is 1 problem" : "There are " + problems.length + " problems";
          var ul = $("ul", sum); ul.textContent = "";
          problems.forEach(function (p) {
            var li = document.createElement("li"); var a = document.createElement("a");
            a.href = "#" + p.id; a.textContent = p.msg;
            a.addEventListener("click", function (ev) { ev.preventDefault(); document.getElementById(p.id).focus(); });
            li.appendChild(a); ul.appendChild(li);
          });
          sum.hidden = false; sum.focus();
        } else document.getElementById(problems[0].id).focus();
        return;
      }
      if (sum) sum.hidden = true;
      var btn = $("[type=submit]", form);
      if (btn) { btn.setAttribute("aria-busy", "true"); btn.disabled = true; var lbl = $(".lbl", btn); if (lbl) { btn._l = lbl.textContent; lbl.textContent = btn.getAttribute("data-busy") || "Saving…"; } }
      setTimeout(function () {
        var href = form.getAttribute("data-success-href");
        if (href) { location.href = href; return; }
        if (btn) { btn.removeAttribute("aria-busy"); btn.disabled = false; var lbl = $(".lbl", btn); if (lbl && btn._l) lbl.textContent = btn._l; }
        var t = (form.getAttribute("data-success") || "Saved").split("|");
        toast(t[0], t[1] || "");
        var d = form.closest("dialog"); if (d) d.close("ok");
      }, 700);
    });
  });

  // ---- Pick list (multi-select listbox with filter) ----
  $$("[data-picklist]").forEach(function (wrap) {
    var list = $("[role=listbox]", wrap), filter = $("input[type=search]", wrap), count = $("[data-pick-count]", wrap);
    var opts = function () { return $$("[role=option]", list).filter(function (o) { return !o.hidden; }); };
    var active = 0;
    function setActive(i) { var o = opts(); if (!o.length) return; active = (i + o.length) % o.length; o.forEach(function (x, j) { x.classList.toggle("active", j === active); }); list.setAttribute("aria-activedescendant", o[active].id); o[active].scrollIntoView({ block: "nearest" }); }
    function toggle(o) { if (o.getAttribute("aria-disabled") === "true") return; o.setAttribute("aria-selected", String(o.getAttribute("aria-selected") !== "true")); upd(); }
    function upd() { var n = $$("[role=option][aria-selected=true]", list).length; if (count) count.textContent = n === 0 ? "Add members" : n === 1 ? "Add 1 member" : "Add " + n + " members"; }
    $$("[role=option]", list).forEach(function (o) { o.addEventListener("click", function () { toggle(o); }); });
    list.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); setActive(active + 1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); setActive(active - 1); }
      else if (e.key === " " || e.key === "Enter") { e.preventDefault(); var o = opts()[active]; if (o) toggle(o); }
    });
    list.addEventListener("focus", function () { setActive(active); });
    if (filter) filter.addEventListener("input", function () {
      var q = filter.value.trim().toLowerCase(), shown = 0;
      $$("[role=option]", list).forEach(function (o) { var hit = o.textContent.toLowerCase().indexOf(q) > -1; o.hidden = !hit; if (hit) shown++; });
      var none = $("[data-pick-empty]", wrap); if (none) none.hidden = shown > 0;
      active = 0;
    });
    upd();
  });

  // ---- Quantity stepper ----
  $$(".stepper").forEach(function (s) {
    var input = $("input", s);
    $$("[data-step]", s).forEach(function (b) {
      b.addEventListener("click", function () {
        var v = Math.max(1, Math.min(1000, (parseInt(input.value, 10) || 1) + Number(b.getAttribute("data-step"))));
        input.value = v; input.dispatchEvent(new Event("change", { bubbles: true }));
      });
    });
  });

  // ---- Demo credentials one-click fill ----
  $$("[data-fill]").forEach(function (b) {
    b.addEventListener("click", function () {
      var p = b.getAttribute("data-fill").split("|");
      var em = $("#email"), pw = $("#password");
      if (em) em.value = p[0]; if (pw) pw.value = p[1];
      toast("Demo account filled", "Select Sign in to continue as " + p[2] + ".");
    });
  });
})();
