# 국토 전체 불빛: 400 m 칸(land.bin), 100 m 칸(64 km 타일). 칸마다 실제 점포 수. 합계 = 전체 점포 수.
import numpy as np, os, json
from geo import *
H=os.path.dirname(os.path.abspath(__file__)); G=H+'/../public/g/'
S=np.load(H+'/../.raw/shops_w.npz'); x,y,g=S['x'],S['y'],S['g']  # street.py shops가 만든 것
X0,Y0=-280.,-360.; S=700.   # 16비트 격자 원점과 폭(km)
def cells(c):
    ix=np.floor((x-X0)/c).astype(np.int64); iy=np.floor((y-Y0)/c).astype(np.int64); key=iy*100000+ix
    k,inv,n=np.unique(key,return_inverse=True,return_counts=True)
    # 칸의 가운데가 아니라, 그 칸에 있는 한 점포의 실제 자리에 놓는다(가운데에 놓으면 바둑판이 보인다)
    p=np.empty(len(k),int); o=np.random.default_rng(7).permutation(len(x)); p[inv[o]]=o; cx,cy=x[p],y[p]
    h=np.zeros((len(k),8),np.int32); np.add.at(h,(inv,g),1)
    return cx,cy,n,h
meta=dict(x0=X0,y0=Y0,size=S,total=len(x),bbox=[float(x.min()),float(y.min()),float(x.max()),float(y.max())])
def pack(cx,cy,n,h,path):
    # u16 x, u16 y, u16 n, u8 우세 업종, u8 둘째 업종  (열 단위로 나눠 담아 압축이 잘 되게)
    o=np.argsort(-h,axis=1); a=[((cx-X0)/S*65535).round().astype('<u2'),((cy-Y0)/S*65535).round().astype('<u2'),np.minimum(n,65535).astype('<u2'),(o[:,0]+o[:,1]*16).astype('u1')]
    open(path,'wb').write(b''.join(v.tobytes() for v in a)); return len(cx)
c=cells(.4); assert c[2].sum()==len(x)
# 밝은 칸부터: 앞부분만 받아도 전체 모양이 나온다
o=np.argsort(-c[2],kind='stable'); c=[v[o] for v in c]
meta['land']=pack(*c,G+'land.bin')
c=cells(.1); T=64.; tx=np.floor((c[0]-X0)/T).astype(int); ty=np.floor((c[1]-Y0)/T).astype(int); meta['mid']={}
for k in sorted(set(zip(tx.tolist(),ty.tolist()))):
    s=(tx==k[0])&(ty==k[1]); meta['mid'][f'{k[0]}_{k[1]}']=pack(*[v[s] for v in c],G+f'mid_{k[0]}_{k[1]}.bin')
meta['midSize']=T
# 건물 자리마다 한 점(16 km 타일)
_,inv,n=np.unique(np.round(np.c_[x,y],5),axis=0,return_inverse=True,return_counts=True); inv=inv.ravel(); cx=np.bincount(inv,x)/n; cy=np.bincount(inv,y)/n; h=np.zeros((len(n),8),np.int32); np.add.at(h,(inv,g),1)
T2=16.; tx=np.floor((cx-X0)/T2).astype(int); ty=np.floor((cy-Y0)/T2).astype(int); meta['spot']={}; os.makedirs(G+'b',exist_ok=True); o=np.lexsort((cy,cx,ty,tx)); k=tx[o]*1000+ty[o]; cut=np.r_[0,np.flatnonzero(np.diff(k))+1,len(k)]
for a,b in zip(cut[:-1],cut[1:]):
    i,j=divmod(int(k[a]),1000); q=o[a:b]; f=lambda v,o0: np.clip((v-o0)/T2*65535,0,65535).round().astype('<u2'); w=np.argsort(-h[q],axis=1)
    open(G+f'b/{i}_{j}.bin','wb').write(b''.join(v.tobytes() for v in [f(cx[q],X0+i*T2),f(cy[q],Y0+j*T2),np.minimum(n[q],65535).astype('<u2'),(w[:,0]+w[:,1]*16).astype('u1')])); meta['spot'][f'{i}_{j}']=int(b-a)
meta['spotSize']=T2; print('건물 자리',len(n),len(meta['spot']))
json.dump(meta,open(G+'land.json','w')); print(meta['land'],sum(meta['mid'].values()),{k:v for k,v in meta.items() if k not in('mid','spot')})
