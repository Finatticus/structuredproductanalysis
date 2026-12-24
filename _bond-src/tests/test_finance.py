# -*- coding: utf-8 -*-
import sys, os, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from math import exp, log, sqrt
from finance import *

class T(unittest.TestCase):
    def eq(s, a, b, d=6): s.assertAlmostEqual(a, b, places=d)
    def test_par(s): s.eq(price(.05, .05, 10), 100, 9)
    def test_closed(s):
        for c in (0, .03, .08):
            for y in (-.01, 0, .02, .1): s.eq(price(c, y, 7), price_closed(c, y, 7), 8)
    def test_known(s):
        s.eq(price(.06, .08, 3, 1), 94.8458, 4)       # 6/1.08+6/1.08^2+106/1.08^3
        s.eq(price(0, .05, 10, 1), 61.3913, 4)
    def test_ytm(s):
        for y in (-.01, .001, .05, .2): s.eq(ytm(price(.04, y, 12), .04, 12), y, 8)
    def test_ear(s): s.eq(ear(.06, 2), .0609); s.eq(to_cont(.05, 1), log(1.05)); s.eq(from_cont(to_cont(.05, 4), 4), .05)
    def test_malkiel_sym(s): s.assertGreater(price(.05,.04,10)-100, 100-price(.05,.06,10))
    def test_duration_fd(s):
        p=price(.05,.06,10); e=1e-5
        s.eq(-(price(.05,.06+e,10)-price(.05,.06-e,10))/2/e/p, modified(.05,.06,10), 5)
        s.eq((price(.05,.06+1e-4,10)+price(.05,.06-1e-4,10)-2*p)/1e-8/p, convexity(.05,.06,10), 2)
        s.eq(macaulay(0,.04,7),7); s.eq(convexity(0,.05,10,1), 10*11/1.05**2, 8)
    def test_dates(s):
        s.assertEqual(days_30360("2024-01-31","2024-02-29"),29); s.assertEqual(days_30360("2024-01-31","2024-03-31"),60)
        s.assertEqual(act("2024-02-28","2024-03-01"),2)
        s.assertEqual(add_bdays("2024-06-07",1),D("2024-06-10"))
        s.assertEqual(schedule("2030-08-31","2024-09-15")[0],D("2024-08-31")); s.assertEqual(schedule("2030-08-31","2024-09-15")[1][0],D("2025-02-28"))
    def test_bond_dates(s):
        r=bond_dates(.05,.05,"2034-05-15","2024-05-15"); s.eq(r["clean"],100,9); s.eq(r["accrued"],0)
        r=bond_dates(.045,.047,"2034-05-15","2024-08-20"); s.eq(yield_dates(r["clean"],.045,"2034-05-15","2024-08-20"),.047,8)
        s.eq(accrued(.045,"2034-05-15","2024-08-20"), 2.25*97/184)
    def test_treasury_reg(s):
        # 31 CFR 356 附錄 B 官方算例 II.A 與 II.D
        s.eq(treasury_price(.0875,.0884,"2020-05-15","1990-05-15"),99.057893,6)
        s.eq(treasury_price(.095,.0954,"1995-11-15","1985-11-29"),99.730918,6)
        s.eq(accrued(.095,"1995-11-15","1985-11-29"),.367403,6)
    def test_32(s): s.assertEqual(to32(99.515625),"99-16+"); s.eq(from32("99-16+"),99.515625); s.assertEqual(to32(100.25),"100-08"); s.eq(from32("101-046"),101+4/32+6/256)
    def test_curve(s):
        d=bootstrap([.03,.035,.04,.045]); s.eq(par_from_dfs(d),.045,10)
        z=[spot_from_df(x,(i+1)/2) for i,x in enumerate(d)]; s.eq(price_spots(.045,z),100,8)
        f=forward(z[2],1.5,z[3],2); s.eq(d[3]*(1+f/2),d[2],10)
        s.eq(zspread(price_spots(.05,[x+.012 for x in z]),.05,z),.012,8)
        s.eq(asw_spread(100,par_from_dfs(d),d),0,9)
    def test_ns(s):
        s.eq(nelson_siegel(1e-7,.04,-.02,.01,2),.02,6)
        g=lambda t:t*nelson_siegel(t,.04,-.02,.01,2,.01,5); s.eq((g(3.0001)-g(2.9999))/.0002, ns_forward(3,.04,-.02,.01,2,.01,5),6)
    def test_spline(s):
        f=cubic_spline([1,2,3,5],[1,4,2,3]); [s.eq(f(x),y) for x,y in zip([1,2,3,5],[1,4,2,3])]
    def test_frn(s): s.eq(frn_price(.01,.01,.04,20),100,9); s.eq(discount_margin(frn_price(.01,.015,.04,20),.01,.04,20),.015,8)
    def test_krd(s):
        z=[.04]*20; k=key_rate_durations(.05,z,[1,2,5,10]); s.eq(sum(k.values()),modified(.05,.04,10),3)
    def test_hpr(s): s.eq(hpr(.05,.06,10,2,.06)["ann"],.06,9)
    def test_merton(s):
        m=merton(100,80,.05,.25,1); s.eq(m["E"]+m["D"],100); s.eq(m["E"],black_scholes(100,80,.05,.25,1),8)
        # 風險中性下：債權現值 = 折現(1-PD*(1-R))
        s.eq(m["D"], 80*exp(-.05)*(1-m["pd"]*(1-m["rec"])),8)
        V,sg=merton_calibrate(m["E"],.25*100*norm_cdf(m["d1"])/m["E"],80,.05,1); s.eq(V,100,4); s.eq(sg,.25,5)
        s.assertGreater(first_passage_pd(100,80,.05,.25,1),m["pd"])
    def test_cds(s): s.eq(cds_par(.02,5,.03,.4),.012,4); s.eq(cds_upfront(.01,.01,5,.03,.4),0,9)
    def test_risky(s): s.eq(risky_bond(.05,5,.03,0,.4), sum(2.5*exp(-.015*j) for j in range(1,11))+100*exp(-.15),9)
    def test_bs(s):
        s.eq(black_scholes(100,100,.05,.2,1),10.4506,4); s.eq(bachelier(.04,.04,.01,1),.01/sqrt(2*3.141592653589793),9)
        s.eq(black76(1,.9,.3,2)-black76(1,.9,.3,2,False),.1,9)
    def test_tree(s):
        d=[1.04**-1,1.045**-2,1.05**-3]; t=LogTree(d,.15); s.eq(t.value(0,3),100*d[2],8); s.eq(t.value(.06,3),6*sum(d)+100*d[2],8)
        s.assertLess(t.value(.06,3,call={1:100,2:100}),t.value(.06,3)); s.eq(t.oas(t.value(.06,3,oas=.01),.06,3),.01,8)
    def test_sr(s):
        s.eq(vasicek_bond(.03,.2,.05,1e-9,5), exp(-(.05*5+(.03-.05)*(1-exp(-1))/.2)),8); s.eq(cir_bond(.03,.2,.05,1e-4,5),vasicek_bond(.03,.2,.05,1e-9,5),5)
    def test_sabr(s): s.eq(sabr_vol(.03,.03000001,1,.03,.5,-.2,.4),sabr_vol(.03,.03,1,.03,.5,-.2,.4),6)
    def test_cf(s):
        s.eq(conversion_factor(.06,8,0),1.0,4)
        # 定義：殖利率 6% 時每 1 元面額的淨價；用獨立的定價函式核對
        s.eq(conversion_factor(.04125,6,8),round(price(.04125,.06,6.5)/100,4),4)
        q=price(.04,.06,7)/100*1.03**.5-.04/4  # 剩 6 年 9 個月：從 7 年往後走半期
        s.eq(conversion_factor(.04,6,9),round(q,4),4)
    def test_updated_nav(s): s.eq(updated_nav(30,8,.001,.005),30*.992*1.005,9); s.eq(updated_nav(26.79,15.1,0,0),26.79,9)
    def test_access(s): s.eq(net_access_yield(.05,3,0,0,0),.05,12); s.eq(net_access_yield(.05,1,.025,.0018,.01),1.05*.9982*.99/1.025-1,12)
    def test_auction(s):
        h,a,w=auction_clear(39,.1,[(4.96,9),(4.965,8),(4.97,10),(4.975,9),(4.98,12),(4.985,14)])
        s.eq(h,4.98,12); s.eq(a,.2417,12); s.eq(sum(w),38.9,10); s.eq(w[-1],0,12)
        s.eq(auction_clear(10,0,[(5,4),(5.1,6),(5.2,1)])[0],5.1,12)
        for y,c in ((5.02,5),(4.977,4.875),(.119,.125),(2.997,2.875),(4.625,4.625)): s.eq(auction_coupon(y),c,12)
    def test_fx(s):
        F=cip_forward(32,.015,.05,90); s.assertLess(F,32); s.eq(implied_dom_rate(32,F,.05,90),.015,9)
    def test_stats(s):
        r=ols([1,2,3,4],[3,5,7,9]); s.eq(r["b"],2); s.eq(r["a"],1); s.eq(norm_inv(.99),2.326348,5); s.eq(es_normal(1,.975),2.3378,3)
    def test_ratings(s):
        # 彭博固定收益指數方法（2026-01-08）第 22 頁的三個例子
        x = lambda m, p, f: index_rating([None if m is None else MDY_SCALE.index(m), None if p is None else SP_SCALE.index(p), None if f is None else SP_SCALE.index(f)])
        s.assertEqual(SP_SCALE[x("Ba3", "BBB−", "BB")], "BB")
        s.assertEqual(SP_SCALE[x("Ba1", "BBB", "BBB+")], "BBB")
        s.assertEqual(MDY_SCALE[x("A3", "BBB+", None)], "Baa1")
        s.assertIsNone(index_rating([None, None, None]))
        s.assertEqual(len(SP_SCALE), len(MDY_SCALE))
        # ICE 方法文件（2025-04-30）第 45 頁的兩個例子
        s.assertEqual(average_rating([10, 8, 9]), 9); s.assertEqual(average_rating([10, 9, 10]), 10); s.assertEqual(average_rating([9, 9, 12]), 10)
        h = conditional_default([.1, .19]); s.assertAlmostEqual(h[0], .1); s.assertAlmostEqual(h[1], .1)
        s.assertAlmostEqual(migration_loss([.1, .8, .1], [.01, .02, .04], 1, 5), .1*5*.01 - .1*5*.02)

    def test_ids(s):
        # 公開文件上的真實代碼
        for x in ["US02079KAY38","XS3224609373","US55302TAD72","XS1577965004","USU3455LAC82","US346232AF83"]: s.assertTrue(isin_ok(x),x)
        for x in ["02079KAY3","55302TAD7","U3455LAC8","346232AF8","02079KBD8"]: s.assertTrue(cusip_ok(x),x)
        s.assertFalse(isin_ok("US02079KAY39")); s.assertFalse(isin_ok("US02709KAY38"))
        # ISIN 檢查碼抓不到這個對調，內含的 CUSIP 檢查碼抓得到
        s.assertTrue(isin_ok("US02079AKY38")); s.assertFalse(cusip_ok("02079AKY3"))
class Text(unittest.TestCase):
    def test_math_lt(s):
        import build
        h='<p>只要 <math alttext="|x|&lt;m+y"><mi>x</mi></math> 就會。後半段</p>'
        s.assertEqual(build.text_of(h),"只要 |x|<m+y 就會。後半段")
if __name__ == "__main__": unittest.main()
