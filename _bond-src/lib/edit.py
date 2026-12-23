# -*- coding: utf-8 -*-
"""修訂用小工具：python lib/edit.py 檔案 < 修訂檔。格式：<<<<\n舊\n====\n新\n>>>>，每段舊文必須剛好出現一次。"""
import sys, re
p = sys.argv[1]; s = open(p, encoding="utf-8").read(); bad = 0; n = 0
for a, b in re.findall(r"^<<<<\n(.*?)\n====\n(.*?)\n?>>>>$", sys.stdin.read(), re.S | re.M):
    k = s.count(a); n += 1
    if k != 1: bad += 1; print(f"出現 {k} 次：{a[:70]!r}")
    else: s = s.replace(a, b)
if bad: sys.exit(f"{bad} 段失敗，未寫入")
open(p, "w", encoding="utf-8", newline="\n").write(s); print(f"已套用 {n} 段")
