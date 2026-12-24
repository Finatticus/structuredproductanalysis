"""主頁面與尚未完成的專區（保險用 engine.py insurance、稅務用 _tax-src/build.py 產生）。執行：python -X utf8 build.py（在 _info-src 下）"""
from pathlib import Path
ROOT = Path(__file__).resolve().parent
OUT = ROOT.parent / "info"
AREAS = {
    "bond": ("債券", [("invest/bond", "債券怎麼課稅", "國內債券扣 10% 就結束，海外債券計入最低稅負。"), ("us/products", "買美債會被扣多少", "多數債息不扣，股利才扣 30%。"), ("tools/compare", "投資稅後比較", "輸入金額，看不同商品稅後剩多少。")]),
    "sn": ("結構型商品", [("invest/structured", "結構型商品怎麼課稅", "看是台灣的銀行、券商發行，還是境外機構發行。"), ("overseas/amt", "海外所得怎麼課", "境外發行的商品，獲利會算進這裡。"), ("tools/amt", "最低稅負試算", "看海外獲利會不會多繳稅。")]),
    "fund": ("基金", [("invest/fund", "基金與 ETF 怎麼課稅", "註冊在台灣還是國外，會決定要不要報稅。"), ("invest/rules", "投資稅的兩條規則", "先分清楚配息和價差。"), ("tools/compare", "投資稅後比較", "輸入金額，看不同商品稅後剩多少。")]),
}
TPL = (ROOT / "home" / "area.html").read_text(encoding="utf-8")
OUT.mkdir(exist_ok=True)
(OUT / "index.html").write_bytes((ROOT / "home" / "index.html").read_bytes())
for k, (name, links) in AREAS.items():
    for slug, _, _ in links:
        assert (OUT / "tax" / slug / "index.html").exists(), slug
    li = "".join(f'<li><a href="../tax/{s}/">{t}<span>{d}</span></a></li>' for s, t, d in links)
    (OUT / k).mkdir(exist_ok=True)
    (OUT / k / "index.html").write_text(TPL.replace("%NAME%", name).replace("%LINKS%", li), encoding="utf-8", newline="\n")
print("主頁＋", len(AREAS), "區")
