"""tmp/* -> ../web/public/d/   export.py <week> [district ...]   (no district: all)"""
import json,os,sys,struct,math,numpy as np,duckdb,glob,collections,gzip
sys.path.insert(0,'scripts'); import trades as T
W=sys.argv[1]; ONLY=set(sys.argv[2:]); O='../web/public/d'
PRIV='../server-data'   # full detail for the Worker's pages: never under web/public, never in the public repository
for x in('points','names','demand'): os.makedirs(f'{O}/{x}',exist_ok=True)
for x in('named','sources'): os.makedirs(f'{PRIV}/{x}',exist_ok=True)
import re
from scipy.spatial import cKDTree
RD=re.compile(r'([가-힣A-Za-z0-9·]+(?:대로|로|길))\s?(\d+번?[가나다라]?길)?\s?(?:지하 ?)?(\d+(?:-\d+)?)')
def rkey(a):
    m=RD.search(a or ''); return (m[1]+(m[2] or '')+m[3]) if m else None
con=duckdb.connect(); con.execute("set threads=4; set memory_limit='5GB'")
regs={r['slug']:r for r in json.load(open('../cache/meta/regions.json'))['regions']}
MOD=json.load(open('../cache/meta/models_regional.json'))['models']; MI={m['model_id']:i for i,m in enumerate(MOD)}
SH=dict(zip(MI,['네이버 AI 브리핑','ChatGPT(GPT-6 Luna)','Claude','구글 AI 개요','Gemini','네이버 AI 탭']))
dongs=json.load(open('tmp/dongs.json')); cz=np.load('tmp/cells.npz'); CX,CY,CD,CP=cz['x'],cz['y'],cz['d'],cz['p']
sd=np.load('tmp/shopdong.npz'); 
WK=json.load(open('tmp/work.json'))
HID={}
for h,d,n in con.execute("select 암호화요양기호,진료과목코드명,try_cast(\"과목별 전문의수\" as int) from read_csv('tmp/hira/5.csv',all_varchar=true)").fetchall(): HID.setdefault(h,{})[d]=n or 0
DEP={'피부과':'dermatology','정형외과':'orthopedics','이비인후과':'ent','소아청소년과':'pediatrics','안과':'ophthalmology','산부인과':'obgyn','성형외과':'plastic-surgery','비뇨의학과':'urology','정신건강의학과':'mental'}
A=con.execute("select m.did,m.idx,m.lon,m.lat,m.trade,m.f,case when m.src='H' then m.size when a.area is null or a.area<=0 then 0 else least(greatest(round(a.area/2),1),255)::utinyint end size,m.src,m.nm,m.br,m.id,m.addr,m.c3 from 'tmp/master.parquet' m left join 'tmp/area.parquet' a using(id) order by did,idx").fetchnumpy()
did=A['did'].astype(str); u,start=np.unique(did,return_index=True); end=np.r_[start[1:],len(did)]
info={a:(b,c,d) for a,b,c,d in con.execute("select did,any_value(sido),any_value(dname),any_value(measured) from 'tmp/districts.parquet' group by 1").fetchall()}
dd=np.array([x['did'] or '' for x in dongs])
def pad(b): return b+b'\0'*(-len(b)%4)
D=[]; NAMED=json.load(open('tmp/named_counts.json')) if os.path.exists('tmp/named_counts.json') else {}
pop_d=collections.Counter()
for x in dongs: pop_d[x['did']]+=x['pop'] or 0
for k,s,e in zip(u,start,end):
    lon,lat=A['lon'][s:e].astype(float),A['lat'][s:e].astype(float); wrong=sd['wrong'][s:e]; ok=~wrong
    q=np.nonzero(dd==k)[0]; cm=np.isin(CD,q); cx,cy,cd,cp=CX[cm],CY[cm],CD[cm],CP[cm]
    # ring: cells of the neighbours within 3 km of this district's own cells
    la0=cy.mean(); kx=111319.49*math.cos(math.radians(la0)); near=~cm&(CX>cx.min()-.05)&(CX<cx.max()+.05)&(CY>cy.min()-.04)&(CY<cy.max()+.04); ni=np.nonzero(near)[0]
    if len(ni): dist,_=cKDTree(np.c_[cx*kx,cy*110950]).query(np.c_[CX[ni]*kx,CY[ni]*110950],distance_upper_bound=3000); ni=ni[np.isfinite(dist)]
    qo=np.unique(CD[ni]) if len(ni) else np.array([],int)
    b=[min(lon[ok].min(),cx.min()),min(lat[ok].min(),cy.min()),max(lon[ok].max(),cx.max()),max(lat[ok].max(),cy.max())]
    lo,la=(b[0]+b[2])/2,(b[1]+b[3])/2; mx,my=111319.49*math.cos(math.radians(la)),110950.0
    ext=max((b[2]-b[0])*mx,(b[3]-b[1])*my); unit=next(x for x in(.5,1.,2.,4.,8.,16.) if (ext/2+3300)/x<32000)
    def off(a,c,m): return np.clip(np.round((a-c)*m/unit),-32767,32767).astype('<i2')
    pop=pop_d[k]; c=(float(np.average(cx,weights=cp)),float(np.average(cy,weights=cp)))
    info_=info[k]; r=dict(id=k,name=info_[1],sido=info_[0],measured=bool(info_[2]),center=[round(c[0],5),round(c[1],5)],bbox=[round(x,5) for x in b],origin=[round(lo,6),round(la,6)],unit=unit,mx=round(mx,2),my=my,shops=int(e-s),population=int(pop),cells=int(len(cx)),dongs=int(len(q)))
    if info_[2]: g=regs[k]; r['trades']=sorted(T.ID[l['key']] for l in g['leaves'])
    lo,la=r['origin']; D.append(r)
    if info_[2]:
        cl={T.ID['services-health-'+v]:[0,0] for v in DEP.values()}
        for h_,kd in zip(A['id'][s:e][A['src'][s:e]=='H'],A['c3'][s:e][A['src'][s:e]=='H']):
            for dp,v in DEP.items():
                x_=HID.get(h_,{}).get(dp)
                if x_ is not None and kd in('의원','병원'): cl[T.ID['services-health-'+v]][1]+=1; cl[T.ID['services-health-'+v]][0]+=x_>0
        r['clinics']=cl
    if ONLY and k not in ONLY: continue
    n=e-s; fl=np.zeros(n,'u1')
    mf=f'tmp/match/{W}/{k}.json'; m=json.load(open(mf)) if os.path.exists(mf) else None
    full={}; src={}; red={}; extra=[]; xk={}; st={}
    if m:
        ad={}
        for z,a in enumerate(A['addr'][s:e]):
            q_=rkey(a); 
            if q_ and q_ not in ad: ad[q_]=z
        lid={en['s'][2:] for x in m.values() for en in x['ent'] if isinstance(en['s'],str)}; LI={}
        if lid: LI={r_[0]:r_ for r_ in con.execute("select id,nm,lon,lat,area,typ,kind,road,jibun from 'tmp/lic.parquet' where id in (select unnest(?))",[list(lid)]).fetchall()}
        for t,x in m.items():
            q0=json.load(open(f'../cache/w{W}/{k}/{t}.json')); dom=collections.OrderedDict()
            for rr in q0['responses']:
                mi=MI[rr['model_id']]
                for ci in rr['citations']:
                    z=dom.setdefault(ci['domain'],dict(type=ci['type'],m=set(),u=collections.Counter(),tt={})); z['m'].add(mi); z['u'][ci['url']]+=1; z['tt'][ci['url']]=ci['title']
            L=[]; cnt={}; un=[0,0]; out=[0,0]
            for en in x['ent']:
                ms=sorted([MI[a],b_] for a,b_ in en['m'].items()); idx=en['s']; idx=int(idx) if idx is not None and not isinstance(idx,str) else idx; why=en['why']
                if isinstance(idx,str):   # known only from the licence register of Seoul: added at the end of the points
                    key=idx[2:]
                    if key not in xk:
                        r_=LI[key]; z=ad.get(rkey(r_[7] or r_[8])); lo_,la_=(r_[2],r_[3]) if r_[2] else (lon[z],lat[z]) if z is not None else (None,None)
                        if lo_ is None or not(b[0]-.004<lo_<b[2]+.004 and b[1]-.004<la_<b[3]+.004): xk[key]=None
                        else: xk[key]=int(n+len(extra)); extra.append((float(lo_),float(la_),T.ID[en['rt']],min(255,max(1,round(r_[4]/2))) if r_[4] else 0,r_[1]))
                    idx=xk[key]
                    if idx is None: why='no_point'
                if idx is not None:
                    c0=cnt.setdefault(idx,set()); c0|={a for a,_ in ms}
                elif why in('outside','far'): out[0]+=1; out[1]+=len(ms)
                elif why!='not_a_shop': un[0]+=1; un[1]+=len(ms)
                L.append({'i':idx,'name':en['name'],'slug':en['slug'],'m':ms,'why':why,**({'reg':en['reg']} if idx is not None and en.get('by')=='fuzzy' else {}),**({'at':en['oidx'][0]} if en.get('oidx') else {}),**({'closed':en['closed']} if why=='closed' else {})})
            L.sort(key=lambda z:(-len(z['m']),sum(b_ for _,b_ in z['m'])/len(z['m'])))
            o_=sorted(cnt,key=lambda z:-len(cnt[z])); tv=sum(len(v) for v in cnt.values()); red[T.ID[t]]=dict(s=o_,c=[len(cnt[z]) for z in o_],un=un,out=out)
            for z in o_:
                if z<n: fl[z]|=1
            st[t]=[len(x['ent']),len(o_),tv,un[1],out[1]]
            full[T.ID[t]]=dict(q=x['q'],text=x['text'],week=x['week'],models={MI[a]:c_ for a,c_ in x['surfaces'].items()},ent=L)
            src[T.ID[t]]=dict(answers=sum(1 for rr in q0['responses'] if rr['citations']),domains=[dict(d=a,type=z['type'],m=sorted(z['m']),pages=[[uu,(z['tt'][uu] or '')[:90]] for uu,_ in z['u'].most_common(3)]) for a,z in sorted(dom.items(),key=lambda z:(-len(z[1]['m']),-sum(z[1]['u'].values())))])
        json.dump(dict(id=k,week=W,source='GenRank.com',trades=full),open(f'{PRIV}/named/{k}.json','w'),ensure_ascii=False,separators=(',',':'))
        json.dump(dict(id=k,week=W,source='GenRank.com',trades=src),open(f'{PRIV}/sources/{k}.json','w'),ensure_ascii=False,separators=(',',':'))
        r['added']=len(extra); NAMED[k]=st
    fl|=(A['src'][s:e]=='H').astype('u1')*2; fl|=(A['br'][s:e].astype(str)!='').astype('u1')*4; fl|=wrong.astype('u1')*8
    E_=list(zip(*extra)) if extra else [[]]*5
    f16=lambda a,b_:np.r_[a,np.array(b_,float)]; lon,lat=f16(lon,E_[0]),f16(lat,E_[1]); u8=lambda a,b_,t_='u1':np.r_[a.astype(t_),np.array(b_,t_)]
    TR,FL,SZ,fl=u8(A['trade'][s:e],E_[2]),u8(A['f'][s:e],[0]*len(extra),'i1'),u8(A['size'][s:e],E_[3]),u8(fl,[1|16]*len(extra)); nreg=n; n+=len(extra); r['points']=int(n)
    h=struct.pack('<4sIddffffII',b'SHP1',n,lo,la,r['mx'],r['my'],unit,0.,0,nreg)[:48].ljust(48,b'\0')
    pt=b''.join(pad(z.tobytes()) for z in(off(lon,lo,mx),off(lat,la,my),TR,FL,fl,SZ))
    open(f'{O}/points/{k}.bin','wb').write(h+pt)
    # check: read the file back as a stranger would
    z=open(f'{O}/points/{k}.bin','rb').read(); n_,=struct.unpack_from('<I',z,4); g_,=struct.unpack_from('<I',z,44); al=lambda q_:q_+(-q_%4); p_=48; xs=np.frombuffer(z,'<i2',n_,p_); p_+=al(2*n_); ys=np.frombuffer(z,'<i2',n_,p_); p_+=al(2*n_); ts=np.frombuffer(z,'u1',n_,p_); p_+=al(n_); fs=np.frombuffer(z,'i1',n_,p_); p_+=al(n_); gs=np.frombuffer(z,'u1',n_,p_); p_+=al(n_); zs=np.frombuffer(z,'u1',n_,p_); p_+=al(n_)
    assert p_==len(z) and g_==nreg and n_-g_==len(extra)==((gs&16)>0).sum() and (np.diff(ts[:g_].astype(int))>=0).all(), k
    good=(gs&8)==0; e1=np.abs(lo+xs*unit/r['mx']-lon)[good].max()*88000; e2=np.abs(la+ys*unit/r['my']-lat)[good].max()*111000; assert max(e1,e2)<=unit*.75+.3,(k,e1,e2)
    nomed=(gs&2)==0; assert not (zs[nomed&(ts>=40)&(ts<=46)]>0).any() and ((zs[nomed]==1).mean()<.02), (k,'size')
    if not k.startswith(('seoul-','k11')): assert not zs[nomed].any(),(k,'area outside Seoul')
    json.dump([(a+' '+b).strip() for a,b in zip(A['nm'][s:e],A['br'][s:e])]+list(E_[4]),open(f'{O}/names/{k}.json','w'),ensure_ascii=False,separators=(',',':'))
    # demand: own cells sorted by dong, then the ring
    o=np.argsort(cd,kind='stable'); ro=ni[np.argsort(CD[ni],kind='stable')] if len(ni) else ni; ql=[*q,*qo]; li={int(z):j for j,z in enumerate(ql)}
    X_,Y_,P_=np.r_[cx[o],CX[ro]],np.r_[cy[o],CY[ro]],np.r_[cp[o],CP[ro]]; ci=np.array([li[int(z)] for z in np.r_[cd[o],CD[ro]]],'<u2')
    h=struct.pack('<4sIddfffII',b'DEM1',len(X_),lo,la,r['mx'],r['my'],unit,len(o),len(ql))[:48].ljust(48,b'\0')
    open(f'{O}/demand/{k}.bin','wb').write(h+pad(off(X_,lo,mx).tobytes())+pad(off(Y_,la,my).tobytes())+pad(ci.tobytes())+pad(P_.astype('<f4').tobytes()))
    sdx=sd['d']; J=[]
    for j,z in enumerate(ql):
        g=dongs[z]; w=WK[g['code']]; q_=np.nonzero(sdx==z)[0]; wx,wy=(A['lon'][q_].mean(),A['lat'][q_].mean()) if len(q_) else (g['x'],g['y'])
        J.append(dict(code=g['code'],name=g['name'],x=int(off(g['x'],lo,mx)),y=int(off(g['y'],la,my)),pop=g['pop'],m=g['m'],f=g['f'],work=w[0],wsrc=w[1],wx=int(off(wx,lo,mx)),wy=int(off(wy,la,my)),**({'out':True} if j>=len(q) else {})))
    json.dump(dict(id=k,month='2026-11',ages=[f'{a}-{a+4}' for a in range(0,85,5)]+['85+'],dongs=J),open(f'{O}/demand/{k}.json','w'),ensure_ascii=False,separators=(',',':'))
