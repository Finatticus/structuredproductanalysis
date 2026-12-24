# -*- coding: utf-8 -*-
"""課程結構（2026-12-24 依使用者要求精簡：短篇、白話、只留重點，拿掉純數學與模型章節）。
每篇：(slug, 標題, 一句話說明)。是否完成由 data/status.json 決定。OLD：舊章節名稱對應到現在的哪一篇。"""

ZONES = [
 dict(title="從零開始", what="債券是什麼、怎麼報價、殖利率和價格為什麼相反。", ch=[
  ("what-is-bond","債券是什麼","一張可以轉賣的借據。"),
  ("bond-anatomy","債券的四個零件","面額、票息、到期日，還有誰借的錢。"),
  ("time-value","為什麼明年的 100 元比較不值錢","折現是什麼，複利又是什麼。"),
  ("yield-measures","殖利率在說什麼","票面利率、當期殖利率、到期殖利率，差在哪裡。"),
  ("price-yield-inverse","為什麼殖利率漲，債券就跌","債券最重要的一件事。"),
  ("premium-discount","溢價和折價：買貴了嗎","105 元買、100 元還，不一定虧。"),
  ("accrued-interest","為什麼付的錢比報價多","應計利息，以及天數怎麼算。"),
  ("seniority-covenants","公司倒了，誰先拿錢","受償順位、擔保和保護條款。"),
  ("types-by-issuer","誰在發債","公債、公司債、金融債，風險差在哪裡。"),
  ("types-by-cashflow","錢怎麼還：固定、浮動、零息、永續","付錢方式不同，風險就不同。"),
  ("participants","誰在買債券","央行、壽險、基金各有各的理由。"),
  ("quoting-settlement","怎麼報價、怎麼交割","看懂 99-16，知道哪天要付錢。"),
  ("read-quote-screen","看懂一頁債券報價","先看哪五個欄位。"),
  ("read-prospectus","公開說明書看哪裡","幾百頁裡，真正要找的幾件事。"),
 ]),
 dict(title="各國市場", what="美國、歐洲、日本、中國的債市有什麼不同，還有評等、指數、ETF 和台灣的購買管道。", ch=[
  ("market-us","美國：全世界的定價基準","為什麼大家都看美國公債。"),
  ("market-euro","歐元區：同一種錢，不同的政府","為什麼義大利要付比德國高的利息。"),
  ("market-uk-japan","英國和日本","退休金和央行，怎麼左右兩個市場。"),
  ("market-china","中國：境內、境外兩個市場","點心債、美元債和境內債差在哪裡。"),
  ("market-em","新興市場","利息高，多出來的是什麼風險。"),
  ("cross-border-issuance","144A 和 Reg S 是什麼","為什麼有些債券你不能買。"),
  ("identifiers-custody","債券代碼和保管","ISIN 怎麼看，債券放在哪裡。"),
  ("rating-agencies","信用評等怎麼看","BBB− 為什麼是一條重要的線。"),
  ("bond-indices","債券指數","為什麼被踢出指數就會跌。"),
  ("bond-etf","債券 ETF","折價、溢價和配息，先弄懂再買。"),
  ("taiwan-access","在台灣怎麼買海外債","複委託、銀行、ETF，成本怎麼比。"),
 ]),
 dict(title="新債怎麼賣", what="政府用標售，公司找銀行團。賣得好不好，會影響整個市場。", ch=[
  ("treasury-auction","美國公債怎麼標售","大家出價，最後付同一個價。"),
  ("reading-auctions","標售結果好不好，看什麼","tail 和投標倍數。"),
  ("bookbuilding","公司債怎麼定價","價格指引、訂單和新券折讓。"),
  ("green-bonds","綠色債券","錢的用途不同，風險一樣嗎。"),
 ]),
 dict(title="報酬與利率風險", what="實際會賺多少、利率動一下會賠多少，以及怎麼避險。", ch=[
  ("ytm-limits","殖利率 6%，真的會賺 6% 嗎","三個條件少一個都不行。"),
  ("holding-period-return","中途賣掉，賺賠怎麼算","利息、價格變動和匯率，三件事加起來。"),
  ("yield-to-worst","可贖回債該看哪個殖利率","先看最差的那一個。"),
  ("duration","存續期間：利率動 1%，價格動多少","最常用的風險數字。"),
  ("dv01","DV01：利率動一點點，賺賠多少錢","把風險換成錢。"),
  ("convexity","凸性：漲多跌少的好處","為什麼長債漲跌不對稱。"),
  ("hedge-ratio","怎麼用公債避險","擋得住什麼，擋不住什麼。"),
  ("inflation-linked","抗通膨債券","TIPS 真的能抗通膨嗎。"),
 ]),
 dict(title="殖利率曲線與央行", what="為什麼長短天期利率不同，央行和經濟數據怎麼推動它。", ch=[
  ("yield-curve","殖利率曲線怎麼看","一張圖看懂市場怎麼想。"),
  ("curve-inversion","倒掛代表要衰退嗎","有參考價值，但不是鬧鐘。"),
  ("term-premium","降息了，長債為什麼還跌","長天期利率不聽央行的時候。"),
  ("policy-toolkit","央行怎麼影響債券","利率、買債和說話。"),
  ("qe-qt","QE 和 QT","央行買債、不買債，差在哪裡。"),
  ("economic-data","哪些經濟數據會動到債市","就業、通膨，先看哪個數字。"),
  ("implied-policy-path","「市場預期降息」是怎麼算的","那個機率不是預言。"),
 ]),
 dict(title="信用風險", what="公司會不會還錢，多給的利息夠不夠。", ch=[
  ("spread-measures","利差是什麼","比公債多給的利息。"),
  ("default-recovery","違約了會拿回多少","違約機率和回收率。"),
  ("financial-statements","財報先看三個數字","欠多少、賺多少、錢夠不夠用。"),
  ("ig-hy-fallen","投資級、高收益和墮落天使","從 BBB 掉到 BB 會怎樣。"),
  ("bank-credit","銀行發的債","銀行債和一般公司債不一樣。"),
  ("at1-tlac","AT1：利息高的代價","銀行出事時，它會先賠。"),
  ("corporate-hybrids","永續債和混合債","到底會不會被贖回。"),
  ("cds","CDS：信用保險","看市場擔心誰。"),
  ("distress-restructuring","公司還不出錢之後","重整、延期和打折換債。"),
 ]),
 dict(title="匯率與避險", what="買外幣債，匯率常常比利息更重要。", ch=[
  ("hedged-yield","美元債避險後還剩多少","把避險成本扣掉再比。"),
  ("fx-swap-ccs","匯率避險怎麼做","換匯是什麼，為什麼要一直滾動。"),
  ("hedge-or-not","該不該避險","避多少、避多久。"),
  ("global-dollar","美元強，為什麼到處都緊張","美元和全球資金。"),
 ]),
 dict(title="新興市場債", what="國家也會還不出錢。", ch=[
  ("debt-sustainability","怎麼看一個國家還不還得起","外匯存底、短期外債和利息負擔。"),
  ("hard-local-currency","美元債還是當地貨幣債","兩種完全不同的風險。"),
  ("restructuring-cac","國家違約之後","談判、減債和少數服從多數。"),
  ("sanctions-capital-controls","制裁和資金管制","有錢也付不出來。"),
 ]),
 dict(title="特殊的債券", what="可以提前還、可以換股票、由房貸組成的債券。", ch=[
  ("callable-putable","可贖回債","利息比較高，因為你賣了一個權利。"),
  ("formosa-callable","國際板可贖回債","台灣壽險為什麼愛買。"),
  ("oas-negative-convexity","漲不太動、跌很快","負凸性和 OAS，白話版。"),
  ("convertibles","可轉債","一半債券，一半股票。"),
  ("mbs-prepayment","房貸債券 MBS","房貸族提早還錢，投資人反而頭痛。"),
  ("abs-clo","ABS 和 CLO","把很多小貸款包起來賣。"),
 ]),
 dict(title="常用工具", what="借錢、放空和避險用的三種工具。", ch=[
  ("repo","附買回 repo","拿債券當抵押，借一晚的錢。"),
  ("treasury-futures","公債期貨","最常用的避險工具。"),
  ("interest-rate-swaps","利率交換","固定換浮動。"),
 ]),
 dict(title="實際交易", what="詢價、判斷貴不貴、控制部位、檢討損益。", ch=[
  ("rfq-electronic","怎麼詢價才不吃虧","問幾家、怎麼比。"),
  ("funding-liquidity","流動性：想賣的時候賣得掉嗎","五個警訊。"),
  ("carry-rolldown","什麼都沒發生，會賺多少","持有收益和滾動收益。"),
  ("curve-trades","賭曲線變陡或變平","一買一賣的交易。"),
  ("credit-relative-value","怎麼判斷一檔公司債便宜","先跟自己比，再跟同類比。"),
  ("building-trade-idea","下單前先寫這五行","理由、目標、停損。"),
  ("sizing-stops","部位該多大","先想最多能賠多少。"),
  ("pnl-attribution","今天為什麼賺、為什麼賠","把損益拆成幾塊。"),
 ]),
 dict(title="規定與台灣", what="台灣投資人和壽險公司遇到的規則。", ch=[
  ("formosa-market","國際板債券市場","在台灣發行的外幣債。"),
  ("lifer-hedging","壽險公司和台幣","為什麼台幣一升，大家就看壽險。"),
  ("bank-insurer-rules","銀行和壽險的規定，怎麼影響價格","為什麼有些債他們搶著買。"),
  ("tax","海外債要繳什麼稅","利息、價差和海外所得。"),
 ]),
 dict(title="歷史故事", what="十二次大事件，每篇只講發生什麼、為什麼、學到什麼。", ch=[
  ("case-1994","1994：沒人想到的升息",""),
  ("case-ltcm","1998：天才的基金倒了",""),
  ("case-2008","2008：雷曼倒閉",""),
  ("case-euro","2010–2012：歐債危機",""),
  ("case-taper","2013：一句話嚇壞市場",""),
  ("case-march-2020","2020 年 3 月：連美債都賣不掉",""),
  ("case-china-property","2021：中國地產債崩跌",""),
  ("case-2022","2022：債券史上最慘的一年之一",""),
  ("case-ldi","2022 年 9 月：英國退休金危機",""),
  ("case-svb","2023：矽谷銀行",""),
  ("case-credit-suisse","2023：瑞信 AT1 歸零",""),
  ("case-april-2025","2025 年 4 月：股債一起跌",""),
 ]),
 dict(title="實際練習", what="拿一檔真的債券，從頭分析到尾。", ch=[
  ("analyze-treasury","練習一：美國公債",""),
  ("analyze-ig","練習二：投資級公司債",""),
  ("analyze-hy","練習三：高收益債",""),
  ("analyze-callable","練習四：可贖回債",""),
  ("trader-day","債券交易員的一天","每個時段在看什麼。"),
 ]),
]

