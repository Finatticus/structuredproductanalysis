/* 保險試算（純函式）。金額單位：萬元；美元保單為美元；費率用小數。 */
var INS = (function () {
  var pos = function (x) { return x > 0 ? x : 0; };
  /* 內部報酬率：flows[t] 是第 t 年年初的現金流，負數是繳出 */
  function irr(fl) {
    var neg = 0, plus = 0; fl.forEach(function (x) { if (x < 0) neg = 1; if (x > 0) plus = 1; });
    if (!neg || !plus) return null;
    var v = function (r) { return fl.reduce(function (a, x, t) { return a + x * Math.pow(1 + r, -t); }, 0); };
    var lo = -.95, hi = 1, a = v(lo), b = v(hi);
    if (a * b > 0) return null;
    for (var i = 0; i < 200; i++) { var m = (lo + hi) / 2; if (v(m) * a > 0) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
  function flows(n) { var a = []; for (var i = 0; i <= n; i++) a.push(0); return a; }

  return {
    irr: irr,
    need: function (o) {
      var living = o.month * 12 * o.years, spend = living + o.debt + o.edu + o.funeral;
      var wage = Math.min(o.wage, 4.58), labor = 0;
      if (wage > 0) labor = o.old ? wage * 35 : wage * 5 + Math.max(wage * .0155 * o.work, .3) * 12 * o.years;
      return { living: living, spend: spend, labor: labor, have: o.assets + o.ins + labor, gap: pos(spend - o.assets - o.ins - labor) };
    },
    termwhole: function (o) {
      var a = 0, y = [], paidT = 0, paidW = 0;
      for (var t = 1; t <= o.n; t++) {
        var pt = t <= o.termYears ? o.term : 0, pw = t <= o.payYears ? o.whole : 0;
        paidT += pt; paidW += pw; a = (a + pw - pt) * (1 + o.r); y.push(a);
      }
      return { acct: a, y: y, paidT: paidT, paidW: paidW, diff: a - o.cash };
    },
    /* items: [實際花費, 第一張限額, 第二張限額] */
    medical: function (items, share) {
      var r = { total: 0, one: 0, two: 0, rows: [] };
      items.forEach(function (x) {
        var a = Math.min(x[0], x[1]), b = Math.min(share ? x[0] - a : x[0], x[2]);
        r.total += x[0]; r.one += a; r.two += b; r.rows.push([a, b]);
      });
      r.pay = r.one + r.two; r.self = pos(r.total - r.pay); r.extra = pos(r.pay - r.total);
      return r;
    },
    fire: function (o) {
      var v = o.ping * o.unit, need = v * .6, ratio = need > 0 ? Math.min(1, o.ins / need) : 1, loss = Math.min(o.loss, v);
      var pay = Math.min(loss * ratio, o.ins);
      return { value: v, need: need, ratio: ratio, loss: loss, pay: pay, self: loss - pay };
    },
    saving: function (o) {
      var n = Math.max(1, Math.round(o.n)), k = Math.min(Math.round(o.pay), n), f = flows(n), paid = 0, got = 0, dep = 0, t;
      for (t = 0; t < k; t++) { f[t] -= o.prem; paid += o.prem; }
      if (o.ann > 0) for (t = Math.max(1, Math.round(o.from)); t <= n; t++) { f[t] += o.ann; got += o.ann; }
      f[n] += o.end; got += o.end;
      for (t = 0; t < n; t++) dep = (dep + (t < k ? o.prem : 0)) * (1 + o.dep) - (o.ann > 0 && t + 1 >= Math.max(1, Math.round(o.from)) ? o.ann : 0);
      return { paid: paid, got: got, rate: irr(f), dep: dep, total: paid > 0 ? got / paid - 1 : 0 };
    },
    ivr: function (o) {
      var run = function (i) {
        var v = 0, y = [];
        for (var t = 1; t <= o.n; t++) {
          v = (v + (t <= o.pay ? o.prem * (1 - o.load) : 0)) * (1 + i);
          y.push(v * (1 - (t <= o.scYears ? o.sc * (o.scYears + 1 - t) / o.scYears : 0)));
        }
        var f = flows(o.n); for (t = 0; t < Math.min(o.pay, o.n); t++) f[t] -= o.prem; f[o.n] += y[o.n - 1];
        return { y: y, end: y[o.n - 1], rate: irr(f) };
      };
      return { a: run(o.decl), b: run(o.pre), paid: o.prem * Math.min(o.pay, o.n) };
    },
    keep: function (o) {
      var n = Math.max(1, Math.round(o.n)), k = Math.min(Math.round(o.left), n), f = flows(n), alt = o.cash, t;
      f[0] -= o.cash; for (t = 0; t < k; t++) f[t] -= o.prem; f[n] += o.end;
      for (t = 0; t < n; t++) alt = (alt + (t < k ? o.prem : 0)) * (1 + o.alt);
      return { rate: irr(f), alt: alt, more: o.prem * k, diff: o.end - alt };
    },
    ulfee: function (o) {
      var run = function (front, fee, sum) {
        var a = 0, y = [], fees = 0, coi = 0, lapse = 0;
        for (var t = 1; t <= o.n; t++) {
          var p = t <= o.pay ? o.prem : 0; a += p * (1 - front); fees += p * front;
          var c = (o.type === "A" ? pos(sum - a) : sum) * o.coi * Math.pow(1 + o.up, t - 1) / 1e4;
          if (sum > 0 && c > a) { lapse = t; a = 0; y.push(0); while (y.length < o.n) y.push(0); break; }
          a -= c; coi += c; a *= 1 + o.g; fees += a * fee; a *= 1 - fee; y.push(a);
        }
        return { end: a, y: y, fees: fees, coi: coi, lapse: lapse };
      };
      return { ul: run(o.front, o.fee, o.sum), fund: run(o.ffront, o.ffee, 0), zero: run(0, 0, 0).end, paid: o.prem * Math.min(o.pay, o.n) };
    },
    loan: function (o) {
      var d = o.amt, v = o.value, D = [d], V = [v], stop = d > v ? 0 : null, intr = 0, paid = 0, clear = null;
      for (var t = 1; t <= 40; t++) {
        var i = d * o.rate; intr += i; d += i; var r = Math.min(d, o.repay); d -= r; paid += r; v *= 1 + o.grow;
        if (d < 1e-9) { d = 0; if (clear === null) clear = t; }
        D.push(d); V.push(v); if (stop === null && d > v) stop = t;
      }
      return { D: D, V: V, stop: stop, clear: clear, intr: intr, paid: paid };
    },
    fx: function (o) {
      var n = Math.max(1, Math.round(o.n)), k = Math.min(Math.round(o.pay), n);
      var run = function (e) {
        var f = flows(n), u = flows(n), paid = 0;
        for (var t = 0; t < k; t++) { var c = o.prem * (o.now + (e - o.now) * t / n); f[t] -= c; paid += c; u[t] -= o.prem; }
        f[n] += o.end * e; u[n] += o.end;
        return { rate: irr(f), usd: irr(u), paid: paid, got: o.end * e };
      };
      var r = run(o.fxEnd), lo = 0, hi = o.now * 5;
      for (var i = 0; i < 100; i++) { var m = (lo + hi) / 2, z = run(m); if (z.got > z.paid) hi = m; else lo = m; }
      r.even = (lo + hi) / 2; r.run = run; return r;
    },
    annuity: function (o) {
      var at = function (age) {
        var y = Math.max(Math.round(age - o.age), Math.round(o.guar)), f = flows(Math.max(1, y)), t;
        f[0] = -o.lump; for (t = 1; t <= y; t++) f[t] += o.year;
        return { got: y * o.year, rate: irr(f) };
      };
      return { at: at, even: o.year > 0 ? o.age + Math.ceil(o.lump / o.year - 1e-9) : null, pct: o.lump > 0 ? o.year / o.lump : 0 };
    },
    retire: function (o) {
      var wage = Math.min(o.wage, 4.58), adj = 1 + .04 * Math.max(-5, Math.min(5, o.ret - 65)), labor = 0;
      if (o.work >= 15 && o.ret >= 60) labor = Math.max(wage * o.work * .0155, wage * o.work * .00775 + .3) * adj;
      var b = o.bal, yrs = pos(o.ret - o.age), c = Math.min(o.salary, 15) * 12 * (.06 + o.self);
      for (var t = 0; t < yrs; t++) b = (b + c / 2) * (1 + o.r1) + c / 2;
      var m = Math.max(1, (o.end - o.ret) * 12), i = Math.pow(1 + o.r2, 1 / 12) - 1;
      var pv = i > 1e-12 ? (1 - Math.pow(1 + i, -m)) / i : m;
      var pen = b / pv, gap = pos(o.month - labor - pen);
      return { labor: labor, bal: b, pen: pen, gap: gap, lump: gap * pv, short: pos(gap * pv - o.save) };
    },
    spread: function (o) {
      var s = o.over, open = s * (1 - o.match), inc = (1 - s) * o.yt + s * o.yo;
      var at = function (h, d) { return inc - open * h * o.hc - open * (1 - h) * d - o.cost; };
      return { inc: inc, hedge: open * o.h * o.hc, open: open * (1 - o.h), base: at(o.h, 0), at: at };
    }
  };
})();
