/* 結構型商品試算（純函式）。比率一律用小數，價格以期初價＝1 表示；沒有計入稅與匯率。 */
var SN = (function () {
  var pos = function (x) { return x > 0 ? x : 0; };
  var clamp = function (x, a, b) { return Math.min(b, Math.max(a, x)); };
  /* 到期拿回本金的比例。ki：0 表示沒有下限價；mode：A 期間內碰過就算、E 只看到期日 */
  function back(o) {
    var hit = !o.ki || o.fin < o.ki || (o.mode !== "E" && o.touched);
    return o.fin >= o.strike || !hit ? { r: 1, conv: false } : { r: o.fin / o.strike, conv: true };
  }
  function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  return {
    fcn: function (o) {
      var b = back(o), c = o.amt * o.rate * o.months / 12, p = o.amt * b.r;
      return { conv: b.conv, coupon: c, back: p, total: p + c, pnl: p + c - o.amt, stock: o.amt * (o.fin - 1), even: o.strike * (1 - o.rate * o.months / 12) };
    },
    /* px：每個月底各標的的價格 [[a, b], ...]；first：從第幾個月開始觀察提前出場；step：每期提前出場價下降多少 */
    ko: function (o) {
      var n = o.px.length, k = o.px[0].length, mem = [], exit = 0, touched = false, m, i, ks = [];
      for (i = 0; i < k; i++) mem.push(0);
      for (m = 1; m <= n; m++) {
        var lv = o.ko - o.step * Math.max(0, m - o.first), all = true; ks.push(lv);
        for (i = 0; i < k; i++) {
          var p = o.px[m - 1][i]; if (o.ki && p < o.ki) touched = true;
          if (m >= o.first) { if (p >= lv) { if (!mem[i]) mem[i] = m; } else if (!o.memory) mem[i] = 0; }
          if (!mem[i]) all = false;
        }
        if (all) { exit = m; break; }
      }
      var held = exit || n, worst = Math.min.apply(null, o.px[held - 1]), b = exit ? { r: 1, conv: false } : back({ fin: worst, strike: o.strike, ki: o.ki, mode: "A", touched: touched });
      return { exit: exit, mem: mem, touched: touched, worst: worst, conv: b.conv, levels: ks, coupon: o.amt * o.rate * held / 12, back: o.amt * b.r, pnl: o.amt * (b.r - 1) + o.amt * o.rate * held / 12 };
    },
    odds: function (o) {
      var R = rng(20270101), N = o.paths || 4000, D = Math.round(o.months * 21), dt = 1 / 252, sp = null, i, d, s;
      var gauss = function () { if (sp !== null) { var q = sp; sp = null; return q; } var u = Math.sqrt(-2 * Math.log(1 - R())), v = 2 * Math.PI * R(); sp = u * Math.sin(v); return u * Math.cos(v); };
      var a = Math.sqrt(o.corr), b = Math.sqrt(1 - o.corr), mu = (o.drift - o.vol * o.vol / 2) * dt, sg = o.vol * Math.sqrt(dt);
      var ko = 0, full = 0, conv = 0, loss = 0, held = 0, pnl = 0, neg = 0;
      for (i = 0; i < N; i++) {
        var x = [], mem = [], t = false, out = 0; for (s = 0; s < o.k; s++) { x.push(0); mem.push(false); }
        for (d = 1; d <= D && !out; d++) {
          var m = o.k > 1 ? gauss() : 0, look = d >= o.first * 21 && (o.daily || d % 21 === 0), all = true;
          for (s = 0; s < o.k; s++) {
            x[s] += mu + sg * (o.k > 1 ? a * m + b * gauss() : gauss()); var p = Math.exp(x[s]);
            if (o.ki && p < o.ki) t = true;
            if (look) { if (p >= o.ko) mem[s] = true; else if (!o.memory) mem[s] = false; }
            if (!mem[s]) all = false;
          }
          if (look && all) out = d;
        }
        var h = out || D, c = o.rate * h / 252, r = 1; held += h / 21;
        if (out) ko++; else {
          var w = Math.exp(Math.min.apply(null, x)), q = back({ fin: w, strike: o.strike, ki: o.ki, mode: "A", touched: t });
          if (q.conv) { conv++; r = q.r; loss += 1 - r; } else full++;
        }
        pnl += r - 1 + c; if (r - 1 + c < 0) neg++;
      }
      return { ko: ko / N, full: full / N, conv: conv / N, loss: conv ? loss / conv : 0, months: held / N, avg: pnl / N, neg: neg / N };
    },
    convert: function (o) {
      var k = o.init * o.strike, sh = Math.floor(o.amt / k + 1e-9), cash = o.amt - sh * k, val = sh * o.now + cash, net = (o.amt - o.coupon - cash) / sh;
      return { k: k, shares: sh, cash: cash, value: val, pnl: val + o.coupon - o.amt, net: net, need: net / o.now - 1, direct: o.amt * (o.now / o.init - 1) };
    },
    annual: function (o) {
      var got = o.amt * (o.kind === "flat" ? o.rate : o.rate * o.held / 12), rest = o.amt * o.dep * pos(o.full - o.held) / 12;
      return { got: got, ann: got / o.amt * 12 / o.held, rest: rest, whole: (got + rest) / o.amt * 12 / Math.max(o.full, o.held) };
    },
    eln: function (o) {
      var cost = o.face * o.price, b = back({ fin: o.fin, strike: o.strike, ki: 0 }), v = o.face * b.r;
      return { cost: cost, conv: b.conv, value: v, pnl: v - cost, yld: 1 / o.price - 1, ann: (1 / o.price - 1) * 365 / o.days, even: o.strike * o.price };
    },
    trio: function (o) {
      var q = back({ fin: o.fin, strike: o.strike, ki: o.ki, mode: "A", touched: o.touched }), up = o.fin >= o.strike;
      return {
        conv: q.conv, stock: o.fin - 1,
        ben: up ? Math.max(o.bonus, o.fin - 1) : q.r - 1,
        dcn: up ? o.bonus : q.r - 1,
        booster: up ? o.part * pos(o.fin - 1) : q.r - 1
      };
    },
    /* 匯率：1 單位本金幣別可以換多少相對貨幣。到期匯率高於約定匯率，本息改付相對貨幣 */
    dci: function (o) {
      var i = o.amt * o.rate * o.days / 365, t = o.amt + i, conv = o.fin > o.strike, alt = t * o.strike, v = conv ? alt / o.fin : t;
      return { interest: i, total: t, conv: conv, alt: conv ? alt : 0, value: v, pnl: v - o.amt, even: o.strike * t / o.amt, dep: o.amt * o.dep * o.days / 365 };
    },
    protect: function (o) {
      var g = o.part * pos(o.fin - 1); if (o.cap > 0) g = Math.min(g, o.cap);
      var r = o.floor + g, d = Math.pow(1 + o.dep, o.years), need = o.part > 0 ? 1 + pos(d - o.floor) / o.part : null;
      return { back: o.amt * r, pnl: o.amt * (r - 1), ann: Math.pow(r, 1 / o.years) - 1, dep: o.amt * (d - 1), need: need, never: o.part <= 0 || (o.cap > 0 && o.floor + o.cap < d) };
    },
    build: function (o) {
      var bond = o.floor / Math.pow(1 + o.rate, o.years), left = 1 - bond - o.fee;
      return { bond: bond, left: left, part: left > 0 && o.opt > 0 ? left / o.opt : 0 };
    },
    range: function (o) {
      var r = o.total > 0 ? Math.min(o.inside, o.total) / o.total : 0;
      return { ratio: r, eff: o.rate * r, got: o.amt * o.rate * r * o.months / 12, alt: o.amt * o.fixed * o.months / 12, need: o.rate > 0 ? o.fixed / o.rate : 0 };
    },
    floater: function (o) {
      var raw = o.kind === "steep" ? o.mult * (o.a - o.b) : o.base - o.mult * o.a, c = clamp(raw, o.floor, o.cap > 0 ? o.cap : Infinity);
      return { raw: raw, rate: c, year: o.amt * c, avg: (o.fix * Math.min(o.fixY, o.years) + c * pos(o.years - o.fixY)) / o.years, total: o.amt * (o.fix * Math.min(o.fixY, o.years) + c * pos(o.years - o.fixY)) };
    },
    /* out：第幾天提前出場，0 表示沒有；low：股價低於約定價的天數 */
    accum: function (o) {
      var run = o.out > 0 ? Math.min(o.out, o.days) : o.days, low = Math.min(o.low, run), sh = o.per * (run - low) + o.per * o.mult * low, extra = o.out > 0 ? o.per * pos(o.gua - run) : 0, k = o.init * o.strike;
      sh += extra;
      return { k: k, run: run, extra: extra, shares: sh, cost: sh * k, value: sh * o.end, pnl: sh * (o.end - k), max: o.per * o.mult * o.days * k };
    }
  };
})();
