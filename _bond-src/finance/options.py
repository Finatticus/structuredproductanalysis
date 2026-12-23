# -*- coding: utf-8 -*-
"""選擇權與利率模型：Black-76、Bachelier、二元樹、Vasicek、CIR、SABR、公債期貨。"""
from math import exp, log, sqrt, sinh
from .core import solve, norm_cdf, norm_pdf, price

def black76(F, K, s, T, call=True):
    """未折現"""
    v = s * sqrt(T); d1 = log(F / K) / v + v / 2; d2 = d1 - v
    return F * norm_cdf(d1) - K * norm_cdf(d2) if call else K * norm_cdf(-d2) - F * norm_cdf(-d1)

def bachelier(F, K, s, T, call=True):
    v = s * sqrt(T); d = (F - K) / v; w = 1 if call else -1
    return w * (F - K) * norm_cdf(w * d) + v * norm_pdf(d)

def black_scholes(S, K, r, s, T, call=True, q=0.0):
    return exp(-r * T) * black76(S * exp((r - q) * T), K, s, T, call)

class LogTree:
    """BDT 型（固定波動率）對數短率二元樹，校準到每期折現因子。dt 為每期年數，短率為每期單利年率。"""
    def __init__(self, dfs, vol, dt=1.0):
        self.dt = dt; self.vol = vol; self.n = len(dfs); self.r = []
        Q = [1.0]  # Arrow-Debreu
        for i, d in enumerate(dfs):
            u = exp(2 * vol * sqrt(dt))
            f = lambda b: sum(q / (1 + b * u ** j * dt) for j, q in enumerate(Q)) - d
            b = solve(f, -0.0, 10.0) if d < sum(Q) else 0.0
            rs = [b * u ** j for j in range(i + 1)]; self.r.append(rs)
            N = [0.0] * (i + 2)
            for j, q in enumerate(Q):
                x = q / (1 + rs[j] * dt) / 2; N[j] += x; N[j + 1] += x
            Q = N
    def value(self, c, n, face=100.0, oas=0.0, call=None, put=None, ret_tree=False):
        """c 年票率；n 期數；call/put: {期數: 價格}（除息價）。回傳現值"""
        dt = self.dt; k = face * c * dt; V = [face] * (n + 1); T = [V[:]]
        for i in range(n - 1, -1, -1):
            V = [((V[j] + V[j + 1]) / 2 + k) / (1 + (self.r[i][j] + oas) * dt) for j in range(i + 1)]
            if call and i in call: V = [min(v, call[i]) for v in V]
            if put and i in put: V = [max(v, put[i]) for v in V]
            T.append(V[:])
        return (V[0], T[::-1]) if ret_tree else V[0]
    def oas(self, p, c, n, **kw):
        return solve(lambda s: self.value(c, n, oas=s, **kw) - p, -0.2, 1.0)

def vasicek_B(k, t): return (1 - exp(-k * t)) / k
def vasicek_bond(r, k, th, s, t):
    B = vasicek_B(k, t); A = (th - s * s / (2 * k * k)) * (B - t) - s * s * B * B / (4 * k)
    return exp(A - B * r)
def cir_bond(r, k, th, s, t):
    g = sqrt(k * k + 2 * s * s); e = exp(g * t) - 1; d = (g + k) * e + 2 * g
    return (2 * g * exp((k + g) * t / 2) / d) ** (2 * k * th / s / s) * exp(-2 * e / d * r)

def sabr_vol(F, K, T, a, b, rho, nu):
    """Hagan (2002) 對數常態隱含波動率近似"""
    if abs(F - K) < 1e-12:
        fb = F ** (1 - b)
        return a / fb * (1 + ((1 - b) ** 2 / 24 * a * a / fb ** 2 + rho * b * nu * a / 4 / fb + (2 - 3 * rho * rho) / 24 * nu * nu) * T)
    L = log(F / K); fk = (F * K) ** ((1 - b) / 2); z = nu / a * fk * L
    x = log((sqrt(1 - 2 * rho * z + z * z) + z - rho) / (1 - rho))
    den = fk * (1 + (1 - b) ** 2 / 24 * L ** 2 + (1 - b) ** 4 / 1920 * L ** 4)
    return a / den * (z / x) * (1 + ((1 - b) ** 2 / 24 * a * a / fk ** 2 + rho * b * nu * a / 4 / fk + (2 - 3 * rho * rho) / 24 * nu * nu) * T)

def conversion_factor(c, years, months, short=False, y=0.06):
    """CME 美國公債期貨轉換因子。short=True 用於 2/3/5 年期貨（月份不捨入到季）。"""
    z = months if short else (months // 3) * 3
    v = z if z < 7 else (3 if not short else z - 6)
    a = 1 / (1 + y / 2) ** (v / 6); b = c / 2 * (6 - v) / 6
    n = 2 * years if z < 7 else 2 * years + 1
    cc = 1 / (1 + y / 2) ** n; d = c / y * (1 - cc)
    return round(a * (c / 2 + cc + d) - b, 4)

def implied_repo(clean, ai0, fut, cf, ai1, days, coupons=()):
    """coupons: [(金額, 收到後剩餘天數)]，單利 ACT/360"""
    inv = fut * cf + ai1; p = clean + ai0
    num = inv + sum(a for a, _ in coupons) - p
    den = p * days / 360 - sum(a * d / 360 for a, d in coupons)
    return num / den
