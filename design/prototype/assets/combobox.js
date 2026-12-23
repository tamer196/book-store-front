// Prototype of the BookStore author picker (PORT-77). In the app: ng-bootstrap NgbTypeahead
// (ARIA 1.2 combobox, MIT) bound to the author lookup. DOM writes use textContent only.
(function () {
  "use strict";
  document.querySelectorAll("[data-combobox]").forEach(function (wrap) {
    var input = wrap.querySelector("input");
    var list = wrap.querySelector("[role=listbox]");
    var empty = wrap.querySelector("[data-combo-empty]");
    var names = JSON.parse(wrap.getAttribute("data-combobox"));
    var active = -1, shown = [];
    function close() { list.hidden = true; empty.hidden = true; input.setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); active = -1; }
    function render() {
      var q = input.value.trim().toLowerCase();
      shown = names.filter(function (n) { return n.toLowerCase().indexOf(q) > -1; }).slice(0, 8);
      list.textContent = "";
      shown.forEach(function (n, i) {
        var li = document.createElement("li");
        li.setAttribute("role", "option"); li.id = input.id + "-opt-" + i; li.textContent = n;
        li.addEventListener("mousedown", function (e) { e.preventDefault(); choose(i); });
        list.appendChild(li);
      });
      var none = q && !shown.length;
      list.hidden = !shown.length; empty.hidden = !none;
      if (none) { var s = empty.querySelector("q"); if (s) s.textContent = input.value.trim(); }
      input.setAttribute("aria-expanded", String(shown.length > 0));
      active = -1;
    }
    function move(d) {
      if (list.hidden) render();
      if (!shown.length) return;
      active = (active + d + shown.length) % shown.length;
      Array.prototype.forEach.call(list.children, function (li, i) { li.classList.toggle("active", i === active); li.setAttribute("aria-selected", String(i === active)); });
      input.setAttribute("aria-activedescendant", list.children[active].id);
    }
    function choose(i) { input.value = shown[i]; input.removeAttribute("aria-invalid"); var err = document.getElementById(input.id + "-error"); if (err) err.hidden = true; close(); }
    input.addEventListener("input", render);
    input.addEventListener("focus", function () { if (!input.value) render(); });
    input.addEventListener("blur", function () { setTimeout(close, 100); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
      else if (e.key === "Enter" && active > -1) { e.preventDefault(); choose(active); }
      else if (e.key === "Escape" && !list.hidden) { e.preventDefault(); e.stopPropagation(); close(); }
    });
  });
})();
