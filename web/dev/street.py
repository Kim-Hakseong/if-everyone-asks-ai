# 거리 타일(4 km): 점포를 건물 벽의 층에 붙이고, 건물과 길을 함께 담는다.
# 사용: street.py prep | street.py shops | street.py tiles [서,남,동,북]
import sys,os,pickle,json,numpy as np,polars as pl,shapely,time
from geo import *
H=os.path.dirname(os.path.abspath(__file__)); Rw=H+'/../.raw/'; G=H+'/../public/g/s/'; os.makedirs(G,exist_ok=True)
X0,Y0,T=-280.,-360.,4.; KM=1000.
WID=[22,22,20,15,10,6,5,3.5]   # 길 너비(m): 등급별로 우리가 정함
def shops():
    """점포: data 부분이 만든 구별 파일(d/points)이 있으면 그것을, 아직 없는 시군구는 등록부 원본을 쓴다. ref = 구 번호<<24 | 구 안의 순서"""
    t=time.time(); D=json.load(open(H+'/../public/d/districts.json'))['districts']; TR={r['id']:r for r in json.load(open(H+'/../public/d/trade.json'))}
    gm=np.array([tgroup(TR.get(i)) for i in range(256)],np.uint8); out=[]; done=[]
    for k,r in enumerate(D):
        f=H+f"/../public/d/points/{r['id']}.bin"
        if not os.path.exists(f): continue
        b=open(f,'rb').read(); n=int(np.frombuffer(b,'<u4',1,4)[0]); lon0,lat0=np.frombuffer(b,'<f8',2,8); mx,my,un=np.frombuffer(b,'<f4',3,24); o=48; pad=lambda v:v+(-v&3)
        x=np.frombuffer(b,'<i2',n,o); o+=pad(2*n); y=np.frombuffer(b,'<i2',n,o); o+=pad(2*n); tr=np.frombuffer(b,'u1',n,o); o+=pad(n); fl=np.frombuffer(b,'i1',n,o); o+=pad(n); fg=np.frombuffer(b,'u1',n,o)
        X,Y=world(lon0+x*float(un)/float(mx),lat0+y*float(un)/float(my)); ok=(fg&8)==0
        out.append((X[ok],Y[ok],gm[tr][ok],fl[ok],(np.uint32(k)<<24|np.arange(n,dtype=np.uint32))[ok])); done.append(r)
    codes=set(c for r in done for c in sgg(r)); print('구 파일',len(done),'/',len(D))
    if len(done)<len(D):
        d=pl.read_parquet(Rw+'shops.parquet').filter(~pl.col('시군구코드').is_in(list(codes))); x,y=world(d['경도'].to_numpy(),d['위도'].to_numpy())
        u=d.select('상권업종소분류코드','상권업종소분류명').unique(); m={a:group(a,b) for a,b in u.rows()}
        g=d['상권업종소분류코드'].replace_strict(m,return_dtype=pl.UInt8).to_numpy()
        def fl(s):
            s=s.strip()
            if not s: return 0
            if s[0] in 'B지': return -1
            try: return max(-9,min(100,int(float(s))))
            except: return 0
        out.append((x,y,g,np.array([fl(s) for s in d['층정보']],np.int8),np.full(len(x),0xFFFFFFFF,np.uint32)))
    x,y,g,f,ref=[np.concatenate(v) for v in zip(*out)]; np.savez(Rw+'shops_w.npz',x=x,y=y,g=g,f=f,ref=ref); print('점포',len(x),round(time.time()-t,1))
def sgg(r):
    m=json.load(open(H+'/../.raw/sgg.json')) if os.path.exists(H+'/../.raw/sgg.json') else {}
    return m.get(r['id'],[r['id'][1:]] if r['id'][0]=='k' else [])
def tgroup(t):
    if not t: return 2
    k=t.get('key') or ''; n=t['name']
    if 'cafe' in k or any(w in n for w in ('카페','주점','빵','디저트','커피')): return 1
    if 'dining' in k or 'catering' in k or any(w in n for w in ('음식','식당','한식','중식','일식','양식')): return 0
    if 'health' in k or any(w in n for w in ('병원','의원','약국','안경')): return 3
    if 'education' in k or 'childcare' in k or '학원' in n: return 4
    if 'beauty' in k or 'home' in k or 'auto' in k or 'pets' in k or 'care' in k or any(w in n for w in ('수리','미용','세탁')): return 5
    if 'legal' in k or 'professional' in k or 'realestate' in k or 'logistics' in k or any(w in n for w in ('부동산','사무','기술')): return 6
    if 'fitness' in k or 'golf' in k or 'camp' in k or 'events' in k or any(w in n for w in ('숙박','노래','오락','운동','스포츠')): return 7
    return 2
