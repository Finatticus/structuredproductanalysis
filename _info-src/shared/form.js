/* 表單與圖表：各區共用。先提供欄位與格式函式，各區 tools.js 設定 window.DEF，載入完成後畫面才建立。 */
var FORM = (function () {
  var f = function (x, d) { return (Math.abs(x) < 1e-9 ? 0 : x).toLocaleString("zh-TW", { maximumFractionDigits: d === undefined ? 2 : d }); };
  var n = function (id, lab, v, hint, wide) { return { id: id, t: "n", lab: lab, v: v, hint: hint, w: wide }; };
  var s = function (id, lab, opts, hint) { return { id: id, t: "s", lab: lab, o: opts, hint: hint }; };

  /* 折線圖：c = {x:[], s:[[名稱, 數列], ...], xl:"年", unit:"萬"}，最多兩條 */
  function chart(c, W) {
    var H = 220, L = 52, R = 12, T = 12, B = 28, all = [].concat.apply([0], c.s.map(function (q) { return q[1]; }));
    var hi = Math.max.apply(null, all), lo = Math.min.apply(null, all), span = hi - lo || 1, e = Math.pow(10, Math.floor(Math.log(span / 4) / Math.LN10)), st = [1, 2, 5, 10].filter(function (k) { return span / (k * e) <= 5; })[0] * e;
    lo = Math.floor(lo / st) * st; hi = Math.ceil(hi / st) * st;
    var x0 = c.x[0], x1 = c.x[c.x.length - 1], X = function (v) { return L + (x1 > x0 ? (v - x0) / (x1 - x0) : .5) * (W - L - R); }, Y = function (v) { return T + (hi - v) / (hi - lo || 1) * (H - T - B); };
    var h = "", v, k;
    for (v = lo; v <= hi + st / 2; v += st) h += '<line class="gl" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/><text x="' + (L - 7) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + f(v) + "</text>";
    var xs = Math.max(1, Math.ceil((x1 - x0) / 5 / 5) * 5); if (x1 - x0 <= 8) xs = 1;
    for (v = x0; v <= x1; v++) if (v % xs === 0 || (xs === 1)) h += '<text x="' + X(v) + '" y="' + (H - 8) + '" text-anchor="middle">' + v + "</text>";
    c.s.forEach(function (q, i) {
      h += '<polyline class="l' + i + '" points="' + q[1].map(function (z, j) { return X(c.x[j]).toFixed(1) + "," + Y(z).toFixed(1); }).join(" ") + '"/>';
      if (c.x.length === 1) h += '<circle class="d' + i + '" cx="' + X(x0) + '" cy="' + Y(q[1][0]) + '" r="4"/>';
    });
    h += '<g class="hv" visibility="hidden"><line y1="' + T + '" y2="' + (H - B) + '"/>' + c.s.map(function (q, i) { return '<circle class="d' + i + '" r="4.5"/>'; }).join("") + "</g>";
    var fig = document.createElement("figure"); fig.className = "ch";
    fig.innerHTML = "<figcaption>" + c.s.map(function (q, i) { return '<span><i class="k' + i + '"></i>' + q[0] + "</span>"; }).join("") + "<small>單位：" + c.unit + "，" + (c.xt || "橫軸：第幾" + c.xl) + '</small></figcaption><svg viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="' + c.s.map(function (q) { return q[0]; }).join("與") + (c.al || "逐年變化") + '">' + h + '</svg><div class="tp" hidden></div>';
    var svg = fig.querySelector("svg"), hv = fig.querySelector(".hv"), tp = fig.querySelector(".tp");
    svg.onpointermove = svg.onpointerdown = function (ev) {
      var b = svg.getBoundingClientRect(), m = (ev.clientX - b.left) / b.width * W, j = 0;
      c.x.forEach(function (z, i) { if (Math.abs(X(z) - m) < Math.abs(X(c.x[j]) - m)) j = i; });
      hv.setAttribute("visibility", "visible"); var px = X(c.x[j]), ln = hv.querySelector("line"); ln.setAttribute("x1", px); ln.setAttribute("x2", px);
      hv.querySelectorAll("circle").forEach(function (q, i) { q.setAttribute("cx", px); q.setAttribute("cy", Y(c.s[i][1][j])); });
      tp.hidden = false; tp.innerHTML = "<b>" + (c.xf ? c.xf(c.x[j]) : "第 " + c.x[j] + " " + c.xl) + "</b>" + c.s.map(function (q, i) { return '<span><i class="k' + i + '"></i>' + q[0] + " <em>" + f(q[1][j], 1) + "</em></span>"; }).join("");
      var right = px > W / 2; tp.style.left = right ? "auto" : px / W * 100 + 3 + "%"; tp.style.right = right ? 100 - px / W * 100 + 3 + "%" : "auto";
    };
    svg.onpointerleave = function () { hv.setAttribute("visibility", "hidden"); tp.hidden = true; };
    return fig;
  }

  function start() {
    var box = document.querySelector(".calc"); if (!box) return;
    var D = window.DEF && DEF[box.dataset.tool]; if (!D) return;
    var form = document.createElement("form"), res = document.createElement("div"), h = "";
    res.className = "res"; res.setAttribute("aria-live", "polite");
    D.f.forEach(function (x) {
      if (x.t === "g") { h += '<div class="g">' + x.lab + "</div>"; return; }
      var hint = x.hint ? "<small>" + x.hint + "</small>" : "";
      if (x.t === "c") h += '<label class="ck"><input type="checkbox" name="' + x.id + '"' + (x.v ? " checked" : "") + "><span>" + x.lab + "</span></label>";
      else if (x.t === "s") h += '<label class="w"><span>' + x.lab + "</span>" + hint + '<select name="' + x.id + '">' + x.o.map(function (q) { return '<option value="' + q[0] + '">' + q[1] + "</option>"; }).join("") + "</select></label>";
      else h += "<label" + (x.w ? ' class="w"' : "") + "><span>" + x.lab + "</span>" + hint + '<input type="number" inputmode="decimal" min="0" step="any" name="' + x.id + '" value="' + x.v + '"></label>';
    });
    form.innerHTML = h; form.onsubmit = function (e) { e.preventDefault(); };
    function draw() {
      var o = {};
      D.f.forEach(function (x) { if (x.t === "g") return; var e = form.elements[x.id]; o[x.id] = x.t === "c" ? e.checked : x.t === "s" ? e.value : Math.max(0, parseFloat(e.value) || 0); });
      var r = D.run(o), t = '<p class="big' + (r.text ? " txt" : "") + '">' + r.big[0] + "<b>" + r.big[1] + "<i>" + r.big[2] + "</i></b></p>";
      if (r.chart) t += '<div class="cs"></div>';
      if (r.table) t += '<div class="tw"><table><thead><tr>' + r.table[0].map(function (x) { return "<th scope=col>" + x + "</th>"; }).join("") + "</tr></thead><tbody>" + r.table.slice(1).map(function (q) { return "<tr>" + q.map(function (x, i) { return i ? "<td>" + x + "</td>" : "<th scope=row>" + x + "</th>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>";
      if (r.rows.length) t += "<dl>" + r.rows.map(function (q) { return "<div><dt>" + q[0] + "</dt><dd" + (String(q[1]).length > 13 ? ' class="lg"' : "") + ">" + q[1] + "</dd></div>"; }).join("") + "</dl>";
      var nt = (r.notes || []).filter(Boolean);
      if (nt.length) t += "<ul>" + nt.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>";
      res.innerHTML = t; if (r.chart) res.querySelector(".cs").appendChild(chart(r.chart, Math.max(260, Math.min(520, res.querySelector(".cs").clientWidth - 26))));
    }
    form.oninput = draw; form.onchange = draw;
    var ow = innerWidth; addEventListener("resize", function () { if (innerWidth !== ow) { ow = innerWidth; draw(); } });
    box.innerHTML = ""; box.appendChild(form); box.appendChild(res); draw();
  }
  document.addEventListener("DOMContentLoaded", start);
  return { f: f, w: function (x) { return f(x) + " 萬"; }, p: function (x, d) { return f(x * 100, d) + "%"; }, n: n, s: s, c: function (id, lab, v) { return { id: id, t: "c", lab: lab, v: v }; }, g: function (lab) { return { t: "g", lab: lab }; } };
})();
