# -*- coding: utf-8 -*-
"""海外債券知識庫：靜態網站產生器（只用 Python 標準函式庫）。
用法：python build.py            產生 ../bond/
      python build.py --drafts   連草稿一起產生到 ../.preview/（本機預覽與審查用，不提交）
      python build.py --text 章節slug [...]   輸出章節純文字（審查用）"""
import sys, os, re, json, shutil, html as H, datetime
HERE = os.path.dirname(os.path.abspath(__file__))
for p in ("lib", "data", ""): sys.path.insert(0, os.path.join(HERE, p))
import finance, course, md
from pages import PAGES, TIERS
from toolinfo import TOOLS
from factors import FPAGES, GROUPS, WHO, SPEED, SCOPE, FACTORS
E = H.escape
SITE = "海外債券知識庫"; BASE = "https://finatticus.github.io/structuredproductanalysis/bond/"
DESC = "用白話講海外債券。每篇三分鐘，只留重點：殖利率、信用、匯率、可贖回債，還有債券價格為什麼會動。"

def rd(p):
    with open(os.path.join(HERE, p), encoding="utf-8") as f: return f.read()
def rows(p, n):
    out = []
    for i, l in enumerate(rd(p).splitlines(), 1):
        if not l.strip() or l.startswith("#"): continue
        r = [x.strip() for x in l.split(" | ")]
        if len(r) != n: raise RuntimeError(f"{p} 第 {i} 行應有 {n} 欄，實際 {len(r)}：{l[:60]}")
        out.append(r)
    return out

class Site:
    def __init__(s, drafts=False):
        s.drafts = drafts; s.CH = course.CH; s.ZONES = course.ZONES; s.ORDER = course.ORDER; s.tools = TOOLS
        s.status = json.loads(rd("data/status.json")); s.reading = {}; s.missing_terms = {}
        s.finance_ns = {k: getattr(finance, k) for k in dir(finance) if not k.startswith("_")}
        s.gloss = {}; s._gi = {}
        for k, zh, en, d, al in rows("data/glossary.txt", 5):
            if k in s.gloss: raise RuntimeError("名詞重複：" + k)
            g = dict(key=k, zh=zh, en=en, d=d, ch=[]); s.gloss[k] = g
            for a in [k, zh, en] + [q.strip() for q in al.split(";") if q.strip() not in ("", "-")]:
                if a.lower() in s._gi and s._gi[a.lower()] is not g: raise RuntimeError("名詞別名衝突：" + a)
                s._gi[a.lower()] = g
        s.refs = {}
        for k, sh, t, by, url, ty, lv, tp, chk in rows("data/refs.txt", 9):
            if k in s.refs: raise RuntimeError("書目重複：" + k)
            s.refs[k] = dict(key=k, short=sh, title=t, by=by, url="" if url == "-" else url, type=ty, level=lv, topic=tp, checked=chk)
    def state(s, slug): return s.status.get(slug, {}).get("state", "todo")
    def has(s, slug): return os.path.exists(os.path.join(HERE, "content", slug + ".bk"))
    def done(s, slug): return s.has(slug) and (s.drafts or s.state(slug) == "done")
    def gloss_find(s, k): return s._gi.get(k.strip().lower())

def text_of(h):
    h = re.sub(r"<(script|style|svg|noscript|button)\b.*?</\1>", " ", h, flags=re.S)
    h = re.sub(r"<math[^>]*alttext=\"(.*?)\"[^>]*>.*?</math>", lambda m: " " + m.group(1).replace("<", "&lt;").replace(">", "&gt;") + " ", h, flags=re.S)
    h = re.sub(r"</(p|h\d|li|tr|div|figcaption|summary|pre|table|section|blockquote)>|<br>", "\n", h); h = re.sub(r"</t[dh]>", " │ ", h)
    t = H.unescape(re.sub(r"<[^>]+>", "", h)); return re.sub(r"\n\s*\n+", "\n", re.sub(r"[ \t]+", " ", t)).strip()

def sidebar(site, root, cur=None, zone=None):
    o = []
    for z in site.ZONES:
        op = " open" if z["id"] == zone else ""; items = ""
        for c in z["ch"]:
            if site.done(c["slug"]): items += f'<li><a href="{root}ch/{c["slug"]}/"{" aria-current=page" if c["slug"]==cur else ""}><i>{c["no"]}</i>{E(c["title"])}</a></li>'
            else: items += f'<li class="todo"><span><i>{c["no"]}</i>{E(c["title"])}</span></li>'
        if not all(site.done(c["slug"]) for c in z["ch"]): items += '<li class="wip">灰色的還在寫</li>'
        o.append(f'<details{op}><summary><i>{z["n"]}</i>{E(z["title"])}</summary><ul><li><a href="{root}{z["id"]}/"{" aria-current=page" if zone==z["id"] and not cur else ""}><i></i>本區導覽</a></li>{items}</ul></details>')
    return "".join(o)