def prep():
    t=time.time()
    B=pickle.load(open(Rw+'osm_buildings.pkl','rb')); B=[b for b in B if len(b[2])>=4]
    n=np.array([len(b[2])-1 for b in B]); xy=np.concatenate([b[2][:-1] for b in B]); X,Y=world(xy[:,0],xy[:,1])
    np.savez(Rw+'bld_w.npz',n=n,X=X,Y=Y,h=np.array([b[1] for b in B]),lv=np.array([b[0] for b in B])); print('bld',time.time()-t)
    Rd=[]
    for k,ref,ll,nm in pickle.load(open(Rw+'osm_roads.pkl','rb')):
        if k>7 or len(ll)<2: continue
        if np.ptp(ll[:,0])<.009 and np.ptp(ll[:,1])<.007: Rd.append((k,ref,ll,nm)); continue
        # 긴 길은 0.7 km 아래로 자른다. 끼워 넣은 점의 번호는 -1
        st=np.hypot(np.diff(ll[:,0])*89,np.diff(ll[:,1])*111); a=0; pr=[ref[0]]; pl_=[ll[0]]; acc=0.
        for i in range(1,len(ll)):
            m=int(st[i-1]//.7)+1
            for j in range(1,m+1):
                p=ll[i-1]+(ll[i]-ll[i-1])*j/m; rr=ref[i] if j==m else -1; pr.append(rr); pl_.append(p); acc+=st[i-1]/m
                if acc>.6 and not (i==len(ll)-1 and j==m): Rd.append((k,np.array(pr),np.array(pl_),nm)); pr=[rr]; pl_=[p]; acc=0.
        if len(pr)>1: Rd.append((k,np.array(pr),np.array(pl_),nm))
    n=np.array([len(r[2]) for r in Rd]); xy=np.concatenate([r[2] for r in Rd]); X,Y=world(xy[:,0],xy[:,1])
    same=all(len(r[1])==len(r[2]) for r in Rd); print('refs ok',same)
    np.savez(Rw+'road_w.npz',n=n,X=X,Y=Y,k=np.array([r[0] for r in Rd]),ref=np.concatenate([r[1] for r in Rd])); json.dump([r[3] for r in Rd],open(Rw+'road_names.json','w')); print('roads',time.time()-t)
def polys(n,X,Y):
    return shapely.polygons(shapely.linearrings(np.c_[X,Y],indices=np.repeat(np.arange(len(n)),n)))
_g={}
def load():
    S=np.load(Rw+'shops_w.npz'); _g.update({k:S[k] for k in S.files}); 
    b=np.load(Rw+'bld_w.npz'); _g['bn'],_g['bX'],_g['bY'],_g['bh'],_g['bl']=b['n'],b['X'],b['Y'],b['h'],b['lv']; o=np.r_[0,np.cumsum(b['n'])]; _g['bo']=o
    c=np.add.reduceat(b['X'],o[:-1])/b['n']; e=np.add.reduceat(b['Y'],o[:-1])/b['n']; _g['bt']=tk(c,e)
    r=np.load(Rw+'road_w.npz'); _g['rn'],_g['rX'],_g['rY'],_g['rk']=r['n'],r['X'],r['Y'],r['k']; o=np.r_[0,np.cumsum(r['n'])]; _g['ro']=o
    _g['rt']=tk(r['X'][o[:-1]],r['Y'][o[:-1]]); _g['st']=tk(_g['x'],_g['y'])
def tk(x,y): return (np.floor((np.asarray(x)-X0)/T).astype(int)*1000+np.floor((np.asarray(y)-Y0)/T).astype(int))
def near(k): return [k+a*1000+b for a in(-1,0,1) for b in(-1,0,1)]
def tile(k):
    g=_g; ox,oy=X0+k//1000*T,Y0+k%1000*T
    si=np.flatnonzero(g['st']==k); 
    ri=np.flatnonzero(np.isin(g['rt'],near(k))); bi=np.flatnonzero(np.isin(g['bt'],near(k)))
    lines=[np.c_[g['rX'][g['ro'][i]:g['ro'][i+1]],g['rY'][g['ro'][i]:g['ro'][i+1]]] for i in ri]
    # 길 조각(선분) 나무
    if lines:
        a=np.concatenate([l[:-1] for l in lines]); b=np.concatenate([l[1:] for l in lines]); rk=np.concatenate([np.full(len(l)-1,g['rk'][i]) for l,i in zip(lines,ri)])
    else: a=b=np.zeros((0,2)); rk=np.zeros(0,int)
    segs=shapely.linestrings(np.stack([a,b],1)) if len(a) else np.array([]); rtree=shapely.STRtree(segs)
    n=g['bn'][bi]; idx=np.concatenate([np.arange(g['bo'][i],g['bo'][i+1]) for i in bi]) if len(bi) else np.zeros(0,int)
    P=polys(n,g['bX'][idx],g['bY'][idx]) if len(bi) else np.array([]); ok=shapely.is_valid(P) if len(bi) else np.zeros(0,bool)
    btree=shapely.STRtree(P); pts=shapely.points(g['x'][si],g['y'][si]); inb=np.full(len(si),-1)
    if len(bi):
        q,j=btree.query(pts,predicate='within'); inb[q]=j
    out_b=[]; S=np.zeros((len(si),5)); S[:,0]=g['x'][si]; S[:,1]=g['y'][si]; S[:,3]=0.; S[:,4]=3.
    key=inb.copy(); miss=np.flatnonzero(inb<0)
    if len(miss):
        _,inv=np.unique(np.c_[(g['x'][si][miss]*KM).round(1),(g['y'][si][miss]*KM).round(1)],axis=0,return_inverse=True); key[miss]=len(P)+inv.ravel()
    order=np.argsort(key,kind='stable'); cuts=np.flatnonzero(np.diff(key[order]))+1; fl=g['f'][si]; used=set()
    for grp in (np.split(order,cuts) if len(si) else []):
        kk=key[grp[0]]; c=S[grp[0],:2]
        if kk<len(P): ring=np.c_[g['bX'][g['bo'][bi[kk]]:g['bo'][bi[kk]+1]],g['bY'][g['bo'][bi[kk]]:g['bo'][bi[kk]+1]]]; used.add(kk); lv=max(g['bl'][bi[kk]],g['bh'][bi[kk]]/3.4)
        else:
            # 건물 외곽 자료가 없는 곳: 가까운 길에 나란한 네모
            j=rtree.nearest(shapely.Point(c)) if len(a) else None; ang=0.; dist=99.
            if j is not None: v=b[j]-a[j]; ang=np.arctan2(v[1],v[0]); dist=shapely.distance(segs[j],shapely.Point(c))*KM-WID[rk[j]]/2
            per=max(1,int((fl[grp]==fl[grp].max()).sum())); w=min(30,max(8,3.2*len(grp)**.5+5)); dp=min(w,max(5,2*max(3,dist-1.5))); u=np.array([np.cos(ang),np.sin(ang)])*w/2/KM; q=np.array([-np.sin(ang),np.cos(ang)])*dp/2/KM
            ring=np.array([c-u-q,c+u-q,c+u+q,c-u+q]); lv=0
        ar=ring; br=np.roll(ring,-1,0); area=(ar[:,0]*br[:,1]-br[:,0]*ar[:,1]).sum()
        if area<0: ring=ring[::-1]; ar=ring; br=np.roll(ring,-1,0)
        ln=np.hypot(*(br-ar).T)*KM; mid=(ar+br)/2
        if len(a):
            j=rtree.nearest(shapely.points(mid)); dd=shapely.distance(segs[j],shapely.points(mid))*KM-np.array(WID)[rk[j]]/2
        else: dd=np.zeros(len(ln))
        good=(ln>2.5)&(dd<max(4,dd[ln>2.5].min()+7) if (ln>2.5).any() else ln>0)
        if not good.any(): good=ln==ln.max()
        A,Br,Ln=ar[good],br[good],ln[good]; tot=Ln.sum()
        # 층을 아는 점포는 그 층에, 모르는 점포는 짐작하지 않고 길 높이에 그린다
        fs=fl[grp].copy(); fs[fs==0]=1; top=max(lv,fs.max(),1)
        top=max(top,fs.max()); cum=np.r_[0,np.cumsum(Ln)]
        for f in np.unique(fs):
            w=np.flatnonzero(fs==f); sp=tot/len(w); pos=(np.arange(len(w))+.5)*sp; e=np.clip(np.searchsorted(cum,pos,side='right')-1,0,len(Ln)-1); r=(pos-cum[e])/Ln[e]
            v=(Br[e]-A[e])/np.maximum(Ln[e],.1)[:,None]; nx,ny=v[:,1],-v[:,0]; p=A[e]+(Br[e]-A[e])*r[:,None]
            S[grp[w],0]=p[:,0]+nx*.35; S[grp[w],1]=p[:,1]+ny*.35; S[grp[w],2]=f; S[grp[w],3]=np.arctan2(ny,nx); S[grp[w],4]=np.clip(min(sp*.8,9),1.2,9)
        out_b.append((ring,top*3.4+1,1))
    # 점포 없는 건물(이 타일 것만)
    for i in range(len(bi)):
        if i in used or g['bt'][bi[i]]!=k or not ok[i]: continue
        o=g['bo'][bi[i]]; ring=np.c_[g['bX'][o:o+n[i]],g['bY'][o:o+n[i]]]; ar=ring; br=np.roll(ring,-1,0); area=(ar[:,0]*br[:,1]-br[:,0]*ar[:,1]).sum()
        if abs(area)*5e5<25: continue
        if area<0: ring=ring[::-1]
        lv=max(g['bl'][bi[i]],g['bh'][bi[i]]/3.4); 
        out_b.append((ring,(lv or (2 if abs(area)*5e5<220 else 4))*3.4+1,0))
    # 쓰기: 정수 0.1 m 단위, 타일 가운데 기준(±3.2 km)
    q=lambda v,o: np.clip(((v-o-T/2)*1e4).round(),-32767,32767).astype('<i2')
    mine=[l for l,i in zip(lines,ri) if g['rt'][i]==k]; rkm=[g['rk'][i] for i in ri if g['rt'][i]==k]
    bv=[r[0] for r in out_b]; bvn=np.array([len(v) for v in bv],'<u2'); BV=np.concatenate(bv) if bv else np.zeros((0,2)); RV=np.concatenate(mine) if mine else np.zeros((0,2))
    h=np.array([len(si),len(bv),len(BV),len(mine),len(RV)],'<u4')
    buf=[h, g['ref'][si].astype('<u4'), q(S[:,0],ox),q(S[:,1],oy), bvn, np.array([min(65535,r[1]*10) for r in out_b],'<u2'), q(BV[:,0],ox),q(BV[:,1],oy), np.array([len(l) for l in mine],'<u2'), q(RV[:,0],ox),q(RV[:,1],oy),
         g['g'][si].astype('u1'),S[:,2].astype('i1'),((S[:,3]/(2*np.pi)*256).round().astype(int)%256).astype('u1'),(S[:,4]*20).astype('u1'),np.array([r[2] for r in out_b],'u1'),np.array(rkm,'u1')]
    open(G+f'{k//1000}_{k%1000}.bin','wb').write(b''.join(v.tobytes() for v in buf))
    return k,len(si),len(bv),len(mine),sum(v.nbytes for v in buf)
if __name__=='__main__':
    if sys.argv[1]=='prep': shops(); prep()
    elif sys.argv[1]=='shops': shops()
    else:
        os.makedirs(Rw+'idx',exist_ok=True); load(); from multiprocessing import Pool
        if len(sys.argv)>2:
            lo=[float(v) for v in sys.argv[2].split(',')]; bx=[*world(lo[0],lo[1]),*world(lo[2],lo[3])]; m=(_g['x']>bx[0])&(_g['x']<bx[2])&(_g['y']>bx[1])&(_g['y']<bx[3]); ks=np.unique(_g['st'][m])
        else: ks=np.unique(_g['st'])
        t=time.time(); tot=0
        with Pool(4) as p:
            for i,r in enumerate(p.imap_unordered(tile,ks.tolist())):
                tot+=r[4]
                if len(ks)<30 or i%200==0: print(i,len(ks),r,round(tot/1e6,1),round(time.time()-t),flush=True)
        L=json.load(open(G+'../land.json')); L['street']=' '.join(sorted(f[:-4] for f in os.listdir(G))); json.dump(L,open(G+'../land.json','w'))   # 있는 타일만 청하도록
        print('끝',len(ks),tot/1e6,time.time()-t)
