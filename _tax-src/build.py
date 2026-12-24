"""稅務網站產生器：content/*.txt -> ../info/tax/
用法：python -X utf8 build.py
"""
import html, json, re, shutil, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT = ROOT.parent / "info" / "tax"
sys.path.insert(0, str(ROOT))
from site_data import SECTIONS, SOURCES, TOOLS, SITUATIONS, KEYNUMS, CHECKED, SITE

esc = html.escape
errors = []


# ---------- 讀內容 ----------
def load():
    pages = {}
    for f in sorted((ROOT / "content").glob("*.txt")):
        for chunk in re.split(r"(?m)^=== ", f.read_text(encoding="utf-8"))[1:]:
            head, _, body = chunk.partition("\n")
            slug, title, desc = [x.strip() for x in head.split("|", 2)]
            p = dict(slug=slug, title=title, desc=desc, when="", src=[], see=[], tool=[], points=[], body=[])
            for line in body.rstrip().split("\n"):
                m = re.match(r"(when|src|see|tool): ?(.*)$", line)
                if m:
                    k, v = m.groups()
                    p[k] = v.strip() if k == "when" else [x.strip() for x in v.split(",") if x.strip()]
                elif line.startswith("! "):
                    p["points"].append(line[2:])
                else:
                    p["body"].append(line)
            if slug in pages:
                errors.append(f"重複頁面 {slug}")
            pages[slug] = p
    return pages


# ---------- 簡易標記 ----------
class Render:
    def __init__(self, pages, slug, depth):
        self.pages, self.slug, self.pre = pages, slug, "../" * depth
        self.toc = []

    def href(self, target):
        t, _, frag = target.partition("#")
        if t.startswith("http"):
            return target
        if t not in self.pages and t not in EXTRA:
            errors.append(f"{self.slug}: 找不到連結 {t}")
        return self.pre + t + "/" + (("#" + frag) if frag else "")

    def inline(self, s):
        s = esc(s, quote=False)
        s = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", lambda m: self.link(m), s)
        s = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", s)
        return s

    def link(self, m):
        u = self.href(m[2])
        ext = ' rel="noopener" target="_blank"' if u.startswith("http") else ""
        return f'<a href="{u}"{ext}>{m[1]}</a>'

    def table(self, rows):
        cells = [[c.strip() for c in r.strip().strip("|").split("|")] for r in rows]
        n = len(cells[0])
        for c in cells:
            if len(c) != n:
                errors.append(f"{self.slug}: 表格欄數不一致 {c}")
        h = "".join(f"<th scope=col>{self.inline(c)}</th>" for c in cells[0])
        b = ""
        for r in cells[1:]:
            tds = f'<th scope=row>{self.inline(r[0])}</th>'
            tds += "".join(f'<td data-l="{esc(cells[0][i])}">{self.inline(c)}</td>' for i, c in enumerate(r) if i)
            b += f"<tr>{tds}</tr>"
        cls = " wide" if n > 3 else ""
        return f'<div class="tw{cls}"><table class="c{n}"><thead><tr>{h}</tr></thead><tbody>{b}</tbody></table></div>'

    def strip(self, spec):
        """[[strip 45|2 年內 ;35|2～5 年 ...]] 稅率色條"""
        out = ""
        for i, seg in enumerate(spec.split(";")):
            v, lab = [x.strip() for x in seg.split("|")]
            out += f'<li class="s{i}"><b>{esc(v)}</b><span>{esc(lab)}</span></li>'
        return f'<ol class="strip">{out}</ol>'

    def blocks(self, lines):
        out, i = [], 0
        while i < len(lines):
            l = lines[i]
            if not l.strip():
                i += 1
                continue
            if l.startswith("[[strip "):
                out.append(self.strip(l[8:].rstrip().rstrip("]")))
                i += 1
                continue
            m = re.match(r"\[\[(ex|steps|flow) ?(.*)$", l)
            if m:
                j = i + 1
                while j < len(lines) and lines[j].strip() != "]]":
                    j += 1
                if j == len(lines):
                    errors.append(f"{self.slug}: 區塊未關閉 {l}")
                inner = lines[i + 1:j]
                if m[1] == "ex":
                    out.append(f'<section class="ex"><h3><span>例題</span>{self.inline(m[2])}</h3>{self.blocks(inner)}</section>')
                else:
                    lis = ""
                    for x in inner:
                        if x.strip():
                            a, _, b = x.partition("::")
                            lis += f"<li><b>{self.inline(a.strip())}</b>{('<p>' + self.inline(b.strip()) + '</p>') if b else ''}</li>"
                    out.append((f"<h3>{self.inline(m[2])}</h3>" if m[2] else "") + f'<ol class="{m[1]}">{lis}</ol>')
                i = j + 1
                continue
            if l.startswith("## "):
                t = l[3:].strip()
                hid = f"s{len(self.toc) + 1}"
                self.toc.append((hid, t))
                out.append(f'<h2 id="{hid}">{self.inline(t)}</h2>')
                i += 1
                continue
            if l.startswith("### "):
                out.append(f"<h3>{self.inline(l[4:])}</h3>")
                i += 1
                continue
            for pre, cls, lab in (("> ", "tip", "實用提醒"), ("!! ", "warn", "容易踩雷")):
                if l.startswith(pre):
                    out.append(f'<div class="{cls}"><b>{lab}</b><p>{self.inline(l[len(pre):])}</p></div>')
                    i += 1
                    break
            else:
                if l.startswith("Q: "):
                    a = []
                    j = i + 1
                    while j < len(lines) and lines[j].strip() and not lines[j].startswith("Q: "):
                        a.append(re.sub(r"^A: ", "", lines[j]))
                        j += 1
                    out.append(f"<details><summary>{self.inline(l[3:])}</summary>{self.blocks(a)}</details>")
                    i = j
                elif l.startswith("|"):
                    j = i
                    while j < len(lines) and lines[j].startswith("|"):
                        j += 1
                    out.append(self.table(lines[i:j]))
                    i = j
                elif re.match(r"(- |\d+\. )", l):
                    tag = "ul" if l.startswith("- ") else "ol"
                    j, lis = i, ""
                    while j < len(lines) and re.match(r"(- |\d+\. )", lines[j]):
                        lis += "<li>" + self.inline(re.sub(r"^(- |\d+\. )", "", lines[j])) + "</li>"
                        j += 1
                    out.append(f"<{tag}>{lis}</{tag}>")
                    i = j
                else:
                    out.append(f"<p>{self.inline(l)}</p>")
                    i += 1
        return "\n".join(out)


