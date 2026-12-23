# -*- coding: utf-8 -*-
"""小型 LaTeX -> MathML 轉換器（瀏覽器原生支援，不需任何外部函式庫）。不認得的指令會直接報錯。"""
import re
from html import escape as E

GREEK = dict(alpha="α",beta="β",gamma="γ",delta="δ",epsilon="ε",varepsilon="ε",zeta="ζ",eta="η",theta="θ",kappa="κ",
 **{"lambda":"λ"},mu="μ",nu="ν",xi="ξ",pi="π",rho="ρ",sigma="σ",tau="τ",phi="φ",varphi="φ",chi="χ",psi="ψ",omega="ω",ell="ℓ",partial="∂",infty="∞")
UP = dict(Gamma="Γ",Delta="Δ",Theta="Θ",Lambda="Λ",Sigma="Σ",Phi="Φ",Psi="Ψ",Omega="Ω",Pi="Π",nabla="∇")
OPS = {"times":"×","cdot":"⋅","div":"÷","pm":"±","mp":"∓","le":"≤","leq":"≤","ge":"≥","geq":"≥","ne":"≠","neq":"≠","approx":"≈",
 "equiv":"≡","sim":"∼","propto":"∝","to":"→","rightarrow":"→","Rightarrow":"⇒","Leftrightarrow":"⇔","Longrightarrow":"⟹","leftarrow":"←",
 "in":"∈","notin":"∉","subset":"⊂","cup":"∪","cap":"∩","ll":"≪","gg":"≫","mid":"∣","cdots":"⋯","ldots":"…","dots":"…","vdots":"⋮","ddots":"⋱",
 "forall":"∀","exists":"∃","quad":None,"qquad":None,"perp":"⊥","circ":"∘","ast":"∗","mapsto":"↦","implies":"⟹","iff":"⟺","uparrow":"↑","downarrow":"↓"}
BIG = {"sum":"∑","prod":"∏","int":"∫","max":"max","min":"min","lim":"lim","sup":"sup","inf":"inf","arg":"arg"}
FN = {"ln","log","exp","sin","cos","tan","sinh","cosh","tanh","det","Pr"}
SPACE = {",":"0.17em",":":"0.22em",";":"0.28em","!":"-0.17em"," ":"0.33em","quad":"1em","qquad":"2em"}
ACC = {"hat":"^","bar":"¯","tilde":"~","dot":"˙","vec":"→","overline":"¯","widehat":"^"}
BB = {"E":"𝔼","P":"ℙ","Q":"ℚ","R":"ℝ","N":"ℕ","1":"𝟙"}
CAL = {"N":"𝒩","F":"ℱ","L":"ℒ","O":"𝒪"}
TOK = re.compile(r"\\[a-zA-Z]+|\\.|\d+(?:[.,]\d+)*|\s+|.", re.S)

