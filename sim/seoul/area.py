# are the shops AIs name bigger? floor area from Seoul's licence register (steps of 2 m2; 1 = unknown, 255 = 510 m2 or more). run from sim/: .venv/bin/python -I seoul/area.py
import struct,json,numpy as np,collections,glob,os
B='../web/public/d/'; T={t['id']:t for t in json.load(open(B+'trade.json'))}; pad=lambda x:(x+3)//4*4; R=[]
seats=lambda a:np.interp(np.log(a),np.log([20,40,72,165,400]),[16.2,22.9,34.7,60.5,139.5]) # seats by area class, 외식업체 경영실태조사 2025 table 29 (class middles are ours)
for f in sorted(glob.glob('../server-data/named/*.json')):
    d=os.path.basename(f)[:-5]
    if not d.startswith('seoul'): continue
    b=open(B+f'points/{d}.bin','rb').read(); n,=struct.unpack_from('<I',b,4); o=48+2*pad(2*n); tr=np.frombuffer(b,'u1',n,o); fl=np.frombuffer(b,'u1',n,o+2*pad(n)); sz=np.frombuffer(b,'u1',n,o+3*pad(n)).astype(int)
    for t,x in json.load(open(f))['trades'].items():
        k=T[int(t)]; I={e['i'] for e in x['ent'] if e['i'] is not None}; pool=np.isin(tr,k['pool']); med=(fl[pool]&2).any(); ok=pool&(sz>(0 if med else 1)); a=sz[ok]*(1. if med else 2.); nm=np.array([sz[i] for i in I if ok[i]])*(1. if med else 2.)
        if len(nm)<5 or ok.sum()<30 or (not med and ok.sum()<.4*pool.sum()): continue
        g=(lambda v:v) if med else seats
        R.append((d,k['key'],med,pool.sum(),ok.sum(),len(I),len(nm),a.mean(),nm.mean(),g(nm).mean()/g(a).mean())); print(d[6:].ljust(9),k['key'].replace('services-','').ljust(26),'doctors' if med else 'm2     ',f'pool {pool.sum()} known {ok.sum()} named {len(I)} known {len(nm)} | mean {a.mean():.1f}, named {nm.mean():.1f} | room (seats or doctors) of named / average {R[-1][-1]:.2f}')
for m in (False,True): v=[r[-1] for r in R if r[2]==m]; print('medical' if m else 'floor area',len(v),'median',np.median(v).round(2),'range',np.min(v).round(2),np.max(v).round(2))
