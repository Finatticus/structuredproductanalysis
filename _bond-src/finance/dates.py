# -*- coding: utf-8 -*-
"""日期、日數計算、應計利息。"""
from datetime import date, timedelta
import calendar
from .core import solve

def D(s):
    return s if isinstance(s, date) else date(*map(int, s.split("-")))

def add_months(d, m, eom=False):
    y = d.year + (d.month - 1 + m) // 12; mo = (d.month - 1 + m) % 12 + 1
    last = calendar.monthrange(y, mo)[1]
    return date(y, mo, last if eom else min(d.day, last))

def is_eom(d): return d.day == calendar.monthrange(d.year, d.month)[1]

def days_30360(a, b):
    """30/360 US（Bond Basis，不含二月底特例）"""
    a, b = D(a), D(b); d1, d2 = a.day, b.day
    if d1 == 31: d1 = 30
    if d2 == 31 and d1 == 30: d2 = 30
    return 360 * (b.year - a.year) + 30 * (b.month - a.month) + d2 - d1

def days_30e360(a, b):
    a, b = D(a), D(b)
    return 360 * (b.year - a.year) + 30 * (b.month - a.month) + min(b.day, 30) - min(a.day, 30)

def act(a, b): return (D(b) - D(a)).days

def yearfrac(a, b, conv="30/360"):
    if conv == "30/360": return days_30360(a, b) / 360
    if conv == "30E/360": return days_30e360(a, b) / 360
    if conv == "ACT/360": return act(a, b) / 360
    if conv == "ACT/365": return act(a, b) / 365
    raise ValueError(conv)

def schedule(maturity, settle, freq=2):
    """回傳 (上一付息日, [未來付息日...])，由到期日往回推"""
    m, s = D(maturity), D(settle); eom = is_eom(m); step = 12 // freq; k = 0; ds = []
    while True:
        d = add_months(m, -k * step, eom)
        if d <= s: return d, ds[::-1]
        ds.append(d); k += 1

def accrued(c, maturity, settle, freq=2, conv="ACT/ACT", face=100.0):
    """應計利息；ACT/ACT 指 ICMA 慣例"""
    prev, fut = schedule(maturity, settle, freq)
    if conv == "ACT/ACT":
        return face * c / freq * act(prev, settle) / act(prev, fut[0])
    return face * c * yearfrac(prev, settle, conv)

def bond_dates(c, y, maturity, settle, freq=2, conv="ACT/ACT", face=100.0):
    """以市場慣例（街頭慣例）由殖利率算全價、應計、淨價"""
    prev, fut = schedule(maturity, settle, freq); n = len(fut)
    if conv == "ACT/ACT": w = act(settle, fut[0]) / act(prev, fut[0])
    else: w = 1 - yearfrac(prev, settle, conv) * freq
    k = face * c / freq
    dirty = sum(k / (1 + y / freq) ** (w + j) for j in range(n)) + face / (1 + y / freq) ** (w + n - 1)
    ai = accrued(c, maturity, settle, freq, conv, face)
    return dict(dirty=dirty, accrued=ai, clean=dirty - ai, w=w, n=n, prev=prev, next=fut[0])

def yield_dates(cleanpx, c, maturity, settle, freq=2, conv="ACT/ACT", face=100.0):
    return solve(lambda y: bond_dates(c, y, maturity, settle, freq, conv, face)["clean"] - cleanpx, -0.5, 3.0)

def add_bdays(d, n, holidays=()):
    d = D(d); s = 1 if n >= 0 else -1
    while n:
        d += timedelta(days=s)
        if d.weekday() < 5 and d not in holidays: n -= s
    return d

def treasury_price(c, y, maturity, settle, face=100.0):
    """美國財政部標售公式（31 CFR 356 附錄 B）：零頭期以單利折現。回傳淨價"""
    prev, fut = schedule(maturity, settle, 2); r, s = act(settle, fut[0]), act(prev, fut[0]); n = len(fut) - 1
    k = face * c / 2; v = (1 + y / 2) ** -n; a = (1 - v) / (y / 2) if y else n
    return (k + k * a + face * v) / (1 + r / s * y / 2) - (s - r) / s * k
