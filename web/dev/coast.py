# 해안선·땅·군사분계선: 남한은 OSM 해안선, 북한과 이웃 나라는 Natural Earth(공공 영역)
import pickle,json,os,numpy as np,shapely,shapely.ops as so
import shapefile
from geo import *
H=os.path.dirname(os.path.abspath(__file__)); Rw=H+'/../.raw/'; G=H+'/../public/g/'
C=pickle.load(open(Rw+'osm_coast.pkl','rb')); L=[]
for g in C:
    if len(g)>1: X,Y=world(g[:,0],g[:,1]); L.append(shapely.LineString(np.c_[X,Y]))
m=so.linemerge(L); m=list(m.geoms) if hasattr(m,'geoms') else [m]
print('해안선 조각',len(m),sum(l.is_ring for l in m), [ (round(l.length),l.is_ring) for l in sorted(m,key=lambda l:-l.length)[:6]])
view=shapely.box(-2600,-2200,2600,3000)
ne=[]
for f in ('ne_10m_land/ne_10m_land','ne_10m_minor_islands/ne_10m_minor_islands'):
    for s in shapefile.Reader(Rw+'ne/'+f).iterShapes():
        b=s.bbox
        if b[2]<100 or b[0]>157 or b[3]<17 or b[1]>60: continue
        g=shapely.geometry.shape(s.__geo_interface__); g=g.intersection(shapely.box(100,17,157,60)); g=shapely.transform(g,lambda a:np.c_[world(a[:,0],a[:,1])]); ne.append(g.intersection(view))
ne=so.unary_union([shapely.make_valid(g) for g in ne])
dmz=[]
for s in shapefile.Reader(Rw+'ne/ne_10m_admin_0_boundary_lines_land/ne_10m_admin_0_boundary_lines_land').iterShapes():
    g=shapely.geometry.shape(s.__geo_interface__)
    if g.intersects(shapely.box(126.3,37.5,128.6,38.8)): dmz.append(shapely.transform(g,lambda a:np.c_[world(a[:,0],a[:,1])]))
pickle.dump((m,ne,dmz),open(Rw+'coast_w.pkl','wb')); print(ne.geom_type,len(getattr(ne,'geoms',[ne])),len(dmz))
