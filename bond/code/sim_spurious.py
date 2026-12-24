# -*- coding: utf-8 -*-
"""0.13 迴歸：兩條互不相關的隨機走勢，迴歸會多常被誤判為「顯著」？
執行：python code/sim_spurious.py（需要 numpy）"""
import numpy as np

def ols_t(x, y):
    u, v = x - x.mean(), y - y.mean(); b = u @ v / (u @ u); e = v - b * u
    return b / np.sqrt(e @ e / (len(x) - 2) / (u @ u)), 1 - e @ e / (v @ v)

def level(e, keep):
    """keep=1 是隨機漫步；小於 1 時，每天只保留前一天距離平均的一部分，會慢慢回到平均"""
    if keep == 1: return e.cumsum()
    x = np.empty(len(e)); v = 0.0
    for i, q in enumerate(e): v = keep * v + q; x[i] = v
    return x

def run(T, N=10000, seed=2026, keep=1.0):
    rng = np.random.default_rng(seed); lv = []; ch = []
    for _ in range(N):
        a, c = rng.normal(0, 6, T), rng.normal(0, 6, T)      # 每天的變動，彼此獨立
        lv.append(ols_t(level(a, keep), level(c, keep))); ch.append(ols_t(a, c))
    lv, ch = np.array(lv), np.array(ch); sig = lambda z: (abs(z[:, 0]) > 1.96).mean()
    return dict(天數=T, 水準誤判=sig(lv), 變動誤判=sig(ch), 水準R2中位數=np.median(lv[:, 1]), 水準R2超過三成=(lv[:, 1] > .3).mean())

if __name__ == "__main__":
    show = lambda d: print({k: round(float(v), 3) for k, v in d.items()})
    for T in (50, 250, 1745): show(run(T))
    print("會回到平均的序列（每天保留 99%）")
    for T in (50, 250, 1745): show(run(T, N=2000, keep=.99))
