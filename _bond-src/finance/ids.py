# -*- coding: utf-8 -*-
"""證券代碼的檢查碼。字母換成 10～35；CUSIP 另外允許 * @ #。"""
_CS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ*@#"

def isin_digit(body):
    """ISIN 前 11 碼 -> 檢查碼。字母先展開成兩位數，再由右往左隔位乘 2。"""
    d = [int(x) for x in "".join(str(int(c, 36)) for c in body)][::-1]
    return -sum(sum(divmod(2 * x, 10)) if i % 2 == 0 else x for i, x in enumerate(d)) % 10

def cusip_digit(body):
    """CUSIP 前 8 碼 -> 檢查碼。字母不展開，第 2、4、6、8 個字元的值乘 2。"""
    return -sum(sum(divmod(_CS.index(c) * (1 + i % 2), 10)) for i, c in enumerate(body)) % 10

def isin_ok(s): return len(s) == 12 and s[-1].isdigit() and isin_digit(s[:-1]) == int(s[-1])
def cusip_ok(s): return len(s) == 9 and s[-1].isdigit() and cusip_digit(s[:-1]) == int(s[-1])
