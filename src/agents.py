"""四个规则智能体 + 组合报价协调器。决策接口只接收 Shift，不接收实际量。"""
from functools import lru_cache
from itertools import product
from math import ceil
from typing import NamedTuple

# 三条线的单岗效率和机械上限，单位均为件 / 15 分钟。检修线不分配人员。
RATES = (145,132,126)
CAPS = (822,756,723)
LIMIT = 9000
MIN_STAFF = 9
MOVE_COST = 200  # 分/人，班前调动
NAMES = ("设备","人力","业务","干线")

@lru_cache(None)
def line_menu(speed):
    """给定总岗数，列出三个工位区内吞吐量最大的排法，平局取调动少者。"""
    menu = {}
    for split in product(*(range(2,7) if v else (0,) for v in speed)):
        n = sum(split)
        if n < MIN_STAFF:
            continue
        per_lane = tuple(min(p*r,m)*v//100 for p,r,m,v in zip(split,RATES,CAPS,speed))
        rate = sum(per_lane)
        # 各线预置3名员工；原工位不变的不计移动；其余含退回待命区的人员。
        moved = max(9,n)-sum(min(3,p) for p in split)
        if n not in menu or (rate,-moved) > (menu[n][0],-menu[n][3]):
            menu[n] = rate,split,per_lane,moved
    return menu

def equipment(s,a):
    """设备报告开始时的建议段数。"""
    return min(s.window, ceil(s.forecast/line_menu(s.speed)[max_staff(s)][0])+a)

def max_staff(s):
    return min(s.staff, max(line_menu(s.speed)))

def crew(s,b):
    return min(MIN_STAFF+b, max_staff(s))

def market(s,c):
    return min(s.orders,LIMIT*c//10)

def transport(capacity, forecast, reserve, ask):
    return min(ask, max(0, capacity-forecast-reserve))

class Bid(NamedTuple):
    t:int
    n:int
    k:int
    yes:int
    hours12:int   # 1/12人时，包括每位调动人员班前5分钟
    moves:int

def quote(s,t,n,z,ask):
    rate,_,_,moves = line_menu(s.speed)[n]
    k = t*rate
    return Bid(t,n,k,transport(k,s.forecast,z,ask),3*t*n+moves,moves)

def rank(bid):
    # 符合保护量的报价，先多接单，再少用含调动的人时，再优先早完工。
    return -bid.yes,bid.hours12,bid.t,bid.n

class Decision(NamedTuple):
    ask:int
    z:int
    final:Bid
    fallback:int
    rounds:int
    trace:tuple
    offers:tuple
    count:int

def plan(s, genes, table, *, radius=3, rounds=2, grouped=True, exhaustive=False, lock=""):
    """两轮局部扩容后再双向换档。关闭所有协商时仍执行主件保护。"""
    a,b,c,d=genes
    ask=market(s,c)
    z=table[s.risk if grouped else 2][d]
    need = s.forecast+z
    hi=max_staff(s)
    p=quote(s,equipment(s,a),crew(s,b),z,ask)
    path=[p]
    if not exhaustive:
        for _ in range(rounds):
            if p.k>=need+ask:
                break
            # 时长报价、人力报价和联合报价；保留干线对超出窗口方案的否决。
            choices=[quote(s,x,y,z,ask) for x,y in ((p.t+1,p.n),(p.t,p.n+1),(p.t+1,p.n+1))
                     if x<=s.window and y<=hi and (lock!="time" or x==p.t)
                     and (lock!="staff" or y==p.n)]
            if not choices:
                break
            fit=[q for q in choices if q.k>=need+ask]
            p=min(fit,key=rank) if fit else max(choices,key=lambda q:(q.k,-q.hours12))
            path.append(p)
    offers=[]
    if radius or exhaustive:
        t0,t1,n0,n1 = (1,s.window,MIN_STAFF,hi) if exhaustive else (
            max(1,p.t-radius),min(s.window,p.t+radius),max(MIN_STAFF,p.n-radius),min(hi,p.n+radius))
        if lock=="time":
            t0=t1=p.t
        if lock=="staff":
            n0=n1=p.n
        # 每种人数在时间报价区间只须考察最短满足段数或最大可用段数。
        # 产能线性、可接量随时长单调，饱和后只增加人时。
        for n in range(n0,n1+1):
            rate=line_menu(s.speed)[n][0]
            t=max(t0,min(t1,ceil((need+ask)/rate)))
            v=quote(s,t,n,z,ask)
            if v.k>=need:
                offers.append(v)
        if offers:
            p=min(offers,key=rank)
    rescue=int(p.k<need)
    if rescue:
        # 硬约束优先。即便全开也不够时，拒绝新单并记录需转运的主件。
        p=quote(s,s.window,hi,z,0)
    return Decision(ask,z,p,rescue,len(path)-1+int(bool(offers)),tuple(path),
                    tuple(sorted(offers,key=rank)[:3]),len(offers))

class Outcome(NamedTuple):
    late:int
    missed:int
    net:int
    short:int
    hours12:int
    emergency:int
    rounds:int
    done:int
    signed:int
    moves:int
    extra:int

def settle(s,dec,actual):
    """主件先行。仅主件允许同岗续作至发车，外单按计划窗口内剩余产能兑现。"""
    t,n,k,yes,h,m=dec.final
    rate = line_menu(s.speed)[n][0]
    extra=max(0,min(s.window,ceil(actual/rate))-t)
    missed=max(0,actual-rate*(t+extra))
    done=min(yes,max(0,k-actual))
    short=yes-done
    net=23*done-85*short-45*missed-MOVE_COST*m
    return Outcome(int(missed>0),missed,net,short,h+3*n*extra,dec.fallback,
                   dec.rounds,done,yes,m,extra)

def total(rows):
    return Outcome(*(sum(c) for c in zip(*rows)))

def loss(v):
    # 主件优先。外单爽约有明确罚金，避免用永不接单换取零缺口。
    return v.late,v.missed,-v.net,v.short,v.hours12,v.emergency,v.rounds

def roster(split,available):
    """预置工号 01–09，各线保留原班最靠前者，先跨线补位再从待命区调入。"""
    slots=[list(range(i*3+1,i*3+4)) for i in range(3)]
    spare=[u for lane,n in zip(slots,split) for u in lane[n:]]+list(range(10,available+1))
    out=[]
    for lane,n in zip(slots,split):
        take=max(0,n-3)
        out.append(lane[:n]+spare[:take])
        spare=spare[take:]
    return out+[spare]