# ---------- 外框 ----------
def shell(title, desc, main, depth, cur="", scripts=()):
    pre = "../" * depth
    sec = cur.split("/")[0]
    nav = ""
    for s in SECTIONS:
        items = "".join(
            f'<li><a href="{pre}{p}/"{" aria-current=page" if p == cur else ""}>{esc(PAGES[p]["title"])}</a></li>'
            for p in s["pages"])
        op = " open" if s["id"] == sec else ""
        nav += f'<details{op}><summary>{esc(s["name"])}</summary><ul>{items}</ul></details>'
    nav += f'<a class="nl" href="{pre}tools/"{" aria-current=page" if cur == "tools" else ""}>試算工具（{len(TOOLS)}）</a>'
    nav += f'<a class="nl" href="{pre}glossary/"{" aria-current=page" if cur == "glossary" else ""}>名詞解釋</a>'
    nav += f'<a class="nl" href="{pre}about/"{" aria-current=page" if cur == "about" else ""}>資料來源與說明</a>'
    js = "".join(f'<script src="{pre}assets/{x}?v={VER}" defer></script>' for x in ("app.js",) + tuple(scripts))
    return f"""<!DOCTYPE html>
<html lang="zh-Hant-TW" data-root="{pre}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{esc(title)}｜{SITE}</title>
<meta name="description" content="{esc(desc)}">
<link rel="icon" href="{pre}assets/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="{pre}assets/style.css?v={VER}">
<script>try{{var t=localStorage.getItem('tax-theme');if(t)document.documentElement.dataset.theme=t}}catch(e){{}}</script>
</head>
<body>
<a class="skip" href="#main">跳到內容</a>
<header class="top">
<button class="ib menu" id="menu" aria-label="開啟目錄" aria-expanded="false" aria-controls="nav"><i></i></button>
<a class="brand" href="{pre or './'}"><b>2027</b>台灣稅務手冊</a><a class="up" href="{pre}../">回主頁</a>
<button class="find" id="find"><span>搜尋稅目、情境、名詞</span><kbd>/</kbd></button>
<a class="tl" href="{pre}tools/">試算工具</a>
<button class="ib theme" id="theme" aria-label="切換深淺色"><i></i></button>
</header>
<div class="frame">
<nav id="nav" aria-label="目錄">{nav}</nav>
<main id="main">
{main}
<footer><p>內容依 {CHECKED} 前公布的法規整理，供一般了解使用，不是個案的稅務或法律意見。金額大或情況特殊，申報前請再向國稅局（0800-000-321）或會計師確認。</p></footer>
</main>
</div>
<div class="scrim" id="scrim" hidden></div>
<dialog id="sd" aria-label="搜尋"><form method="dialog"><input id="sq" type="search" placeholder="例如：二親等、保單、都更、CFC" autocomplete="off"><button aria-label="關閉">關閉</button></form><ul id="sr"></ul></dialog>
{js}
</body></html>
"""


