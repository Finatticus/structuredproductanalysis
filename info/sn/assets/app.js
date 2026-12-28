(function () {
  var d = document, root = d.documentElement, pre = root.dataset.root || "";
  var $ = function (i) { return d.getElementById(i); };
  // 深淺色
  $("theme").onclick = function () {
    var dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme:dark)").matches;
    root.dataset.theme = dark ? "light" : "dark";
    try { localStorage.setItem("tax-theme", root.dataset.theme); } catch (e) {}
  };
  // 目錄
  var nav = $("nav"), scrim = $("scrim"), menu = $("menu");
  function toggle(on) { nav.classList.toggle("on", on); scrim.hidden = !on; menu.setAttribute("aria-expanded", on); }
  menu.onclick = function () { toggle(!nav.classList.contains("on")); };
  scrim.onclick = function () { toggle(false); };
  var cur = nav.querySelector("[aria-current]");
  if (cur && cur.offsetTop > nav.clientHeight - 80) nav.scrollTop = cur.offsetTop - nav.clientHeight / 2;
  // 搜尋
  var sd = $("sd"), sq = $("sq"), sr = $("sr"), idx = null, on = 0;
  function open() {
    toggle(false); sd.showModal(); sq.select(); draw();
    if (!idx) fetch(pre + "assets/search.json").then(function (r) { return r.json(); }).then(function (j) { idx = j; draw(); })
      .catch(function () { sr.innerHTML = "<p>搜尋資料載入失敗，請重新整理。</p>"; });
  }
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function draw() {
    var q = sq.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!q.length) { sr.innerHTML = "<p>輸入關鍵字，可以用空格分開多個詞。</p>"; return; }
    if (!idx) { sr.innerHTML = "<p>載入中…</p>"; return; }
    var hit = [];
    idx.forEach(function (r) {
      var s = 0;
      var ok = q.every(function (w) {
        var a = r[1].toLowerCase().indexOf(w), b = r[2].toLowerCase().indexOf(w), c = r[4].toLowerCase().indexOf(w);
        if (a >= 0) s += a === 0 ? 14 : 10;
        if (b >= 0) s += 4;
        if (c >= 0) s += 1 + Math.min(3, r[4].toLowerCase().split(w).length - 2) * 0.6;
        return a >= 0 || b >= 0 || c >= 0;
      });
      if (ok) hit.push([s, r]);
    });
    hit.sort(function (x, y) { return y[0] - x[0]; });
    on = 0;
    sr.innerHTML = hit.slice(0, 24).map(function (h, i) {
      var r = h[1];
      return '<li><a href="' + pre + r[0] + '/"' + (i ? "" : ' class="on"') + "><b>" + esc(r[1]) + "</b><small>" + esc(r[3]) + "</small><span>" + esc(r[2]) + "</span></a></li>";
    }).join("") || "<p>" + (sd.dataset.none || "找不到，換個說法試試。") + "</p>";
  }
  $("find").onclick = open;
  sq.oninput = draw;
  sq.onkeydown = function (e) {
    var a = sr.querySelectorAll("a");
    if (!a.length) { if (e.key === "Enter") e.preventDefault(); return; }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault(); a[on].classList.remove("on");
      on = (on + (e.key === "ArrowDown" ? 1 : a.length - 1)) % a.length;
      a[on].classList.add("on"); a[on].scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") { e.preventDefault(); location.href = a[on].href; }
  };
  sd.onclick = function (e) { if (e.target === sd) sd.close(); };
  d.addEventListener("keydown", function (e) {
    if (e.key === "Escape") toggle(false);
    if (e.key === "/" && !/INPUT|SELECT|TEXTAREA/.test(d.activeElement.tagName) && !sd.open) { e.preventDefault(); open(); }
  });
  // 名詞篩選
  var gf = $("gf");
  if (gf) gf.oninput = function () {
    var w = gf.value.trim().toLowerCase();
    d.querySelectorAll(".gl div").forEach(function (x) { x.hidden = x.textContent.toLowerCase().indexOf(w) < 0; x.style.display = x.hidden ? "none" : ""; });
  };
})();