for r in D:
    if r['id'] in NAMED: r['named_trades']=sorted(T.ID[t] for t in NAMED[r['id']])
json.dump(NAMED,open('tmp/named_counts.json','w'))
import subprocess
q=subprocess.run(['node','scripts/marks.mjs'],capture_output=True,text=True); print(q.stdout[-300:],q.stderr[-400:])
json.dump(dict(week=W,register='2026-09-30',population='2026-11',models=[dict(i=i,id=m['model_id'],name=SH[m['model_id']],provider=m['provider'],weight=m['weight']) for i,m in enumerate(MOD)],districts=D),open(f'{O}/districts.json','w'),ensure_ascii=False,separators=(',',':'))
nm=T.names(); cnt=dict(con.execute("select trade,count(*) from 'tmp/master.parquet' group by 1").fetchall())
c3={a:b for a,b in con.execute("select distinct c3,c3n from 'tmp/shops.parquet'").fetchall()}; REG=collections.defaultdict(list)
for t_,c_,n_ in con.execute("select trade,c3,count(*) n from 'tmp/master.parquet' group by all order by n desc").fetchall():
    if n_>=10: REG[t_].append(c3.get(c_,c_))
import csv
TAX={'places-cafes':['커피음료점','제과점'],'places-dining-korean':['한식음식점'],'places-dining-chinese':['중식음식점'],'places-dining-japanese':['일식음식점'],'services-beauty-hair':['미용실'],'services-beauty-barber':['이발소'],'services-fitness-gyms':['헬스클럽'],'services-pets-vets':['동물병원'],'services-realestate-agents':['부동산중개업'],'services-professional-accounting':['세무사','공인회계사'],'services-professional-labor':['공인노무사'],'services-legal':['변호사'],'services-legal-scriveners':['법무사'],'services-auto-repair':['자동차수리점'],'services-health-dental':['치과의원'],'services-health-oriental':['한방병원ㆍ한의원'],'services-health-ent':['이비인후과의원'],'services-health-ophthalmology':['안과의원'],'services-health-obgyn':['산부인과의원'],'services-health-plastic-surgery':['성형외과의원'],'services-health-opticians':['안경점'],'services-events-florists':['꽃가게'],'services-events-photography':['사진촬영업'],'services-home-laundry':['세탁소'],'services-fitness-golf':['실내스크린골프점','실외골프연습장'],'shop-convenience':['편의점'],'pharmacy':['약국']}
tx=collections.Counter()
for q_ in list(csv.reader(open('raw/15061118/f0.csv',encoding='utf-8-sig')))[1:]: tx[q_[0]]+=int((q_[3] or '0').replace(',',''))
JO=json.load(open('tmp/join.json'))['trades'] if os.path.exists('tmp/join.json') else {}
def more(k):
    o=dict(reg=REG[T.ID[k]][:12])
    if k in TAX: o['tax']=sum(tx[a] for a in TAX[k])
    if k in JO: o['join']={a:JO[k][a] for a in('districts','names','share_names','share_votes','use')}
    return o
json.dump([dict(id=T.ID[t[0]],key=t[0],name=nm.get(t[0],t[0]),genrank=True,shops=cnt.get(T.ID[t[0]],0),pool=sorted({T.ID[t[0]],*[T.ID[x] for x in t[2]]}),rule=t[1],coverage=t[3],url=f'https://www.genrank.com/ko-kr/c/{t[0]}',**more(t[0])) for t in T.T]+[dict(id=T.ID[k],key=k,name=n,genrank=False,shops=cnt.get(T.ID[k],0),**more(k)) for k,n in T.X],open(f'{O}/trade.json','w'),ensure_ascii=False,indent=0)
z=collections.defaultdict(lambda:[0,0,0])
for f in glob.glob(O+'/**/*.*',recursive=True)+glob.glob(PRIV+'/**/*.*',recursive=True):
    b=open(f,'rb').read(); a=('' if f.startswith(O) else 'PRIVATE ')+os.path.relpath(f,O if f.startswith(O) else PRIV).split('/')[0]; z[a][0]+=1; z[a][1]+=len(b); z[a][2]+=len(gzip.compress(b,6))
for a,v in sorted(z.items()): print(a,v[0],'files',v[1],'bytes',v[2],'gzip')
