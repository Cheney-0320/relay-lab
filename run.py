"""python run.py → 可公开的离线页面及 out/ 实验表。全部使用标准库。"""
import csv
from dataclasses import asdict
import json
from pathlib import Path
import sys
from src.agents import plan, settle, total, loss, line_menu, roster, max_staff
from src.scenarios import KINDS, synthetic, reserve_table, LABELS
from src.evolution import fit, evaluator, draws

ROOT=Path(__file__).resolve().parent
POLICIES=[
    ("team","协同进化","冻结训练选出的四个参数和换档半径。"),
    ("init","初始团队","同一初始种群的首个代表，沿用入选半径。"),
    ("one","关闭协商","保留末代参数，仅执行首报及主件保底。"),
    ("nochange","关闭换档","保留两轮上调，取消双向换档。"),
    ("time","锁定时长","撤回设备的后续报价权，保底仍生效。"),
    ("staff","锁定岗位","撤回人力的后续报价权，保底仍生效。"),
    ("pool","统一预留","按全体校准误差取同一分位，不区分场景。"),
    ("copy","不做变异","相同种子，精英只复制，重新选半径。"),
    ("old","两轮重训","用相同数据在半径为零的条件下从头训练。"),
    ("fixed","固定规则","最多15岗，额外8段，足额提报，80%分位，不协商。"),
    ("full","全域报价","相同业务与保护要求，在全部岗位和时段内择优。"),
]

def as_rows(records,genes,table,**kwargs):
    for x in records:
        s=x.env
        p=plan(s,genes,table,**kwargs)
        yield p,settle(s,p,x.actual)

def write_csv(folder,name,rows):
    rows=list(rows)
    with (folder/(name+'.csv')).open('w',encoding='utf-8-sig',newline='') as fp:
        w=csv.DictWriter(fp,fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)

def study(data):
    cal,tr,te=([r for r in data if r.env.part==part] for part in range(3))
    table=reserve_table(cal)
    score=evaluator(tr,table)
    pairs=[]
    for seed in range(42,52):
        r,h,base,grid=fit(score,seed)
        r0,h0,_,_=fit(score,seed,mutate=False)
        def assessment(hh,rr):
            return total(v for p,v in as_rows(te,hh[-1]['g'],table,radius=rr))
        a,b=assessment(h,r),assessment(h0,r0)
        pairs.append(dict(seed=seed,r=r,r0=r0,g=h[-1]['g'],g0=h0[-1]['g'],team=a._asdict(),
                          copy=b._asdict(),win=(loss(a)<loss(b))-(loss(a)>loss(b))))
        if seed==42:
            chosen=(r,h,base,grid,r0,h0)
    r,h,base,grid,r0,h0=chosen
    team=h[-1]['g']
    configs=[
        (team,dict(radius=r)),(h[0]['g'],dict(radius=r)),(team,dict(radius=0,rounds=0)),
        (team,dict(radius=0)),(team,dict(radius=r,lock='time')),(team,dict(radius=r,lock='staff')),
        (team,dict(radius=r,grouped=False)),(h0[-1]['g'],dict(radius=r0)),
        (base[-1]['g'],dict(radius=0)),([8,6,10,2],dict(radius=0,rounds=0)),
        (team,dict(exhaustive=True))]
    runs=[]
    for (key,title,hint),(genes,args) in zip(POLICIES,configs,strict=True):
        records=list(as_rows(te,genes,table,**args))
        rows=[]
        for x,(p,v) in zip(te,records):
            s=x.env
            rate,split,per_lane,moves=line_menu(s.speed)[p.final.n]
            rows.append(dict(ask=p.ask,z=p.z,trace=p.trace,offers=p.offers,count=p.count,
                             final=p.final,lanes=per_lane,workers=roster(split,s.staff),v=v._asdict()))
        runs.append(dict(key=key,title=title,hint=hint,genes=genes,options=args,rows=rows,
                         totals=[total(settle(x.env,p,x.actual+delta) for x,(p,_) in zip(te,records))._asdict()
                                for delta in (0,1000,2500,5000)]))
    dates=[dict(**asdict(x.env),actual=x.actual,maxStaff=max_staff(x.env)) for x in te]
    return dict(kinds=[k[0] for k in KINDS],dates=dates,policies=runs,table=table,
                training=[dict(**asdict(x.env),actual=x.actual) for x in tr],
                draws={str(seed):draws(seed) for seed in range(42,52)},
                history=h,grid=grid,radius=r,pairs=pairs,muteless=h0,counts=[len(cal),len(tr),len(te)])

def build(data):
    template=(ROOT/'web/frame.html').read_text('utf8')
    for name in ('ui.css','scene.js','qr.js','model.js','app.js'):
        source=(ROOT/'web'/name).read_text('utf8')
        template=template.replace('@@'+name+'@@',source)
    template=template.replace('@@DATA@@',json.dumps(data,separators=(',',':'),ensure_ascii=False))
    if '@@' in template:
        raise ValueError("页面仍有未替换内容")
    return template

def experiment(folder,records,d):
    folder.mkdir(parents=True,exist_ok=True)
    write_csv(folder,'shifts',(dict(**asdict(x.env),actual=x.actual,split=LABELS[x.env.part],
                                   name=KINDS[x.env.kind][0]) for x in records))
    write_csv(folder,'daily',(dict(day=s['day'],policy=p['title'],forecast=s['forecast'],actual=s['actual'],
               orders=s['orders'],ask=x['ask'],reserve=x['z'],periods=x['final'][0],staff=x['final'][1],
               capacity=x['final'][2],roster=x['workers'],**x['v'])
               for p in d['policies'] for s,x in zip(d['dates'],p['rows'])))
    write_csv(folder,'evolution',(dict(step=i,role=h.get('role',''),g=h['g'],pool=h.get('pool',[]),
        elite=h.get('elite',[]),children=h.get('children',[]),**h['metrics']) for i,h in enumerate(d['history'])))
    write_csv(folder,'paired',(dict(seed=p['seed'],variant=k,g=p['g' if k=='team' else 'g0'],
        radius=p['r' if k=='team' else 'r0'],**p[k]) for p in d['pairs'] for k in ('team','copy')))
    write_csv(folder,'stress',(dict(policy=p['title'],add=add,**v)
        for p in d['policies'] for add,v in zip((0,1000,2500,5000),p['totals'])))

def main():
    data=synthetic()
    d=study(data)
    page=build(d)
    dest=ROOT/'docs/index.html'
    if '--check' in sys.argv:
        if dest.read_text('utf8')!=page:
            raise SystemExit("Preview differs. Rebuild with python run.py and review changes.")
    else:
        dest.parent.mkdir(exist_ok=True)
        dest.write_text(page,'utf8',newline='\n')
    experiment(ROOT/'out',data,d)
    snapshot=ROOT/'data/shifts.csv'
    generated=(ROOT/'out/shifts.csv').read_text('utf-8-sig')
    if '--check' in sys.argv:
        if snapshot.read_text('utf-8-sig')!=generated:
            raise SystemExit("Synthetic CSV has changed. Review generator and snapshot.")
    else:
        snapshot.parent.mkdir(exist_ok=True)
        snapshot.write_text(generated,encoding="utf-8-sig",newline="\n")
    print("OK | synthetic shifts:",d['counts'],"genes:",d['history'][-1]['g'],"radius:",d['radius'])
    print("Leave-out:",d['policies'][0]['totals'][0])
    print("Open",dest)
if __name__=='__main__':
    main()
