# -*- coding: utf-8 -*-
"""基本定價：現值、債券價格、殖利率求解。"""
import math
from math import exp, log, sqrt

def solve(f, lo, hi, tol=1e-12, it=300):
    """二分法求根；f(lo) 與 f(hi) 必須異號。"""
    a, b = f(lo), f(hi)
    if a == 0: return lo
    if b == 0: return hi
    if a * b > 0: raise ValueError("solve: 區間內沒有變號")
    for _ in range(it):
        m = (lo + hi) / 2; v = f(m)
        if v == 0 or (hi - lo) / 2 < tol: return m
        if a * v < 0: hi = m
        else: lo, a = m, v
    return (lo + hi) / 2

def pv(amount, r, t, freq=1):
    return amount / (1 + r / freq) ** (freq * t)

def fv(amount, r, t, freq=1):
    return amount * (1 + r / freq) ** (freq * t)

def ear(r, freq):
    """名目年利率 -> 有效年利率"""
    return (1 + r / freq) ** freq - 1

def nominal(ea, freq):
    return freq * ((1 + ea) ** (1 / freq) - 1)

def to_cont(r, freq):
    return freq * log(1 + r / freq)

def from_cont(rc, freq):
    return freq * (exp(rc / freq) - 1)

def convert(r, f1, f2):
    return nominal(ear(r, f1), f2)

def flows(c, T, freq=2, face=100.0, w=1.0):
    """現金流 [(年, 金額)]。T 為剩餘「完整票息期數/freq」；w 為距下次付息的期數比例（1 = 剛付完息）。"""
    n = int(round(T * freq))
    out = [((k - 1 + w) / freq, face * c / freq) for k in range(1, n + 1)]
    t, a = out[-1]; out[-1] = (t, a + face)
    return out

def pv_flows(fl, y, freq=2):
    return sum(a / (1 + y / freq) ** (freq * t) for t, a in fl)

def price(c, y, T, freq=2, face=100.0, w=1.0):
    """全價（w=1 時等於淨價）。"""
    return pv_flows(flows(c, T, freq, face, w), y, freq)

def clean(c, y, T, freq=2, face=100.0, w=1.0):
    return price(c, y, T, freq, face, w) - face * c / freq * (1 - w)

def price_closed(c, y, T, freq=2, face=100.0):
    n = T * freq; i = y / freq; k = face * c / freq
    if abs(i) < 1e-14: return k * n + face
    return k * (1 - (1 + i) ** -n) / i + face * (1 + i) ** -n

def ytm(p, c, T, freq=2, face=100.0, w=1.0):
    """由全價求到期殖利率"""
    return solve(lambda y: price(c, y, T, freq, face, w) - p, -0.5 * min(freq, 1.9), 5.0)

def irr(fl, p, freq=1):
    return solve(lambda y: pv_flows(fl, y, freq) - p, -0.9, 10.0)

def current_yield(c, p, face=100.0):
    return c * face / p

def annuity(r, n):
    return n if abs(r) < 1e-14 else (1 - (1 + r) ** -n) / r

def ytc(p, c, tcall, callpx, freq=2, face=100.0):
    n = int(round(tcall * freq)); k = face * c / freq
    fl = [(j / freq, k) for j in range(1, n + 1)]; fl[-1] = (n / freq, k + callpx)
    return solve(lambda y: pv_flows(fl, y, freq) - p, -0.9, 5.0)

def ytw(p, c, T, calls, freq=2, face=100.0):
    """calls: [(年, 贖回價)]；回傳 (最低殖利率, 說明)"""
    c_ = [(ytm(p, c, T, freq, face), "到期")] + [(ytc(p, c, t, x, freq, face), f"第{t:g}年贖回") for t, x in calls]
    return min(c_)

def hpr(c, y0, T, h, y1, reinv=None, freq=2, face=100.0):
    """持有期總報酬。回傳 dict：起始價、期末價、票息、再投資利息、總報酬、年化"""
    reinv = y0 if reinv is None else reinv
    p0 = price(c, y0, T, freq, face); p1 = price(c, y1, T - h, freq, face) if T - h > 1e-9 else face
    n = int(round(h * freq)); k = face * c / freq
    fvc = sum(k * (1 + reinv / freq) ** (n - j) for j in range(1, n + 1))
    tot = (p1 + fvc) / p0 - 1
    return dict(p0=p0, p1=p1, coupon=k * n, reinv=fvc - k * n, total=tot, ann=freq * ((1 + tot) ** (1 / n) - 1))

def to32(p, half=True):
    """小數價格 -> 美債 32 分報價字串，如 99-16+"""
    n = math.floor(p + 1e-9); t = (p - n) * 32
    a = math.floor(t + 1e-9); r = t - a
    e = round(r * 8)
    if e == 8: a, e = a + 1, 0
    if a == 32: n, a = n + 1, 0
    return f"{n}-{a:02d}" + ("" if e == 0 else "+" if e == 4 else str(e))

def from32(s):
    a, b = s.split("-"); x = int(b[:2]) / 32
    if len(b) > 2: x += (4 if b[2] == "+" else int(b[2])) / 256
    return int(a) + x

def norm_cdf(x): return 0.5 * math.erfc(-x / sqrt(2))
def norm_pdf(x): return exp(-x * x / 2) / sqrt(2 * math.pi)
def norm_inv(p): return solve(lambda x: norm_cdf(x) - p, -12, 12)

def mean(x): return sum(x) / len(x)
def var(x, ddof=1):
    m = mean(x); return sum((v - m) ** 2 for v in x) / (len(x) - ddof)
def stdev(x, ddof=1): return sqrt(var(x, ddof))
def cov(x, y, ddof=1):
    a, b = mean(x), mean(y); return sum((u - a) * (v - b) for u, v in zip(x, y)) / (len(x) - ddof)
def corr(x, y): return cov(x, y) / stdev(x) / stdev(y)
def ols(x, y):
    """單變數迴歸 y = a + b x；回傳 dict(a,b,r2,se_b,t_b,se,resid)"""
    n = len(x); b = cov(x, y) / var(x); a = mean(y) - b * mean(x)
    e = [v - a - b * u for u, v in zip(x, y)]
    s2 = sum(v * v for v in e) / (n - 2); sxx = var(x) * (n - 1); syy = var(y) * (n - 1)
    se = sqrt(s2 / sxx)
    return dict(a=a, b=b, r2=1 - s2 * (n - 2) / syy, se_b=se, t_b=b / se if se else float("inf"), se=sqrt(s2), resid=e)
