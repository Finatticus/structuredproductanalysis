/* 稅額計算（純函式，金額單位：萬元；美國部分為美元）。數字為 2027 年（民國 116 年）適用。 */
var TAX = (function () {
  var N = {
    exempt: 10.1, exempt150: 15.15, std: 13.6, salary: 22.7, disabled: 22.7, basicLife: 22,
    savings: 27, tuition: 2.5, pre1: 15, pre2: 22.5, ltc: 18, rent: 18,
    bracket: [[61, .05, 0], [138, .12, 4.27], [277, .20, 15.31], [519, .30, 43.01], [Infinity, .40, 94.91]],
    amtFree: 750, amtDeath: 3740, amtCorp: 60, overseasMin: 100,
    estateFree: 1492, spouse: 553, child: 56, parent: 138, disabledEstate: 693, dependent: 56, funeral: 138,
    estate: [[5621, .10, 0], [11242, .15, 281.05], [Infinity, .20, 843.15]],
    giftFree: 273, gift: [[2811, .10, 0], [5621, .15, 140.55], [Infinity, .20, 421.6]],
    retire1: 20.6, retire2: 41.4, retireYear: 89.4
  };
  var pos = function (x) { return Math.max(0, x || 0); };
  function prog(base, tb) {
    base = pos(base);
    for (var i = 0; i < tb.length; i++) if (base <= tb[i][0]) return { tax: base * tb[i][1] - tb[i][2], rate: tb[i][1] };
  }
  var inc = function (b) { return prog(b, N.bracket); };

  /* 綜所稅。o: married, sal1, sal2, int1, int2, oth1, oth2, div1, div2, age70(本人配偶70歲以上人數),
     kids(未成年), pre(其中6歲以下), dep(其他一般扶養), dep70, college, disabled, ltc, rent, itemized, depSal, depN(有薪資的扶養親屬人數) */
  function income(o) {
    var m = o.married ? 1 : 0, people = 1 + m + o.kids + o.dep + o.dep70;
    var sel = [o.sal1, m ? o.sal2 : 0].map(function (s) { return pos(s - N.salary); });
    var intr = [o.int1, m ? o.int2 : 0], oth = [o.oth1, m ? o.oth2 : 0], div = o.div1 + (m ? o.div2 : 0);
    var own = [N.exempt, N.exempt];
    for (var i = 0; i < Math.min(o.age70, 1 + m); i++) own[i] = N.exempt150;
    var exAll = own[0] + (m ? own[1] : 0) + o.kids * N.exempt150 + o.dep * N.exempt + o.dep70 * N.exempt150;
    var ded = Math.max(o.itemized, N.std * (1 + m));
    var pre = o.pre > 0 ? N.pre1 + (o.pre - 1) * N.pre2 : 0;
    var spec = pre + o.college * N.tuition + o.disabled * N.disabled;
    var savUse = Math.min(N.savings, intr[0] + intr[1]);
    var cond = o.ltc * N.ltc + Math.min(o.rent, N.rent);
    var best = null, all = [];
    [0, 1].forEach(function (div28) {
      var modes = [{ k: "合併計算", s: -1, all: false }];
      if (m) [0, 1].forEach(function (w) { modes.push({ k: ["本人", "配偶"][w] + "薪資分開算", s: w, all: false }); modes.push({ k: ["本人", "配偶"][w] + "各類所得分開算", s: w, all: true }); });
      if (div28 && !div) return;
      modes.forEach(function (md) {
        [cond, 0].forEach(function (c) {
          if (c && div28) return;
          var dv = [o.div1, m ? o.div2 : 0], sepInc = 0, sepDed = 0, w = md.s, tot = sel[0] + sel[1] + oth[0] + oth[1] + intr[0] + intr[1] + (div28 ? 0 : div);
          var sav = savUse;
          if (w >= 0) {
            sepInc = sel[w]; sepDed = own[w];
            if (md.all) {
              sepInc += oth[w] + intr[w] + (div28 ? 0 : dv[w]);
              var otherSav = Math.min(N.savings, intr[1 - w]);
              var mySav = Math.min(N.savings - otherSav, intr[w]);
              sepDed += mySav; sav = otherSav;
            }
          }
          /* 基本生活費差額：不含薪資特別扣除 */
          var diff = pos(N.basicLife * people - (exAll + ded + spec + savUse + c));
          var baseMain = pos(tot - sepInc - (exAll - (w >= 0 ? own[w] : 0)) - ded - spec - sav - c - diff);
          var a = inc(baseMain), b = w >= 0 ? inc(pos(sepInc - sepDed)) : { tax: 0, rate: 0 };
          var rate = Math.max(a.rate, b.rate);
          if (c && rate >= .2) return;
          var credit = div28 ? 0 : Math.min(8, div * .085), sep = div28 ? div * .28 : 0;
          var t = a.tax + b.tax + sep - credit;
          var r = { tax: t, rate: rate, mode: md.k, div28: !!div28, net: baseMain + (w >= 0 ? pos(sepInc - sepDed) : 0), diff: diff, credit: credit, sep: sep, cond: c, exempt: exAll, ded: ded, spec: spec, sav: savUse, gross: sel[0] + sel[1] + intr[0] + intr[1] + oth[0] + oth[1] + div };
          all.push(r);
          if (!best || r.tax < best.tax - 1e-9) best = r;
        });
      });
    });
    best.div85 = Math.min.apply(null, all.filter(function (x) { return !x.div28; }).map(function (x) { return x.tax; }));
    var y = all.filter(function (x) { return x.div28; }).map(function (x) { return x.tax; });
    best.div28tax = y.length ? Math.min.apply(null, y) : null;
    best.merged = Math.min.apply(null, all.filter(function (x) { return x.mode === "合併計算"; }).map(function (x) { return x.tax; }));
    return best;
  }

  /* 個人最低稅負 */
  function amt(o) {
    var os = o.overseas >= N.overseasMin ? o.overseas : 0;
    var death = pos(o.death - N.amtDeath);
    var base = o.net + o.div28 + os + death + o.insOther + pos(o.unlisted) + o.noncash;
    var basic = pos(base - N.amtFree) * .2;
    var credit = 0, cap = 0;
    if (basic > o.regular) {
      var add = os + death + o.insOther + pos(o.unlisted) + o.noncash;
      cap = add > 0 ? (basic - o.regular) * os / add : 0;
      credit = Math.min(o.foreignTax, cap);
    }
    return { os: os, death: death, base: base, basic: basic, extra: pos(basic - o.regular - credit), credit: credit, cap: cap };
  }

  /* 房地合一（個人）。土地漲價總數額 land；hold 年；type */
  function house(o) {
    var fee = Math.max(pos(o.fee), Math.min(o.price * .03, 30));
    var gain = o.price - o.cost - fee;
    var base = pos(gain - pos(o.land)), rate;
    if (o.who === "non") rate = o.years <= 2 ? .45 : .35;
    else rate = o.years <= 2 ? .45 : o.years <= 5 ? .35 : o.years <= 10 ? .2 : .15;
    if (o.who !== "non" && o.special === "force" && o.years <= 5) rate = .2;
    var tax = base * rate, free = 0;
    if (o.who !== "non" && o.special === "self" && o.years >= 6) { free = Math.min(400, base); rate = .1; tax = pos(base - 400) * .1; }
    return { fee: fee, gain: gain, base: base, rate: rate, tax: tax, free: free };
  }

  function estate(o) {
    var kids = 0, i;
    kids = o.kids * N.child;
    (o.minorYears || []).forEach(function (y) { kids += N.child * y; });
    var d = (o.spouse ? N.spouse : 0) + kids + o.parents * N.parent + o.disabled * N.disabledEstate + o.dependents * N.dependent + N.funeral + o.debt + (o.spouse ? o.claim : 0);
    var net = pos(o.total - N.estateFree - d), t = prog(net, N.estate);
    return { ded: d, net: net, tax: t.tax, rate: t.rate, threshold: N.estateFree + d };
  }
  function gift(total) { var net = pos(total - N.giftFree), t = prog(net, N.gift); return { net: net, tax: t.tax, rate: t.rate }; }
  function giftPlan(total, givers, years) {
    var per = total / givers / years, g = gift(per);
    return { per: per, one: gift(total).tax, tax: g.tax * givers * years, free: N.giftFree * givers, yearsFree: Math.ceil(total / (N.giftFree * givers) - 1e-9) };
  }

  /* 囤房稅：其他住家用／出租或繼承共有 */
  function houseRate(city, kind, n) {
    if (kind === "self1") return .01;
    if (kind === "self") return .012;
    if (kind === "rent") return n <= 4 ? .015 : n <= 6 ? .02 : .024;
    if (city) return n <= 2 ? .032 : n <= 4 ? .038 : n <= 6 ? .042 : .048;
    return n <= 1 ? .026 : n <= 4 ? .032 : n <= 6 ? .038 : .048;
  }

  /* 土地增值稅 */
  function lvit(o) {
    var b = o.prev * o.cpi / 100, a = pos(o.now - b - pos(o.cost));
    if (o.self) return { a: a, b: b, tax: a * .1, ratio: b ? a / b : 0 };
    var cut = o.years > 40 ? .4 : o.years > 30 ? .3 : o.years > 20 ? .2 : 0;
    var g1 = Math.min(a, b), g2 = Math.min(pos(a - b), b), g3 = pos(a - 2 * b);
    var tax = g1 * .2 + g2 * (.2 + .1 * (1 - cut)) + g3 * (.2 + .2 * (1 - cut));
    return { a: a, b: b, tax: tax, ratio: b ? a / b : 0, cut: cut };
  }

  /* 個人 CFC */
  function cfc(o) {
    var isC = o.low && (o.group >= 50 || o.control), hold = o.family >= 10;
    var state = !isC ? "none" : !hold ? "report" : (o.substance || o.profit <= 700 && o.sum <= 700) ? "free" : "tax";
    var inc1 = state === "tax" ? pos(o.profit - pos(o.reserve) - pos(o.loss)) * o.own / 100 : 0;
    var r = amt({ net: o.net, div28: 0, overseas: inc1 + o.other, death: 0, insOther: 0, unlisted: 0, noncash: 0, foreignTax: 0, regular: o.regular });
    return { state: state, income: inc1, base: r.base, extra: r.extra, basic: r.basic };
  }

  /* 美國非居民遺產稅（美元） */
  var US = [[1e4, .18, 0], [2e4, .20, 1800], [4e4, .22, 3800], [6e4, .24, 8200], [8e4, .26, 13000], [1e5, .28, 18200], [15e4, .30, 23800], [25e4, .32, 38800], [5e5, .34, 70800], [75e4, .37, 155800], [1e6, .39, 248300], [Infinity, .40, 345800]];
  function usEstate(x) {
    x = pos(x); var lo = 0;
    for (var i = 0; i < US.length; i++) { if (x <= US[i][0]) return { tentative: US[i][2] + (x - lo) * US[i][1], tax: pos(US[i][2] + (x - lo) * US[i][1] - 13000), file: x > 6e4 }; lo = US[i][0]; }
  }

  /* 特留分。kin: 1 子女 2 父母 3 兄弟姊妹 4 祖父母 0 無；回傳每人應繼分、特留分比例 */
  function shares(spouse, kin, n, oldLaw) {
    var s = 0, each = 0;
    if (kin === 0 || !n) { s = spouse ? 1 : 0; kin = 0; }
    else if (kin === 1) { each = 1 / (n + (spouse ? 1 : 0)); s = spouse ? each : 0; }
    else { s = spouse ? (kin === 4 ? 2 / 3 : 1 / 2) : 0; each = (1 - s) / n; }
    var f = { 0: 0, 1: 1 / 2, 2: 1 / 2, 3: oldLaw ? 1 / 3 : 0, 4: 1 / 3 }[kin];
    var free = 1 - s / 2 - each * n * f;
    return { spouse: s, each: each, spouseMin: s / 2, eachMin: each * f, free: free };
  }

  /* 補充保費 */
  function nhi(kind, amount, times, insured, ytd) {
    var R = .0211, per = amount;
    if (kind === "bonus") { var over = pos(ytd + amount - insured * 4), b = Math.min(over, amount); return { base: b, fee: Math.min(b, 1000) * R }; }
    var min = kind === "part" ? 3.09 : 2;
    if (per < min) return { base: 0, fee: 0 };
    return { base: Math.min(per, 1000) * times, fee: Math.min(per, 1000) * R * times };
  }

  function rent(o) {
    var m = o.month, y = 12, free, exp;
    if (o.kind === "none") { free = 0; exp = m * .43; }
    else if (o.kind === "public") { free = Math.min(m, 1.5); exp = (m - free) * .43; }
    else if (o.kind === "social") { free = Math.min(m, 1.5); exp = (m - free) * .6; }
    else { free = Math.min(m, .6); exp = Math.min(pos(m - .6), 1.4) * .53 + pos(m - 2) * .43; }
    var taxable = pos(m - free - exp) * y;
    if (o.real > 0 && o.kind === "none") taxable = pos(m * y - o.real);
    return { gross: m * y, taxable: taxable, tax: taxable * o.rate };
  }

  function retire(kind, total, years) {
    if (kind === "year") return { income: pos(total - N.retireYear), free: Math.min(total, N.retireYear) };
    var a = N.retire1 * years, b = N.retire2 * years;
    var x = pos(Math.min(total, b) - a) / 2 + pos(total - b);
    return { income: x, free: total - x };
  }

  /* 個人 vs 控股公司（股利） */
  function holding(div, rate, pay) {
    var A = Math.min(div * rate - Math.min(8, div * .085), div * .28);
    var kept = div * (1 - pay), dist = div * pay, legal = kept > 0 ? Math.min(div * .1, kept) : 0;
    var c5 = pos(kept - legal) * .05;
    var person = dist ? Math.min(dist * rate - Math.min(8, dist * .085), dist * .28) : 0;
    var off = div * .21, ob = pos(div * .79 - 750) * .2;
    return { person: A, corp5: c5, corpPerson: person, corp: c5 + person, off21: off, offAmt: ob, off: off + ob };
  }

  /* 稅後收益比較：回傳各商品稅後利率(%) */
  function after(y, rate) {
    return { deposit: y * (1 - rate), depositFree: y, twBond: y * .9, dividend85: y * (1 - rate + .085), dividend28: y * .72, overseas: y, overseasAmt: y * .8, usDiv: y * .7, usDivAmt: y * .7 };
  }

  function overseasHouse(price, cost, fee, proof, china, net) {
    var g = proof ? pos(price - cost - fee) : price * .12;
    if (china) return { gain: g, tax: inc(net + g).tax - inc(net).tax };
    var r = amt({ net: net, div28: 0, overseas: g, death: 0, insOther: 0, unlisted: 0, noncash: 0, foreignTax: 0, regular: inc(net).tax });
    return { gain: g, tax: r.extra };
  }

  function days(y0, y1, y2) { var t = y0 + y1 / 3 + y2 / 6; return { total: t, resident: y0 >= 31 && t >= 183 }; }

  return { N: N, prog: prog, inc: inc, income: income, amt: amt, house: house, estate: estate, gift: gift, giftPlan: giftPlan, houseRate: houseRate, lvit: lvit, cfc: cfc, usEstate: usEstate, shares: shares, nhi: nhi, rent: rent, retire: retire, holding: holding, after: after, overseasHouse: overseasHouse, days: days, pos: pos };
})();
if (typeof module !== "undefined") module.exports = TAX;
