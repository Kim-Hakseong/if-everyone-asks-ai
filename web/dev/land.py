# 땅 면(삼각형)과 해안선·휴전선 줄 -> coast.bin
import pickle,json,os,numpy as np,shapely,shapely.ops as so,mapbox_earcut as ec
from geo import *
H=os.path.dirname(os.path.abspath(__file__)); G=H+'/../public/g/'
m,ne,dmz=pickle.load(open(H+'/../.raw/coast_w.pkl','rb'))
main=max(m,key=lambda l:l.length); a,b=main.coords[0],main.coords[-1]; print(a,b)
sk=shapely.make_valid(shapely.Polygon(main.coords)); isl=[shapely.make_valid(shapely.Polygon(l)) for l in m if l.is_ring]
sk=so.unary_union([sk]+isl)
# 이웃 땅: Natural Earth에서 남한 해안선이 닿는 곳을 뺀 나머지
w,e=(a,b) if a[0]<b[0] else (b,a); f=(e[1]-w[1])/(e[0]-w[0])
south=shapely.Polygon([(-300,w[1]+f*(-300-w[0])),(w[0],w[1]),(e[0],e[1]),(410,e[1]+0),(410,-90),(120,-250),(120,-400),(-300,-400)])
other=ne.difference(south); land=so.unary_union([sk.buffer(.02),other.buffer(.05)])
near=shapely.box(-420,-460,560,420); parts=[]
for p in getattr(land,'geoms',[land]): parts.append(p if p.intersects(near) and p.area<1e5 else p)
def thin(p):   # 먼 나라 해안은 거칠게
    if not p.intersects(near): return p.simplify(1.5)
    return p
land=so.unary_union([thin(p) for p in parts])
def out(tol,amin):
    V=[];I=[];Ls=[]; nv=0; g=land.simplify(tol)
    for p in getattr(g,'geoms',[g]):
        if p.geom_type!='Polygon' or p.area<amin: continue
        for r in [p.exterior]+[r for r in p.interiors if shapely.Polygon(r).area>amin]: Ls.append(np.array(r.coords))
        # 둥근 지구에 붙도록 바둑판으로 잘라 삼각형을 만든다(가까운 곳 50 km, 먼 곳 100 km)
        x0,y0,x1,y1=p.bounds; c=50. if p.intersects(near) and p.area<3e5 else 100.
        shapely.prepare(p)
        for i in range(int(np.floor(x0/c)),int(np.ceil(x1/c))):
            for j in range(int(np.floor(y0/c)),int(np.ceil(y1/c))):
                q=shapely.box(i*c,j*c,(i+1)*c,(j+1)*c)
                if not p.intersects(q): continue
                q=p.intersection(q) if not p.contains(q) else q
                for t in getattr(q,'geoms',[q]):
                    if t.geom_type!='Polygon' or t.area<1e-3: continue
                    rs=[np.array(t.exterior.coords)[:-1]]+[np.array(r.coords)[:-1] for r in t.interiors]; v=np.concatenate(rs)
                    I.append(ec.triangulate_float64(v,np.cumsum([len(r) for r in rs]).astype(np.uint32))+nv); V.append(v); nv+=len(v)
    return np.concatenate(V),np.concatenate(I),Ls
V,I,Ls=out(.12,.3); print('면 꼭짓점',len(V),'삼각형',len(I)//3,'줄',len(Ls))
D=[np.array(l.coords) for q in dmz for l in getattr(q,'geoms',[q])]; D=[l for l in D if l[:,1].min()>100 and l[:,1].max()<330]
seg=np.array([len(l) for l in Ls],'<u4'); L=np.concatenate(Ls); ds=np.array([len(l) for l in D],'<u4'); DL=np.concatenate(D) if D else np.zeros((0,2))
h=np.array([len(V),len(I),len(seg),len(L),len(ds),len(DL)],'<u4')
open(G+'coast.bin','wb').write(h.tobytes()+V.astype('<f4').tobytes()+I.astype('<u4').tobytes()+seg.tobytes()+L.astype('<f4').tobytes()+ds.tobytes()+DL.astype('<f4').tobytes())
print(os.path.getsize(G+'coast.bin'),h)
