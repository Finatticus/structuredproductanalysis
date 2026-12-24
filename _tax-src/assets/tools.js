/* 工具介面：讀 data-tool，建立表單，呼叫 TAX 計算 */
(function () {
  var box = document.querySelector(".calc"); if (!box) return;
  var T = TAX, N = T.N, pos = T.pos;
  var f = function (x, d) { return (Math.abs(x) < 1e-9 ? 0 : x).toLocaleString("zh-TW", { maximumFractionDigits: d === undefined ? 2 : d }); };
  var w = function (x) { return f(x) + " 萬"; }, p = function (x, d) { return f(x * 100, d === undefined ? 2 : d) + "%"; }, us = function (x) { return "US$" + f(x, 0); };
  var n = function (id, lab, v, hint, wide) { return { id: id, t: "n", lab: lab, v: v, hint: hint, w: wide }; };
  var s = function (id, lab, opts, hint) { return { id: id, t: "s", lab: lab, o: opts, hint: hint }; };
  var c = function (id, lab, v) { return { id: id, t: "c", lab: lab, v: v }; };
  var g = function (lab) { return { t: "g", lab: lab }; };
  var RATE = [["0.05", "5%"], ["0.12", "12%"], ["0.2", "20%"], ["0.3", "30%"], ["0.4", "40%"]];
  var RATE20 = [["0.2", "20%"], ["0.05", "5%"], ["0.12", "12%"], ["0.3", "30%"], ["0.4", "40%"]];

  var DEF = {
    income: {
      f: [c("married", "已婚，夫妻合併申報", true), n("sal1", "本人年薪", 120, "扣除額前的全年薪資"), n("sal2", "配偶年薪", 80, "未婚可不填"),
        n("div1", "本人國內股利", 10), n("div2", "配偶國內股利", 0), n("int1", "本人利息", 3, "銀行存款利息"), n("int2", "配偶利息", 0),
        n("oth1", "本人其他所得", 0, "租金、執行業務等淨額"), n("oth2", "配偶其他所得", 0),
        g("家庭成員"), n("kids", "未成年子女人數", 1), n("pre", "其中 6 歲以下人數", 1), n("dep", "其他受扶養人數", 0, "成年在學子女、未滿 70 歲父母"), n("dep70", "受扶養 70 歲以上長輩", 0), n("age70", "本人與配偶滿 70 歲人數", 0),
        n("college", "大專以上在學子女", 0), n("disabled", "身心障礙人數", 0), n("ltc", "長期照顧人數", 0),
        g("扣除額"), n("itemized", "列舉扣除額合計", 0, "低於標準扣除額會自動改用標準"), n("rent", "全年房租支出", 0, "自住、境內無房屋才可扣")],
      run: function (o) {
        o.pre = Math.min(o.pre, o.kids);
        var r = T.income(o);
        return { big: ["估計應納稅額", f(r.tax), "萬元"], rows: [["最省的算法", r.mode + (o.div1 + o.div2 ? "，股利" + (r.div28 ? "用 28% 分開計稅" : "合併計稅") : "")], ["適用最高稅率", p(r.rate, 0)], ["免稅額", w(r.exempt)], [r.ded > N.std * (o.married ? 2 : 1) ? "列舉扣除額" : "標準扣除額", w(r.ded)], ["特別扣除額（不含薪資）", w(r.spec + r.sav + r.cond)], ["基本生活費差額", w(r.diff)], ["股利抵減稅額", w(r.credit)], ["股利合併計稅時的稅額", w(r.div85)]].concat(r.div28tax === null ? [] : [["股利選 28% 時的稅額", w(r.div28tax)]]).concat(o.married ? [["全部合併不分開算的稅額", w(r.merged)]] : []), notes: ["稅額不足 0 代表可以退稅（股利抵減超過應納稅額）。", "已比較夫妻合併、薪資分開、各類所得分開，自動選最低。"].concat(o.ltc + o.rent > 0 && !r.cond ? ["長照與房租扣除額有排富條件，目前最省的算法沒有用到這兩項。"] : []) };
      }
    },
    amt: {
      f: [n("net", "綜合所得淨額", 300, "扣掉免稅額、扣除額後"), n("regular", "一般所得稅額", 47, "綜所稅申報書算出的稅額"), n("overseas", "全戶海外所得", 900, "未滿 100 萬免計入"), n("div28", "選 28% 分開計稅的股利", 0), n("death", "保險死亡給付", 0, "同戶全年合計，要保人與受益人不同人"), n("insOther", "上述保單的非死亡給付", 0, "例如滿期金"), n("unlisted", "未上市櫃股票與私募基金所得", 0), n("noncash", "非現金捐贈扣除額", 0), n("foreignTax", "海外已繳所得稅", 0)],
      run: function (o) {
        var r = T.amt(o), need = r.extra > 0;
        return { big: ["還要補的基本稅額", f(r.extra), "萬元"], rows: [["計入的海外所得", w(r.os)], ["計入的死亡給付", w(r.death)], ["基本所得額", w(r.base)], ["減免稅額 750 萬後 × 20%", w(r.basic)], ["一般所得稅額", w(o.regular)], ["可扣抵的海外稅額", w(r.credit)]], notes: [need ? "基本稅額高於一般所得稅額，差額要補繳。" : "一般所得稅額已經比較高，或基本所得額沒超過 750 萬，不必補稅。", r.base > 750 ? "" : "還可以增加約 " + w(750 - r.base) + " 的海外所得而不產生基本稅額。"] };
      }
    },
    house: {
      f: [n("price", "賣出價格", 2500), n("cost", "買進成本", 1800, "含買進時的契稅、仲介費等"), n("fee", "賣出費用", 0, "0 會自動用售價 3%、上限 30 萬"), n("land", "土地漲價總數額", 50, "土增稅稅單上的數字"), n("years", "持有年數", 7), s("who", "賣方身分", [["res", "居住者個人"], ["non", "非居住者個人"]]), s("special", "特殊情況", [["", "沒有"], ["self", "自住滿 6 年（設籍、居住、沒出租營業）"], ["force", "5 年內非自願售出／合建／都更危老首次移轉"]])],
      run: function (o) {
        var r = T.house(o), x = [["計入的費用", w(r.fee)], ["賣出獲利", w(r.gain)], ["課稅所得", w(r.base)], ["適用稅率", p(r.rate, 0)]];
        if (r.free) x.push(["自住免稅", w(r.free)]);
        return { big: ["房地合一稅", f(r.tax), "萬元"], rows: x, notes: [r.gain < 0 ? "這筆是虧損，仍要在 30 天內申報，之後 3 年可以抵其他房地合一的獲利。" : "移轉登記日的次日起 30 天內申報，賠錢也要報。", o.special === "self" && !r.free ? "未滿 6 年或非居住者，不能用自住優惠。" : "", "2016 年以後取得的房地才適用。"] };
      }
    },
    estate: {
      f: [n("total", "遺產總額", 6000, "土地用公告現值、房屋用評定現值，含前 2 年贈與配偶與繼承人的財產", 1), c("spouse", "有配偶", true), n("kids", "子女人數", 2), n("minor", "未成年子女距 18 歲年數合計", 0, "例如 10 歲與 15 歲：8＋3＝11"), n("parents", "在世父母人數", 0), n("disabled", "重度身心障礙人數", 0), n("dependents", "受扶養兄弟姊妹、祖父母", 0), n("debt", "未償債務、未繳稅款", 0), n("claim", "配偶剩餘財產差額分配", 0)],
      run: function (o) {
        o.minorYears = [o.minor]; var r = T.estate(o);
        return { big: ["估計遺產稅", f(r.tax), "萬元"], rows: [["免稅額", w(N.estateFree)], ["扣除額合計", w(r.ded)], ["課稅遺產淨額", w(r.net)], ["適用最高稅率", r.net ? p(r.rate, 0) : "—"], ["這個家庭的免稅門檻", w(r.threshold)]], notes: ["死亡日的次日起 6 個月內申報，可以申請延長 3 個月。", o.claim ? "剩餘財產差額要在 1 年內實際給付配偶，否則會追繳。" : ""] };
      }
    },
    gift: {
      f: [n("total", "想給的總金額", 3000), n("givers", "贈與人數", 2, "父母兩人就填 2"), n("years", "分幾年給", 1)],
      run: function (o) {
        o.givers = Math.max(1, Math.round(o.givers)); o.years = Math.max(1, Math.round(o.years));
        var r = T.giftPlan(o.total, o.givers, o.years);
        return { big: ["照這個計畫的贈與稅合計", f(r.tax), "萬元"], rows: [["每人每年贈與", w(r.per)], ["一人一次給完的稅", w(r.one)], ["省下", w(r.one - r.tax)], ["全家每年免稅額度", w(r.free)], ["完全免稅要分", f(r.yearsFree) + " 年"]], notes: ["免稅額是算「給的人」，不是收的人。父母各有 273 萬，不會因為多給幾個孩子而增加。", "全年累計超過 273 萬，要在超過那次贈與後 30 天內申報。", "死亡前 2 年內給配偶、子女等繼承人的財產，仍要併入遺產。"] };
      }
    },
    housetax: {
      f: [n("value", "房屋評定現值", 80, "看房屋稅單，不是市價"), s("kind", "使用情形", [["self1", "自住，全國只有這 1 戶且現值在門檻內"], ["self", "自住（全國 3 戶內）或公益出租"], ["rent", "出租且租金達標準，或繼承共有"], ["other", "其他住家（空屋、未申報出租等）"]]), n("count", "這類房屋全國戶數", 3, "只算同一種使用情形"), s("city", "房屋所在地", [["1", "直轄市"], ["", "其他縣市"]])],
      run: function (o) {
        var cnt = Math.max(1, Math.round(o.count)), r = T.houseRate(!!o.city, o.kind, cnt), t = o.value * r;
        return { big: ["一年房屋稅", f(t * 1e4, 0), "元"], rows: [["適用稅率", p(r, 1)], ["如果符合自住 1.2%", f(o.value * 120, 0) + " 元"], ["每年差額", f((t - o.value * .012) * 1e4, 0) + " 元"]], notes: ["非自住稅率採財政部公布的基準，各縣市可以自訂，實際以房屋所在地稅捐處為準。", "非自住住家採「全數累進」：戶數一增加，每一戶都用較高稅率。", "使用情形改變，最晚在每年 3 月 22 日前申報，當年 5 月開徵的稅單才會改。"] };
      }
    },
    lvit: {
      f: [n("now", "這次移轉現值", 1000, "通常是公告土地現值"), n("prev", "前次移轉現值", 300), n("cpi", "物價指數", 120, "稅捐處網站可查，沒漲填 100"), n("cost", "改良費用等", 0), n("years", "持有年數", 15), c("self", "符合自用住宅優惠稅率 10%", false)],
      run: function (o) {
        var r = T.lvit(o), sf = T.lvit(Object.assign({}, o, { self: true }));
        return { big: ["土地增值稅", f(r.tax), "萬元"], rows: [["調整後原地價", w(r.b)], ["土地漲價總數額", w(r.a)], ["漲價倍數", p(r.ratio, 0)], ["用自用住宅 10%", w(sf.tax)], ["自用可省", w(pos(r.tax - sf.tax))]], notes: ["漲價未達 1 倍 20%、1～2 倍的部分 30%、超過 2 倍的部分 40%。", "持有超過 20、30、40 年，超過 20% 的那部分稅率另外減 20%、30%、40%。", "繼承免徵；配偶間贈與可以申請先不課。"] };
      }
    },
    cfc: {
      f: [s("low", "公司設在", [["1", "低稅負地區（如 BVI、開曼、香港）"], ["", "其他國家"]]), n("group", "你與關係人合計持股 %", 100, "50% 以上算有控制"), n("family", "本人、配偶、二親等合計直接持股 %", 100), n("own", "你自己直接持股 %", 50), n("profit", "公司當年度盈餘", 20000), n("sum", "你控制的各家公司盈餘合計", 20000, "正負相抵後"), n("loss", "已申報的前 10 年虧損", 0), n("reserve", "依當地法令提列的公積等", 0), c("substance", "有固定營業場所、有員工，且消極收入低於 10%", false), g("你的其他所得"), n("other", "其他海外所得", 0), n("net", "綜合所得淨額", 0), n("regular", "一般所得稅額", 0)],
      run: function (o) {
        o.low = !!o.low; o.control = false; var r = T.cfc(o);
        var m = { none: "不是受控外國企業", report: "是 CFC，但你家直接持股未達 10%，不計入所得", free: "是 CFC，但符合豁免", tax: "要計入你的海外營利所得" }[r.state];
        return { big: ["要補的基本稅額", f(r.extra), "萬元"], rows: [["判斷結果", m], ["計入的 CFC 所得", w(r.income)], ["基本所得額", w(r.base)]], notes: [r.state === "free" ? "豁免不代表不用申報，申報書和文件仍要備妥。" : "", o.sum > 700 && o.profit <= 700 ? "你控制的公司盈餘合計超過 700 萬，單家未達 700 萬也不能豁免。" : "", "沒有持股 50% 但能實質控制公司的人事、財務或營運，也算 CFC，這個工具不判斷這種情形。"], text: 1 };
      }
    },
    us: {
      f: [g("一年收入（美元）"), n("stk", "美股與股票 ETF 股利", 10000), n("bond", "美國公債、公司債利息", 10000, "直接持有並交了 W-8BEN"), g("身故時持有（美元）"), n("e1", "美股、美國 ETF 與基金", 300000), n("e2", "美國不動產", 0), n("e3", "美國公債、公司債", 100000, "符合免稅條件的不計入"), n("e4", "美國銀行存款", 50000, "非營業用存款不計入")],
      run: function (o) {
        var x = o.e1 + o.e2, r = T.usEstate(x);
        return { big: ["可能的美國遺產稅", f(r.tax, 0), "美元"], rows: [["計入美國遺產的資產", us(x)], ["暫算稅額", us(r.tentative)], ["減除抵減額", us(Math.min(13000, r.tentative))], ["每年股利被扣 30%", us(o.stk * .3)], ["每年債息被扣", us(0)]], notes: [r.file ? "美國資產超過 6 萬美元，要在身故後 9 個月內申報 Form 706-NA。" : "沒有超過 6 萬美元，通常不用申報美國遺產稅。", "沒有扣掉可以分攤的債務與費用，也不包含美國公民或以美國為永久住所的人。", "台灣遺產稅仍要把這些資產全部算進去；在美國繳的遺產稅可以依規定扣抵。"] };
      }
    },
    overseashouse: {
      f: [s("china", "房子在哪裡", [["1", "大陸地區"], ["", "其他國家、香港、澳門"]]), n("price", "賣出價格", 5000), c("proof", "拿得出買進成本證明", false), n("cost", "買進成本", 3000), n("fee", "相關費用", 100), n("net", "當年其他綜合所得淨額", 0, "扣掉免稅額、扣除額後")],
      run: function (o) {
        var a = T.overseasHouse(o.price, o.cost, o.fee, o.proof, !!o.china, o.net), b = T.overseasHouse(o.price, o.cost, o.fee, !o.proof, !!o.china, o.net);
        return { big: ["台灣要繳的稅", f(a.tax), "萬元"], rows: [["課稅所得", w(a.gain)], ["課稅方式", o.china ? "併入綜合所得稅 5～40%" : "海外所得，計入基本所得額"], [o.proof ? "改用售價 12% 推計的稅" : "拿得出成本證明時的稅", w(b.tax)]], notes: ["在當地繳的稅，符合規定可以扣抵，這裡沒有算。", "沒有成本證明時，所得以售價的 12% 計算。國稅局查到實際資料，會用實際數字。"] };
      }
    },
    days: {
      f: [g("台灣"), s("hukou", "有沒有台灣戶籍", [["1", "有"], ["", "沒有"]]), n("tw", "今年在台灣天數", 20), c("life", "生活與經濟重心在台灣", true), g("美國"), c("green", "美國公民或持綠卡", false), n("y0", "今年在美國天數", 120), n("y1", "去年天數", 120), n("y2", "前年天數", 120)],
      run: function (o) {
        var tw = o.hukou ? (o.tw >= 31 || o.tw >= 1 && o.life) : o.tw >= 183, d = T.days(o.y0, o.y1, o.y2), u = o.green || d.resident;
        return { big: ["稅務身分", (tw ? "台灣居住者" : "台灣非居住者"), u ? "＋美國稅務居民" : "＋非美國稅務居民"], rows: [["美國加權天數", f(d.total, 1) + " 天"], ["美國門檻", "今年滿 31 天，且加權滿 183 天"], ["台灣海外所得", tw ? "要計入最低稅負" : "不用計入"]], notes: ["生活與經濟重心：享有健保、勞保、國保等；配偶或未成年子女住台灣；在台灣工作、經營事業或擔任董監經理人；其他足以認定的情況。符合一項就算。", "美國另有較密切聯繫、學生簽證等例外，條件複雜，接近門檻時請問會計師。"], text: 1 };
      }
    },
    insurance: {
      f: [n("death", "全戶當年死亡給付", 5000, "要保人與受益人不是同一人的保單"), n("net", "當年綜合所得淨額", 200), n("regular", "一般所得稅額", 25), n("overseas", "當年海外所得", 0), n("pv", "要保人過世時保單價值", 0, "要保人不是被保險人時才填"), n("er", "若被認定為遺產，適用稅率 %", 15)],
      run: function (o) {
        var r = T.amt({ net: o.net, div28: 0, overseas: o.overseas, death: o.death, insOther: 0, unlisted: 0, noncash: 0, foreignTax: 0, regular: o.regular });
        return { big: ["受益人要補的基本稅額", f(r.extra), "萬元"], rows: [["死亡給付免計額度", w(N.amtDeath)], ["計入基本所得額", w(r.death)], ["保單價值列入遺產的稅", w(o.pv * o.er / 100)], ["若整筆給付被認定為遺產", w(o.death * o.er / 100)]], notes: ["有指定受益人的死亡給付，原則上不計入遺產。", "高齡、重病、短期、鉅額、躉繳、舉債投保等情況，國稅局可能依實質課稅把整筆給付列入遺產。"] };
      }
    },
    shares: {
      f: [n("total", "遺產總額", 6000), c("spouse", "有配偶", true), s("kin", "最優先的一組親屬", [["1", "子女"], ["2", "父母（沒有子女）"], ["3", "兄弟姊妹（沒有子女、父母）"], ["4", "祖父母（前三組都沒有）"], ["0", "都沒有"]]), n("num", "這組人數", 2), s("law", "過世日期", [["", "2027/2/17 起"], ["1", "2027/2/16 以前"]])],
      run: function (o) {
        var r = T.shares(o.spouse, +o.kin, Math.round(o.num), !!o.law), t = o.total, L = { 1: "子女", 2: "父母", 3: "兄弟姊妹", 4: "祖父母" }[o.kin];
        var rows = [["", "法定應繼分", "特留分"]]; if (r.spouse) rows.push(["配偶", w(t * r.spouse), w(t * r.spouseMin)]); if (r.each) rows.push([L + "（每人）", w(t * r.each), w(t * r.eachMin)]);
        return { big: ["可以用遺囑自由分配", f(t * r.free), "萬元"], rows: [["占遺產比例", p(r.free, 1)]], table: rows, notes: [o.kin === "3" ? (o.law ? "舊法下兄弟姊妹仍有應繼分三分之一的特留分。" : "新法刪除兄弟姊妹的特留分，但沒有遺囑時，仍照應繼分繼承。") : "", "實際計算特留分要先扣債務、加回特種贈與，這裡是簡化版。"] };
      }
    },
    holding: {
      f: [n("div", "每年國內股利", 1000), s("rate", "你的綜所稅率", [["0.4", "40%"], ["0.3", "30%"], ["0.2", "20%"], ["0.12", "12%"], ["0.05", "5%"]]), n("pay", "公司每年分給你 %", 20, "其餘留在公司")],
      run: function (o) {
        var r = T.holding(o.div, +o.rate, Math.min(100, o.pay) / 100);
        return { big: ["由台灣公司持有，今年的稅", f(r.corp), "萬元"], table: [["", "今年稅負", "占股利"], ["個人直接持有", w(r.person), p(r.person / o.div, 1)], ["台灣公司持有", w(r.corp), p(r.corp / o.div, 1)], ["境外公司持有", w(r.off), p(r.off / o.div, 1)]], rows: [["公司未分配盈餘稅 5%", w(r.corp5)], ["分配給你的部分", w(r.corpPerson)], ["境外公司扣繳 21%", w(r.off21)]], notes: ["留在公司的錢，將來分給你時還要再課個人股利稅，所以是延後，不是免稅。", "境外公司那欄假設盈餘全部依 CFC 規定計入你的海外所得，且你沒有其他基本所得額。", "沒有計入公司每年的記帳、簽證等成本，也沒有計入補充保費。"] };
      }
    },
    transfer: {
      f: [n("mkt", "房地目前市價", 3000), n("land", "土地公告現值", 700), n("bldg", "房屋評定現值", 100), n("cost", "父母買進成本", 1500), s("old", "父母何時取得", [["", "2016 年以後（新制）"], ["1", "2015 年以前（舊制）"]]), n("py", "父母已持有年數", 8), n("lv", "現在移轉的土地增值稅", 80, "可先用土增稅工具算"), s("er", "遺產稅邊際稅率", [["0", "0%（在免稅門檻內）"], ["0.1", "10%"], ["0.15", "15%"], ["0.2", "20%"]]), g("子女日後賣掉"), n("sell", "預計售價", 3500), n("cy", "過戶後幾年賣", 6), n("lv2", "賣出時土地漲價總數額", 50), c("self", "子女自住滿 6 年", false)],
      run: function (o) {
        var v = o.land + o.bldg, deed = o.bldg * .06, st = v * .001;
        var sale = function (cost, y, self) { return T.house({ price: o.sell, cost: cost, fee: 0, land: o.lv2, years: y, who: "res", special: self ? "self" : "" }).tax; };
        var inh = v * +o.er + st, gf = T.gift(v - o.lv - deed).tax, gv = gf + o.lv + deed + st;
        var by = (o.old ? 0 : T.house({ price: o.mkt, cost: o.cost, fee: 0, land: 0, years: o.py, who: "res", special: "" }).tax) + o.lv + deed + st;
        var a = sale(v, o.py + o.cy, o.self), b = sale(v, o.cy, o.self), d = sale(o.mkt, o.cy, o.self);
        if (o.old) a = null;
        var min = Math.min(a === null ? Infinity : inh + a, gv + b, by + d);
        return { big: ["三種方式中最低合計", min === Infinity ? "—" : f(min), "萬元"], table: [["", "繼承", "贈與", "買賣"], ["過戶時", w(inh), w(gv), w(by)], ["日後出售", a === null ? "舊制另計" : w(a), w(b), w(d)], ["合計", a === null ? w(inh) + "＋" : w(inh + a), w(gv + b), w(by + d)], ["子女的成本", w(v), w(v), w(o.mkt)]], rows: [["其中贈與稅", w(gf)], ["其中契稅", w(deed)]], notes: ["買賣要有真實價金，錢要從子女自己的帳戶付，否則會被當成贈與。", o.old ? "父母 2015 年以前取得、子女繼承後出售，可以用舊制，只就房屋部分課綜所稅，通常明顯較低。" : "繼承後出售，持有期間可以加上父母持有的時間。", "買賣欄的父母房地合一稅沒有扣土地漲價總數額，會略為高估。繼承取得的成本可以按物價調整，這裡未調整。"] };
      }
    },
    farm: {
      f: [n("buy", "買進價格", 1500), n("sell", "賣出市價", 5000), n("years", "持有年數", 11), n("prev", "買進時公告現值", 1000), n("now", "目前公告現值", 3000), n("cpi", "物價指數", 105), s("er", "遺產稅邊際稅率", [["0.1", "10%"], ["0.15", "15%"], ["0.2", "20%"]])],
      run: function (o) {
        var l = T.lvit({ now: o.now, prev: o.prev, cpi: o.cpi, cost: 0, years: o.years }), h = T.house({ price: o.sell, cost: o.buy, fee: 0, land: l.a, years: o.years, who: "res", special: "" }), gg = T.gift(o.now - l.tax);
        return { big: ["賣出時農地可少繳", f(h.tax + l.tax), "萬元"], table: [["", "一般土地", "農地農用"], ["賣出：房地合一稅", w(h.tax), "0"], ["賣出：土地增值稅", w(l.tax), "申請不課徵"], ["贈與給子女", w(gg.tax), "0"], ["繼承", w(o.now * +o.er), "0"]], rows: [], notes: ["農地要取得農業用地作農業使用證明書，並移轉給自然人，土增稅才能申請不課徵。", "贈與和繼承免稅後，受贈人或繼承人要繼續農用 5 年，否則追繳。", "不課徵是把漲價留到以後算，不是抹掉。", "贈與欄假設土增稅由受贈人繳，可從贈與額扣除；繼承欄是公告現值乘上你選的稅率，沒有扣免稅額。"] };
      }
    },
    nhi: {
      f: [s("kind", "收入類型", [["div", "股利、利息、租金、執行業務"], ["part", "兼職薪資"], ["bonus", "主業公司獎金"]]), n("amount", "單次給付（萬元）", 5), n("times", "一年幾次", 4, "獎金只算這一次"), n("insured", "月投保金額（萬元）", 4.58, "只有獎金要填"), n("ytd", "今年之前已領獎金（萬元）", 15, "只有獎金要填")],
      run: function (o) {
        var r = T.nhi(o.kind, o.amount, Math.max(1, Math.round(o.times)), o.insured, o.ytd);
        return { big: ["補充保費", f(r.fee * 1e4, 0), "元"], rows: [["計費金額", w(r.base)], ["費率", "2.11%"], ["起扣門檻", o.kind === "bonus" ? "全年獎金超過投保金額 4 倍的部分" : o.kind === "part" ? "單次達 30,900 元" : "單次達 2 萬元"]], notes: ["單次給付上限 1,000 萬元，由付款單位先扣。", "改成年度合併結算的構想目前暫緩，2027 年仍是每次給付分別計算。"] };
      }
    },
    stock: {
      f: [n("price", "成交價（元）", 100), n("sell", "賣出價（元）", 105), n("lots", "張數", 10), s("tp", "商品", [["0.003", "股票"], ["0.0015", "股票當日沖銷"], ["0.001", "ETF、權證等"], ["0", "債券、債券 ETF（停徵）"]]), n("fee", "手續費折數（折）", 6, "10 代表沒有折扣")],
      run: function (o) {
        var q = o.lots * 1000, r = .001425 * o.fee / 10, b = o.price * q, v = o.sell * q, t = Math.floor(v * o.tp + 1e-6), h = (b + v) * r;
        return { big: ["扣掉交易成本後損益", f(v - b - t - h, 0), "元"], rows: [["價差", f(v - b, 0) + " 元"], ["證券交易稅", f(t, 0) + " 元"], ["買賣手續費（約）", f(h, 0) + " 元"], ["打平要漲", p((1 + r) / (1 - r - o.tp) - 1, 3)]], notes: ["證券交易所得稅停徵，賺錢不課所得稅，賠錢也不能扣抵。", "證券交易稅只有賣出時課，賠錢賣也要繳。", "當沖減半目前到 2027 年 12 月 31 日。槓桿與反向債券 ETF 不適用停徵。"] };
      }
    },
    retire: {
      f: [s("kind", "領取方式", [["once", "一次領"], ["year", "分期領（填一年合計）"]]), n("total", "金額", 1000), n("years", "服務年資", 25, "滿 6 個月算 1 年，不到算半年"), s("rate", "適用綜所稅率", RATE20)],
      run: function (o) {
        var r = T.retire(o.kind, o.total, o.years);
        return { big: ["計入所得的金額", f(r.income), "萬元"], rows: [["免稅部分", w(r.free)], ["估計多繳的稅", w(r.income * o.rate)]].concat(o.kind === "once" ? [["全免門檻", w(N.retire1 * o.years)], ["半數計入門檻", w(N.retire2 * o.years)]] : [["每年免稅額度", w(N.retireYear)]]), notes: ["勞保老年給付屬保險給付，免稅，不必算進來。", "勞退個人專戶、公司退休金與資遣費適用這個算法。"] };
      }
    },
    rent: {
      f: [s("kind", "出租方式", [["none", "一般出租"], ["public", "公益出租人、信託住宅"], ["social", "社會住宅包租代管"], ["pro", "租給包租代管業者（1 年以上）"]]), n("month", "每月租金（元）", 25000), n("real", "全年實際費用（元）", 0, "一般出租才用：房屋稅、利息、修繕、折舊等"), s("rate", "適用綜所稅率", RATE20)],
      run: function (o) {
        var r = T.rent({ kind: o.kind, month: o.month / 1e4, real: o.real / 1e4, rate: +o.rate });
        var tb = [["", "課稅所得", "所得稅"]]; [["none", "一般"], ["public", "公益"], ["social", "社宅"], ["pro", "包租代管業"]].forEach(function (k) { var z = T.rent({ kind: k[0], month: o.month / 1e4, real: 0, rate: +o.rate }); tb.push([k[1], f(z.taxable * 1e4, 0), f(z.tax * 1e4, 0)]); });
        return { big: ["全年租金的所得稅", f(r.tax * 1e4, 0), "元"], rows: [["全年租金", f(r.gross * 1e4, 0) + " 元"], ["課稅租賃所得", f(r.taxable * 1e4, 0) + " 元"]], table: tb, notes: ["表格用法定費用率比較，單位是元。", "以實際費用申報，要有憑證；房貸利息只有出租期間可以列。", "公益出租、社宅的房屋稅和地價稅也另有優惠。"] };
      }
    },
    compare: {
      f: [n("y", "稅前年報酬率 %", 4), n("amt", "投入本金", 1000), s("rate", "你的綜所稅率", [["0.3", "30%"], ["0.4", "40%"], ["0.2", "20%"], ["0.12", "12%"], ["0.05", "5%"]]), c("sav", "27 萬儲蓄投資扣除額已用完", true), c("ov", "基本所得額已超過 750 萬，且要補最低稅負", false)],
      run: function (o) {
        var y = o.y, r = +o.rate, ov = o.ov ? .8 : 1, L = [["台灣定存利息", o.sav ? 1 - r : 1], ["台灣債券、境內結構型商品（分離課稅）", .9], ["台灣股利，合併計稅", 1 - r + .085], ["台灣股利，28% 分開", .72], ["海外債券、海外基金配息", ov], ["美股股利（先扣 30%）", o.ov ? .7 : .7], ["美國公債利息", ov], ["台股、境內基金價差", 1]];
        L.sort(function (a, b) { return b[1] - a[1]; });
        return { big: ["稅後最高報酬率", f(y * L[0][1]), "%"], table: [["", "稅後報酬率", "一年實拿"]].concat(L.map(function (x) { return [x[0], f(y * x[1]) + "%", w(o.amt * y / 100 * x[1])]; })), rows: [], notes: ["假設每種商品稅前報酬相同，只比較所得稅。風險、匯率、手續費和補充保費都沒有算。", "股利合併計稅的 8.5% 抵減，每戶每年上限 8 萬元（約 94 萬元股利）。", o.ov ? "美股股利已扣的 30% 在限額內可抵最低稅負，這裡假設抵完後不用再補。" : ""] };
      }
    }
  };

  var D = DEF[box.dataset.tool]; if (!D) return;
  var form = document.createElement("form"), res = document.createElement("div"), h = "";
  res.className = "res"; res.setAttribute("aria-live", "polite");
  D.f.forEach(function (x) {
    if (x.t === "g") { h += '<div class="g">' + x.lab + "</div>"; return; }
    var hint = x.hint ? "<small>" + x.hint + "</small>" : "";
    if (x.t === "c") h += '<label class="ck"><input type="checkbox" name="' + x.id + '"' + (x.v ? " checked" : "") + "><span>" + x.lab + "</span></label>";
    else if (x.t === "s") h += '<label class="w"><span>' + x.lab + "</span>" + hint + '<select name="' + x.id + '">' + x.o.map(function (q) { return '<option value="' + q[0] + '">' + q[1] + "</option>"; }).join("") + "</select></label>";
    else h += '<label' + (x.w ? ' class="w"' : "") + "><span>" + x.lab + "</span>" + hint + '<input type="number" inputmode="decimal" min="0" step="any" name="' + x.id + '" value="' + x.v + '"></label>';
  });
  form.innerHTML = h; form.onsubmit = function (e) { e.preventDefault(); };
  function draw() {
    var o = {};
    D.f.forEach(function (x) { if (x.t === "g") return; var e = form.elements[x.id]; o[x.id] = x.t === "c" ? e.checked : x.t === "s" ? e.value : Math.max(0, parseFloat(e.value) || 0); });
    var r = D.run(o), t = '<p class="big' + (r.text ? " txt" : "") + '">' + r.big[0] + "<b>" + r.big[1] + "<i>" + r.big[2] + "</i></b></p>";
    if (r.table) t += '<div class="tw"><table><thead><tr>' + r.table[0].map(function (x) { return "<th scope=col>" + x + "</th>"; }).join("") + "</tr></thead><tbody>" + r.table.slice(1).map(function (q) { return "<tr>" + q.map(function (x, i) { return i ? "<td>" + x + "</td>" : "<th scope=row>" + x + "</th>"; }).join("") + "</tr>"; }).join("") + "</tbody></table></div>";
    if (r.rows.length) t += "<dl>" + r.rows.map(function (q) { return "<div><dt>" + q[0] + "</dt><dd" + (String(q[1]).length > 13 ? ' class="lg"' : "") + ">" + q[1] + "</dd></div>"; }).join("") + "</dl>";
    var nt = (r.notes || []).filter(Boolean);
    if (nt.length) t += "<ul>" + nt.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul>";
    res.innerHTML = t;
  }
  form.oninput = draw; form.onchange = draw;
  box.innerHTML = ""; box.appendChild(form); box.appendChild(res); draw();
})();