def factorside(site, root, path):
    """左側選單最上方的「影響因子」專區"""
    a = lambda u, n: f'<li><a href="{root}factors/{u}"{" aria-current=page" if path == "factors/" + u else ""}>{E(n)}</a></li>'
    o = a("", "總覽與因子查詢"); last = None
    for u, m, t, d, g in FPAGES:
        if g != last: o += f'<li class="fh">{g}</li>'; last = g
        o += a(u + "/", m)
    return f'<div class="fz"><p class="sh">影響因子：價格為什麼會動</p><ul>{o}</ul></div>' if path.startswith("factors/") else f'<div class="fz"><details><summary>影響因子：價格為什麼會動</summary><ul>{o}</ul></details></div>'

def factorcards(site):
    """因子查詢表：可依持有的債券、影響範圍、速度篩選"""
    def f(d):
        sel = lambda k, n, op: f'<label>{n}<select data-sel="{k}"><option value="">全部</option>' + "".join(f'<option value="{E(a)}">{E(b)}</option>' for a, b in op) + "</select></label>"
        w = dict(WHO); h = f'<div class="filter multi">{sel("who","我持有",WHO)}{sel("scope","影響範圍",[(x,x) for x in SCOPE])}{sel("speed","多快反應",[(x,x) for x in SPEED])}<input type="search" data-filter placeholder="輸入關鍵字，例如：降評、贖回、台幣" aria-label="搜尋影響因子"><output aria-live="polite"></output></div>'
        for g, gn in GROUPS:
            pg = next(p for p in FPAGES if p[0] == g); h += f'<section class="fgrp" data-g><h2 id="g-{g}">{gn}</h2><p>{E(pg[3])}<a href="{g}/">看完整說明</a></p>'
            for (gg, nm, dr, why, hurt, sp, sc, tags, look, exc) in FACTORS:
                if gg != g: continue
                h += (f'<details class="fcard" data-f data-who="{tags}" data-scope="{sc}" data-speed="{sp}"><summary><b>{E(nm)}</b><span>{E(dr)}</span><em>展開</em></summary><dl><dt>為什麼</dt><dd>{E(why)}</dd><dt>誰最有感</dt><dd>{E(hurt)}</dd><dt>多快反應</dt><dd>{sp}</dd><dt>影響範圍</dt><dd>{sc}</dd><dt>去哪裡看</dt><dd>{E(look)}</dd><dt>什麼時候例外</dt><dd>{E(exc)}</dd></dl></details>')
            h += "</section>"
        return h
    return f

NAV = [("", "首頁"), ("factors/", "影響因子"), ("tools/", "互動工具"), ("questions/", "實務問題"), ("glossary/", "名詞庫"), ("timeline/", "歷史大事"), ("reading/", "資料來源")]

