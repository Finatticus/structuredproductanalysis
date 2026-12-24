# -*- coding: utf-8 -*-
"""建置時產生的 SVG 圖表：同時輸出寬版與窄版（手機），含圖例、資料表與滑鼠提示資料。"""
import math, json
from html import escape as E

def nice(lo, hi, n=5):
    if hi == lo: hi = lo + 1
    raw = (hi - lo) / n; m = 10 ** math.floor(math.log10(raw))
    st = next(s * m for s in (1, 2, 2.5, 5, 10) if s * m >= raw * 0.999)
    a = math.floor(lo / st + 1e-9) * st; b = math.ceil(hi / st - 1e-9) * st
    k = int(round((b - a) / st)); return [round(a + i * st, 10) for i in range(k + 1)]
def fnum(v, st=None):
    if st is None: s = f"{v:.4f}"
    else:
        d = 0
        while d < 6 and abs(round(st, d) - st) > 1e-9: d += 1
        s = f"{v:,.{d}f}"
    if st is None and "." in s: s = s.rstrip("0").rstrip(".")
    return s.replace("-", "−") if s not in ("-0",) else "0"
def tw(s, fs): return sum(fs if ord(c) > 0x2E80 else fs * .56 for c in str(s))

DASH = ["", "7 4", "2 4", "9 3 2 3", "", "7 4", "2 4", "9 3 2 3"]

