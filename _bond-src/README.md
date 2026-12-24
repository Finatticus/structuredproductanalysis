# 海外債券知識庫：原始碼

網站：https://finatticus.github.io/structuredproductanalysis/bond/

## 需要什麼
Python 3.12 以上。網站產生器只用標準函式庫。

## 常用指令（在 `_bond-src/` 執行）
- 測試：`python -m unittest discover -s tests`
- 產生網站到 `../bond/`：`python build.py`
- 連草稿一起預覽到 `../.preview/`：`python build.py --drafts`
- 輸出某章純文字：`python build.py --text price-yield-inverse`
- 本機預覽：在上一層執行 `python -m http.server 8765`，開 http://localhost:8765/bond/

Windows 若出現編碼錯誤，先設定環境變數 `PYTHONUTF8=1`。

## 部署
Pages 由 main 分支直接發布，推送後約一分鐘生效。推送前必須先通過測試並重新 build。
GitHub Actions 會再跑一次測試，並檢查 `bond/` 是否與原始碼一致。

## 新增或修改章節
1. 章節清單在 `data/course.py`。
2. 內容寫在 `content/<slug>.bk`，語法見 `STYLE.md`。
3. 名詞加在 `data/glossary.txt`，書目加在 `data/refs.txt`。
4. 審查通過後，把 `data/status.json` 的狀態改為 `done` 並重新 build。

## 檔案
`finance/` 計算函式庫｜`lib/` 產生器｜`assets/` 樣式與互動工具｜`data/` 結構化資料｜`code/` 可下載的範例程式｜`tests/` 測試
