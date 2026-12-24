# -*- coding: utf-8 -*-
"""全站頁面：首頁、區首頁、名詞庫、公式庫、理論對照、問題索引、時間軸、延伸閱讀、工具、404。"""
import re, os, json, html as H
from course import CH, now
from questions import QUESTIONS
from events import EVENTS
from toolinfo import TOOLS
from factors import FPAGES
TIERS = [("先看這裡", "完全沒碰過債券，從這裡開始", ["z0", "z1", "z2"]), ("賺多少、賠多少", "利率怎麼影響債券", ["z3", "z4"]),
 ("三種風險", "公司、匯率、國家", ["z5", "z6", "z7"]), ("特殊的債券和工具", "條件比較複雜的", ["z8", "z9"]),
 ("真的要交易", "詢價、部位、規定", ["z10", "z11"]), ("故事和練習", "看別人怎麼賺賠，再自己試一次", ["z12", "z13"])]

def PAGES(site, page, md, E):
    def link(slug, root, text=None):
        slug = now(slug); c = CH[slug]; t = E(text or f'{c["no"]} {c["title"]}')
        return f'<a href="{root}ch/{slug}/">{t}</a>' if site.done(slug) else f'<span class="todo">{t}<small>撰寫中</small></span>'
    Z = {z["id"]: z for z in site.ZONES}; nd = sum(site.done(s) for s in site.ORDER); first = next((s for s in site.ORDER if site.done(s)), None)
    # ---- 首頁 ----
    tiers = ""
    for i, (t, d, zs) in enumerate(TIERS):
        cards = ""
        for k in zs:
            z = Z[k]; n = sum(site.done(c["slug"]) for c in z["ch"]); tot = len(z["ch"])
            cards += f'<li><a href="{k}/"><i>{z["n"]}</i><b>{E(z["title"])}</b><span>{E(z["what"])}</span><small>{f"{tot} 篇" if n==tot else f"{tot} 篇，已完成 {n} 篇"}</small></a></li>'
        tiers += f'<section class="tier"><header><h3>{E(t)}</h3><p>{E(d)}</p></header><ul>{cards}</ul></section>'
    qs = "".join(f'<li><a href="questions/#q{i+1}">{E(q[1])}</a></li>' for i, q in enumerate(QUESTIONS) if q[3])
    start = f'<a class="btn" href="ch/{first}/">從第一篇開始</a>' if first else ""
    body = f'''<div class="home"><section class="hero"><h1>海外債券，<br>用白話講清楚</h1><p>每篇大約三分鐘，只留重點。先講白話，再舉一個例子，最後說實際上該看什麼。</p><p class="cta">{start}<a class="btn alt" href="#map">看全部主題</a></p></section>
<section class="routes" aria-labelledby="rt"><h2 id="rt">選一條路線</h2><div>
<article><h3>從零開始</h3><p>照順序讀就好，不需要先懂任何東西。</p><ol class="mini">{"".join(f"<li>{link(s,'')}</li>" for s in site.ORDER[:7])}</ol><p><a href="z0/">看這一區全部文章</a></p></article>
<article><h3>依實務問題查詢</h3><p>帶著交易檯上的問題來，直接連到能回答的章節。</p><ul class="mini q">{qs}</ul><p><a href="questions/">看全部 {len(QUESTIONS)} 個問題</a></p></article></div></section>
<section class="routes fhome" aria-labelledby="fh"><h2 id="fh">影響因子：價格為什麼會動</h2><div>
<article><h3>白話看原因</h3><p>不用公式，說明什麼東西會讓已發行的債券漲或跌。</p><ul class="mini"><li><a href="factors/">總覽與因子查詢</a></li>{"".join(f'<li><a href="factors/{u}/">{E(m)}</a></li>' for u,m,t,d,g in FPAGES if g=="看懂原因")}</ul></article>
<article><h3>動手算</h3><p>模擬漲跌、拆解原因，再檢查一個報價合不合理。</p><ul class="mini">{"".join(f'<li><a href="factors/{u}/">{E(m)}</a></li>' for u,m,t,d,g in FPAGES if g!="看懂原因")}</ul></article>
<article><h3>先記住這件事</h3><p>看到一檔債券下跌，先問：是大家一起跌，還是只有它跌？大家一起跌，多半是公債殖利率或市場氣氛；只有它跌，才去查這家公司。</p></article></div></section>
<section id="map" class="map"><h2>全部主題</h2><p class="sub">共 {len(site.ORDER)} 篇{"" if nd==len(site.ORDER) else f"，已完成 {nd} 篇，灰色的還在寫"}。</p>{tiers}</section>
</div>'''
    page(site, "index.html", "海外債券知識庫", body, cls="homepage", side=False)
    # ---- 區首頁 ----
    for z in site.ZONES:
        r = "../"
        li = "".join(f'<li>{"<a href=%sch/%s/>" % (r, c["slug"]) if site.done(c["slug"]) else "<div class=todo>"}<i>{c["no"]}</i><b>{E(c["title"])}</b><span>{E(c["desc"])}</span>{"" if site.done(c["slug"]) else "<small>撰寫中</small>"}{"</a>" if site.done(c["slug"]) else "</div>"}</li>' for c in z["ch"])
        b = f'''<article class="zone"><header class="ch"><p class="no">第 {z["n"]} 區</p><h1>{E(z["title"])}</h1><p class="lead">{E(z["what"])}</p></header><ol class="chlist">{li}</ol></article>'''
        i = z["n"]; pn = '<nav class="pn">' + (f'<a class="p" href="{r}z{i-1}/"><small>上一區</small>{E(site.ZONES[i-1]["title"])}</a>' if i else f'<a class="p" href="{r}"><small>回到</small>首頁</a>') + (f'<a class="n" href="{r}z{i+1}/"><small>下一區</small>{E(site.ZONES[i+1]["title"])}</a>' if i + 1 < len(site.ZONES) else "") + "</nav>"
        page(site, z["id"] + "/", f'第 {i} 區　{z["title"]}', b + pn, z["what"], "zonepage", None, [("", "首頁"), (None, f'第 {i} 區　{z["title"]}')], None, z["id"])
    r = "../"
    def simple(path, title, lead, body, scripts=(), cls=""): page(site, path, title, f'<article class="ref {cls}"><header class="ch"><h1>{title}</h1><p class="lead">{lead}</p></header>{body}</article>', lead, "refpage", None, [("", "首頁"), (None, title)], scripts=scripts)
    flt = lambda ph: f'<div class="filter"><input type="search" data-filter placeholder="{ph}" aria-label="{ph}"><output></output></div>'
    # ---- 名詞庫 ----
    g = sorted(site.gloss.values(), key=lambda q: q["en"].lower()); items = ""
    for q in g:
        chs = "、".join(link(s, r, CH[s]["title"]) for s in q["ch"][:4])
        items += f'<div class="gi" id="{q["key"]}" data-f><dt>{E(q["zh"])}<span lang="en">{E(q["en"])}</span></dt><dd>{E(q["d"])}{f"<p class=rel>相關章節：{chs}</p>" if chs else ""}</dd></div>'
    simple("glossary/", "名詞庫", f"共 {len(g)} 個名詞，依英文排序。內文中有底線的名詞可以直接點開看定義。", flt("輸入中文或英文") + f'<dl class="gloss">{items}</dl>')
    d0 = md.Doc("", site, "pages", r); d0.stash = []
    links = lambda ss, r: "、".join(link(x, r) for x in dict.fromkeys(map(now, ss)))
    # ---- 問題索引 ----
    cats = []; [cats.append(q[0]) for q in QUESTIONS if q[0] not in cats]; b = ""
    for c in cats:
        b += f'<section data-g><h2>{E(c)}</h2>' + "".join(f'<div class="qa" id="q{i+1}" data-f><h3>{E(q[1])}</h3><p>{d0.inline(q[2])}</p><p class="rel">{links(q[4], r)}</p></div>' for i, q in enumerate(QUESTIONS) if q[0] == c) + "</section>"
    simple("questions/", "實務問題", f"{len(QUESTIONS)} 個常見問題，先給一句話答案，再連到說明。", flt("輸入關鍵字，例如：避險、贖回") + b)
    # ---- 時間軸 ----
    b = '<ol class="tl">' + "".join(f'<li data-f><time>{E(d)}</time><div><h3>{E(n)}</h3><p>{d0.inline(x)}</p><p class="rel">{links(ss, r)}</p></div></li>' for d, n, x, ss in EVENTS) + "</ol>"
    simple("timeline/", "歷史大事", "債券市場的重要事件，由舊到新。", flt("輸入年份或關鍵字") + b)
    # ---- 延伸閱讀 ----
    used = {k for d in list(site.docs.values()) + list(site.fdocs.values()) for k in d.cites} | set(site.reading); rs = sorted((q for q in site.refs.values() if q["key"] in used), key=lambda q: (q["topic"], q["type"], q["title"])); sel = lambda k, n: f'<label>{n}<select data-sel="{k}"><option value="">全部</option>' + "".join(f"<option>{E(v)}</option>" for v in sorted({q[k] for q in rs})) + "</select></label>"
    b = f'<div class="filter multi">{sel("topic","主題")}{sel("level","難度")}{sel("type","類型")}<input type="search" data-filter placeholder="輸入作者或書名" aria-label="輸入作者或書名"><output></output></div><ul class="rlist">'
    for q in rs:
        chs = list(dict.fromkeys(s for s, _ in site.reading.get(q["key"], []))) or [s for s, d in site.docs.items() if q["key"] in d.cites]
        t = f'<a class="ext" href="{E(q["url"],quote=True)}" rel="noopener" target="_blank">{E(q["title"])}</a>' if q["url"] else E(q["title"])
        b += f'<li data-f data-topic="{E(q["topic"])}" data-level="{E(q["level"])}" data-type="{E(q["type"])}"><p class="rt">{t}</p><p class="ra">{E(q["by"])}</p><p class="rm"><span>{E(q["topic"])}</span><span>{E(q["level"])}</span><span>{E(q["type"])}</span><span>查證日 {q["checked"]}</span></p>{("<p class=rel>用於："+"、".join([link(s,r) for s in chs[:4]] or [f'<a href="{r}{d.path}">影響因子　{E(d.title)}</a>' for d in site.fdocs.values() if q["key"] in d.cites][:4])+"</p>") if chs or any(q["key"] in d.cites for d in site.fdocs.values()) else ""}</li>'
    simple("reading/", "資料來源", "文章裡的數字從哪裡來，都列在這裡，並標示查證日期。", b + "</ul>")
    # ---- 工具 ----
    cards = ""
    for k, tl in TOOLS.items():
        cards += f'<li><a href="{k}/"><b>{E(tl["title"])}</b><span>{E(tl["lead"])}</span></a></li>'; dd = md.Doc("", site, "tool", "../../"); dd.stash = []
        ul = lambda q: "<ul>" + "".join(f"<li>{dd.inline(x)}</li>" for x in q) + "</ul>"
        b = f'''<article class="prose toolpage"><header class="ch"><p class="no">互動工具</p><h1>{E(tl["title"])}</h1><p class="lead">{E(tl["lead"])}</p></header><section class="tool" data-tool="{k}" aria-label="{E(tl["title"])}"><noscript>這個工具需要啟用 JavaScript。</noscript></section>
<h2 id="how">怎麼用</h2>{ul(tl["how"])}<h2 id="ex">預設範例在說什麼</h2><p>{dd.inline(tl["example"])}</p><h2 id="as">假設與單位</h2>{ul(tl["assume"])}<h2 id="lim">限制</h2>{ul(tl["limits"])}<h2 id="rel">相關章節</h2><ul class="prel">{"".join(f"<li>{link(s,'../../')}</li>" for s in dict.fromkeys(map(now, tl["ch"])))}</ul></article>'''
        page(site, f"tools/{k}/", tl["title"], b, tl["lead"], "toolpg", None, [("", "首頁"), ("tools/", "互動工具"), (None, tl["title"])], scripts=("finance.js", "tools.js"))
    simple("tools/", "互動工具", "拖動數字，看價格、風險與損益怎麼變。", f'<ul class="cards">{cards}</ul>')
    page(site, "404.html", "找不到頁面", '<article class="ref"><header class="ch"><h1>找不到這個頁面</h1><p class="lead">網址可能打錯，或頁面已經改名。</p></header><p>可以按 <kbd>/</kbd> 搜尋，或回到<a href="/structuredproductanalysis/bond/">首頁</a>。</p></article>', side=False)
