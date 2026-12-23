# -*- coding: utf-8 -*-
"""存續期間、DV01、凸性、關鍵利率、carry/roll、VaR。"""
from math import sqrt
from .core import flows, pv_flows, price, mean, norm_inv, norm_pdf
from .curve import price_spots, interp

def macaulay(c, y, T, freq=2, face=100.0, w=1.0):
    fl = flows(c, T, freq, face, w); p = pv_flows(fl, y, freq)
    return sum(t * a / (1 + y / freq) ** (freq * t) for t, a in fl) / p

def modified(c, y, T, freq=2, face=100.0, w=1.0):
    return macaulay(c, y, T, freq, face, w) / (1 + y / freq)

def convexity(c, y, T, freq=2, face=100.0, w=1.0):
    """(1/P) d2P/dy2，單位：年平方"""
    fl = flows(c, T, freq, face, w); p = pv_flows(fl, y, freq); i = 1 + y / freq
    return sum(a * (freq * t) * (freq * t + 1) / i ** (freq * t + 2) for t, a in fl) / p / freq ** 2

def dv01(c, y, T, freq=2, face=100.0, w=1.0):
    """每面額 face、殖利率下降 1bp 的價格增加（正數，中央差分）"""
    return (price(c, y - 1e-4, T, freq, face, w) - price(c, y + 1e-4, T, freq, face, w)) / 2

def taylor(c, y, T, dy, freq=2, face=100.0):
    """回傳 (一階估計, 二階估計, 精確) 價格變動"""
    p = price(c, y, T, freq, face); d = modified(c, y, T, freq); g = convexity(c, y, T, freq)
    return -d * p * dy, (-d * dy + g * dy * dy / 2) * p, price(c, y + dy, T, freq, face) - p

def eff_duration(pdn, pup, p0, dy): return (pdn - pup) / (2 * p0 * dy)
def eff_convexity(pdn, pup, p0, dy): return (pdn + pup - 2 * p0) / (p0 * dy * dy)

def key_rate_durations(c, spots, keys, freq=2, face=100.0, bp=1e-4):
    """三角形衝擊即期曲線；keys 為關鍵年期。回傳 {key: KRD}，總和約等於平行衝擊的存續期間"""
    p0 = price_spots(c, spots, freq, face); out = {}
    for i, k in enumerate(keys):
        xs = [keys[i - 1]] if i else []; xs += [k]; xs += [keys[i + 1]] if i + 1 < len(keys) else []
        ys = [1.0 if x == k else 0.0 for x in xs]
        def shock(t): return interp(t, xs, ys)
        up = price_spots(c, [z + bp * shock(j / freq) for j, z in enumerate(spots, 1)], freq, face)
        dn = price_spots(c, [z - bp * shock(j / freq) for j, z in enumerate(spots, 1)], freq, face)
        out[k] = (dn - up) / (2 * p0 * bp)
    return out

def carry_roll(c, T, h, curve, repo, freq=2, face=100.0):
    """curve(t) -> 平價/殖利率曲線。以每 100 面額計；回傳 dict"""
    y0 = curve(T); p0 = price(c, y0, T, freq, face)
    pc = pv_unch = price_frac(c, y0, T - h, freq, face); pr = price_frac(c, curve(T - h), T - h, freq, face)
    inc = face * c * h; fin = p0 * repo * h
    return dict(p0=p0, coupon=inc, pull=pc - p0, financing=-fin, carry=inc + (pc - p0) - fin, roll=pr - pv_unch, total=inc - fin + pr - p0)

def price_frac(c, y, T, freq=2, face=100.0):
    """任意剩餘年期的淨價（複利折現，應計用線性）"""
    import math
    n = math.ceil(T * freq - 1e-9); w = T * freq - (n - 1)
    i = 1 + y / freq; k = face * c / freq
    dirty = sum(k / i ** (w + j) for j in range(n)) + face / i ** (w + n - 1)
    return dirty - k * (1 - w)

def var_normal(sd, q=0.99, mu=0.0): return norm_inv(q) * sd - mu
def es_normal(sd, q=0.99, mu=0.0): return sd * norm_pdf(norm_inv(q)) / (1 - q) - mu
def var_hist(pnl, q=0.99):
    s = sorted(pnl); k = max(1, int(round(len(s) * (1 - q)))); return -s[k - 1]
def es_hist(pnl, q=0.99):
    s = sorted(pnl); k = max(1, int(round(len(s) * (1 - q)))); return -mean(s[:k])