def write(slug, text):
    d = OUT / slug if slug else OUT
    d.mkdir(parents=True, exist_ok=True)
    (d / "index.html").write_text(text, encoding="utf-8", newline="\n")


def sources_html(keys, slug):
    li = ""
    for k in keys:
        if k not in SOURCES:
            errors.append(f"{slug}: 沒有來源 {k}")
            continue
        t, u = SOURCES[k]
        li += f'<li><a href="{u}" target="_blank" rel="noopener">{esc(t)}</a></li>'
    return f'<details class="srcs"><summary>法規與資料來源（{len(keys)}）</summary><ul>{li}</ul></details>' if li else ""


def tool_card(tid, pre):
    t = TOOL[tid]
    return f'<a class="tc" href="{pre}tools/{tid}/"><b>{esc(t["name"])}</b><span>{esc(t["desc"])}</span></a>'


def page(p):
    slug = p["slug"]
    depth = slug.count("/") + 1
    pre = "../" * depth
    r = Render(PAGES, slug, depth)
    sec = SEC[slug]
    body = r.blocks(p["body"])
    if len(p["points"]) != 3:
        errors.append(f"{slug}: 重點不是三句（{len(p['points'])}）")
    if not p["src"]:
        errors.append(f"{slug}: 沒有來源")
    pts = "".join(f"<li>{r.inline(x)}</li>" for x in p["points"])
    toc = ""
    if len(r.toc) > 2:
        toc = '<nav class="toc" aria-label="本頁內容"><b>本頁內容</b>' + "".join(f'<a href="#{i}">{esc(t)}</a>' for i, t in r.toc) + "</nav>"
    tools = ""
    if p["tool"]:
        for t in p["tool"]:
            if t not in TOOL:
                errors.append(f"{slug}: 沒有工具 {t}")
        tools = '<section class="tools"><h2>自己算算看</h2><div class="tg">' + "".join(tool_card(t, pre) for t in p["tool"]) + "</div></section>"
    see = ""
    if p["see"]:
        see = '<section class="see"><h2>接著看</h2><ul>' + "".join(
            f'<li><a href="{r.href(x)}"><b>{esc(PAGES[x]["title"])}</b><span>{esc(PAGES[x]["desc"])}</span></a></li>' for x in p["see"] if x in PAGES) + "</ul></section>"
        for x in p["see"]:
            if x not in PAGES:
                errors.append(f"{slug}: see 找不到 {x}")
    seq = [x for s in SECTIONS for x in s["pages"]]
    k = seq.index(slug)
    pn = '<nav class="pn" aria-label="上下頁">'
    if k:
        pn += f'<a href="{pre}{seq[k-1]}/"><small>上一頁</small>{esc(PAGES[seq[k-1]]["title"])}</a>'
    if k + 1 < len(seq):
        pn += f'<a class="nx" href="{pre}{seq[k+1]}/"><small>下一頁</small>{esc(PAGES[seq[k+1]]["title"])}</a>'
    pn += "</nav>"
    when = f'<p class="when"><b>適用時點</b>{r.inline(p["when"])}</p>' if p["when"] else ""
    main = f"""<article>
<p class="crumb"><a href="{pre}">首頁</a> / <a href="{pre}{sec['id']}/">{esc(sec['name'])}</a></p>
<h1>{esc(p['title'])}</h1>
<p class="lead">{r.inline(p['desc'])}</p>
{when}
<section class="key" aria-label="三句重點"><b>重點</b><ol>{pts}</ol></section>
{toc}
<div class="body">
{body}
</div>
{tools}
{see}
{sources_html(p['src'], slug)}
{pn}
</article>"""
    write(slug, shell(p["title"], p["desc"], main, depth, slug))
    return r


