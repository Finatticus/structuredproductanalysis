# -*- coding: utf-8 -*-
"""即期、遠期、平價利率與曲線建構。折現因子以 dict{年: DF} 或函式表示。"""
from math import exp, log
from .core import solve, flows

def df_from_spot(z, t, freq=2):
    return (1 + z / freq) ** (-freq * t)

def spot_from_df(d, t, freq=2):
    return freq * (d ** (-1 / (freq * t)) - 1)

def forward(z1, t1, z2, t2, freq=2):
    """t1 到 t2 的遠期利率（同一複利頻率）"""
    return spot_from_df(df_from_spot(z2, t2, freq) / df_from_spot(z1, t1, freq), t2 - t1, freq)

def par_from_dfs(dfs, freq=2):
    """dfs: 依期排列的折現因子 list，回傳對應最後一期的平價利率"""
    return freq * (1 - dfs[-1]) / sum(dfs)

def bootstrap(pars, freq=2):
    """pars: 每一期的平價利率 list（第 1 期、第 2 期…）-> 折現因子 list"""
    d = []
    for p in pars:
        k = p / freq; d.append((1 - k * sum(d)) / (1 + k))
    return d

def price_spots(c, spots, freq=2, face=100.0):
    """spots: 每期即期利率 list"""
    n = len(spots); k = face * c / freq
    return sum((k + (face if j == n else 0)) * df_from_spot(z, j / freq, freq) for j, z in enumerate(spots, 1))

def interp(x, xs, ys):
    if x <= xs[0]: return ys[0]
    if x >= xs[-1]: return ys[-1]
    for i in range(1, len(xs)):
        if x <= xs[i]:
            w = (x - xs[i - 1]) / (xs[i] - xs[i - 1]); return ys[i - 1] * (1 - w) + ys[i] * w

def nelson_siegel(t, b0, b1, b2, tau, b3=0.0, tau2=1.0):
    """（Svensson）零息利率；t>0"""
    a = t / tau; f = (1 - exp(-a)) / a
    y = b0 + b1 * f + b2 * (f - exp(-a))
    if b3:
        a2 = t / tau2; y += b3 * ((1 - exp(-a2)) / a2 - exp(-a2))
    return y

def ns_forward(t, b0, b1, b2, tau, b3=0.0, tau2=1.0):
    a = t / tau; y = b0 + b1 * exp(-a) + b2 * a * exp(-a)
    if b3: y += b3 * (t / tau2) * exp(-t / tau2)
    return y

def cubic_spline(xs, ys):
    """自然三次樣條，回傳函式"""
    n = len(xs); h = [xs[i + 1] - xs[i] for i in range(n - 1)]
    a = [0.0] * n; b = [1.0] * n; c = [0.0] * n; d = [0.0] * n
    for i in range(1, n - 1):
        a[i], b[i], c[i] = h[i - 1], 2 * (h[i - 1] + h[i]), h[i]
        d[i] = 6 * ((ys[i + 1] - ys[i]) / h[i] - (ys[i] - ys[i - 1]) / h[i - 1])
    for i in range(1, n):
        m = a[i] / b[i - 1]; b[i] -= m * c[i - 1]; d[i] -= m * d[i - 1]
    M = [0.0] * n; M[-1] = d[-1] / b[-1]
    for i in range(n - 2, -1, -1): M[i] = (d[i] - c[i] * M[i + 1]) / b[i]
    def s(x):
        i = max(0, min(n - 2, next((j - 1 for j in range(1, n) if x <= xs[j]), n - 2)))
        A = (xs[i + 1] - x) / h[i]; B = 1 - A
        return A * ys[i] + B * ys[i + 1] + ((A ** 3 - A) * M[i] + (B ** 3 - B) * M[i + 1]) * h[i] ** 2 / 6
    return s

def zspread(p, c, spots, freq=2, face=100.0):
    return solve(lambda s: price_spots(c, [z + s for z in spots], freq, face) - p, -0.5, 3.0)

def asw_spread(dirty, c, dfs, freq=2, face=100.0):
    """平價資產交換利差（浮動端與固定端同頻率的簡化式）"""
    A = sum(dfs) / freq
    pfix = face * c * A + face * dfs[-1]
    return (pfix - dirty) / (face * A)

def frn_price(margin, dm, idx, n, freq=4, face=100.0, first=None):
    """平坦指標利率假設下的浮動債價格。idx 指標利率；margin 約定加碼；dm 折現加碼"""
    k = face * (idx + margin) / freq; r = 1 + (idx + dm) / freq
    p = sum(k / r ** j for j in range(1, n + 1)) + face / r ** n
    if first is not None: p += (face * first / freq - k) / r
    return p

def discount_margin(p, margin, idx, n, freq=4, face=100.0):
    return solve(lambda d: frn_price(margin, d, idx, n, freq, face) - p, -0.2, 3.0)