OLD = {"compounding":"time-value","day-count":"accrued-interest","math-calculus":"duration","math-statistics":"sizing-stops","math-regression":"hedge-ratio",
 "new-issue-premium":"bookbuilding","supply-effects":"reading-auctions","spot-forward-par":"yield-curve","no-arbitrage":"yield-curve","malkiel":"duration","frn-discount-margin":"types-by-cashflow","negative-yields":"premium-discount",
 "key-rate-duration":"curve-trades","effective-spread-duration":"duration","immunization":"duration","beta-basis-risk":"hedge-ratio",
 "expectations-hypothesis":"yield-curve","liquidity-habitat":"yield-curve","vayanos-vila":"term-premium","term-premium-evidence":"term-premium","term-premium-models":"term-premium","sofr-ois":"interest-rate-swaps","curve-pca":"yield-curve",
 "fisher":"inflation-linked","neutral-rate":"policy-toolkit","taylor-rule":"policy-toolkit","guidance-ycc":"policy-toolkit","reserves-tga":"repo",
 "risk-neutral-spread-puzzle":"default-recovery","merton":"spread-measures","black-cox":"spread-measures","asw-oas":"spread-measures","dts-credit-curve":"spread-measures","cds-index":"cds","cds-basis":"cds",
 "leverage-coverage":"financial-statements","fcf-liquidity":"financial-statements","industry-analysis":"financial-statements","covenants":"seniority-covenants","subordination":"seniority-covenants","recovery-analysis":"default-recovery",
 "covered-parity":"hedged-yield","uncovered-ppp":"hedge-or-not","carry-trade":"hedge-or-not","xccy-basis":"fx-swap-ccs","hedge-tenor-ratio":"hedge-or-not","global-dollar-cycle":"global-dollar",
 "original-sin-nexus":"debt-sustainability","external-vulnerability":"debt-sustainability","sovereign-cds":"cds","case-argentina":"restructuring-cac","case-russia":"sanctions-capital-controls",
 "make-whole":"callable-putable","binomial-tree":"callable-putable","convexity-hedging":"mbs-prepayment","abs-cmbs":"abs-clo","clo":"abs-clo",
 "specials-fails":"repo","futures-basis":"treasury-futures","stir-futures":"implied-policy-path","swap-spreads":"interest-rate-swaps","swaptions":"interest-rate-swaps","margin-clearing":"case-ldi",
 "dealer-inventory":"rfq-electronic","trace-transparency":"rfq-electronic","crowding-crises":"funding-liquidity","best-execution":"rfq-electronic",
 "riding-curve":"carry-rolldown","steepener-flattener":"curve-trades","butterfly":"curve-trades","basis-swapspread-trades":"treasury-futures","var-es":"sizing-stops","stress-leverage":"sizing-stops",
 "basel-liquidity":"bank-insurer-rules","ifrs9":"bank-insurer-rules","insurance-capital":"bank-insurer-rules","investment-limits":"bank-insurer-rules","fx-reserve":"lifer-hedging","withholding-tax":"tax","taiwan-tax":"tax",
 "code-pricing":"read-quote-screen","code-attribution":"pnl-attribution","case-repo-2019":"repo","analyze-em":"debt-sustainability","one-event-many-views":"economic-data","checklist":"analyze-ig"}

CH = {}
ORDER = []
for zi, z in enumerate(ZONES):
    z["n"] = zi; z["id"] = f"z{zi}"; items = []
    for ci, (slug, title, desc) in enumerate(z["ch"], 1):
        assert slug not in CH, slug
        c = dict(slug=slug, title=title, desc=desc, zone=z, no=f"{zi}.{ci}"); CH[slug] = c; ORDER.append(slug); items.append(c)
    z["ch"] = items
for a, b in OLD.items(): assert b in CH and a not in CH, (a, b)
def now(slug): return OLD.get(slug, slug)
if __name__ == "__main__": print(len(ORDER), "篇", [len(z["ch"]) for z in ZONES])
