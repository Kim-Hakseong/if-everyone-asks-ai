# 구마다 걷는 길의 그물(교차로와 그 사이 길) -> public/g/w/{id}.bin.  사용: graph.py [id ...]
# 등급 1(간선)~6(보행자 길)만 쓴다. 고속도로와 단지 안 길은 뺀다. 가장 큰 덩어리만 남긴다.
import numpy as np, os, sys, json, time
from geo import *
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
H=os.path.dirname(os.path.abspath(__file__)); Rw=H+'/../.raw/'; D=H+'/../public/d/'; G=H+'/../public/g/w/'; os.makedirs(G,exist_ok=True)
r=np.load(Rw+'road_w.npz'); N,X,Y,Kc,REF=[r[k] for k in('n','X','Y','k','ref')]; O=np.r_[0,np.cumsum(N)]
wx0=np.minimum.reduceat(X,O[:-1]); wx1=np.maximum.reduceat(X,O[:-1]); wy0=np.minimum.reduceat(Y,O[:-1]); wy1=np.maximum.reduceat(Y,O[:-1])
def pts(f,kind):
    b=open(f,'rb').read(); n=int(np.frombuffer(b,'<u4',1,4)[0]); lon0,lat0=np.frombuffer(b,'<f8',2,8); mx,my,un=np.frombuffer(b,'<f4',3,24); p=2*n+(-(2*n)&3)
    x=np.frombuffer(b,'<i2',n,48); y=np.frombuffer(b,'<i2',n,48+p); ok=np.ones(n,bool)
    if kind=='d': own=int(np.frombuffer(b,'<u4',1,36)[0]) or n; return world(lon0+x*float(un)/float(mx),lat0+y*float(un)/float(my))+(own,)
    if kind=='p': ok=(np.frombuffer(b,'u1',n,48+2*p+2*(n+(-n&3)))&8)==0
    return world(lon0+x[ok]*float(un)/float(mx),lat0+y[ok]*float(un)/float(my))
