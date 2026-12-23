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
