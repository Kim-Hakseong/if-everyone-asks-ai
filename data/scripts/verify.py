"""reads only the published files, as a stranger would, and checks them against each other and the official totals"""
import json,struct,numpy as np,glob,os,collections,random
O='../web/public/d/'; D=json.load(open(O+'districts.json')); T={t['id']:t for t in json.load(open(O+'trade.json'))}; K={t['key']:t for t in T.values()}; bad=[]; tot=reg=0; ppl=0; big=0; q=[]
al=lambda n:n+(-n%4)
for r in D['districts']:
    k=r['id']; z=open(O+f'points/{k}.bin','rb').read(); n,=struct.unpack_from('<I',z,4); g,=struct.unpack_from('<I',z,44); lo,la=struct.unpack_from('<dd',z,8); mx,my,u=struct.unpack_from('<fff',z,24); p=48; a=[]
    for t,s in(('<i2',2),('<i2',2),('u1',1),('i1',1),('u1',1),('u1',1)): a.append(np.frombuffer(z,t,n,p)); p+=al(s*n)
    x,y,tr,fl,fg,sz=a; nm=json.load(open(O+f'names/{k}.json')); tot+=n; reg+=g
    if p!=len(z) or len(nm)!=n or g!=r['shops'] or not set(np.unique(tr))<=set(T): bad.append((k,'points'))
    lon=lo+x*float(u)/mx; lat=la+y*float(u)/my; ok=(fg&8)==0; b=r['bbox']
    if not((lon[ok]>b[0]-.01)&(lon[ok]<b[2]+.01)&(lat[ok]>b[1]-.01)&(lat[ok]<b[3]+.01)).all(): bad.append((k,'shop outside bbox'))
    z=open(O+f'demand/{k}.bin','rb').read(); m,=struct.unpack_from('<I',z,4); own,nd=struct.unpack_from('<II',z,36); p=48+al(2*m)+al(2*m); dg=np.frombuffer(z,'<u2',m,p); p+=al(2*m); pe=np.frombuffer(z,'<f4',m,p); j=json.load(open(O+f'demand/{k}.json'))
    if p+4*m!=len(z) or nd!=len(j['dongs']) or dg.max()>=nd: bad.append((k,'demand'))
    o=sum(d['pop'] for d in j['dongs'] if not d.get('out')); s=float(pe[:own].sum()); ppl+=o
    if abs(s-o)>max(3,o*1e-4) or o!=r['population'] or any(sum(d['m'])+sum(d['f'])!=d['pop'] for d in j['dongs']): bad.append((k,'people',s,o,r['population']))
    if os.path.exists(O+f'marks/{k}.json'):
        M=json.load(open(O+f'marks/{k}.json')); F=json.load(open(f'../server-data/named/{k}.json'))
        for t,v in M['trades'].items():
            for i,c,w in v['s']:
                if not(0<=i<n and 1<=c<=6 and fg[i]&1): bad.append((k,t,i,c))
        for t,v in F['trades'].items():
            for e in v['ent']:
                if e['i'] is not None: q.append((k,T[int(t)]['key'],e['name'],nm[e['i']],T[int(tr[e['i']])]['key']))
    elif r['measured'] : bad.append((k,'no marks'))
print('districts',len(D['districts']),'points',tot,'register',reg,'people',ppl,'problems',bad[:10],len(bad)); random.seed(4)
for x in random.sample(q,12): print('  ',x)
print('biggest file MB',max((os.path.getsize(f)/1e6,f) for f in glob.glob(O+'**/*.*',recursive=True)),'files',len(glob.glob(O+'**/*.*',recursive=True)))
