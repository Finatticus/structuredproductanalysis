# 文件核對工作台：部署說明

架構：

- **前端**：放在 GitHub Pages（`doccheck/` 資料夾的 `index.html`、`app.js`、`style.css`、`config.js`）。
- **後端**：Google Apps Script（`gas/` 資料夾）。負責呼叫 Claude、抓 Yahoo 收盤價、驗證密碼、記錄用量。
- **API key 和網站密碼**：只存在 GAS 的指令碼屬性裡，不會出現在 GitHub 上。

GitHub repo 是公開的，所以程式碼和核對 prompt 任何人都看得到，但看不到 key 和密碼。

## 一、部署 GAS 後端

1. 到 https://script.google.com 按「新專案」，命名例如「文件核對工作台後端」。
2. 把預設的 `程式碼.gs` 改名成 `Code`，貼上 `gas/Code.gs`。按「＋ → 指令碼」新增 `Prompts`，貼上 `gas/Prompts.gs`。
3. 齒輪「專案設定」：
   - 勾選「在編輯器中顯示『appsscript.json』」，回編輯器把內容換成 `gas/appsscript.json`。
   - 「指令碼屬性」新增兩個屬性：
     - `ANTHROPIC_API_KEY`：Claude API key（Claude Console → API Keys，開頭是 `sk-ant-`）。
     - `APP_PASSWORD`：進入網站的密碼。
4. 「部署 → 新增部署作業 → 網頁應用程式」：
   - 執行身分：**我**
   - 具有存取權的使用者：**所有人**（GitHub Pages 的網頁才呼叫得到；保護靠密碼）
5. 授權：允許連線外部服務（Claude、Yahoo）和 Google 試算表（用量紀錄）。出現「這個應用程式未經驗證」時，按「進階 → 前往（專案名稱）」。
6. 複製部署完成的網址：`https://script.google.com/macros/s/…/exec`。

## 二、前端接上後端

有兩種做法，選一種：

- **寫進 `config.js`（建議）**：把網址貼到 `doccheck/config.js` 的 `GAS_URL`，推上 GitHub。之後所有人開網站只要輸入密碼。
- **不改檔案**：`GAS_URL` 留空，第一次開網站時，密碼畫面會多一格「後端網址」，填一次後這個瀏覽器會記住。

網站網址：https://finatticus.github.io/structuredproductanalysis/doccheck/

## 密碼

- 輸入正確密碼後，瀏覽器會永遠記住，之後不用再輸入。瀏覽器裡存的是一串由密碼算出來的憑證，不是密碼本身。
- **改密碼**：修改指令碼屬性 `APP_PASSWORD`。所有瀏覽器的舊憑證會立刻失效，下次使用時要輸入新密碼。
- **登出單一瀏覽器**：設定頁的「登出這個瀏覽器」。
- **防猜密碼**：15 分鐘內密碼錯 10 次，就暫停所有人登入 15 分鐘（已登入的瀏覽器不受影響）。
- 4 位數字只有 1 萬種組合，被有心人慢慢猜還是有可能。猜中就能花你的 API 額度，建議改成較長的密碼，並在 Claude Console 幫這把 key 設每月用量上限。

## 之後修改程式

- **前端**（`doccheck/` 裡的檔案）：改完推上 GitHub，約 1 分鐘後生效。
- **後端**（`Code.gs`、`Prompts.gs`）：在 Apps Script 改完後，按「部署 → 管理部署作業 → 編輯（鉛筆）→ 版本選『新版本』→ 部署」。網址不變，前端不用改。
  - 只按「新增部署作業」會產生新網址，前端要跟著改。

## 注意

- **用量紀錄**：第一次使用時，會在你的雲端硬碟建立「文件核對工作台_API用量紀錄」試算表。設定頁的統計就是讀這份試算表。
- **期初價格**：抓每檔標的在「申購交易日」（交易所當地日期）的 Yahoo 收盤價來比對。Yahoo 偶爾會擋 Google 伺服器，抓不到時會列為黃色「提醒」，請人工確認。
- **AI 助理**：GAS 不支援逐字串流，要等整段回覆完成才會顯示。
- **單次呼叫時間**：GAS 每次執行最多 6 分鐘，所以每個商品拆成兩次呼叫。遇到逾時錯誤時，先把思考深度調成 low。
- **核對結果**：只存在瀏覽器，關掉分頁前記得先下載錯誤清單 Excel。

## 配對預覽的欄位

- **狀態**：
  - 待核對、正確（之前已核對正確，不再送出）、無法核對（缺檔）、未檢核（不是 FCN）。
  - 上次核對有錯誤的商品，狀態下方會註明。
- **ISIN／TDCC**：Claude 從兩份文件抓出的代碼，滑鼠移上去可以看每一處出現的頁碼。
  - ISIN 必須是 XS 加 10 個數字，TDCC 商品代號必須是 12 位數字。
  - 以下情況會列為錯誤：格式不符、文件各處不一致、產品說明書裡找不到、和 Excel 的 ISIN 欄不同（Excel 有填時才比）。
  - 投資人須知裡找不到，列為「提醒」。
- **Prompt**：
  - 「查看」：顯示上次實際送給 Claude 的內容（系統提示、兩次呼叫的文字、附件檔名）。
  - 「預覽」：依目前的 Excel 和規則產生，還沒送出，不花費用。

ISIN、TDCC 和送出的 prompt 記在瀏覽器裡（最多 300 個商品），重新整理後還在。

## 核對規則在哪裡改

- `gas/Prompts.gs`：
  - `CHECK_SYSTEM_PROMPT`：共通原則。
  - `FIELD_RULES`：每個欄位的核對方式。
  - `CHECK_TASKS`：一個商品拆成幾次呼叫。
  - `FIELD_HEADERS`：Excel 表頭對應。
- `doccheck/app.js` 的 `priceIssues()`：期初價格與 Yahoo 比對、KO／KI／執行價的算術檢查，用程式計算，不經過 Claude。
  - Excel 表頭改名時，`app.js` 開頭的 `COL` 也要一起改。