class Fig:
    """kind: line / bar / stack / scatter；series: [(名稱, xs, ys)]。"""
    def __init__(s, kind, series, x="", y="", xlim=None, ylim=None, hlines=(), vlines=(), points=(), xticks=None, labels=True,
                 source="本站計算", colors=None, area=False, xfmt=None, yfmt=None, notes=(), illustrative=False, table=True, zero=None, xnames=None, fits=(), r=4):
        s.__dict__.update(locals()); del s.__dict__["s"]
        s.cats = None
        if kind in ("bar", "stack", "hbar"): s.cats = list(series[0][1])
    def svg(s, W, H, fs, uid, title):
        k = s.kind; ser = s.series
        ys = [v for _, _, yy in ser for v in yy if v is not None] + [h[0] for h in s.hlines]
        if k == "stack":
            pos = [sum(max(0, q[2][i]) for q in ser) for i in range(len(s.cats))]; neg = [sum(min(0, q[2][i]) for q in ser) for i in range(len(s.cats))]
            ys = pos + neg
        lo, hi = min(ys), max(ys)
        if k in ("bar", "stack") or s.zero: lo, hi = min(lo, 0), max(hi, 0)
        if s.ylim: lo, hi = s.ylim
        yt = nice(lo, hi, 5 if H > 260 else 4); 
        if s.ylim is None: lo, hi = yt[0], yt[-1]
        else: yt = [t for t in yt if lo - 1e-9 <= t <= hi + 1e-9]
        st = yt[1] - yt[0] if len(yt) > 1 else 1
        yl = [(s.yfmt.format(t).replace("-", "−") if s.yfmt else fnum(t, st)) for t in yt]
        L = max(tw(t, fs) for t in yl) + 14; T = fs * (3.1 if k == "bar" and s.labels else 1.9); B = fs * (4.6 if s.cats and any("|" in str(c) for c in s.cats) else 3.4); R = 14
        endlab = s.labels and k == "line" and len(ser) > 1 and W > 500
        if endlab: R = max(tw(n, fs) for n, _, _ in ser) + 16
        X0, X1, Y0, Y1 = L, W - R, H - B, T
        fy = lambda v: Y0 - (v - lo) / (hi - lo) * (Y0 - Y1)
        o = [f'<svg viewBox="0 0 {W} {H}" role="img" aria-labelledby="{uid}t" class="plot" data-box="{X0:.1f},{X1:.1f},{Y1:.1f},{Y0:.1f}"><title id="{uid}t">{E(title)}</title>']
        for t, l in zip(yt, yl):
            o.append(f'<line class="{"base" if t == 0 and lo < 0 else "grid"}" x1="{X0:.1f}" x2="{X1:.1f}" y1="{fy(t):.1f}" y2="{fy(t):.1f}"/><text class="tick" x="{X0-7:.1f}" y="{fy(t)+fs*.35:.1f}" text-anchor="end" font-size="{fs}">{l}</text>')
        o.append(f'<text class="axis" x="4" y="{fs*1.05:.1f}" font-size="{fs}">{E(s.y)}</text>')
        o.append(f'<text class="axis" x="{(X0+X1)/2:.1f}" y="{H-fs*.55:.1f}" text-anchor="middle" font-size="{fs}">{E(s.x)}</text>')
        o.append(f'<line class="base" x1="{X0:.1f}" x2="{X1:.1f}" y1="{Y0:.1f}" y2="{Y0:.1f}"/>')
        col = lambda i: (s.colors[i] if s.colors else i % 8 + 1)
        if k in ("line", "scatter"):
            xs = [v for _, xx, _ in ser for v in xx]; a, b = s.xlim or (min(xs), max(xs))
            if s.xticks: xt = [(v, str(t)) for v, t in (q if isinstance(q, (tuple, list)) else (q, fnum(q)) for q in s.xticks)]
            else:
                tt = [t for t in nice(a, b, 6 if W > 500 else 4) if a - 1e-9 <= t <= b + 1e-9]; q = tt[1] - tt[0] if len(tt) > 1 else 1
                xt = [(t, s.xfmt.format(t) if s.xfmt else fnum(t, q)) for t in tt]
            fx = lambda v: X0 + (v - a) / (b - a) * (X1 - X0); last = -99
            for v, l in xt:
                w = tw(l, fs); px = fx(v)
                if px - w / 2 < last + 6: continue
                last = px + w / 2
                an = "end" if px + w / 2 > W else "middle"
                o.append(f'<line class="base" x1="{px:.1f}" x2="{px:.1f}" y1="{Y0:.1f}" y2="{Y0+4:.1f}"/><text class="tick" x="{px:.1f}" y="{Y0+fs*1.35:.1f}" text-anchor="{an}" font-size="{fs}">{E(l)}</text>')
            for v, l in s.vlines:
                px = fx(v); an = "start" if px < (X0 + X1) / 2 else "end"; dx = 5 if an == "start" else -5
                o.append(f'<line class="ref" x1="{px:.1f}" x2="{px:.1f}" y1="{Y1:.1f}" y2="{Y0:.1f}"/><text class="lab" x="{px+dx:.1f}" y="{Y1+fs*.9:.1f}" text-anchor="{an}" font-size="{fs}">{E(l)}</text>')
        for v, l in s.hlines:
            o.append(f'<line class="ref" x1="{X0:.1f}" x2="{X1:.1f}" y1="{fy(v):.1f}" y2="{fy(v):.1f}"/><text class="lab" x="{X1-4:.1f}" y="{fy(v)-5:.1f}" text-anchor="end" font-size="{fs}">{E(l)}</text>')
        if k == "line":
            ends = []
            for i, (n, xx, yy) in enumerate(ser):
                pts = [(fx(p), fy(q)) if q is not None else None for p, q in zip(xx, yy)]; d = ""; pen = False
                for p in pts:
                    if p is None: pen = False; continue
                    d += f'{"L" if pen else "M"}{p[0]:.1f},{p[1]:.1f}'; pen = True
                pp = [p for p in pts if p]
                if s.area and i == 0: o.append(f'<path class="area c{col(i)}" d="{d}L{pp[-1][0]:.1f},{fy(max(lo,0)):.1f}L{pp[0][0]:.1f},{fy(max(lo,0)):.1f}Z"/>')
                o.append(f'<path class="ln c{col(i)}" d="{d}"' + (f' stroke-dasharray="{DASH[i%8]}"' if DASH[i % 8] else "") + "/>")
                ends.append([pp[-1][1], n, i])
            if endlab:
                ends.sort(); y = -99
                for e in ends: e.append(max(e[0], y + fs * 1.2)); y = e[3]
                over = y - (Y0 + 2)
                if over > 0:
                    lim = Y0 + 2
                    for e in reversed(ends): e[3] = min(e[3], lim); lim = e[3] - fs * 1.2
                for y0, n, i, y1 in ends: o.append(f'<text class="lab" x="{X1+8:.1f}" y="{y1+fs*.35:.1f}" font-size="{fs}">{E(n)}</text>')
        elif k == "scatter":
            for i, (n, xx, yy) in enumerate(ser):
                for p, q in zip(xx, yy): o.append(f'<circle class="dot c{col(i)}" cx="{fx(p):.1f}" cy="{fy(q):.1f}" r="{s.r}"' + (' opacity=".55"' if s.r < 4 else "") + "/>")
            for j, (n, p0, q0, p1, q1) in enumerate(s.fits):
                o.append(f'<line class="ln c{len(ser)+j+1}" x1="{fx(p0):.1f}" y1="{fy(q0):.1f}" x2="{fx(p1):.1f}" y2="{fy(q1):.1f}"' + (f' stroke-dasharray="{DASH[j%8]}"' if DASH[j % 8] else "") + "/>")
        else:
            n = len(s.cats); band = (X1 - X0) / n; g = 1 if k == "stack" else len(ser); bw = min(24 if W > 500 else 18, (band * .78 - 2 * (g - 1)) / g)
            for c, cat in enumerate(s.cats):
                cx = X0 + band * (c + .5); lines = str(cat).split("|")
                f2 = fs if max(tw(l, fs) for l in lines) < band - 2 else max(8.5, fs * (band - 2) / max(tw(l, fs) for l in lines))
                for j, l in enumerate(lines): o.append(f'<text class="tick" x="{cx:.1f}" y="{Y0+fs*(1.25+j*1.05):.1f}" text-anchor="middle" font-size="{f2:.1f}">{E(l)}</text>')
                up = dn = 0.0
                for i, (nm, _, yy) in enumerate(ser):
                    v = yy[c]
                    if v is None: continue
                    if k == "stack":
                        a = up if v >= 0 else dn; b = a + v
                        if v >= 0: up = b
                        else: dn = b
                        x = cx - bw / 2
                    else: a, b = 0, v; x = cx - (g * bw + 2 * (g - 1)) / 2 + i * (bw + 2)
                    y1, y2 = sorted((fy(a), fy(b))); h = max(y2 - y1 - (1.5 if k == "stack" else 0), .6)
                    cc = col(i) if len(ser) > 1 or not s.colors else s.colors[c % len(s.colors)]
                    o.append(f'<rect class="bar c{cc}" x="{x:.1f}" y="{y1:.1f}" width="{bw:.1f}" height="{h:.1f}" rx="2"><title>{E(str(cat).replace("|",""))}{"・"+E(nm) if nm else ""}：{fnum(round(v,4))}</title></rect>')
                    if k == "bar" and s.labels and (g == 1 or bw > fs * 1.6):
                        o.append(f'<text class="lab" x="{x+bw/2:.1f}" y="{(y1-4 if v>=0 else y2+fs):.1f}" text-anchor="middle" font-size="{fs*.93:.1f}">{(s.yfmt.format(v) if s.yfmt else fnum(round(v,2))).replace("-","−")}</text>')
        for q in s.points:
            px, py, l = q[:3]; an = q[3] if len(q) > 3 else "start"; dy = q[4] if len(q) > 4 else -8
            x, y = fx(px), fy(py); dx = {"start": 8, "end": -8, "middle": 0}[an]
            o.append(f'<circle class="dot c{q[5] if len(q)>5 else 1}" cx="{x:.1f}" cy="{y:.1f}" r="4.5"/><text class="lab" x="{x+dx:.1f}" y="{y+dy:.1f}" text-anchor="{an}" font-size="{fs}">{E(l)}</text>')
        o.append('<g class="hover"></g></svg>'); return "".join(o)
    def html(s, uid, title, desc=""):
        ser = s.series; leg = ""
        if len(ser) > 1 or s.fits:
            leg = '<div class="legend">' + "".join(f'<span><svg width="26" height="10" aria-hidden="true">' + (f'<rect class="bar c{(s.colors[i] if s.colors else i%8+1)}" x="7" width="12" height="10" rx="2"/>' if s.kind in ("bar","stack") else f'<circle class="dot c{i%8+1}" cx="13" cy="5" r="4"/>' if s.kind=="scatter" else f'<line class="ln c{(s.colors[i] if s.colors else i%8+1)}" x1="1" x2="25" y1="5" y2="5" stroke-dasharray="{DASH[i%8]}"/>') + f'</svg>{E(n)}</span>' for i, (n, _, _) in enumerate(ser)) + "".join(f'<span><svg width="26" height="10" aria-hidden="true"><line class="ln c{len(ser)+j+1}" x1="1" x2="25" y1="5" y2="5" stroke-dasharray="{DASH[j%8]}"/></svg>{E(q[0])}</span>' for j, q in enumerate(s.fits)) + "</div>"
        data = ""
        if s.kind == "line":
            xs = [v for _, xx, _ in ser for v in xx]; a, b = s.xlim or (min(xs), max(xs))
            data = " data-plot='" + E(json.dumps(dict(a=a, b=b, x=s.x, s=[[n, [round(v, 5) for v in xx], [None if v is None else round(v, 5) for v in yy]] for n, xx, yy in ser]), ensure_ascii=False, separators=(",", ":")), quote=True).replace("'", "&#39;") + "'"
        tab = ""
        if s.table and s.kind != "scatter":
            same = all(list(q[1]) == list(ser[0][1]) for q in ser); 
            if same:
                xx = list(ser[0][1]); n = len(xx); idx = range(n) if n <= 14 else sorted({round(i * (n - 1) / 11) for i in range(12)})
                tab = '<details class="figdata"><summary>看資料表</summary><div class="tw"><table><thead><tr><th>' + E(s.x or "項目") + "</th>" + "".join(f"<th>{E(n or s.y)}</th>" for n, _, _ in ser) + "</tr></thead><tbody>" + "".join("<tr><td>" + (E(str(s.xnames[i])) if s.xnames else E(str(xx[i]).replace("|", "")) if isinstance(xx[i], str) else fnum(round(xx[i], 3))) + "</td>" + "".join(f'<td class="r">{"—" if q[2][i] is None else fnum(round(q[2][i], 4))}</td>' for q in ser) + "</tr>" for i in idx) + "</tbody></table></div></details>"
        src = ("示意資料。" if s.illustrative else "") + "來源：" + s.source
        return (f'<figure class="fig" id="{uid}"{data}><figcaption><b>{E(title)}</b>{("<span>"+desc+"</span>") if desc else ""}</figcaption>{leg}'
                f'<div class="wide">{s.svg(700, 360, 13, uid+"w", title)}</div><div class="narrow">{s.svg(360, 280, 12, uid+"n", title)}</div>'
                f'<div class="figfoot"><span class="src">{E(src)}</span>{tab}</div></figure>')

