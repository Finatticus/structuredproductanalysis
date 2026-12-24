# -*- coding: utf-8 -*-
"""產生 JS 與 Python 對照用的測試向量 tests/vectors.json"""
import sys, os, json
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from finance import *
V = []
for c, y, T in [(.05,.06,10),(.0,.03,30),(.08,-.005,7),(.04,.04,2)]:
    V += [["price",[c,y,T],price(c,y,T)],["modified",[c,y,T],modified(c,y,T)],["convexity",[c,y,T],convexity(c,y,T)],["priceFrac",[c,y,T-.3],price_frac(c,y,T-.3)]]
for x in (-6,-2.5,-.3,0,1,3.9,4.5): V.append(["cdf",[x],norm_cdf(x)])
for a in [(100,70,.04,.2,5),(100,120,.02,.4,1),(100,30,.04,.1,2)]:
    m = merton(*a); V.append(["merton.spread",list(a),m["spread"]]); V.append(["merton.pd",list(a),m["pd"]])
h = hpr(.05,.05,10,2,.06,.05); V.append(["hpr.ann",[.05,.05,10,2,.06,.05],h["ann"]]); V.append(["hpr.total",[.05,.05,10,2,.06,.05],h["total"]])
d = [1.05 ** -i for i in range(1, 11)]; t = LogTree(d, .18)
V.append(["tree",[d,.18,.05,10,None,3],t.value(.05,10)]); V.append(["tree",[d,.18,.05,10,100,3],t.value(.05,10,call={i:100 for i in range(3,10)})])
for a in [(.0275,6,9),(.045,8,0),(.04,9,9),(.06,8,0)]: V.append(["cf",list(a),conversion_factor(*a)])
S=32.0; F_=cip_forward(S,.016,.043,90); V.append(["hedgeCost",[.016,.043,0,90],hedge_cost(S,F_,90)])
# 影響因子工具：任意年期的價格、殖利率、漲跌拆解
for c,y,T,q in [(.05,.05096,7.66,2),(.0275,.066,25,2),(.0625,-.005,1.3,1),(.12,.18,.3,4)]:
    V.append(["pv",[c,y,T,q],price_frac(c,y,T,q)]); V.append(["ytm",[price_frac(c,y,T,q),c,T,q],y])
V.append(["pv",[.075,.053,1,2,102],price_frac(.075,.053,1)+2/(1+.053/2)**2])
V.append(["move.total",[.0625,.062,10,.5,[.005,.003,0,0]],price_frac(.0625,.07,9.5)-price_frac(.0625,.062,10)+3.125])
for s in ["US02079KAY3","XS322460937","USU3455LAC8","US912828Z9","DE000BU2Z06"]: V.append(["isinDigit",[s],isin_digit(s)])
for r in [[8,9,8],[10,9,9],[10,9,None],[None,12,None],[12,9,11],[10,8,7],[6,7,None]]: V.append(["indexRating",[r],index_rating(r)]); V.append(["averageRating",[r],average_rating(r)])
for s in ["02079KAY","U3455LAC","55302TAD","A*@#1Z90"]: V.append(["cusipDigit",[s],cusip_digit(s)])
for a in [(26.79,15.1,0,-.026),(30,8,.001,.005)]: V.append(["updatedNav",list(a),updated_nav(*a)])
for a in [(.05,5,.025,.0018,0),(.045,1,.01,.004,.01)]: V.append(["netAccessYield",list(a),net_access_yield(*a)])
for a in [(39,.1,[[4.96,9],[4.965,8],[4.97,10],[4.975,9],[4.98,12],[4.985,14]]),(20,.2,[[4.5,7],[4.51,6],[4.52,8],[4.53,9]])]:
    h,sh,_=auction_clear(*a); V.append(["auctionClear.high",list(a),h]); V.append(["auctionClear.share",list(a),sh])
for y in (5.02,.119,2.997): V.append(["auctionCoupon",[y],auction_coupon(y)])
json.dump(V, open(os.path.join(os.path.dirname(__file__),"vectors.json"),"w"))
print(len(V))
