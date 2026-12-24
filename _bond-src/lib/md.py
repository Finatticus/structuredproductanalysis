# -*- coding: utf-8 -*-
"""內容標記 -> HTML。語法說明見 README.md。"""
import re, io, contextlib, traceback
from html import escape as E
from mathml import tex
import charts
from course import now

BLOCKS = {  # 名稱: (標籤, 預設標題)
 "key": "重點", "intuition": "直覺", "def": "定義", "assume": "假設", "derive": "推導", "example": "範例", "practice": "交易檯實務",
 "limit": "失效條件", "debate": "爭議", "myth": "常見誤解", "note": "補充", "warn": "注意", "event": "真實事件", "why": "為什麼成立", "try": "動手做", "steps": "步驟"}
TAGS = {"math": ("數學必然", "由定義與代數推得，不依賴市場行為"), "evi": ("實證證據", "來自資料或研究，可能隨期間與市場改變"),
        "conv": ("市場慣例", "約定俗成的做法，不同市場可能不同"), "opin": ("作者推論", "本站的判斷，請自行檢驗")}

def fmt_num(v, spec):
    s = format(v, spec); return s.replace("-", "−") if re.match(r"^-[\d.,]+%?$", s) else s

class Doc:
    def __init__(s, src, site, slug, root):
        s.site, s.slug, s.root = site, slug, root
        s.ns = dict(site.finance_ns); s.ns.update(line=charts.line, bars=charts.bars, stack=charts.stack, scatter=charts.scatter, cash=charts.cash, flow=charts.flow, hbars=charts.hbars)
        s.cites, s.terms, s.links, s.heads, s.formulas, s.tools, s.urls = [], [], [], [], [], [], []
        s.nfig = 0; s.src = src; s.warn = []
    def render(s):
        t = s.src.replace("\r\n", "\n")
        # 1. 依序執行 calc 區塊
        def run(m):
            code = m.group(1)
            try: exec(compile(code, s.slug + ":calc", "exec"), s.ns)
            except Exception as e: raise RuntimeError(f"{s.slug} calc 錯誤：{e}\n{code[:400]}")
            return ""
        t = re.sub(r"^```calc\n(.*?)^```\n?", run, t, flags=re.S | re.M)
        # 2. 保護程式碼區塊
        s.codes = []
        def keep(m): s.codes.append((m.group(1).strip(), m.group(2))); return f"\x01{len(s.codes)-1}\x01\n"
        t = re.sub(r"^```([^\n]*)\n(.*?)^```\n?", keep, t, flags=re.S | re.M)
        # 3. 行內計算 {=expr:fmt}
        def ev(m):
            x = m.group(1); f = ""
            q = re.match(r"^(.*?)(?:::([^:]+))?$", x, re.S)
            x, f = q.group(1), q.group(2) or ""
            try: v = eval(x, s.ns)
            except Exception as e: raise RuntimeError(f"{s.slug} 行內計算錯誤 {x!r}: {e}")
            return fmt_num(v, f) if f else str(v)
        t = re.sub(r"\{=([^{}]+)\}", ev, t)
        s.stash = []
        return s.blocks(t.split("\n"))
    # ---------- 行內 ----------
    def st(s, h): s.stash.append(h); return f"\x02{len(s.stash)-1}\x02"
    def math(s, m):
        try: return tex(m)
        except Exception as e: raise RuntimeError(f"{s.slug}: {e}")
    def inline(s, t):
        t = re.sub(r"`([^`]+)`", lambda m: s.st(f"<code>{E(m.group(1))}</code>"), t)
        t = t.replace("\\$", s.st("$"))
        # 公式後的標點不可掉到下一行開頭：短公式與緊接的標點綁在一起
        t = re.sub(r"\$([^$\n]{1,40})\$([，。；：、）」！？])", lambda m: s.st(f'<span class="nw">{s.math(m.group(1))}{m.group(2)}</span>'), t)
        t = re.sub(r"\$([^$\n]+)\$", lambda m: s.st(s.math(m.group(1))), t)
        t = re.sub(r"\[!(\w+)\]", lambda m: s.st(f'<span class="tag t-{m.group(1)}" title="{TAGS[m.group(1)][1]}">{TAGS[m.group(1)][0]}</span>'), t)
        t = re.sub(r"\[@([\w\-]+)\]", lambda m: s.st(s.cite(m.group(1))), t)
        t = re.sub(r"\[\[([^\]|]+)(?:\|([^\]]+))?\]\]", lambda m: s.st(s.ref(m.group(1), m.group(2))), t)
        t = re.sub(r"\[([^\]]+)\]\((https?://[^)\s]+)\)", lambda m: s.st(s.ext(m.group(2), s.inline(m.group(1)))), t)
        t = E(t, quote=False)
        t = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", t)
        t = re.sub(r"(?<![\*\w])\*([^\*\n]+)\*(?![\*\w])", r"<em>\1</em>", t)
        while "\x02" in t: t = re.sub("\x02(\\d+)\x02", lambda m: s.stash[int(m.group(1))], t)
        return t
    def ext(s, u, h): s.urls.append(u); return f'<a class="ext" href="{E(u, quote=True)}" rel="noopener" target="_blank">{h}</a>'
    def cite(s, k):
        b = s.site.refs.get(k)
        if not b: raise RuntimeError(f"{s.slug}: 書目 {k} 不存在")
        if k not in s.cites: s.cites.append(k)
        return f'<a class="cite" href="#ref-{k}">{E(b["short"])}</a>'
    def ref(s, k, text):
        site = s.site
        if k.startswith("ch:"):
            c = site.CH.get(now(k[3:]))
            if not c: raise RuntimeError(f"{s.slug}: 章節連結 {k} 不存在")
            s.links.append(c["slug"]); lab = text or f'{c["no"]} {c["title"]}'
            if site.done(c["slug"]): return f'<a href="{s.root}ch/{c["slug"]}/">{E(lab)}</a>'
            return f'<span class="todo" title="這一章撰寫中">{E(lab)}<small>撰寫中</small></span>'
        if k.startswith("tool:"):
            if k[5:] not in site.tools: raise RuntimeError(f"{s.slug}: 工具 {k} 不存在")
            return f'<a href="{s.root}tools/{k[5:]}/">{E(text or site.tools[k[5:]]["title"])}</a>'
        if k.startswith("p:"): return f'<a href="{s.root}{k[2:]}/">{E(text)}</a>'
        g = site.gloss_find(k)
        if not g: s.warn.append(k); site.missing_terms.setdefault(k, set()).add(s.slug); return E(text or k)
        if g["key"] not in s.terms: s.terms.append(g["key"])
        return f'<a class="term" href="{s.root}glossary/#{g["key"]}" data-term="{g["key"]}">{E(text or k)}</a>'
    # ---------- 區塊 ----------
    def blocks(s, L):
        out, i, n = [], 0, len(L)
        while i < n:
            x = L[i]; q = x.strip()
            if not q: i += 1; continue
            if q.startswith("\x01"): out.append(s.code(int(q.strip("\x01")))); i += 1; continue
            m = re.match(r"^(#{2,4}) (.+)$", x)
            if m:
                lv = len(m.group(1)); h = s.inline(m.group(2)); hid = f"s{len(s.heads)+1}"
                s.heads.append((lv, re.sub(r"<math.*?alttext=\"(.*?)\".*?</math>", r"\1", h, flags=re.S), hid))
                out.append(f'<h{lv} id="{hid}">{h}</h{lv}>'); i += 1; continue
            m = re.match(r"^(:{3,}) *(\w+)(?: +(.*))?$", x)
            if m:
                fence, kind, title = m.groups(); j = i + 1
                while j < n and L[j].strip() != fence: j += 1
                if j >= n: raise RuntimeError(f"{s.slug}: 區塊 {kind} {title} 沒有結束")
                out.append(s.box(kind, title, L[i + 1:j])); i = j + 1; continue
            if q.startswith("$$"):
                buf = q[2:]; j = i
                while not buf.rstrip().endswith("$$"):
                    j += 1
                    if j >= n: raise RuntimeError(f"{s.slug}: $$ 沒有結束：{x}")
                    buf += "\n" + L[j]
                try: h = tex(buf.rstrip()[:-2], True)
                except Exception as e: raise RuntimeError(f"{s.slug}: {e}")
                out.append(f'<div class="eq" tabindex="0" role="group" aria-label="公式">{h}</div>'); i = j + 1; continue
            m = re.match(r'^@fig (\w+) "([^"]+)"(?: "([^"]*)")?$', q)
            if m:
                s.nfig += 1; f = s.ns[m.group(1)]; out.append(f.html(f"fig{s.nfig}", f"圖 {s.nfig}　{m.group(2)}", s.inline(m.group(3) or ""))); i += 1; continue
            m = re.match(r"^@tool ([\w\-]+)$", q)
            if m:
                k = m.group(1)
                if k not in s.site.tools: raise RuntimeError(f"{s.slug}: 工具 {k} 不存在")
                s.tools.append(k); tl = s.site.tools[k]
                out.append(f'<section class="tool" data-tool="{k}" aria-label="互動工具：{E(tl["title"])}"><h4>互動工具：{E(tl["title"])}</h4><p class="tlead">{E(tl["lead"])}</p><noscript>這個工具需要啟用 JavaScript。</noscript><p class="tmore"><a href="{s.root}tools/{k}/">開啟完整頁面與說明</a></p></section>'); i += 1; continue
            m = re.match(r"^@ftool ([\w\-]+) (.+)$", q)
            if m:
                s.tools.append("f:" + m.group(1)); out.append(f'<section class="tool" data-ftool="{m.group(1)}" aria-label="互動工具：{E(m.group(2))}"><noscript>這個工具需要啟用 JavaScript。</noscript></section>'); i += 1; continue
            m = re.match(r"^@part (\w+)$", q)
            if m: out.append(s.site.parts[m.group(1)](s)); i += 1; continue
            if q == "@legend":
                out.append('<p class="taglegend">' + "".join(f'<span class="tag t-{k}">{a}</span>{b}　' for k, (a, b) in TAGS.items()) + "</p>"); i += 1; continue
            if q.startswith("@"): raise RuntimeError(f"{s.slug}: 不認得 {q}")
            if q.startswith("|"):
                j = i
                while j < n and L[j].strip().startswith("|"): j += 1
                out.append(s.table(L[i:j])); i = j; continue
            if re.match(r"^\s*([-*]|\d+\.) ", x):
                j = i
                while j < n and (re.match(r"^\s*([-*]|\d+\.) ", L[j]) or (L[j].startswith("  ") and L[j].strip())): j += 1
                out.append(s.lst(L[i:j])); i = j; continue
            if q.startswith("> "):
                j = i
                while j < n and L[j].strip().startswith(">"): j += 1
                out.append("<blockquote>" + s.blocks([l.strip()[1:].lstrip() for l in L[i:j]]) + "</blockquote>"); i = j; continue
            j = i; buf = []
            while j < n and L[j].strip() and not re.match(r"^(#{2,4} |:{3}|\$\$|@|\||\s*([-*]|\d+\.) |> |\x01)", L[j]): buf.append(L[j].strip()); j += 1
            if not buf: raise RuntimeError(f"{s.slug}: 無法解析 {x!r}")
            out.append("<p>" + s.inline("\n".join(buf)) + "</p>"); i = j
        return "\n".join(out)
    def table(s, rows):
        rs = [[c.strip() for c in re.split(r"(?<!\\)\|", r.strip().strip("|"))] for r in s.protect(rows)]
        al = []
        head = None
        if len(rs) > 1 and all(re.match(r"^:?-+:?$", c) for c in rs[1]):
            al = ["r" if c.endswith(":") and not c.startswith(":") else "c" if c.endswith(":") else "" for c in rs[1]]; head = rs[0]; rs = rs[2:]
        w = len(head or rs[0])
        for r in rs:
            if len(r) != w: raise RuntimeError(f"{s.slug}: 表格欄數不符 {r}")
        f = lambda c, i, t, x="": f'<{t}{x}{" class=%s" % al[i] if al and al[i] else ""}>{s.inline(s.unprot(c))}</{t}>'
        h = "<thead><tr>" + "".join(f(c, i, "th", ' scope="col"') for i, c in enumerate(head)) + "</tr></thead>" if head else ""
        return f'<div class="tw" tabindex="0" role="region" aria-label="表格"><table>{h}<tbody>' + "".join("<tr>" + "".join(f(c, i, "td") for i, c in enumerate(r)) + "</tr>" for r in rs) + "</tbody></table></div>"
    def protect(s, rows):  # 避免 $a|b$ 與 [[x|y]] 內的 | 被切開
        return [re.sub(r"\$[^$]+\$|\[\[[^\]]+\]\]", lambda m: m.group(0).replace("|", "\x03"), r) for r in rows]
    def unprot(s, c): return c.replace("\x03", "|")
    def lst(s, L):
        ind = len(L[0]) - len(L[0].lstrip()); od = bool(re.match(r"^\s*\d+\.", L[0])); items = []
        for l in L:
            k = len(l) - len(l.lstrip()); m = re.match(r"^\s*([-*]|\d+\.) (.*)$", l)
            if m and k <= ind: items.append([m.group(2)])
            else: items[-1].append(l)
        h = ""
        for it in items:
            sub = it[1:]; h += "<li>" + s.inline(it[0])
            if sub:
                d = min(len(q) - len(q.lstrip()) for q in sub); h += s.blocks([q[d:] for q in sub])
            h += "</li>"
        t = "ol" if od else "ul"; st = re.match(r"^\s*(\d+)\.", L[0])
        return f"<{t}{' start=%s' % st.group(1) if od and st.group(1) != '1' else ''}>{h}</{t}>"
    def code(s, k):
        info, code = s.codes[k]; parts = info.split(); lang = parts[0] if parts else ""; out = ""
        if "run" in parts:
            buf = io.StringIO(); ns = s.ns.setdefault("__code__", {"__name__": "__main__"})
            with contextlib.redirect_stdout(buf): exec(compile(code, s.slug + ":code", "exec"), ns)
            out = f'<div class="out"><span>執行結果</span><pre tabindex="0">{E(buf.getvalue().rstrip())}</pre></div>'
        return f'<div class="code"><button type="button" class="copy">複製</button><pre tabindex="0"><code>{E(code.rstrip())}</code></pre>{out}</div>'
    def box(s, kind, title, L):
        if kind == "formula":  # 標題：id | 名稱 | 適用條件
            fid, name, cond = [q.strip() for q in title.split("|")]
            body = s.blocks(L)
            if any(q.strip() == "where" for q in L): raise ValueError(f"{s.slug}：公式 {fid} 的符號說明要寫成表格，不支援 where")
            s.formulas.append(dict(id=fid, name=name, cond=cond, html=body, slug=s.slug))
            return f'<div class="box b-formula" id="f-{fid}"><p class="bt"><span>公式</span>{E(name)}</p>{body}<p class="cond"><b>適用條件</b>{s.inline(cond)}</p></div>'
        if kind == "reading":
            h = {}
            for l in L:
                if not l.strip(): continue
                p = [q.strip() for q in l.strip().lstrip("-").split("|", 2)]
                if len(p) != 3: raise RuntimeError(f"{s.slug}: reading 格式錯誤 {l}")
                b = s.site.refs.get(p[1])
                if not b: raise RuntimeError(f"{s.slug}: 書目 {p[1]} 不存在")
                s.site.reading.setdefault(p[1], []).append((s.slug, p[0]))
                if b.get("url"): s.urls.append(b["url"])
                t = f'<a class="ext" href="{E(b["url"], quote=True)}" rel="noopener" target="_blank">{E(b["title"])}</a>' if b.get("url") else E(b["title"])
                h.setdefault(p[0], []).append(f'<li><span class="rt">{t}</span><span class="ra">{E(b["by"])}</span><span class="rw">{s.inline(p[2])}</span></li>')
            return '<div class="reading">' + "".join(f"<section><h4>{E(k)}</h4><ul>{''.join(v)}</ul></section>" for k, v in h.items()) + "</div>"
        if kind == "links":
            h = ""
            for l in L:
                if not l.strip(): continue
                a, b, c = [q.strip() for q in l.strip().lstrip("-").split("|", 2)]
                h += f'<li><span class="rel">{E(a)}</span><div>{s.ref("ch:" + b, None)}<p>{s.inline(c)}</p></div></li>'
            return f'<ul class="chlinks">{h}</ul>'
        if kind == "myths":
            body = ""; cur = None
            for l in L + ["? "]:
                if l.startswith("? "):
                    if cur: body += f'<div class="mythq"><p class="mq">{s.inline(cur[0])}</p>{s.blocks(cur[1])}</div>'
                    cur = (l[2:], [])
                elif cur: cur[1].append(l)
            return f'<div class="myths">{body}</div>'
        if kind not in BLOCKS: raise RuntimeError(f"{s.slug}: 不認得的區塊 {kind}")
        lab = BLOCKS[kind]; body = s.blocks(L)
        head = f'<span>{lab}</span>{s.inline(title) if title else ""}'
        if kind == "derive": return f'<details class="box b-derive" open><summary class="bt">{head}</summary>{body}</details>'
        return f'<div class="box b-{kind}"><p class="bt">{head}</p>{body}</div>'
