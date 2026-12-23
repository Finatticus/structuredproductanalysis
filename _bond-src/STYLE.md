# 寫作與術語規範（每章動筆前重讀）

## 語氣
- 繁體中文、台灣用語。直接、具體，像資深同事在旁邊解釋。不幼稚化，不賣弄。
- 先講直覺，再給定義，再推導，再用數字驗算，最後談失效。
- 少用破折號與分號堆疊；一句話只說一件事。不寫「值得注意的是」「總而言之」這類空話。
- 不寫「交易員會參考此指標」。要寫：看哪個數字、和什麼比、多少算大、接著怎麼做。
- 不用「不是 A，而是 B」連發。比喻可以用，但要說明比喻在哪裡不成立。
- 專有名詞第一次出現：中文（English，縮寫），並用 [[key]] 連到名詞庫。後面章節才教的觀念，先用一句白話說明，再連到該章。

## 術語（固定用法）
殖利率 yield｜到期殖利率 YTM｜票面利率 coupon rate｜票息 coupon（金額）｜面額 face value｜淨價 clean price｜全價 dirty price｜應計利息 accrued interest
折現因子 discount factor｜即期利率 spot／zero rate｜遠期利率 forward rate｜平價利率 par rate｜存續期間 duration｜修正存續期間 modified duration｜凸性 convexity
基點 bp（0.01%）｜利差 spread｜信用利差 credit spread｜違約機率 PD｜回收率 recovery rate｜違約損失率 LGD｜次順位 subordinated｜受償順位 ranking
附買回 repo｜特殊券 special｜期貨基差 basis｜最便宜可交割券 CTD｜轉換因子 conversion factor｜利率交換 IRS｜交換利差 swap spread｜交叉貨幣基差 cross-currency basis
標售 auction｜簿記建檔 bookbuilding｜新發行溢價 new issue premium｜造市商 dealer｜買賣價差 bid-ask spread｜部位 position｜停損 stop｜損益 P&L
聯準會 Fed｜歐洲央行 ECB｜日本銀行 BoJ｜英格蘭銀行 BoE｜量化寬鬆 QE｜量化緊縮 QT｜期限溢酬 term premium｜損益兩平通膨 breakeven inflation
國際板債券（不寫寶島債，首次可註明 Formosa bond）｜壽險公司｜避險成本｜外匯價格變動準備金

## 符號（全站一致）
P 價格（全價，除非註明）｜F 面額（預設 100）｜C 每年票息金額｜c 票面利率｜y 到期殖利率（名目年利率）｜m 每年複利／付息次數｜n 總期數 = mT｜T 到期年數｜t 時間（年）｜k 第 k 期
i = y/m 每期殖利率｜d(t) 折現因子｜z(t) 即期利率｜f(t1,t2) 遠期利率｜D_Mac、D_mod 存續期間（年）｜Cx 凸性（年²）｜Δy 殖利率變動（小數）
s 利差｜λ 違約強度（年化）｜R 回收率｜PD 違約機率｜S 即期匯率、X 遠期匯率（每 1 單位外幣的本幣，例 USD/TWD = 32）｜r_d 本幣利率、r_f 外幣利率｜σ 波動率
利率代入公式一律用小數。價格以面額 100 計。DV01 一律取正數，代表殖利率下降 1bp 的獲利金額。

## 內容標記（.bk 檔）
- `## 標題`、`### 小標`、段落、`-`／`1.` 清單、`| 表格 |`、`$行內公式$`、`$$ 區塊公式 $$`
- `[[名詞]]`、`[[名詞|顯示文字]]`、`[[ch:slug]]`、`[[ch:slug|文字]]`、`[[tool:id]]`、`[[p:glossary|文字]]`、`[@書目key]`
- 性質標籤：`[!math]` 數學必然、`[!evi]` 實證證據、`[!conv]` 市場慣例、`[!opin]` 作者推論。放在段首，重要主張都要標。
- ```` ```calc ```` 執行 Python 算數字（不顯示）；`{=算式::格式}` 行內輸出；```` ```py run ```` 顯示、執行並列出結果
- `::: 種類 標題` … `:::`：key intuition def assume derive example practice limit debate myth note warn event why try steps
- `::: formula id | 名稱 | 適用條件`：同時收進公式庫。內容要有公式與符號、單位表。
- `::: myths`：每題 `? 誤解` 開頭，後面接「為什麼會誤解」與正解
- `::: links`：`- 承接｜延伸｜互補｜矛盾 | slug | 說明`；`::: reading`：`- 入門｜進階｜論文｜網站 | 書目key | 為何值得讀`
- `@fig 變數 "標題" "說明"`、`@tool id`
- 巢狀區塊外層用 `::::`

## 固定章節標題（順序）
這章要解決什麼 → 重點（key 區塊）→ 白話直覺 → 定義、假設與公式 → 逐步推導 → 數字範例（基本例、實務例）→ 理論與實務對照 → 理論何時失效 → 爭議與證據 → 常見誤解 → 前後呼應 → 自己延伸 → 延伸閱讀
制度章可略過不適用項目，並在 DECISIONS.md 記錄。標題可以寫得更具體，但順序不變。

## 引用
- 先查證再寫。書目放 data/refs.txt，連結要實際開過，填查證日期。
- 會變動的數字：正文寫「截至 YYYY 年 M 月」並附 [@key]。查不到就不寫數字。
- 示意數字寫「示意」。
