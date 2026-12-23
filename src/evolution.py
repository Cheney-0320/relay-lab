"""合作式协同进化。训练期选代表和半径，测试期不回传。"""
import random
from functools import lru_cache
from .agents import plan, settle, total, loss

BOUNDS = (8,9,10,4)

def evaluator(train,table):
    if not train or not all(r.env.part==1 for r in train):
        raise ValueError("训练器只能读取训练段")
    @lru_cache(None)
    def score(genes, radius):
        return total(settle(r.env,plan(r.env,genes,table,radius=radius),r.actual) for r in train)
    return score

def draws(seed):
    """事先固定外生随机抽样，网页和 Python 可用同一组抽样做配对检验。"""
    rng=random.Random(seed)
    pops=[[rng.randint(0,b) for _ in range(12)] for b in BOUNDS]
    # 每一项都是精英索引、步长。此时还未观察任何训练结果。
    ops=[[(rng.randrange(4),rng.choice((-2,-1,1,2))) for _ in range(8)] for _ in range(24)]
    return dict(pops=pops,ops=ops)

def evolve(score,seed,radius,mutate=True):
    random_inputs=draws(seed)
    pops=random_inputs['pops']
    team=[p[0] for p in pops]
    def snap():
        return dict(g=team[:],metrics=score(tuple(team),radius)._asdict())
    hist=[snap()]
    for j in range(24):
        i=j%4
        def value(gene):
            return loss(score(tuple(team[:i]+[gene]+team[i+1:]),radius))
        pool=[team[i]]+pops[i]
        elite=sorted(pool,key=value)[:4]
        children=[]
        for index,delta in random_inputs["ops"][j]:
            parent=elite[index]
            children.append(min(BOUNDS[i],max(0,parent+(delta if mutate else 0))))
        pops[i]=elite+children
        team[i]=elite[0]
        hist.append(dict(role=i,pool=pool,elite=elite,children=children,**snap()))
    return hist

def fit(score,seed,mutate=True):
    grids=[evolve(score,seed,r,mutate) for r in range(4)]
    radius=min(range(4),key=lambda r:(loss(score(tuple(grids[r][-1]['g']),r)),r))
    return radius,grids[radius],grids[0], [g[-1]['metrics'] for g in grids]