def line(series, **k): return Fig("line", series, **k)
def bars(cats, series, **k):
    if not isinstance(series, dict): series = {"": series}
    return Fig("bar", [(n, cats, v) for n, v in series.items()], **k)
def stack(cats, series, **k): return Fig("stack", [(n, cats, v) for n, v in series.items()], **k)
def scatter(series, **k): return Fig("scatter", series, **k)

class HBars:
    """橫條圖：items [(名稱, 數值)]；適合名稱較長的類別。數值可正可負。"""
    def __init__(s, items, x="", source="", fmt="{:,.0f}", illustrative=False): s.it, s.x, s.source, s.fmt, s.illustrative = items, x, source, fmt, illustrative
    def _f(s, v): return s.fmt.format(v).replace("-", "−")
    def svg(s, W, fs, uid, title):
        rh = fs * 2.15; H = rh * len(s.it) + fs * 2.4; L = max(tw(n, fs) for n, _ in s.it) + 12; vw = max(tw(s._f(v), fs) for _, v in s.it) + 8
        lo = min(0, min(v for _, v in s.it)); hi = max(0, max(v for _, v in s.it)); X0 = L + (vw if lo < 0 else 0); X1 = W - vw - 4; k = (X1 - X0) / ((hi - lo) or 1); z = X0 - lo * k
        o = [f'<svg viewBox="0 0 {W} {H:.0f}" role="img" aria-labelledby="{uid}t" class="plot"><title id="{uid}t">{E(title)}</title>']
        for i, (n, v) in enumerate(s.it):
            y = 4 + i * rh; h = fs * 1.35; w = max(abs(v) * k, .8); x = z if v >= 0 else z - w; ty = y + h * .5 + fs * .35
            o.append(f'<text class="tick" x="{L-6:.1f}" y="{ty:.1f}" text-anchor="end" font-size="{fs}">{E(n)}</text><rect class="bar c{1 if v >= 0 else 2}" x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="2"><title>{E(n)}：{s._f(v)}</title></rect>'
                     f'<text class="lab" x="{(x+w+5 if v >= 0 else x-5):.1f}" y="{ty:.1f}" text-anchor="{"start" if v >= 0 else "end"}" font-size="{fs}">{s._f(v)}</text>')
        yb = 4 + len(s.it) * rh - fs * .4
        o.append(f'<line class="base" x1="{z:.1f}" x2="{z:.1f}" y1="0" y2="{yb:.1f}"/><text class="axis" x="{W-4}" y="{H-fs*.5:.1f}" text-anchor="end" font-size="{fs}">{E(s.x)}</text></svg>'); return "".join(o)
    def html(s, uid, title, desc=""):
        src = ("示意資料。" if s.illustrative else "") + "來源：" + s.source
        return (f'<figure class="fig" id="{uid}"><figcaption><b>{E(title)}</b>{("<span>"+desc+"</span>") if desc else ""}</figcaption>'
                f'<div class="wide">{s.svg(700, 13, uid+"w", title)}</div><div class="narrow">{s.svg(360, 12, uid+"n", title)}</div><div class="figfoot"><span class="src">{E(src)}</span></div></figure>')