def section(s):
    pre = "../"
    cards = "".join(f'<li><a href="{pre}{x}/"><b>{esc(PAGES[x]["title"])}</b><span>{esc(PAGES[x]["desc"])}</span></a></li>' for x in s["pages"])
    main = f'<p class="crumb"><a href="{pre}">首頁</a></p><h1>{esc(s["name"])}</h1><p class="lead">{esc(s["desc"])}</p><ul class="cards">{cards}</ul>'
    write(s["id"], shell(s["name"], s["desc"], main, 1, s["id"]))


def home():
    kn = "".join(f'<a href="{u}/"><span>{esc(a)}</span><b>{esc(b)}<i>{esc(c)}</i></b><small>{esc(d)}</small></a>' for a, b, c, d, u in KEYNUMS)
    sit = ""
    for g, items in SITUATIONS:
        for t, u in items:
            if u not in PAGES and not u.startswith("tools"):
                errors.append(f"首頁情境找不到 {u}")
        sit += f'<div><h3>{esc(g)}</h3><ul>' + "".join(f'<li><a href="{u}/">{esc(t)}</a></li>' for t, u in items) + "</ul></div>"
    ch = "".join(f'<li><a href="{s["id"]}/"><b>{esc(s["name"])}</b><span>{esc(s["desc"])}</span><small>{len(s["pages"])} 篇</small></a></li>' for s in SECTIONS)
    top = "".join(tool_card(t["id"], "") for t in TOOLS if t.get("top"))
    main = f"""<section class="hero"><h1>2027 台灣稅務</h1>
<p>民國 116 年適用的稅率、免稅額與申報規定，涵蓋投資、保險、海外所得、不動產、贈與繼承及家族傳承。</p></section>
<section class="kn" aria-label="2027 年關鍵金額"><header><h2>2027 年關鍵金額</h2><a href="new/numbers/">看完整金額表</a></header><div>{kn}</div></section>
<section class="sit"><h2>常見情境</h2><div class="sg">{sit}</div></section>
<section><h2>按主題看</h2><ul class="cards">{ch}</ul></section>
<section><header class="hh"><h2>常用試算</h2><a href="tools/">全部 {len(TOOLS)} 個工具</a></header><div class="tg">{top}</div></section>"""
    write("", shell("首頁", "2027 年（民國 116 年）台灣稅務完整整理與試算工具", main, 0))


def tools_pages():
    groups = {}
    for t in TOOLS:
        groups.setdefault(t["group"], []).append(t)
    g = "".join(f'<h2>{esc(k)}</h2><div class="tg">' + "".join(tool_card(t["id"], "../") for t in v) + "</div>" for k, v in groups.items())
    main = f'<p class="crumb"><a href="../">首頁</a></p><h1>試算工具</h1><p class="lead">全部在你的瀏覽器裡計算，不會傳出任何資料。金額單位是新臺幣萬元，另有標示的除外。</p>{g}'
    write("tools", shell("試算工具", "2027 年適用的稅務試算工具", main, 1, "tools"))
    for t in TOOLS:
        r = Render(PAGES, "tools/" + t["id"], 2)
        how = "".join(f"<li>{r.inline(x)}</li>" for x in t["how"])
        rel = "".join(f'<li><a href="{r.href(x)}"><b>{esc(PAGES[x]["title"])}</b><span>{esc(PAGES[x]["desc"])}</span></a></li>' for x in t["see"] if x in PAGES)
        main = f"""<p class="crumb"><a href="../../">首頁</a> / <a href="../">試算工具</a></p><h1>{esc(t['name'])}</h1><p class="lead">{esc(t['desc'])}</p>
<div class="calc" data-tool="{t['id']}"><noscript>這個工具需要開啟 JavaScript。</noscript></div>
<section class="body"><h2>計算方式與限制</h2><ul>{how}</ul></section>
<section class="see"><h2>對應的說明</h2><ul>{rel}</ul></section>"""
        write("tools/" + t["id"], shell(t["name"], t["desc"], main, 2, "tools", ("calc.js", "tools.js")))


