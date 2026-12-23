"""独立合成的分拣班次。先产生班前环境，再模拟实际主件，未读取任何外部文件。"""
import random
from dataclasses import dataclass
from datetime import date, timedelta
from math import sin, pi, ceil

# 标签、预测中心、意向外单范围、可用岗上限、可用时间段、三线速度%、误差类、误差标准差
KINDS = [
    ("常规工作日", 28200, (2400,6800), 18,24,(100,100,100),0, 630),
    ("周末低谷",   20700, (800,4300),  16,24,(100,100,100),0, 480),
    ("促销波峰",   38200, (5800,9800), 18,24,(100,100,100),1,1520),
    ("临时缺岗",   30300, (3500,7600), 14,24,(100,100,100),0, 780),
    ("B 线检修",   24900, (4000,8200), 17,24,(100,0,100),  0, 710),
    ("晚到压窗",   34500, (3300,9100), 18,20,(100,100,100),1,1230),
    ("雨天降速",   31600, (3000,8500), 17,23,(90,80,95),  1,1270),
    ("无外单",     26000, (0,0),        17,24,(100,100,100),0, 590),
    ("双重冲击",   31400, (3500,8800), 15,20,(100,100,0),  1,1450),
]
LABELS = ["校准","训练","留出"]
@dataclass(frozen=True)
class Shift:
    day: str
    part: int
    kind: int
    forecast: int
    orders: int
    staff: int
    window: int
    speed: tuple
    risk: int

@dataclass(frozen=True)
class Record:
    env: Shift
    actual: int

def synthetic(seed=731):
    rng = random.Random(seed)
    # 每四周固定事件构成，随机分配日期。每周两个周末，周末场景优先安排在周六。
    days = []
    for block in range(8):
        work = [0]*7+[2]*4+[3]*3+[4]*3+[5]*3+[6]*2+[7,8]
        rng.shuffle(work)
        for i in range(28):
            k = 1 if i%7==5 else work.pop()
            _, m, (lo,hi), n, w, speed, risk, sd = KINDS[k]
            j = 28*block+i
            stamp = date(2025,1,6)+timedelta(days=j)
            f = round((m*(1+.045*sin(2*pi*j/45)-.035*(i%7==6))+rng.gauss(0,910))/10)*10
            o = rng.randint(lo//10,hi//10)*10
            n -= rng.randrange(2)
            env = Shift(stamp.isoformat(), 0 if block<2 else 1 if block<6 else 2, k,
                        f, o, n, w, speed, risk)
            e = rng.gauss(220*risk,sd)
            if rng.random()<.055:
                e += rng.randint(900,2000)
            days.append(Record(env, max(0, f+round(e/10)*10)))
    return days

def reserve_table(calibration):
    """正误差的经验上分位，分组依据均在排班前可见。小样本不提供覆盖率保证。"""
    out = []
    for risk in (0,1,None):
        errors = sorted(max(0,r.actual-r.env.forecast) for r in calibration
                        if risk is None or r.env.risk==risk)
        out.append([errors[ceil(len(errors)*q/100)-1] for q in (60,70,80,90,95)])
    return out