def page(site, path, title, body, desc=None, cls="", toc=None, crumbs=(), cur=None, zone=None, side=True, scripts=()):
    depth = path.count("/"); root = "../" * depth or "./"
    if path == "404.html": root = BASE.split("github.io")[1]
    ft = f"{title}｜{SITE}" if title != SITE else f"{SITE}：白話講債券"
    nav = "".join(f'<a href="{root}{u}"{" aria-current=page" if u.rstrip("/") == path.rstrip("/") else ""}>{n}</a>' for u, n in NAV)
    cr = ""
    if crumbs: cr = '<nav class="crumbs" aria-label="麵包屑"><ol>' + "".join(f'<li>{"<a href=%s>%s</a>" % (root + u, E(n)) if u is not None else "<span aria-current=page>" + E(n) + "</span>"}</li>' for u, n in crumbs) + "</ol></nav>"
    tocs = ""
    if toc: tocs = '<aside class="toc" aria-label="本頁目錄"><p>本頁內容</p><ol>' + "".join(f'<li class="l{lv}"><a href="#{i}">{E(H.unescape(re.sub("<[^>]+>","",t)))}</a></li>' for lv, t, i in toc if lv == 2) + "</ol></aside>"
    out = f'''<!DOCTYPE html>
<html lang="zh-Hant-TW"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{E(ft)}</title><meta name="description" content="{E(desc or DESC, quote=True)}"><link rel="canonical" href="{BASE}{path if path!='index.html' else ''}">
<meta property="og:title" content="{E(ft, quote=True)}"><meta property="og:description" content="{E(desc or DESC, quote=True)}"><meta property="og:type" content="website">
<link rel="icon" href="{root}favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="{root}style.css?v={VER}">
<script>(function(){{var t=null;try{{t=localStorage.getItem("bond-theme")}}catch(e){{}}if(t)document.documentElement.dataset.theme=t}})()</script></head>
<body class="{cls}" data-root="{root}"><a class="skip" href="#main">跳到主要內容</a>
<header class="top"><button type="button" class="ib menu" aria-label="開啟章節選單" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
<a class="logo" href="{root}">{SITE}</a><nav class="main" aria-label="全站">{nav}</nav>
<button type="button" class="searchb" aria-label="搜尋全站"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg><span>搜尋</span><kbd>/</kbd></button>
<button type="button" class="ib theme" aria-label="切換深淺色"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></svg></button></header>
<div class="shell{'' if side else ' noside'}{' hastoc' if toc else ''}">
<nav class="side" aria-label="章節">{'<div class="sidenav">'+nav+'</div>'}{factorside(site, root, path)}<p class="sh">課程</p>{sidebar(site, root, cur, zone)}</nav>
<main id="main">{cr}{body}</main>{tocs}</div>
<footer class="foot"><p><b>教育用途，非投資建議。</b>範例與示意數據不代表任何實際商品的報價或績效；法規、稅率與市場數據請以標示日期的官方來源為準。</p><p>{SITE}</p></footer>
<div class="veil" hidden></div><dialog class="sdlg" aria-label="搜尋"><form method="dialog"><input type="search" placeholder="搜尋文章或名詞" aria-label="搜尋關鍵字" autocomplete="off"><button value="x" aria-label="關閉搜尋">關閉</button></form><div class="sres" aria-live="polite"></div></dialog>
<div class="pop" role="tooltip" hidden></div><script src="{root}app.js?v={VER}" defer></script>{"".join(f'<script src="{root}{x}?v={VER}" defer></script>' for x in scripts)}</body></html>
'''
    site.out[path] = out