def glossary():
    r = Render(PAGES, "glossary", 1)
    rows = ""
    for line in (ROOT / "content" / "glossary.dat").read_text(encoding="utf-8").strip().split("\n"):
        a, b, u = [x.strip() for x in line.split("|")]
        rows += f'<div data-g="{esc(a)}"><dt>{esc(a)}</dt><dd>{r.inline(b)}' + (f' <a href="{r.href(u)}">詳細</a>' if u else "") + "</dd></div>"
        GLOSS.append((a, b))
    main = f'<p class="crumb"><a href="../">首頁</a></p><h1>名詞解釋</h1><p class="lead">稅單與法條的常見用語。</p><label class="gf">篩選名詞 <input id="gf" type="search" placeholder="輸入關鍵字"></label><dl class="gl">{rows}</dl>'
    write("glossary", shell("名詞解釋", "台灣稅務名詞解釋", main, 1, "glossary"))


def about():
    r = Render(PAGES, "about", 1)
    body = r.blocks((ROOT / "content" / "about.dat").read_text(encoding="utf-8").split("\n"))
    li = "".join(f'<li><a href="{u}" target="_blank" rel="noopener">{esc(t)}</a></li>' for t, u in SOURCES.values())
    main = f'<article><p class="crumb"><a href="../">首頁</a></p><h1>資料來源與說明</h1><div class="body">{body}<h2>全部來源</h2><ul class="allsrc">{li}</ul></div></article>'
    write("about", shell("資料來源與說明", "本站的查證方式與法規來源", main, 1, "about"))


def search_index():
    idx = []
    for s in SECTIONS:
        for x in s["pages"]:
            p = PAGES[x]
            txt = re.sub(r"[*|\[\]]|\((?:[a-z/]+|http[^)]*)\)", " ", " ".join(p["points"] + p["body"]))
            idx.append([x, p["title"], p["desc"], s["name"], re.sub(r"\s+", " ", txt)[:2600]])
    for t in TOOLS:
        idx.append(["tools/" + t["id"], t["name"], t["desc"], "試算工具", " ".join(t["how"])])
    for a, b in GLOSS:
        idx.append(["glossary", a, b, "名詞", ""])
    (OUT / "assets" / "search.json").write_text(json.dumps(idx, ensure_ascii=False, separators=(",", ":")), encoding="utf-8", newline="\n")


if __name__ == "__main__":
    PAGES = load()
    TOOL = {t["id"]: t for t in TOOLS}
    SEC = {x: s for s in SECTIONS for x in s["pages"]}
    EXTRA = {"tools", "glossary", "about"} | {"tools/" + t for t in TOOL} | {s["id"] for s in SECTIONS}
    GLOSS = []
    import hashlib
    VER = hashlib.md5(b"".join(f.read_bytes() for f in sorted((ROOT / "assets").iterdir()))).hexdigest()[:8]
    for x in SEC:
        if x not in PAGES:
            errors.append(f"目錄有但沒寫：{x}")
    for x in PAGES:
        if x not in SEC:
            errors.append(f"寫了但不在目錄：{x}")
    if errors:
        print("\n".join(errors))
        sys.exit(1)
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    shutil.copytree(ROOT / "assets", OUT / "assets")
    for x in SEC:
        page(PAGES[x])
    for s in SECTIONS:
        section(s)
    home(); tools_pages(); glossary(); about(); search_index()
    n = len(list(OUT.rglob("index.html")))
    chars = [len(re.sub(r"\s", "", "".join(p["points"] + p["body"]))) for p in PAGES.values()]
    print(f"{n} 頁；文章 {len(PAGES)} 篇，字數 {min(chars)}～{max(chars)}，共 {sum(chars)}")
    if errors:
        print("\n".join(errors))
        sys.exit(1)
