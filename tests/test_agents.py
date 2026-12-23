"""从仓库根目录运行 python -m unittest discover -s tests -v。"""
from dataclasses import replace
import unittest
from src.agents import loss, plan, settle, roster, line_menu, transport, quote, rank, max_staff
from src.scenarios import synthetic, reserve_table
from src.evolution import fit, evaluator, BOUNDS

records=synthetic()
table=reserve_table(records[:56])
genes=(7,5,10,4)

class Coordination(unittest.TestCase):
    def test_split(self):
        self.assertEqual([sum(x.env.part==p for x in records) for p in range(3)],[56,112,56])
        self.assertEqual(len(set(r.env.day for r in records)),224)
        self.assertEqual(set(x.env.kind for x in records[-56:]),set(range(9)))
        with self.assertRaises(ValueError):
            evaluator(records[-56:],table)

    def test_priority_and_conservation(self):
        for x in records:
            s=x.env
            for radius in range(4):
                p=plan(s,genes,table,radius=radius)
                t,n,k,yes,h,m=p.final
                self.assertTrue(1<=t<=s.window and n<=s.staff)
                self.assertTrue(0<=yes<=p.ask<=s.orders)
                self.assertEqual(yes,transport(k,s.forecast,p.z,p.ask) if not p.fallback else 0)
                if not p.fallback:
                    self.assertGreaterEqual(k,s.forecast+p.z+yes)
                rate,split,rates,moves=line_menu(s.speed)[n]
                self.assertEqual(sum(rates)*t,k)
                groups=roster(split,s.staff)
                self.assertEqual(sorted(sum(groups,[])),list(range(1,s.staff+1)))
                self.assertEqual(m,sum(min(3,(a-1)//3)!=i for i,ids in enumerate(groups) for a in ids))
                self.assertEqual([len(z) for z in groups[:3]],list(split))
                for actual in (0,x.actual,x.actual+5000,90000):
                    v=settle(s,p,actual)
                    self.assertEqual(v.signed,v.short+v.done)
                    self.assertEqual(v.late,int(v.missed>0))
                    self.assertLessEqual(v.done+actual-v.missed,rate*(v.extra+t))
                    self.assertLessEqual(v.extra+t,s.window)
                    self.assertFalse(v.extra and v.done)
                    self.assertEqual(v.net,23*v.done-85*v.short-45*v.missed-200*moves)

    def test_global_menu(self):
        for x in records[168:]:
            s=x.env
            p=plan(s,genes,table,exhaustive=True)
            bids=[quote(s,t,n,p.z,p.ask) for t in range(1,s.window+1)
                  for n in range(9,max_staff(s)+1)]
            valid=[b for b in bids if b.k>=s.forecast+p.z]
            if valid:
                self.assertEqual(rank(p.final),min(map(rank,valid)))
            else:
                self.assertTrue(p.fallback)

    def test_known_shift(self):
        x=next(r for r in records if r.env.day.endswith('07-04'))
        p=plan(x.env,genes,table,radius=1)
        self.assertEqual([b.yes for b in p.trace],[5326,8350,8430])
        self.assertEqual(p.final[:4],(23,16,48576,8430))
        self.assertEqual(settle(x.env,p,x.actual).net,192490)
        s=replace(x.env,speed=(100,0,100),staff=9,window=8)
        worst=plan(s,genes,table)
        self.assertTrue(worst.fallback)
        self.assertEqual(worst.final.yes,0)

    def test_no_lookahead(self):
        x=records[200]
        shock=replace(x,actual=x.actual+17000)
        self.assertEqual(plan(x.env,genes,table),plan(shock.env,genes,table))
        self.assertNotEqual(settle(x.env,plan(x.env,genes,table),x.actual),
                            settle(shock.env,plan(shock.env,genes,table),shock.actual))

    def test_evolution(self):
        score=evaluator(records[56:168],table)
        r,h,_,_=fit(score,42)
        self.assertEqual((r,h[-1]['g']),(1,list(genes)))
        for i,(a,b) in enumerate(zip(h,h[1:])):
            self.assertEqual(b["role"],i%4)
            self.assertEqual(len(b["elite"]),4)
            self.assertEqual(len(b["children"]),8)
            self.assertTrue(all(0<=p<=BOUNDS[i%4] for p in b["children"]))
            self.assertTrue(all(a['g'][j]==b['g'][j] for j in range(4) if j!=i%4))
            self.assertLessEqual(loss(score(tuple(b["g"]),r)),loss(score(tuple(a["g"]),r)))
if __name__=='__main__':
    unittest.main()
