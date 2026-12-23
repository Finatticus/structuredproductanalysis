# -*- coding: utf-8 -*-
"""信用：違約強度、Merton、Black-Cox、CDS。"""
from math import exp, log, sqrt
from .core import solve, norm_cdf, norm_pdf

def survival(h, t): return exp(-h * t)
def hazard_from_spread(s, R): return s / (1 - R)
def cum_pd(h, t): return 1 - exp(-h * t)

def merton(V, F, r, sigma, T):
    """回傳 dict：股權、債權、殖利率、利差、風險中性違約機率、d1、d2、回收率"""
    s = sigma * sqrt(T); d1 = (log(V / F) + (r + sigma ** 2 / 2) * T) / s; d2 = d1 - s
    E = V * norm_cdf(d1) - F * exp(-r * T) * norm_cdf(d2); B = V - E
    y = -log(B / F) / T
    pd = norm_cdf(-d2)
    return dict(E=E, D=B, y=y, spread=y - r, pd=pd, d1=d1, d2=d2, rec=V * exp(r * T) * norm_cdf(-d1) / (F * pd) if pd > 0 else 1.0)

def merton_calibrate(E, sE, F, r, T):
    """由股權市值與股權波動率反推資產價值與資產波動率"""
    V, s = E + F * exp(-r * T), sE * E / (E + F)
    for _ in range(500):
        V2 = solve(lambda v: merton(v, F, r, s, T)["E"] - E, E, E + 2 * F)
        s2 = sE * E / (V2 * norm_cdf(merton(V2, F, r, s, T)["d1"]))
        if abs(V2 - V) + abs(s2 - s) < 1e-10: break
        V, s = V2, s2
    return V2, s2

def first_passage_pd(V, K, r, sigma, T, q=0.0):
    """資產 GBM 首次跌破常數門檻 K 的風險中性機率"""
    m = r - q - sigma ** 2 / 2; b = log(K / V); s = sigma * sqrt(T)
    return norm_cdf((b - m * T) / s) + exp(2 * m * b / sigma ** 2) * norm_cdf((b + m * T) / s)

def risky_bond(c, T, r, h, R, freq=2, face=100.0):
    """平坦連續利率 r、強度 h；違約時於期末回收 R*面額（離散近似）"""
    n = int(round(T * freq)); k = face * c / freq; p = 0
    for j in range(1, n + 1):
        t = j / freq; d = exp(-r * t)
        p += d * exp(-h * t) * (k + (face if j == n else 0)) + d * R * face * (exp(-h * (t - 1 / freq)) - exp(-h * t))
    return p

def cds_legs(h, T, r, R, freq=4):
    """回傳 (風險年金 RPV01, 保護腿現值)，每 1 名目；含期中違約的應計保費近似"""
    n = int(round(T * freq)); a = prot = 0
    for j in range(1, n + 1):
        t = j / freq; d = exp(-r * t); q0, q1 = exp(-h * (t - 1 / freq)), exp(-h * t)
        a += d * (q1 + (q0 - q1) / 2) / freq
        prot += exp(-r * (t - 0.5 / freq)) * (1 - R) * (q0 - q1)
    return a, prot

def cds_par(h, T, r, R): a, p = cds_legs(h, T, r, R); return p / a
def cds_hazard(s, T, r, R): return solve(lambda h: cds_par(h, T, r, R) - s, 1e-9, 5.0)
def cds_upfront(s, coupon, T, r, R):
    """買保護方應付的前端金（佔名目比例，不含應計）"""
    a, p = cds_legs(cds_hazard(s, T, r, R), T, r, R); return p - coupon * a
