"""행정동 polygons + population (행안부 2026-11) + WorldPop 100 m grid -> tmp/dongs.json, tmp/cells.npz (computed split of official dong totals)"""
import json,csv,numpy as np,tifffile,shapely,duckdb
from shapely.geometry import shape
G=json.load(open('raw/geo/dong.geojson'))['features']
pop={}
R=list(csv.reader(open('raw/15097972/f0.csv',encoding='cp949'))); H=R[0]
mi=H.index('0세남자'); fi=H.index('0세여자')
def bands(v): return [sum(v[a:a+5]) for a in range(0,85,5)]+[sum(v[85:])]   # 18 bands: 0-4 ... 80-84, 85+
for r in R[1:]:
    v=[int(x or 0) for x in r[mi:fi]]; w=[int(x or 0) for x in r[fi:]]
    pop[r[0]]=dict(name=r[4],sg=r[3],sd=r[2],tot=int(r[5]),m=bands(v),f=bands(w))
dm={a:b for a,b in duckdb.sql("select sg,did from 'tmp/districts.parquet'").fetchall()}
D=[];P=[]
for f in G:
    p=f['properties']; c=p['adm_cd2']; g=shapely.make_valid(shape(f['geometry'])); q=pop.get(c)
    D.append(dict(code=c,sg=c[:5],did=dm.get(c[:5]),name=(q or {}).get('name') or p['adm_nm'].split(' ')[-1],pop=q and q['tot'],m=q and q['m'],f=q and q['f'])); P.append(g)
codes={d['code'] for d in D}; by={d['code']:d for d in D}
# branch offices (출장소) have their own population row but no polygon: added to the eup/myeon they belong to
for k,v in pop.items():
    if k in codes: continue
    t=by.get(k[:7]+'000') or next((x for x in D if x['sg']==k[:5] and v['name'].startswith(x['name'])),None) or next((x for x in D if x['sg']==k[:5] and (x['name']==''.join(c for c in v['name'] if not c.isdigit()))),None) or (by.get('4824051000') if k=='4824089000' else None)
    if t is None: print('  still without polygon',k,v['name'],v['sg'],v['tot']); continue
    t['pop']=(t['pop'] or 0)+v['tot']; t['m']=[a+b for a,b in zip(t['m'] or [0]*18,v['m'])]; t['f']=[a+b for a,b in zip(t['f'] or [0]*18,v['f'])]; codes.add(k)
miss=[(k,v['name'],v['tot']) for k,v in pop.items() if k not in codes]; print('population rows without polygon',len(miss),sum(x[2] for x in miss),miss[:30])
print('polygons without population',[(d['code'],d['name']) for d in D if d['pop'] is None][:30],'no district',[d['code'] for d in D if d['did'] is None][:10])
with tifffile.TiffFile('raw/worldpop/kor2026.tif') as t:
    pg=t.pages[0]; A=pg.asarray(); sx,sy=pg.tags['ModelPixelScaleTag'].value[:2]; tie=pg.tags['ModelTiepointTag'].value; x0,y0=tie[3],tie[4]
A=np.where(np.isfinite(A)&(A>0),A,0).astype('f4'); print('grid',A.shape,sx,sy,x0,y0,'sum',A.sum())
j,i=np.nonzero(A); w=A[j,i]; X=x0+(i+.5)*sx; Y=y0-(j+.5)*sy; print('populated pixels',len(w))
tr=shapely.STRtree(P); pt=shapely.points(X,Y); a,b=tr.query(pt,predicate='within'); d=np.full(len(w),-1); d[a]=b
o=np.nonzero(d<0)[0]
if len(o): n=tr.query_nearest(pt[o],max_distance=.01,all_matches=False); d[o[n[0]]]=n[1]
k=d>=0; print('pixels outside every dong',(~k).sum(),'people',w[~k].sum())
d,w,i,j,X,Y=d[k],w[k],i[k],j[k],X[k],Y[k]
# 2x2 pixels -> one cell (about 150 x 185 m), per dong; official total spread by the grid's weights
key=d.astype('i8')*10**10+(j//2).astype('i8')*10**5+(i//2); u,inv=np.unique(key,return_inverse=True)
W=np.bincount(inv,w); CX=np.bincount(inv,w*X)/W; CY=np.bincount(inv,w*Y)/W; CD=(u//10**10).astype(int)
# drop the thin tail: per dong keep the strongest cells that hold 98.5 % of its grid weight, then rescale to the official total
o=np.lexsort((-W,CD)); cs=np.cumsum(W[o]); st=np.r_[0,np.nonzero(np.diff(CD[o]))[0]+1]; base=np.zeros(len(o)); base[st]=np.r_[0,cs[st[1:]-1]]; base=np.maximum.accumulate(base)
tt=np.bincount(CD,W,minlength=len(D)); keep=np.zeros(len(o),bool); keep[o]=(cs-base-W[o])<.985*tt[CD[o]]; print('cells before the cut',len(o),'after',keep.sum())
S0=tt; CX,CY,CD,W=CX[keep],CY[keep],CD[keep],W[keep]
S=np.bincount(CD,W,minlength=len(D)); T=np.array([x['pop'] or 0 for x in D],float)
none=[(D[q]['code'],D[q]['name'],T[q]) for q in range(len(D)) if S[q]==0 and T[q]>0]; print('dongs without populated pixel',none)
C=W*T[CD]/S[CD]
ex=[]; 
for q in range(len(D)):
    if S[q]==0 and T[q]>0: r=P[q].representative_point(); ex.append((r.x,r.y,q,T[q]))
if ex: e=np.array(ex); CX=np.r_[CX,e[:,0]]; CY=np.r_[CY,e[:,1]]; CD=np.r_[CD,e[:,2].astype(int)]; C=np.r_[C,e[:,3]]
ratio=np.where((T>0)&(S>0),S0/np.maximum(T,1),np.nan); print('grid/official per dong: median %.2f p10 %.2f p90 %.2f'%tuple(np.nanpercentile(ratio,[50,10,90])))
# population weighted centre of each dong
sw=np.bincount(CD,C,minlength=len(D)); cx=np.bincount(CD,C*CX,minlength=len(D)); cy=np.bincount(CD,C*CY,minlength=len(D))
for q,x in enumerate(D):
    if sw[q]>0: x['x'],x['y']=cx[q]/sw[q],cy[q]/sw[q]
    else: r=P[q].representative_point(); x['x'],x['y']=r.x,r.y
print('cells',len(C),'people',C.sum()); np.savez('tmp/cells.npz',x=CX,y=CY,d=CD,p=C); json.dump(D,open('tmp/dongs.json','w'),ensure_ascii=False)
# shops: dong by point; coordinates outside their own district
m=duckdb.sql("select did,idx,lon,lat,coalesce(hd,'') hd from 'tmp/master.parquet' order by did,idx").fetchnumpy()
pt=shapely.points(m['lon'],m['lat']); a,b=tr.query(pt,predicate='within'); sd=np.full(len(pt),-1); sd[a]=b
o=np.nonzero(sd<0)[0]; n=tr.query_nearest(pt[o],max_distance=.02,all_matches=False); sd[o[n[0]]]=n[1]
dd=np.array([x['did'] or '' for x in D]+['']); wrong=(dd[sd]!=m['did'].astype(str)); print('shops',len(pt),'whose point lies in another district than their address',wrong.sum(),'without dong',(sd<0).sum())
np.savez('tmp/shopdong.npz',d=sd,wrong=wrong)