hbars = HBars

class Cash:
    """現金流時間軸：flows [(標籤, 金額, 註)]；正數向上（收）、負數向下（付）"""
    def __init__(s, flows, x="時間", unit="", source="本站繪製"): s.f, s.x, s.unit, s.source = flows, x, unit, source
    def svg(s, W, H, fs, uid, title):
        n = len(s.f); m = max(abs(a) for _, a, _ in s.f); L = 26; step = (W - 2 * L) / max(n - 1, 1)
        hp = any(a > 0 for _, a, _ in s.f); hn = any(a < 0 for _, a, _ in s.f)
        mid = H * (.5 if hp and hn else .74 if hp else .2); amp = min(mid - fs * 2.4 if hp else 1e9, H - mid - fs * 3.6 if hn else 1e9)
        o = [f'<svg viewBox="0 0 {W} {H}" role="img" aria-labelledby="{uid}t" class="plot"><title id="{uid}t">{E(title)}</title><line class="base" x1="{L-14}" x2="{W-8}" y1="{mid}" y2="{mid}"/>']
        for i, (l, a, note) in enumerate(s.f):
            x = L + i * step; h = max(amp * (abs(a) / m) ** .6, 12) if a else 0; up = a > 0
            if a:
                y = mid - h if up else mid + h; q = 1 if up else -1
                o.append(f'<line class="ln c{1 if up else 2}" x1="{x:.1f}" x2="{x:.1f}" y1="{mid}" y2="{y+5*q:.1f}"/><path class="fill c{1 if up else 2}" d="M{x-5:.1f},{y+8*q:.1f}L{x+5:.1f},{y+8*q:.1f}L{x:.1f},{y:.1f}Z"/>')
                an = "start" if i == 0 and tw(note or a, fs) > 2 * L else "end" if i == n - 1 and tw(note or a, fs) > 2 * L else "middle"; xx = 4 if an == "start" else W - 4 if an == "end" else x
                o.append(f'<text class="lab" x="{xx:.1f}" y="{(y-6 if up else y+fs+4):.1f}" text-anchor="{an}" font-size="{fs}">{E(note or f"{a:+g}")}</text>')
            ty = mid + fs * 1.5 if up or not a else mid - fs * .7
            o.append(f'<line class="base" x1="{x:.1f}" x2="{x:.1f}" y1="{mid-3}" y2="{mid+3}"/><text class="tick" x="{x:.1f}" y="{ty:.1f}" text-anchor="middle" font-size="{fs}">{E(l)}</text>')
        o.append(f'<text class="axis" x="{W-6}" y="{H-4}" text-anchor="end" font-size="{fs}">{E(s.x)}{"（"+E(s.unit)+"）" if s.unit else ""}</text></svg>'); return "".join(o)
    def html(s, uid, title, desc=""):
        return (f'<figure class="fig" id="{uid}"><figcaption><b>{E(title)}</b>{("<span>"+desc+"</span>") if desc else ""}</figcaption><div class="legend"><span><i class="k c1">↑</i>收到</span><span><i class="k c2">↓</i>付出</span></div>'
                f'<div class="wide">{s.svg(700,250,13,uid+"w",title)}</div><div class="narrow">{s.svg(360,240,11,uid+"n",title)}</div><div class="figfoot"><span class="src">來源：{E(s.source)}</span></div></figure>')
cash = Cash

class Flow:
    """流程圖（HTML，自動換行）：steps [(標題, 說明)]；arrows=False 時為並列卡片"""
    def __init__(s, steps, arrows=True, cols=None, source=""): s.st, s.ar, s.cols, s.source = steps, arrows, cols, source
    def html(s, uid, title, desc=""):
        li = "".join(f"<li><b>{E(a)}</b><span>{E(b)}</span></li>" for a, b in s.st)
        src = f'<div class="figfoot"><span class="src">來源：{E(s.source)}</span></div>' if s.source else ""
        return f'<figure class="fig flowfig" id="{uid}"><figcaption><b>{E(title)}</b>{("<span>"+desc+"</span>") if desc else ""}</figcaption><ol class="flow{" arr" if s.ar else ""}">{li}</ol>{src}</figure>'
flow = Flow
