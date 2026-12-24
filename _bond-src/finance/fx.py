# -*- coding: utf-8 -*-
"""匯率：拋補利率平價、避險成本、避險後殖利率。匯率以「每 1 單位外幣的本幣」表示。"""
def cip_forward(S, r_dom, r_for, days, basis_dom=360, basis_for=360):
    t = days
    return S * (1 + r_dom * t / basis_dom) / (1 + r_for * t / basis_for)

def hedge_cost(S, F, days, basis=360):
    """賣出外幣遠期的年化成本（正數為成本）"""
    return (S - F) / S * basis / days

def hedged_yield(y_for, S, F, days, basis=360):
    return y_for - hedge_cost(S, F, days, basis)

def implied_dom_rate(S, F, r_for, days, basis_for=360, basis_dom=360):
    return (F / S * (1 + r_for * days / basis_for) - 1) * basis_dom / days

def unhedged_return(local_ret, S0, S1):
    return (1 + local_ret) * S1 / S0 - 1

def updated_nav(nav, dur, dy, fx):
    """把舊淨值更新到現在：dy 是殖利率變動、fx 是外幣對本幣漲跌（都用小數）。不計凸性與費用"""
    return nav * (1 - dur * dy) * (1 + fx)

def net_access_yield(y, hold, entry, annual, exit_):
    """扣掉管道費用後的年化報酬。假設殖利率不變、利息以同一殖利率再投資、每年複利一次"""
    return (1 + y) * (1 - annual) * ((1 - exit_) / (1 + entry)) ** (1 / hold) - 1