class P:
    def __init__(s, src, display):
        s.t = [x for x in TOK.findall(src) if not x.isspace()]; s.raw = src; s.i = 0; s.d = display
        s.src_t = TOK.findall(src)
    def peek(s): return s.t[s.i] if s.i < len(s.t) else None
    def next(s): x = s.peek(); s.i += 1; return x
    def err(s, m): raise ValueError(f"公式錯誤：{m} 於 `{s.raw}`")
    def expr(s, stop=()):
        out = []
        while s.peek() is not None and s.peek() not in stop: out.append(s.scripted())
        return "".join(out)
    def group(s):
        x = s.next()
        if x is None: s.err("缺少參數")
        if x == "{":
            r = s.expr(("}",))
            if s.next() != "}": s.err("括號未閉合")
            return f"<mrow>{r}</mrow>"
        s.i -= 1; return s.atom()[0]
    def rawgroup(s):
        """取回 {…} 原文（保留空白），用於 \\text"""
        # 由 token 位置重建：以計數方式在含空白的 token 列中找對應位置
        k = -1; j = 0
        for j, x in enumerate(s.src_t):
            if not x.isspace(): k += 1
            if k == s.i: break
        if s.src_t[j] != "{": s.err("需要 {")
        dep = 0; buf = []
        for x in s.src_t[j:]:
            if not x.isspace(): s.i += 1
            if x == "{":
                dep += 1
                if dep == 1: continue
            if x == "}":
                dep -= 1
                if dep == 0: break
            buf.append(x[1:] if x in ("\\%", "\\$", "\\&", "\\_") else x)
        return "".join(buf)
    def scripted(s):
        base, kind = s.atom(); sub = sup = None; prime = ""
        while s.peek() in ("_", "^", "'"):
            x = s.next()
            if x == "'": prime += "′"; continue
            if x == "_": sub = s.group()
            else: sup = s.group()
        if prime: sup = f"<mrow><mo>{prime}</mo>{sup or ''}</mrow>"
        if sub is None and sup is None: return base + (s.fnspace() if kind == "fn" else "")
        lim = kind in ("brace",) or (kind == "big" and s.d and base.find("∫") < 0) or (kind == "limfn")
        a, b, c = ("munder", "mover", "munderover") if lim else ("msub", "msup", "msubsup")
        if sub is not None and sup is not None: r = f"<{c}>{base}{sub}{sup}</{c}>"
        elif sub is not None: r = f"<{a}>{base}{sub}</{a}>"
        else: r = f"<{b}>{base}{sup}</{b}>"
        return r + (s.fnspace() if kind in ("fn", "limfn") else "")
    def fnspace(s):
        return "" if s.peek() in ("(", "[", "\\left", "{", ")", None, "}", ",") else '<mspace width="0.17em"/>'
    def atom(s):
        x = s.next()
        if x is None: s.err("意外結尾")
        if x == "{":
            r = s.expr(("}",))
            if s.next() != "}": s.err("括號未閉合")
            return f"<mrow>{r}</mrow>", ""
        if x in "}": s.err("多餘的 }")
        if re.match(r"\d", x): return f"<mn>{x}</mn>", ""
        if not x.startswith("\\"):
            if x.isalpha():
                if ord(x) > 0x2E80: return f"<mtext>{x}</mtext>", ""
                return f"<mi>{x}</mi>", ""
            if x == "%": return "<mi>%</mi>", ""
            if x == "-": return "<mo>−</mo>", ""
            if x == "*": return "<mo>∗</mo>", ""
            if x in "([": return f'<mo stretchy="false">{x}</mo>', ""
            if x in ")]": return f'<mo stretchy="false">{x}</mo>', ""
            if x == "|": return '<mo stretchy="false" lspace="0.1em" rspace="0.1em">|</mo>', ""
            if x == ",": return '<mo separator="true">,</mo>', ""
            if x == "&": s.err("& 只能用在 aligned/cases/matrix")
            return f"<mo>{E(x)}</mo>", ""
        c = x[1:]
        if c in SPACE: return f'<mspace width="{SPACE[c]}"/>', ""
        if c in GREEK: return f"<mi>{GREEK[c]}</mi>", ""
        if c in UP: return f'<mi mathvariant="normal">{UP[c]}</mi>', ""
        if c in BIG:
            g = BIG[c]
            if len(g) == 1: return f'<mo largeop="{"true" if s.d else "false"}" movablelimits="false">{g}</mo>', "big"
            return f"<mi>{g}</mi>", "limfn" if s.d else "fn"
        if c in FN: return f"<mi>{c}</mi>", "fn"
        if c in OPS: return f"<mo>{OPS[c]}</mo>", ""
        if c in "%$#&_": return f"<mi>{E(c)}</mi>", ""
        if c == "{": return '<mo stretchy="false">{</mo>', ""
        if c == "}": return '<mo stretchy="false">}</mo>', ""
        if c == "|": return "<mo>‖</mo>", ""
        if c in ("frac", "dfrac", "tfrac"):
            a = s.group(); b = s.group(); r = f"<mfrac>{a}{b}</mfrac>"
            return (f'<mstyle displaystyle="{"true" if c=="dfrac" else "false"}">{r}</mstyle>' if c != "frac" else r), ""
        if c == "binom":
            a = s.group(); b = s.group(); return f'<mrow><mo>(</mo><mfrac linethickness="0">{a}{b}</mfrac><mo>)</mo></mrow>', ""
        if c == "sqrt":
            if s.peek() == "[":
                s.next(); n = s.expr(("]",)); s.next(); return f"<mroot>{s.group()}<mrow>{n}</mrow></mroot>", ""
            return f"<msqrt>{s.group()}</msqrt>", ""
        if c in ("text", "mathrm", "operatorname", "textbf", "mathbf"):
            v = s.rawgroup(); b = ' style="font-weight:700"' if c.endswith("bf") else ""
            if c == "operatorname": return f"<mi>{E(v)}</mi>", "fn"
            return f"<mtext{b}>{E(v)}</mtext>", ""
        if c == "mathbb": v = s.rawgroup(); return f"<mi>{BB[v]}</mi>", ""
        if c == "mathcal": v = s.rawgroup(); return f"<mi>{CAL[v]}</mi>", ""
        if c in ACC:
            st = ' stretchy="true"' if c in ("overline", "widehat") else ' stretchy="false"'
            return f'<mover accent="true">{s.group()}<mo{st}>{ACC[c]}</mo></mover>', ""
        if c == "underbrace": return f"<munder>{s.group()}<mo stretchy=\"true\">⏟</mo></munder>", "brace"
        if c == "overbrace": return f"<mover>{s.group()}<mo stretchy=\"true\">⏞</mo></mover>", "brace"
        if c == "left":
            a = s.delim(); r = s.expr(("\\right",))
            if s.next() != "\\right": s.err("\\left 沒有 \\right")
            b = s.delim()
            o = lambda q: f'<mo stretchy="true">{q}</mo>' if q else ""
            return f"<mrow>{o(a)}{r}{o(b)}</mrow>", ""
        if c in ("big", "Big", "bigl", "bigr", "Bigl", "Bigr", "bigg"):
            z = "1.6em" if c[0] == "B" or c == "bigg" else "1.25em"
            return f'<mo stretchy="true" minsize="{z}" maxsize="{z}">{s.delim()}</mo>', ""
        if c == "begin": return s.env(), ""
        if c == "boxed": return f'<mrow class="boxed">{s.group()}</mrow>', ""
        s.err(f"不支援的指令 \\{c}")
    def delim(s):
        x = s.next()
        return {".": "", "\\{": "{", "\\}": "}", "\\|": "‖", "|": "|", "\\langle": "⟨", "\\rangle": "⟩"}.get(x, x)
    def env(s):
        name = s.rawgroup()
        if name not in ("aligned", "cases", "pmatrix", "bmatrix"): s.err("不支援的環境 " + name)
        rows, row = [], []
        while True:
            row.append(s.expr(("&", "\\\\", "\\end"))); x = s.next()
            if x is None: s.err("環境未結束")
            if x == "&": continue
            rows.append(row); row = []
            if x == "\\end": s.rawgroup(); break
        if rows and rows[-1] == [""]: rows.pop()
        ds = ' displaystyle="true"' if name == "aligned" else ""
        body = "".join("<mtr>" + "".join(f"<mtd>{c}</mtd>" for c in r) + "</mtr>" for r in rows)
        t = f'<mtable class="{name}"{ds}>{body}</mtable>'
        o, c = {"cases": ("{", ""), "pmatrix": ("(", ")"), "bmatrix": ("[", "]")}.get(name, ("", ""))
        f = lambda q: f'<mo stretchy="true">{q}</mo>' if q else ""
        return f"<mrow>{f(o)}{t}{f(c)}</mrow>"

def tex(src, display=False):
    p = P(src.strip(), display); r = p.expr()
    if p.peek() is not None: p.err("無法解析 " + p.peek())
    a = E(re.sub(r"\s+", " ", src.strip()), quote=True)
    return f'<math{" display=\"block\"" if display else ""} alttext="{a}"><mrow>{r}</mrow></math>'
if __name__ == "__main__":
    print(tex(r"P=\sum_{t=1}^{n}\frac{C}{(1+y/m)^{t}}+\underbrace{\frac{F}{(1+y)^n}}_{\text{本金 現值}}", True))