def build(i):
    px,py=pts(D+f'points/{i}.bin','p'); cx,cy,own=pts(D+f'demand/{i}.bin','d')
    hx,hy=np.r_[px,cx[:own]],np.r_[py,cy[:own]]   # 구 안. 둘레 3 km의 사람은 큰길로만 온다
    ax,ay=np.r_[px,cx],np.r_[py,cy]
    # 점포나 사람이 있는 300 m 칸과 그 둘레만
    c=.3; occ=np.unique(np.floor(hx/c).astype(int)*100000+np.floor(hy/c).astype(int)); occ=np.unique(np.concatenate([occ+a*100000+b for a in(-1,0,1) for b in(-1,0,1)]))
    x0,x1,y0,y1=ax.min()-.5,ax.max()+.5,ay.min()-.5,ay.max()+.5
    w=np.flatnonzero((Kc>=1)&(Kc<=6)&(wx1>x0)&(wx0<x1)&(wy1>y0)&(wy0<y1)); mx,my=(wx0[w]+wx1[w])/2,(wy0[w]+wy1[w])/2
    w=w[(np.isin(np.floor(mx/c).astype(int)*100000+np.floor(my/c).astype(int),occ))|(Kc[w]<=4)]
    # 점: 좌표(0.1 m)로 같은 점을 찾는다
    seg=np.concatenate([np.arange(O[k],O[k+1]-1) for k in w]); cls=np.repeat(Kc[w],N[w]-1)
    ins=(X>x0)&(X<x1)&(Y>y0)&(Y<y1); m=ins[seg]&ins[seg+1]; seg,cls=seg[m],cls[m]   # 틀 밖으로 나가는 조각은 뺀다
    q=lambda k: (np.round((X[k]-x0)*1e4).astype(np.int64)<<24)|np.round((Y[k]-y0)*1e4).astype(np.int64)
    qa,qb=q(seg),q(seg+1); un,first=np.unique(np.r_[qa,qb],return_index=True); al=np.r_[seg,seg+1][first]; a=np.searchsorted(un,qa); b=np.searchsorted(un,qb); nx,ny=X[al],Y[al]
    m=a!=b; a,b,cls=a[m],b[m],cls[m]; lo,hi=np.minimum(a,b),np.maximum(a,b); _,u=np.unique(lo*len(un)+hi,return_index=True); a,b,cls=a[u],b[u],cls[u]
    n=len(un); _,lab=connected_components(coo_matrix((np.ones(len(a)),(a,b)),(n,n)),directed=False); big=np.argmax(np.bincount(lab)); m=lab[a]==big; a,b,cls=a[m],b[m],cls[m]
    # 갈림길이 아닌 점을 이어 붙인다
    deg=np.bincount(np.r_[a,b],minlength=n); adj=[[] for _ in range(n)]
    for e,(p,q_) in enumerate(zip(a.tolist(),b.tolist())): adj[p].append((q_,e)); adj[q_].append((p,e))
    used=np.zeros(len(a),bool); E=[]; key=(deg!=2)&(deg>0)
    def walk(s,t,e):
        P=[s,t]; used[e]=True; c0=cls[e]; L=np.hypot(nx[s]-nx[t],ny[s]-ny[t])
        while not key[t] and L<.22:   # 긴 길은 0.22 km마다 끊어 집과 가게를 붙일 자리를 남긴다
            nxt=[z for z in adj[t] if not used[z[1]]]
            if not nxt: break
            z,e=nxt[0]; used[e]=True; L+=np.hypot(nx[t]-nx[z],ny[t]-ny[z]); c0=min(c0,cls[e]); t=z; P.append(t)
        key[t]=True; E.append((P,L,c0)); return t
    st=np.flatnonzero(key).tolist()
    while st:
        s=st.pop()
        for z,e in adj[s]:
            if not used[e]:
                t=walk(s,z,e)
                if deg[t]==2: st.append(t)
    for e in np.flatnonzero(~used):
        if not used[e]:
            key[a[e]]=True; t=walk(a[e],b[e],e)
    ends=np.unique([v for P,_,_ in E for v in (P[0],P[-1])]); ix=np.full(n,-1); ix[ends]=np.arange(len(ends))
    import shapely
    geo=[]; 
    for P,L,c0 in E:
        g=np.c_[nx[P],ny[P]]
        if len(P)>2: g=np.array(shapely.LineString(g).simplify(.0025).coords)
        geo.append(g)
    ox,oy=(x0+x1)/2,(y0+y1)/2
    A=np.array([ix[P[0]] for P,_,_ in E],'<u4'); B=np.array([ix[P[-1]] for P,_,_ in E],'<u4'); L=np.array([l for _,l,_ in E],'<f4'); C=np.array([c for _,_,c in E],'u1'); gn=np.array([len(g) for g in geo],'<u2'); g=np.concatenate(geo)
    hd=np.zeros(8,'<f4'); hd[0],hd[1]=ox,oy; h=np.array([len(ends),len(E),len(g),0],'<u4')
    sc=max(1e-4*2,max(x1-x0,y1-y0)/2/32000); hd[2]=sc; q16=lambda v,o:np.round((v-o)/sc).astype('<i2')
    pad=lambda z:z+b'\0'*(-len(z)%4)
    out=h.tobytes()+hd.tobytes()+q16(nx[ends],ox).tobytes()+q16(ny[ends],oy).tobytes()+A.tobytes()+B.tobytes()+pad((L*1e4).clip(0,65535).astype('<u2').tobytes())+pad(gn.tobytes())+q16(g[:,0],ox).tobytes()+q16(g[:,1],oy).tobytes()+C.tobytes()
    open(G+i+'.bin','wb').write(out); return len(w),len(ends),len(E),len(g),len(out)
ids=sys.argv[1:] or [d['id'] for d in json.load(open(D+'districts.json'))['districts'] if d['measured'] and os.path.exists(D+f"points/{d['id']}.bin")]
for i in ids:
    t=time.time(); print(i,build(i),round(time.time()-t,1),flush=True)
