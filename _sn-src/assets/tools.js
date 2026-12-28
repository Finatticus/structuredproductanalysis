/* 各工具的欄位與結果 */
(function () {
  var K = FORM, f = K.f, p = K.p, n = K.n, s = K.s, c = K.c, g = K.g;
  var m = function (x) { return (x < 0 ? "－" : "") + f(Math.abs(x), 0); };
  var sg = function (x) { return x < 0 ? "虧損" : "獲利"; };
  var pp = function (x, d) { return (x < 0 ? "－" : "") + p(Math.abs(x), d === undefined ? 1 : d); };
  var P = function (x) { return x / 100; };
  var axis = function (a, b) { var r = []; for (var i = a; i <= b; i++) r.push(i); return r; };
  var pay = function (names, fn, a, b) {
    var x = axis(a || 40, b || 140), y = x.map(function (v) { return fn(v / 100); });
    return { x: x, unit: "%", xt: "橫軸：到期時股價是期初的幾 %", xf: function (v) { return "股價在期初的 " + v + "%"; }, al: "在不同到期股價下的損益", s: names.map(function (q, i) { return [q, y.map(function (z) { return +(z[i] * 100).toFixed(2); })]; }) };
  };
  var AMT = function (v) { return n("amt", "投資金額", v || 100000, "任何幣別都可以"); };

  /* 必填欄位空白或為 0 時，請使用者補上，不顯示算出來的假結果 */
  var need = function (o, ids) { return ids.every(function (i) { return o[i] > 0; }) ? null : { text: true, big: ["", "請填入大於 0 的數字", ""], rows: [], notes: ["金額、價格、期間和觀察天數等欄位不能是空白或 0。"] }; };

  window.DEF = {
    fcn: {
      f: [AMT(), n("rate", "年息（%）", 12), n("months", "期間（月）", 6), n("strike", "履約價（期初的 %）", 80), n("ki", "下限價（期初的 %）", 65, "沒有就填 0"),
        s("mode", "下限價怎麼觀察", [["A", "期間內每天看"], ["E", "只看到期日"]]), c("touched", "期間內曾經跌破下限價", false), n("fin", "到期時，最差那檔是期初的 %", 60)],
      run: function (o) {
        var bad = need(o, ["amt", "months", "strike"]); if (bad) return bad;
        var q = { amt: o.amt, rate: P(o.rate), months: o.months, strike: P(o.strike), ki: P(o.ki), mode: o.mode, touched: o.touched, fin: P(o.fin) }, r = SN.fcn(q);
        return { big: ["含息" + sg(r.pnl), f(Math.abs(r.pnl), 0), ""], rows: [["本金部分拿回", r.conv ? "股票，市值 " + m(r.back) : m(r.back)], ["利息", m(r.coupon)], ["同樣的錢直接買那檔股票", sg(r.stock) + " " + m(Math.abs(r.stock))], ["跌破下限價後，含息不賠的價位", "期初的 " + p(Math.max(0, o.mode === "E" && q.ki ? Math.min(q.ki, r.even) : r.even), 1)]],
          chart: pay(["商品含息損益", "直接買股票"], function (v) { var z = SN.fcn(Object.assign({}, q, { fin: v, touched: q.touched || v < q.strike })); return [z.pnl / (q.amt || 1), v - 1]; }),
          notes: [r.conv ? "到期低於履約價，本金以履約價換成股票。" : q.fin < q.strike ? "雖然低於履約價，但下限價沒有被跌破，本金全部拿回。" : "到期在履約價以上，本金全部拿回。", o.mode === "A" ? "圖上假設低於履約價時，下限價已經被碰過，這是比較差的情況。" : "", "假設沒有提前出場，也沒有計算股票股利與稅。"] };
      }
    },
    ko: {
      f: [AMT(), n("rate", "年息（%）", 12), n("kov", "提前出場價（期初的 %）", 100), n("step", "每期下降（百分點）", 0, "逐期遞減型才填"), n("first", "第幾個月開始觀察出場", 2), n("strike", "履約價（期初的 %）", 80), n("ki", "下限價（期初的 %）", 65, "沒有就填 0"), c("memory", "有記憶式", true),
        g("A 股票每月底是期初的 %"), n("a1", "第 1 個月", 104), n("a2", "第 2 個月", 102), n("a3", "第 3 個月", 97), n("a4", "第 4 個月", 95), n("a5", "第 5 個月", 93), n("a6", "第 6 個月", 90),
        g("B 股票每月底是期初的 %"), n("b1", "第 1 個月", 92), n("b2", "第 2 個月", 95), n("b3", "第 3 個月", 98), n("b4", "第 4 個月", 101), n("b5", "第 5 個月", 103), n("b6", "第 6 個月", 105)],
      run: function (o) {
        var bad = need(o, ["amt", "strike", "kov", "a1", "a2", "a3", "a4", "a5", "a6", "b1", "b2", "b3", "b4", "b5", "b6"]); if (bad) return bad;
        var px = [1, 2, 3, 4, 5, 6].map(function (i) { return [P(o["a" + i]), P(o["b" + i])]; });
        var r = SN.ko({ amt: o.amt, rate: P(o.rate), ko: P(o.kov), step: P(o.step), first: Math.max(1, Math.round(o.first)), strike: P(o.strike), ki: P(o.ki), memory: o.memory, px: px });
        var nm = function (i) { return r.mem[i] ? "第 " + r.mem[i] + " 個月" : "還沒"; };
        return { text: true, big: ["結果", r.exit ? "第 " + r.exit + " 個月提前出場" : r.conv ? "到期接股票" : "到期拿回本金", ""], rows: [["A 達到出場價", nm(0)], ["B 達到出場價", nm(1)], ["領到利息", m(r.coupon)], ["本金部分價值", m(r.back)], ["含息" + sg(r.pnl), m(Math.abs(r.pnl))]],
          notes: [r.exit && o.memory ? "有記憶式時，兩檔不用同一個月都在出場價以上。" : "", r.touched ? "期間內有股票跌破下限價。" : "", "只用每月底價格判斷。實際商品常常每天觀察，結果可能不同。"] };
      }
    },
    odds: {
      f: [s("k", "連結幾檔股票", [["1", "1 檔"], ["2", "2 檔"], ["3", "3 檔"], ["4", "4 檔"]]), n("vol", "股票年波動率（%）", 45, "大型股約 25～35，熱門科技股約 40～60"), n("corr", "股票之間的相關程度（%）", 50, "0 是各走各的，100 是完全同步"), n("months", "期間（月）", 6, "1～24"), n("rate", "年息（%）", 12), n("strike", "履約價（期初的 %）", 80), n("ki", "下限價（期初的 %）", 65, "沒有就填 0"), n("kov", "提前出場價（期初的 %）", 100), n("first", "第幾個月開始觀察出場", 1), s("freq", "出場觀察頻率", [["d", "每天"], ["m", "每月"]]), c("memory", "有記憶式", true)],
      run: function (o) {
        var bad = need(o, ["vol", "months", "strike", "kov"]); if (bad) return bad;
        var mo = Math.max(1, Math.min(24, Math.round(o.months))), r = SN.odds({ k: +o.k, vol: P(Math.max(1, Math.min(200, o.vol))), corr: P(Math.min(100, o.corr)), drift: .03, months: mo, rate: P(o.rate), strike: P(o.strike), ki: P(o.ki), ko: P(o.kov), first: Math.max(1, Math.round(o.first)), daily: o.freq === "d", memory: o.memory, paths: 4000 });
        return { big: ["到期接股票的比例約", f(r.conv * 100, 0), "%"], table: [["結果", "比例"], ["提前出場", p(r.ko, 0)], ["到期拿回本金", p(r.full, 0)], ["到期接股票", p(r.conv, 0)]],
          rows: [["接股票時，本金平均虧損", r.conv ? p(r.loss, 0) : "—"], ["含息後仍虧錢的比例", p(r.neg, 0)], ["平均持有", f(r.months, 1) + " 個月"]],
          notes: ["用電腦隨機產生 4,000 種股價走勢統計，假設股票平均每年漲 3%、波動固定。", "這是示意，不是預測。真實市場的大跌比這個模型更常發生。", "把股票從 1 檔改成 3 檔，看看接股票的比例怎麼變。"] };
      }
    },
    convert: {
      f: [AMT(), n("init", "期初股價", 200), n("strike", "履約價（期初的 %）", 80), n("coupon", "累積領到的利息", 6000), n("now", "現在股價", 130)],
      run: function (o) {
        if (!(o.init * o.strike) || o.amt < o.init * P(o.strike) || !o.now) return { text: true, big: ["", "請確認金額與股價", ""], rows: [], notes: ["投資金額至少要能換到 1 股，股價不能是 0。"] };
        var r = SN.convert({ amt: o.amt, init: o.init, strike: P(o.strike), coupon: o.coupon, now: o.now });
        return { big: ["含息" + sg(r.pnl), f(Math.abs(r.pnl), 0), ""], rows: [["接股價格", f(r.k)], ["換到股數", f(r.shares, 0) + " 股"], ["不足 1 股退現金", f(r.cash)], ["扣掉利息後的每股成本", f(r.net)], ["股價還要漲多少才回本", r.need > 0 ? p(r.need, 1) : "已經回本"], ["當初直接買股票", sg(r.direct) + " " + m(Math.abs(r.direct))]],
          notes: ["扣利息後的成本是自己衡量用的。報稅的成本要看對帳單和稅務規定。", "股票與商品幣別不同時，還要先用約定匯率換算。"] };
      }
    },
    annual: {
      f: [AMT(), s("kind", "票息怎麼標示", [["pa", "年息（p.a.）"], ["flat", "整筆（flat）"]]), n("rate", "票息（%）", 12), n("full", "原本的期間（月）", 6), n("held", "實際持有（月）", 2, "提前出場就填出場的月份"), n("dep", "出場後改放定存的年利率（%）", 3)],
      run: function (o) {
        var bad = need(o, ["amt", "full", "held"]); if (bad) return bad;
        var h = o.held || 1, r = SN.annual({ amt: o.amt || 1, kind: o.kind, rate: P(o.rate), full: o.full, held: h, dep: P(o.dep) });
        return { big: ["實際領到利息", f(r.got, 0), ""], rows: [["占本金", p(r.got / (o.amt || 1), 2)], ["持有期間換算年化", p(r.ann, 2)], ["出場後放定存到原到期日", m(r.rest)], ["整段期間平均年化", p(r.whole, 2)]],
          notes: [o.kind === "pa" ? "年息 " + f(o.rate) + "% 只有持有滿一年才會領到 " + f(o.rate) + "%。" : "整筆型的票息和持有多久無關，換算成年化的數字會因為期間短而變得很大。", "年化採單利，方便和定存比較。"] };
      }
    },
    eln: {
      f: [n("face", "面額", 1000000), n("price", "發行價（面額的 %）", 97), n("strike", "履約價（期初的 %）", 92), n("days", "期間（天）", 60), n("fin", "到期股價（期初的 %）", 85)],
      run: function (o) {
        var bad = need(o, ["face", "price", "strike", "days"]); if (bad) return bad;
        var q = { face: o.face, price: P(o.price || 1), strike: P(o.strike || 1), days: o.days || 1, fin: P(o.fin) }, r = SN.eln(q);
        return { big: [sg(r.pnl), f(Math.abs(r.pnl), 0), ""], rows: [["實際付出", m(r.cost)], ["到期拿回", (r.conv ? "股票，市值 " : "") + m(r.value)], ["沒有接股票時的報酬", p(r.yld, 2) + "，年化 " + p(r.ann, 1)], ["不賠的到期價位", "期初的 " + p(r.even, 1)]],
          chart: pay(["ELN 損益", "直接買股票"], function (v) { var z = SN.eln(Object.assign({}, q, { fin: v })); return [z.pnl / (z.cost || 1), v - 1]; }), notes: ["損益的圖以實際付出的金額計算。", "沒有計算股票股利與稅。"] };
      }
    },
    trio: {
      f: [AMT(), n("strike", "履約價（期初的 %）", 100), n("ki", "下限價（期初的 %）", 90, "沒有就填 0"), c("touched", "期間內曾經跌破下限價", false), n("bonus", "紅利率（%）", 6, "BEN、DCN 用"), n("part", "參與率（%）", 180, "Booster 用"), n("fin", "到期時，最差那檔是期初的 %", 103)],
      run: function (o) {
        var bad = need(o, ["amt", "strike"]); if (bad) return bad;
        var q = { strike: P(o.strike || 1), ki: P(o.ki), touched: o.touched, bonus: P(o.bonus), part: P(o.part), fin: P(o.fin) }, r = SN.trio(q), L = [["BEN", r.ben], ["DCN", r.dcn], ["Booster", r.booster], ["直接買股票", r.stock]], hi = Math.max.apply(null, L.map(function (x) { return x[1]; })), top = L.filter(function (x) { return hi - x[1] < 1e-9; }).map(function (x) { return x[0]; });
        return { text: true, big: [top.length === 4 ? "這個結果下" : "這個結果下，最好的是", top.length === 4 ? "四種結果一樣" : top.join("、"), ""], table: [["做法", "報酬率", "金額"]].concat(L.map(function (x) { return [x[0], pp(x[1]), m(x[1] * o.amt)]; })), rows: [],
          chart: pay(["BEN", "Booster"], function (v) { var z = SN.trio(Object.assign({}, q, { fin: v, touched: true })); return [z.ben, z.booster]; }, 60, 140),
          notes: [r.conv ? "三種商品這時都要接股票，結果相同。" : "", "三種商品套用同樣的履約價和下限價，方便比較。實際報價的條件會不一樣。", "圖上假設下限價已經被碰過。"] };
      }
    },
    dci: {
      f: [n("amt", "本金", 100000, "例如美元"), n("rate", "年息（%）", 10), n("days", "期間（天）", 30), g("匯率：1 單位本金幣別，可以換多少相對貨幣"), n("strike", "約定匯率", 155), n("fin", "到期匯率", 160, "例如 1 美元換 160 日圓"), n("dep", "同期間定存年利率（%）", 3.5)],
      run: function (o) {
        var bad = need(o, ["amt", "days", "strike", "fin"]); if (bad) return bad;
        var r = SN.dci({ amt: o.amt || 1, rate: P(o.rate), days: o.days, strike: o.strike || 1, fin: o.fin || 1, dep: P(o.dep) });
        return { big: [sg(r.pnl), f(Math.abs(r.pnl), 0), "本金幣別"], rows: [["利息", f(r.interest)], ["到期拿到", r.conv ? "相對貨幣 " + m(r.alt) : "原幣別 " + m(r.total)], ["換回本金幣別的價值", m(r.value)], ["不賠的到期匯率", f(r.even)], ["同期間定存利息", f(r.dep)]],
          notes: [r.conv ? "到期匯率高於約定匯率，本金和利息都以約定匯率換成相對貨幣。" : "到期匯率沒有超過約定匯率，拿回原幣別本金和利息。", "有些商品只轉換本金，利息付原幣別，請看說明書。", "沒有計算銀行換匯的買賣價差。"] };
      }
    },
    protect: {
      f: [AMT(), n("floor", "保本率（%）", 100), n("part", "參與率（%）", 60), n("cap", "最高收益（%）", 0, "沒有上限就填 0"), n("years", "期間（年）", 3, "1～30"), n("fin", "到期時標的是期初的 %", 115), n("dep", "同期間定存年利率（%）", 3)],
      run: function (o) {
        var bad = need(o, ["amt", "floor", "years"]); if (bad) return bad;
        var r = SN.protect({ amt: o.amt || 1, floor: P(o.floor), part: P(o.part), cap: P(o.cap), years: Math.min(30, o.years || 1), fin: P(o.fin), dep: P(o.dep) });
        return { big: ["到期拿回", f(r.back, 0), ""], rows: [[sg(r.pnl), m(Math.abs(r.pnl))], ["年化報酬", pp(r.ann, 2)], ["同期間定存利息", m(r.dep)], ["標的要漲多少才贏過定存", r.never ? "漲再多也不會贏" : p(r.need - 1, 1)]],
          notes: [r.pnl <= 0 ? "拿回本金或更少時，少賺的定存利息就是實際的代價。" : "", "保本要持有到期，而且發行機構沒有違約才成立。", "定存以每年複利計算。"] };
      }
    },
    build: {
      f: [n("rate", "同天期利率（%）", 4), n("years", "期間（年）", 3), n("floor", "保本率（%）", 100), n("fee", "費用與利潤（%）", 2), n("opt", "買滿 100% 參與率要花（%）", 14, "選擇權價格，波動越大越貴")],
      run: function (o) {
        var bad = need(o, ["years", "opt"]); if (bad) return bad;
        var r = SN.build({ rate: P(o.rate), years: o.years, floor: P(o.floor), fee: P(o.fee), opt: P(o.opt) });
        return { big: ["大約能給的參與率", f(r.part * 100, 0), "%"], rows: [["放在債券，到期長回保本金額", p(r.bond, 1)], ["費用與利潤", p(P(o.fee), 1)], ["剩下可以買選擇權", r.left > 0 ? p(r.left, 1) : "沒有剩"]],
          notes: [r.left <= 0 ? "這個條件做不出全額保本商品。要拉長期間、降低保本率，或等利率上升。" : "", "把利率從 4% 改成 1%，就看得出低利率時保本商品為什麼不好做。", "簡化示意，沒有計算發行機構的信用利差。"] };
      }
    },
    range: {
      f: [AMT(), n("rate", "標示年息（%）", 18), n("months", "計息期間（月）", 6), n("total", "期間總交易日", 126), n("inside", "符合條件的天數", 90), n("fixed", "同條件固定配息的年息（%）", 12, "拿來比較的商品")],
      run: function (o) {
        var bad = need(o, ["amt", "months", "total"]); if (bad) return bad;
        var r = SN.range({ amt: o.amt, rate: P(o.rate), months: o.months, total: o.total, inside: o.inside, fixed: P(o.fixed) });
        return { big: ["實際年息", f(r.eff * 100, 2), "%"], rows: [["符合條件的天數比例", p(r.ratio, 1)], ["領到利息", m(r.got)], ["固定配息會領到", m(r.alt)], ["至少要有多少天符合才划算", r.need > 1 || !o.rate ? "不可能" : p(r.need, 1)]], notes: ["只比較利息。本金會不會虧，還要看履約價和下限價。"] };
      }
    },
    floater: {
      f: [AMT(), s("kind", "利息公式", [["steep", "利差型：倍數 ×（長天期利率－短天期利率）"], ["inv", "反浮動型：固定數字－倍數 × 利率"]]), n("a", "長天期利率或連結利率（%）", 4), n("b", "短天期利率（%）", 3.6, "利差型才用"), n("base", "固定數字（%）", 7.5, "反浮動型才用"), n("mult", "倍數", 6, "利差型才用"), n("inv", "反浮動型的倍數", 1, "多半是 1"), n("floor", "最低年息（%）", 0), n("cap", "最高年息（%）", 10, "沒有上限就填 0"), n("fix", "前期固定年息（%）", 8), n("fixY", "固定幾年", 1), n("years", "總期間（年）", 5)],
      run: function (o) {
        var bad = need(o, ["amt", "years"]); if (bad) return bad;
        var r = SN.floater({ amt: o.amt, kind: o.kind, a: P(o.a), b: P(o.b), base: P(o.base), mult: o.kind === "steep" ? o.mult : o.inv, floor: P(o.floor), cap: P(o.cap), fix: P(o.fix), fixY: o.fixY, years: o.years || 1 });
        return { big: ["固定期過後的年息", f(r.rate * 100, 2), "%"], rows: [["公式算出來的數字", pp(r.raw, 2)], ["一年領", m(r.year)], ["整段期間平均年息", p(r.avg, 2)], ["總共領到", m(r.total)]],
          notes: [r.raw < P(o.floor) ? "公式低於最低年息，以最低年息計算。" : o.cap && r.raw > P(o.cap) ? "公式高於最高年息，以最高年息計算。" : "", "假設固定期過後，利率一直停在你填的數字。", "沒有計算發行機構提前買回。"] };
      }
    },
    accum: {
      f: [n("init", "期初股價", 100), n("strike", "約定買價（期初的 %）", 85), n("per", "每天買幾股", 20), n("mult", "低於約定價時買幾倍", 2), n("days", "總交易日", 252), n("low", "股價低於約定價的天數", 100), n("out", "第幾天提前出場", 0, "沒有就填 0；有填時，低於約定價的天數也要改"), n("gua", "保證買進天數", 20), n("end", "結束時股價", 65)],
      run: function (o) {
        var bad = need(o, ["init", "strike", "per", "days", "mult"]); if (bad) return bad;
        var r = SN.accum({ init: o.init, strike: P(o.strike), per: o.per, mult: o.mult, days: o.days, low: o.low, out: o.out, gua: o.gua, end: o.end });
        return { big: [sg(r.pnl), f(Math.abs(r.pnl), 0), ""], rows: [["約定買價", f(r.k)], ["買到股數", f(r.shares, 0) + " 股"], ["花費", m(r.cost)], ["結束時市值", m(r.value)], ["最多可能要付", m(r.max)]],
          notes: [o.mult > 1 ? "股價越跌，買得越多。下跌時的股數是平常的 " + f(o.mult) + " 倍。" : "", o.out > 0 ? "提前出場後就不再買，便宜買進的機會也停止。" : "", "結束時股價用同一個數字計算全部持股。"] };
      }
    }
  };
})();
