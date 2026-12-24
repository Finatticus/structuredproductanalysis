/* 各工具的欄位與結果 */
(function () {
  var K = FORM, f = K.f, w = K.w, p = K.p, n = K.n, s = K.s, c = K.c, g = K.g;
  var rt = function (x) { return x === null ? "無法計算" : f(x * 100, 2) + "%"; };
  var big = function (lab, x) { return x === null ? [lab, "—", ""] : [lab, f(x * 100, 2), "%"]; };
  var yrs = function (N) { return [1, 3, 5, 6, 10, 15, 20, 25, 30, 35, 40].filter(function (x) { return x < N; }).concat([N]); };
  var int = function (x, a, b) { return Math.max(a, Math.min(b, Math.round(x))); };
  var seq = function (a, b) { var r = []; for (var i = a; i <= b; i++) r.push(i); return r; };

  window.DEF = {
    need: {
      f: [n("month", "家人每月生活費（萬元）", 4, "不含房貸"), n("years", "要準備幾年", 20, "例如到孩子獨立"), n("debt", "房貸與其他負債（萬元）", 800), n("edu", "子女教育費（萬元）", 150),
        n("funeral", "喪葬等一次性支出（萬元）", 50), g("已經有的"), n("assets", "可動用的存款與投資（萬元）", 200), n("ins", "現有壽險保額（萬元）", 100, "含團體保險"),
        n("wage", "勞保平均月投保薪資（萬元）", 4.58, "最高 4.58；沒有勞保填 0"), n("work", "勞保年資（年）", 12), c("old", "2009 年以前就有勞保年資，選擇一次領", false)],
      run: function (o) {
        var r = INS.need(o);
        return { big: ["壽險還缺", f(r.gap, 0), "萬"], rows: [["家人生活費", w(r.living)], ["負債、教育與喪葬費", w(o.debt + o.edu + o.funeral)], ["需要的總額", w(r.spend)], ["減：資產與現有壽險", w(o.assets + o.ins)], ["減：勞保死亡給付（估計）", w(r.labor)]],
          notes: [o.old ? "勞保以一次領 35 個月估算（遺屬津貼 30 個月、喪葬津貼 5 個月）。" : "勞保以喪葬津貼 5 個月，加上每月遺屬年金領到你填的年數估算。家屬要符合年齡、扶養等條件才能領。", r.gap === 0 ? "以這些數字看，現有資產和保障已經足夠。" : "這個缺口會隨房貸減少、孩子長大而下降，適合用定期壽險補。"] };
      }
    },
    termwhole: {
      f: [n("whole", "終身險年繳（萬元）", 6), n("payYears", "終身險繳幾年", 20), n("term", "同保額定期險年繳（萬元）", 0.8, "用整段期間的平均保費"), n("termYears", "定期險繳幾年", 20),
        n("r", "投資年報酬率（%）", 4), n("n", "比較到第幾年", 40), n("cash", "終身險那一年的解約金（萬元）", 150, "填保證數字"), n("sum", "身故保額（萬元）", 200)],
      run: function (o) {
        var N = int(o.n, 1, 70), r = INS.termwhole({ whole: o.whole, payYears: o.payYears, term: o.term, termYears: o.termYears, r: o.r / 100, n: N, cash: o.cash });
        return { big: ["第 " + N + " 年，投資帳戶比終身險解約金" + (r.diff >= 0 ? "多" : "少"), f(Math.abs(r.diff), 0), "萬"],
          table: [["第幾年", "投資帳戶", "定期險加投資，身故可留"]].concat(yrs(N).map(function (t) { return [t, w(+r.y[t - 1].toFixed(1)), w(+(r.y[t - 1] + (t <= o.termYears ? o.sum : 0)).toFixed(1))]; })),
          rows: [["終身險共繳", w(r.paidW)], ["定期險共繳", w(r.paidT)], ["終身險的身故保障", w(o.sum) + "（全期）"]],
          chart: { x: seq(1, N), xl: "年", unit: "萬", s: [["投資帳戶", r.y]] },
          notes: ["前提是保費差額真的有拿去投資，而且中途沒有動用。", r.y[N - 1] < 0 ? "定期險比較貴的年度很多，帳戶變成負數，表示這個組合不適合。" : ""] };
      }
    },
    medical: {
      f: [g("這次的花費（元）"), n("days", "住院天數", 5), n("room", "每日病房差額", 3000), n("op", "手術自費", 60000), n("misc", "其他自費：藥材、耗材", 180000),
        g("第一張保單的限額（元）"), n("r1", "每日病房費", 2000), n("o1", "手術費", 100000), n("m1", "住院醫療費用（雜費）", 120000),
        g("第二張保單的限額（元）"), n("r2", "每日病房費", 0, "沒有就填 0"), n("o2", "手術費", 0), n("m2", "住院醫療費用（雜費）", 0), c("each", "兩張都是 2024 年 7 月以前投保，可以各自理賠", false)],
      run: function (o) {
        var d = o.days, r = INS.medical([[o.room * d, o.r1 * d, o.r2 * d], [o.op, o.o1, o.o2], [o.misc, o.m1, o.m2]], !o.each), nm = ["病房差額", "手術", "雜費"], a = [o.room * d, o.op, o.misc];
        return { big: ["自己要付", f(r.self, 0), "元"], table: [["項目", "花費", "第一張賠", "第二張賠"]].concat(r.rows.map(function (x, i) { return [nm[i], f(a[i], 0), f(x[0], 0), f(x[1], 0)]; })),
          rows: [["總花費", f(r.total, 0) + " 元"], ["理賠合計", f(r.pay, 0) + " 元"]], notes: [r.extra > 0 ? "舊保單各自理賠，這次合計多領 " + f(r.extra, 0) + " 元。" : "", o.misc > o.m1 + o.m2 ? "雜費超過限額，是這次自付最主要的原因之一。" : "", "實際能不能賠，還要看是否有住院必要、是否屬於除外項目。"] };
      }
    },
    fire: {
      f: [n("ping", "建物坪數", 30, "權狀坪數"), n("unit", "每坪造價（萬元）", 12, "依縣市、樓層查產險公會參考表"), n("ins", "目前火險保額（萬元）", 150), n("loss", "火災損失金額（萬元）", 100)],
      run: function (o) {
        var r = INS.fire(o);
        return { big: ["這次可以賠", f(r.pay), "萬"], rows: [["重置成本", w(r.value)], ["不打折的最低保額（60%）", w(r.need)], ["賠償比例", p(r.ratio, 1)], ["自己負擔", w(r.self)]],
          notes: [r.ratio < 1 ? "保額不足，理賠按比例減少。至少要再加 " + w(r.need - o.ins) + "。" : "保額超過六成，部分損失不會打折；全部燒毀時最多仍只賠保額。", "建議以重置成本足額投保，裝潢另外加保。"] };
      }
    },
    irr: {
      f: [n("prem", "每年繳（萬元）", 10), n("pay", "繳幾年", 6), n("n", "第幾年底領回", 10), n("end", "那時領回（萬元）", 66, "建議書的保證解約金"), g("中間有固定領回時"), n("ann", "每年領（萬元）", 0), n("from", "從第幾年底開始領", 1), g("對照"), n("dep", "定存年利率（%）", 1.8)],
      run: function (o) {
        var r = INS.saving({ prem: o.prem, pay: o.pay, n: int(o.n, 1, 100), end: o.end, ann: o.ann, from: o.from, dep: o.dep / 100 });
        return { big: big("實際年報酬率", r.rate), rows: [["共繳", w(r.paid)], ["共領回", w(r.got)], ["總報酬（沒有考慮時間）", p(r.total)], ["同樣的錢放定存，期末有", w(+r.dep.toFixed(2))], ["保單比定存", (o.end - r.dep >= 0 ? "多 " : "少 ") + w(+Math.abs(o.end - r.dep).toFixed(2))]],
          notes: ["定存沒有扣稅，也假設每年利率相同。" + (o.ann > 0 ? "中間領回的錢，定存那邊也同時提出。" : ""), r.rate !== null && r.rate < 0 ? "領回比繳的少，這一年解約是虧損的。" : ""] };
      }
    },
    ivr: {
      f: [n("prem", "每年繳（萬元）", 10), n("pay", "繳幾年", 6), n("decl", "目前宣告利率（%）", 2.8), n("pre", "預定利率（%）", 1.5, "利變年金請填 0"), n("load", "附加費用率（%）", 6, "每期保費先扣的比例"), n("sc", "第一年解約費用（%）", 10), n("scy", "解約費用幾年後歸零", 6), n("n", "看到第幾年", 20)],
      run: function (o) {
        var N = int(o.n, 1, 60), r = INS.ivr({ prem: o.prem, pay: int(o.pay, 1, 60), decl: o.decl / 100, pre: o.pre / 100, load: o.load / 100, sc: o.sc / 100, scYears: Math.round(o.scy), n: N });
        return { big: ["第 " + N + " 年，兩種情境相差", f(r.a.end - r.b.end, 1), "萬"],
          table: [["第幾年", "累計繳費", "宣告利率不變", "降到預定利率"]].concat(yrs(N).map(function (t) { return [t, w(o.prem * Math.min(t, int(o.pay, 1, 60))), w(+r.a.y[t - 1].toFixed(1)), w(+r.b.y[t - 1].toFixed(1))]; })),
          rows: [["年報酬率：宣告利率不變", rt(r.a.rate)], ["年報酬率：降到預定利率", rt(r.b.rate)]],
          chart: { x: seq(1, N), xl: "年", unit: "萬", s: [["宣告利率不變", r.a.y], ["降到預定利率", r.b.y]] }, notes: ["實際報酬率會低於宣告利率，因為有附加費用和解約費用。"] };
      }
    },
    keep: {
      f: [n("cash", "現在解約可以拿（萬元）", 50), n("prem", "之後每年還要繳（萬元）", 10), n("left", "還要繳幾年", 2), n("n", "幾年後打算領回", 10), n("end", "那時的解約金或滿期金（萬元）", 85), n("alt", "解約後改放其他地方的報酬率（%）", 1.8)],
      run: function (o) {
        var r = INS.keep({ cash: o.cash, prem: o.prem, left: o.left, n: int(o.n, 1, 100), end: o.end, alt: o.alt / 100 });
        return { big: big("從今天起，續繳的年報酬率", r.rate), rows: [["續繳：屆時領回", w(o.end)], ["解約改放別處：屆時有", w(+r.alt.toFixed(2))], ["續繳比解約", (r.diff >= 0 ? "多 " : "少 ") + w(+Math.abs(r.diff).toFixed(2))], ["之後還要再繳", w(r.more)]],
          notes: [r.rate === null ? "" : r.rate >= o.alt / 100 ? "續繳的報酬率比較高，單看數字適合留著。" : "解約改放別處的報酬率比較高，再考慮有沒有需要這張保單的保障。", "繳不出保費時，也可以比較減額繳清。"] };
      }
    },
    ulfee: {
      f: [n("prem", "每年繳（萬元）", 10), n("pay", "繳幾年", 20), n("n", "持有幾年", 20), n("g", "標的年報酬率（%）", 5, "扣保單費用之前"),
        g("投資型保單"), n("front", "前置費用（%）", 4), n("fee", "每年管理費（%）", 1.5), n("sum", "身故保額（萬元）", 200, "只比投資就填 0"), s("type", "身故給付方式", [["A", "甲型：保額與帳戶取較高"], ["B", "乙型：保額加帳戶"]]),
        n("coi", "第一年每萬元保險成本（元）", 15), n("up", "保險成本每年增加（%）", 7), g("直接買基金"), n("ffront", "手續費（%）", 1), n("ffee", "每年額外費用（%）", 0, "例如平台或信託管理費")],
      run: function (o) {
        var N = int(o.n, 1, 70), r = INS.ulfee({ prem: o.prem, pay: Math.round(o.pay), n: N, g: o.g / 100, front: o.front / 100, fee: o.fee / 100, sum: o.sum, type: o.type, coi: o.coi, up: o.up / 100, ffront: o.ffront / 100, ffee: o.ffee / 100 });
        return { big: ["第 " + N + " 年，投資型保單比買基金" + (r.fund.end >= r.ul.end ? "少" : "多"), f(Math.abs(r.fund.end - r.ul.end), 1), "萬"],
          table: [["", "投資型保單", "直接買基金"], ["期末帳戶", w(+r.ul.end.toFixed(1)), w(+r.fund.end.toFixed(1))], ["手續費與管理費", w(+r.ul.fees.toFixed(1)), w(+r.fund.fees.toFixed(1))], ["保險成本", w(+r.ul.coi.toFixed(1)), "0 萬"]],
          rows: [["共繳", w(r.paid)], ["完全沒有費用時", w(+r.zero.toFixed(1))]],
          chart: { x: seq(1, N), xl: "年", unit: "萬", s: [["直接買基金", r.fund.y], ["投資型保單", r.ul.y]] },
          notes: [r.ul.lapse ? "第 " + r.ul.lapse + " 年帳戶不夠扣保險成本，保單會停效。" : "", o.sum > 0 ? "投資型保單多了身故保障。要公平比較，基金那邊要再扣掉同保額定期壽險的保費。" : "", "沒有檢查法定最低保障比例。帳戶很大時，保額可能需要提高。"] };
      }
    },
    loan: {
      f: [n("amt", "借款金額（萬元）", 80), n("rate", "借款年利率（%）", 5), n("value", "目前保單價值（萬元）", 100), n("grow", "保單價值每年增加（%）", 2), n("repay", "每年還多少（萬元）", 0)],
      run: function (o) {
        var r = INS.loan({ amt: o.amt, rate: o.rate / 100, value: o.value, grow: o.grow / 100, repay: o.repay }), T = 20;
        return { text: r.stop === null, big: r.stop === null ? ["結果", r.clear !== null ? "第 " + r.clear + " 年還清" : "40 年內不會停效", ""] : ["本息超過保單價值，保單停效", "第 " + r.stop, "年"],
          table: [["第幾年", "借款本息", "保單價值", "還能拿回"]].concat([1, 3, 5, 10, 15, 20].map(function (t) { return [t, w(+r.D[t].toFixed(1)), w(+r.V[t].toFixed(1)), w(+Math.max(0, r.V[t] - r.D[t]).toFixed(1))]; })),
          rows: r.clear !== null ? [["利息總共", w(+r.intr.toFixed(1))], ["還款總共", w(+r.paid.toFixed(1))]] : [["每年至少要還，借款才不會變多", w(+(o.amt * o.rate / 100).toFixed(2))]],
          chart: { x: seq(0, T), xl: "年", unit: "萬", s: [["保單價值", r.V.slice(0, T + 1)], ["借款本息", r.D.slice(0, T + 1)]] }, notes: ["停效後如果出事，不會理賠。", r.stop !== null && r.stop > 0 ? "停效後的年度只是推算，用來看差距擴大的速度。" : ""] };
      }
    },
    fx: {
      f: [n("prem", "每年繳（美元）", 10000), n("pay", "繳幾年", 6), n("n", "第幾年底領回", 10), n("end", "領回（美元）", 72000), n("now", "目前匯率", 33, "1 美元換多少台幣"), n("e", "領回時匯率", 30)],
      run: function (o) {
        var r = INS.fx({ prem: o.prem, pay: o.pay, n: int(o.n, 1, 100), end: o.end, now: o.now, fxEnd: o.e });
        return { big: big("換回台幣的年報酬率", r.rate), rows: [["美元年報酬率", rt(r.usd)], ["台幣共繳", w(r.paid / 1e4)], ["台幣領回", w(r.got / 1e4)], ["台幣損益兩平的匯率", o.end > 0 ? f(r.even, 2) : "—"]],
          table: [["領回時匯率", "台幣領回", "台幣年報酬率"]].concat([-.2, -.1, 0, .1].map(function (k) { var e = o.now * (1 + k), z = r.run(e); return [f(e, 1) + (k < 0 ? "（升值 " + -k * 100 + "%）" : k > 0 ? "（貶值 10%）" : "（不變）"), w(z.got / 1e4), rt(z.rate)]; })),
          notes: ["匯率假設從現在到領回，以直線慢慢變化。"] };
      }
    },
    annuity: {
      f: [n("lump", "一次繳（萬元）", 300), n("year", "每年領（萬元）", 12), n("age", "開始年齡", 65), n("guar", "保證期間（年）", 10), n("inf", "每年物價上漲（%）", 2)],
      run: function (o) {
        var r = INS.annuity(o), A = [70, 75, 80, 85, 90, 95, 100].filter(function (a) { return a > o.age; });
        return { big: r.even === null ? ["回本年齡", "—", ""] : ["領到幾歲回本", f(r.even, 0), "歲"], table: [["活到", "共領", "年報酬率", "那年領的錢，等於現在"]].concat(A.map(function (a) { var z = r.at(a); return [a + " 歲", w(z.got), rt(z.rate), w(+(o.year / Math.pow(1 + o.inf / 100, a - o.age)).toFixed(1))]; })),
          rows: [["每年領的金額占保費", p(r.pct)]], notes: ["保證期間內身故，表中已包含剩下的保證給付。", "占保費的比例包含領回自己的本金，不能當成利率。"] };
      }
    },
    retire: {
      f: [n("age", "現在年齡", 45), n("ret", "退休年齡", 65, "60～70 歲可請領勞保"), n("end", "準備用到幾歲", 90), n("month", "退休後每月要用（萬元）", 5, "以現在的物價"), g("勞保"), n("wage", "平均月投保薪資（萬元）", 4.58, "最高 4.58"), n("work", "退休時的勞保年資（年）", 35),
        g("勞退新制"), n("bal", "目前帳戶餘額（萬元）", 80), n("salary", "月薪（萬元）", 6), n("self", "自提比例（%）", 0, "最多 6"), n("r1", "退休前年報酬率（%）", 3), n("r2", "退休後年報酬率（%）", 2), g("自己準備"), n("save", "退休時的其他積蓄（萬元）", 300)],
      run: function (o) {
        if (o.ret <= o.age || o.end <= o.ret) return { text: true, big: ["請檢查年齡", "退休年齡要大於現在年齡，且小於用到幾歲", ""], rows: [] };
        var r = INS.retire({ age: o.age, ret: o.ret, end: o.end, month: o.month, wage: o.wage, work: o.work, bal: o.bal, salary: o.salary, self: Math.min(o.self, 6) / 100, r1: o.r1 / 100, r2: o.r2 / 100, save: o.save });
        return { big: ["每月還差", f(r.gap * 1e4, 0), "元"], rows: [["勞保年金", f(r.labor * 1e4, 0) + " 元／月"], ["勞退，攤到 " + f(o.end, 0) + " 歲", f(r.pen * 1e4, 0) + " 元／月"], ["退休時勞退帳戶", w(+r.bal.toFixed(1))], ["補足缺口需要的總額", w(+r.lump.toFixed(1))], ["扣掉其他積蓄後還差", w(+r.short.toFixed(1))]],
          notes: [o.work < 15 ? "勞保年資不到 15 年只能領一次金，這裡沒有列入。" : o.ret < 60 ? "60 歲以前不能領勞保老年年金，這裡沒有列入。" : "", o.wage > 4.58 ? "平均月投保薪資以上限 4.58 萬計算。" : "", o.ret < 60 ? "勞退要滿 60 歲才能請領。" : "", "通膨沒有列入。以每年 2% 估計，20 年後同樣生活大約要 1.5 倍的錢。"] };
      }
    },
    spread: {
      f: [n("size", "投資資產（兆元）", 5), n("cost", "保單平均資金成本（%）", 3), n("yt", "台幣資產收益率（%）", 3), n("over", "海外資產占比（%）", 65), n("yo", "海外資產收益率（%）", 5), n("match", "海外資產中，對應外幣保單的比例（%）", 25), n("h", "避險比率（%）", 50, "占需要避險的部位"), n("hc", "避險成本（%）", 2), n("d", "台幣升值幅度（%）", 5)],
      run: function (o) {
        var q = function (x) { return Math.min(100, x) / 100; }, r = INS.spread({ cost: o.cost / 100, yt: o.yt / 100, over: q(o.over), yo: o.yo / 100, match: q(o.match), h: q(o.h), hc: o.hc / 100 }), S = o.size * 1e4, d = o.d / 100;
        var y = function (x) { return f(x * S, 0) + " 億"; };
        return { big: ["匯率不變時的利差", f(r.base * 100, 2), "%"], table: [["避險比率", "匯率不變", "台幣升 " + f(o.d) + "%", "台幣貶 " + f(o.d) + "%"]].concat([0, .25, .5, .75, 1].map(function (h) { return [p(h, 0), y(r.at(h, 0)), y(r.at(h, d)), y(r.at(h, -d))]; })),
          rows: [["投資收益率（避險前）", p(r.inc)], ["避險成本占資產", p(r.hedge)], ["沒有避險的部位占資產", p(r.open)], ["一年利差金額", y(r.base)]], notes: ["表中的匯率損益是經濟上的影響。實際財報會受準備金和分年攤銷影響。", "避險比率越高，匯率影響越小，但每年固定付出的成本越多。"] };
      }
    }
  };
})();
