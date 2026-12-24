# -*- coding: utf-8 -*-
"""信用評等的計算。評等以整數表示：0＝AAA／Aaa，每降一級加 1；9＝BBB−／Baa3，10 以上是高收益。"""
SP_SCALE = "AAA AA+ AA AA− A+ A A− BBB+ BBB BBB− BB+ BB BB− B+ B B− CCC+ CCC CCC− CC C".split()
MDY_SCALE = "Aaa Aa1 Aa2 Aa3 A1 A2 A3 Baa1 Baa2 Baa3 Ba1 Ba2 Ba3 B1 B2 B3 Caa1 Caa2 Caa3 Ca C".split()

def index_rating(rs):
    """三家取中間、兩家取較低、一家照用。沒有評等的填 None。"""
    v = sorted(r for r in rs if r is not None)
    return None if not v else v[1] if len(v) > 1 else v[0]

def average_rating(rs):
    """ICE 的規則：有評等的取平均，四捨五入到整數（剛好 0.5 時往較低評等）。"""
    v = [r for r in rs if r is not None]
    return int(sum(v)/len(v)+.5) if v else None

def conditional_default(cum):
    """累積違約率（小數）-> 每一年「前面都沒出事」的條件下，當年的違約率。"""
    return [(b - a) / (1 - a) for a, b in zip([0] + list(cum), cum)]

def migration_loss(probs, spreads, i, D):
    """一年後因等級改變造成的預期價格變化。probs、spreads 依同一順序（不含違約），i 是現在的等級。"""
    return sum(-p * D * (s - spreads[i]) for p, s in zip(probs, spreads))
