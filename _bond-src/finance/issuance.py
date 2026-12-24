# -*- coding: utf-8 -*-
"""發行與標售。殖利率在這個檔案以百分比表示（4.98 = 4.98%），和標售公告一致。"""
import math

def auction_clear(size, nc, bids):
    """單一價格標售。bids＝[(殖利率, 金額)]。回傳 (最高得標殖利率, 邊際分配比率, 各層得標金額)；投標不足時殖利率為最後一層、比率為 1"""
    left, order, won = size - nc, sorted(range(len(bids)), key=lambda i: bids[i][0]), [0.0] * len(bids)
    high, share = None, 1.0
    for i in order:
        y, q = bids[i]
        if left <= 1e-12: break
        if q <= 0: continue
        won[i] = min(q, left)
        high, share = y, min(1.0, math.ceil(round(won[i] / q * 1e4, 6)) / 1e4)
        left -= won[i]
    return high, share, won

def auction_coupon(high):
    """新券票面利率：不超過得標殖利率的最大八分之一，最低 0.125%"""
    return max(.125, math.floor(high * 8 + 1e-9) / 8)
