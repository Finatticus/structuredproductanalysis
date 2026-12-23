# -*- coding: utf-8 -*-
"""平行檢查外部連結。用法：python tests/check_urls.py [網址...]；不給參數時檢查 data/refs.txt 全部連結。"""
import sys, os, re, html, urllib.request, concurrent.futures as cf
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36", "Accept": "text/html,application/pdf,*/*", "Accept-Language": "en,zh-TW;q=0.8"}
def chk(u):
    try:
        r = urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=8); b = r.read(120000); ct = r.headers.get("content-type", "")
        t = re.search(rb"<title[^>]*>(.*?)</title>", b, re.S | re.I); t = html.unescape(t.group(1).decode("utf-8", "ignore")).strip() if t else ct
        return r.status, u, re.sub(r"\s+", " ", t)[:110], r.url if r.url != u else ""
    except Exception as e: return getattr(e, "code", 0) or str(e)[:50], u, "", ""
if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    us = sys.argv[1:]
    if not us:
        p = os.path.join(os.path.dirname(__file__), "..", "data", "refs.txt")
        us = sorted({l.split(" | ")[4].strip() for l in open(p, encoding="utf-8") if " | " in l and l.split(" | ")[4].strip().startswith("http")})
    with cf.ThreadPoolExecutor(32) as ex:
        for j in cf.as_completed([ex.submit(chk, u) for u in us]):
            s, u, t, f = j.result(); print(s, u, "|", t, ("-> " + f) if f else "", flush=True)