VER = "1"
def build(drafts=False):
    global VER
    import hashlib
    VER = hashlib.md5("".join(rd("assets/" + f) for f in sorted(os.listdir(os.path.join(HERE, "assets"))) if f.endswith((".css", ".js"))).encode()).hexdigest()[:8]
    site = Site(drafts); site.out = {}; site.moved = {}; site.docs = {}; site.search = []
    live = [x for x in site.ORDER if site.done(x)]
    for slug in live:
        d = md.Doc(rd(f"content/{slug}.bk"), site, slug, "../../"); d.html = d.render(); d.text = text_of(d.html); site.docs[slug] = d
        for k in d.terms: site.gloss[k]["ch"].append(slug)
    for i, slug in enumerate(live):
        d = site.docs[slug]; c = site.CH[slug]; z = c["zone"]; root = "../../"; st = site.status.get(slug, {})
        mins = max(1, round(len(re.sub(r"\s", "", d.text)) / 420))
        head = (f'<header class="ch"><p class="no">{c["no"]}</p><h1>{E(c["title"])}</h1><p class="lead">{E(c["desc"])}</p>'
                f'<div class="meta"><span>約 {mins} 分鐘</span>{"<span>更新於 "+st["date"]+"</span>" if st.get("date") else ""}{"<span class=draft>草稿</span>" if site.state(slug)!="done" else ""}</div>'
                + "</header>")
        refs = ""
        if d.cites: refs = '<details class="refs"><summary>資料來源</summary><ol>' + "".join(f'<li id="ref-{k}">{E(b["by"])}：{("<a class=ext href=%s rel=noopener target=_blank>%s</a>" % (json.dumps(b["url"]), E(b["title"]))) if b["url"] else E(b["title"])}<small>{E(b["type"])}・查證日 {b["checked"]}</small></li>' for k in d.cites for b in [site.refs[k]]) + "</ol></section>"
        refs = refs.replace("</section>", "</details>")
        pn = '<nav class="pn" aria-label="上一篇與下一篇">'
        pn += (f'<a class="p" href="{root}ch/{live[i-1]}/"><small>上一篇</small>{site.CH[live[i-1]]["no"]} {E(site.CH[live[i-1]]["title"])}</a>' if i else f'<a class="p" href="{root}"><small>回到</small>首頁</a>')
        pn += (f'<a class="n" href="{root}ch/{live[i+1]}/"><small>下一篇</small>{site.CH[live[i+1]]["no"]} {E(site.CH[live[i+1]]["title"])}</a>' if i + 1 < len(live) else f'<a class="n" href="{root}{z["id"]}/"><small>回到</small>{E(z["title"])}</a>') + "</nav>"
        toc = None
        page(site, f"ch/{slug}/", c["title"], f'<article class="prose">{head}{d.html}{refs}</article>{pn}', c["desc"], "chapter", toc,
             [("", "首頁"), (z["id"] + "/", f'第 {z["n"]} 區　{z["title"]}'), (None, c["title"])], slug, z["id"], scripts=("finance.js", "tools.js") if d.tools else ())
        parts = re.split(r'(?=<h2 id=)', d.html)
        for p in parts:
            m = re.match(r'<h2 id="(\w+)">(.*?)</h2>', p, re.S); tx = re.sub(r"\s+", " ", text_of(p[m.end():] if m else p))
            site.search.append([f"ch/{slug}/" + (f"#{m.group(1)}" if m else ""), f'{c["no"]} {c["title"]}', text_of(m.group(2)) if m else "", tx])
    for g in site.gloss.values(): site.search.append([f"glossary/#{g['key']}", g["zh"], g["en"], g["d"]])
    # ---- 影響因子專區 ----
    site.fdocs = {}; site.parts = {"factors": factorcards(site)}; seq = [("", "總覽與因子查詢", "價格為什麼會動", f"一檔已經發行的債券，價格每天在動。這裡用白話整理 {len(FACTORS)} 個原因，並附上可以動手算的工具。", "")] + FPAGES
    for i, (u, menu, t, lead, g) in enumerate(seq):
        nm = "f-" + (u or "index"); root = "../../" if u else "../"; d = md.Doc(rd(f"content/{nm}.bk"), site, nm, root); h = d.render(); site.fdocs[nm] = d; d.path = "factors/" + (u + "/" if u else ""); d.title = t
        refs = ""
        if d.cites: refs = '<section class="refs"><h2 id="refs">資料來源</h2><ol>' + "".join(f'<li id="ref-{k}">{E(b["by"])}：<a class="ext" href="{E(b["url"], quote=True)}" rel="noopener" target="_blank">{E(b["title"])}</a><small>{E(b["type"])}・查證日 {b["checked"]}</small></li>' for k in d.cites for b in [site.refs[k]]) + "</ol></section>"
        head = f'<header class="ch"><p class="no">影響因子</p><h1>{E(t)}</h1><p class="lead">{E(lead)}</p></header>'
        lk = lambda j, c, w: f'<a class="{c}" href="{root}factors/{seq[j][0] + "/" if seq[j][0] else ""}"><small>{w}</small>{E(seq[j][1])}</a>'
        pn = '<nav class="pn" aria-label="上一頁與下一頁">' + (lk(i - 1, "p", "上一頁") if i else "") + (lk(i + 1, "n", "下一頁") if i + 1 < len(seq) else "") + "</nav>"
        page(site, d.path, t, f'<article class="prose">{head}{h}{refs}</article>{pn}', lead, "factor", d.heads + ([(2, "資料來源", "refs")] if d.cites else []) if u else None,
             [("", "首頁")] + ([("factors/", "影響因子"), (None, t)] if u else [(None, "影響因子")]), scripts=("finance.js", "tools.js", "factors.js") if d.tools else ())
        for p in re.split(r'(?=<h2 id=)', h):
            m = re.match(r'<h2 id="([\w-]+)">(.*?)</h2>', p, re.S); tx = re.sub(r"\s+", " ", text_of(p[m.end():] if m else p))
            site.search.append([d.path + (f"#{m.group(1)}" if m else ""), "影響因子　" + t, text_of(m.group(2)) if m else "", tx])
    PAGES(site, page, md, E)
    for a in ("compounding", "day-count", "math-calculus", "math-statistics", "math-regression"):  # 併掉的舊網址轉到新文章
        b = course.now(a)
        if site.done(b): site.moved[f"ch/{a}/"] = f'<!DOCTYPE html><html lang="zh-Hant-TW"><head><meta charset="utf-8"><title>已移動</title><meta name="robots" content="noindex"><meta http-equiv="refresh" content="0;url=../{b}/"></head><body><p><a href="../{b}/">這篇已經併到新的文章</a></p></body></html>\n'
    if site.missing_terms: print("缺少名詞：", {k: sorted(v) for k, v in site.missing_terms.items()})
    return site

def check_links(site):
    bad = []
    ids = {p: set(re.findall(r'\bid="([^"]+)"', h)) for p, h in site.out.items()}
    for p, h in site.out.items():
        if p == "404.html": continue
        for u in re.findall(r'<a\b[^>]*?href="?([^"\s>]+)', h):
            u = H.unescape(u)
            if u.startswith(("http", "mailto")): continue
            path, _, frag = u.partition("#")
            base = p if p.endswith("/") else os.path.dirname(p) + "/" if "/" in p else ""
            t = os.path.normpath(os.path.join("/" + base, path)).replace("\\", "/").lstrip("/") if path else p
            if path and (path.endswith("/") or path in (".", "..")): t = (t + "/") if t else "index.html"
            if t in ("", "./"): t = "index.html"
            if t not in site.out:
                if t in site.files: continue
                bad.append((p, u, "頁面不存在"))
            elif frag and frag not in ids[t]: bad.append((p, u, "錨點不存在"))
    return bad

def write(site, dst):
    site.files = set()
    files = {}
    for f in os.listdir(os.path.join(HERE, "assets")): files[f] = open(os.path.join(HERE, "assets", f), "rb").read()
    cd = os.path.join(HERE, "code")
    for f in sorted(os.listdir(cd)) if os.path.isdir(cd) else []:
        if f.endswith((".py", ".csv")): files["code/" + f] = open(os.path.join(cd, f), "rb").read()
    for p, h in {**site.out, **site.moved}.items(): files[p + "index.html" if p.endswith("/") else p] = h.encode("utf-8")
    J = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    files["search.json"] = J(site.search); files["terms.json"] = J({g["key"]: [g["zh"], g["en"], g["d"]] for g in site.gloss.values()})
    urls = [BASE + (p if p != "index.html" else "") for p in site.out if p != "404.html"]
    files["sitemap.xml"] = ('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + "".join(f"<url><loc>{u}</loc></url>\n" for u in urls) + "</urlset>\n").encode()
    site.files = set(files)
    bad = check_links(site)
    if bad:
        for b in bad[:30]: print("壞連結", b)
        raise SystemExit(f"內部連結錯誤 {len(bad)} 個")
    for p, b in files.items():  # GitHub Pages 會經過 Jekyll：避免被誤認為有 front matter
        if b[:3] == b"---": raise SystemExit("檔案開頭不可為 ---：" + p)
    os.makedirs(dst, exist_ok=True); keep = set()
    for p, b in files.items():
        fp = os.path.join(dst, *p.split("/")); keep.add(os.path.normpath(fp)); os.makedirs(os.path.dirname(fp), exist_ok=True)
        b = b.replace(b"\r\n", b"\n") if not p.endswith((".png", ".woff2")) else b
        if not os.path.exists(fp) or open(fp, "rb").read() != b: open(fp, "wb").write(b)
    for r, ds, fs in os.walk(dst, topdown=False):
        for f in fs:
            if os.path.normpath(os.path.join(r, f)) not in keep: os.remove(os.path.join(r, f))
        if not os.listdir(r): os.rmdir(r)
    return len(files)

def progress(site):
    nm = {"todo": "未開始", "draft": "草稿", "reviewed": "已審查", "done": "完成"}; n = sum(site.state(x) == "done" for x in site.ORDER)
    o = [f"# 進度\n\n完成 {n} / {len(site.ORDER)} 篇。此檔由 build.py 依 data/status.json 自動產生。\n"]
    for z in site.ZONES:
        o.append(f"\n## 第 {z['n']} 區　{z['title']}\n\n| 章 | 標題 | slug | 狀態 | 日期 |\n|---|---|---|---|---|\n")
        for c in z["ch"]: o.append(f"| {c['no']} | {c['title']} | {c['slug']} | {nm[site.state(c['slug'])]} | {site.status.get(c['slug'],{}).get('date','')} |\n")
    open(os.path.join(HERE, "PROGRESS.md"), "w", encoding="utf-8", newline="\n").write("".join(o))

if __name__ == "__main__":
    a = sys.argv[1:]
    if "--text" in a:
        site = build(True)
        for s in a[a.index("--text") + 1:]:
            if s in site.fdocs: print(f"# {site.fdocs[s].title}\n" + text_of(re.search(r"<main.*?</main>", site.out[site.fdocs[s].path], re.S).group(0)) + "\n"); continue
            print(f"# {site.CH[s]['no']} {site.CH[s]['title']}\n" + site.docs[s].text + "\n")
    else:
        dr = "--drafts" in a; site = build(dr); n = write(site, os.path.join(HERE, "..", ".preview" if dr else "bond"))
        if not dr: progress(site)
        print(f"完成：{n} 個檔案，{len(site.docs)} 章")
