# OSM(Geofabrik 추출본) -> .raw/osm_{roads,buildings,coast,water}.pkl  좌표는 경위도
import osmium, pickle, os, sys, time, numpy as np
H=os.path.dirname(os.path.abspath(__file__)); R=H+'/../.raw/'
HW={'motorway':0,'trunk':1,'primary':2,'secondary':3,'tertiary':4,'unclassified':5,'residential':5,'living_street':5,'pedestrian':6,'service':7,'footway':8,'steps':8,'path':9}
roads=[];bld=[];coast=[];water=[];t=time.time()
def geo(w): return np.array([(n.lon,n.lat) for n in w.nodes if n.location.valid()],dtype=np.float64)
def num(s):
    try: return float(str(s).split(';')[0].replace('m','').strip())
    except: return 0.
for o in osmium.FileProcessor(R+'kr.osm.pbf',osmium.osm.NODE|osmium.osm.WAY).with_locations().with_filter(osmium.filter.EntityFilter(osmium.osm.WAY)):
    T=o.tags
    if 'highway' in T:
        k=HW.get(T['highway'].replace('_link',''))
        if k is not None and k<9 and T.get('area')!='yes': roads.append((k,np.array([n.ref for n in o.nodes],dtype=np.int64),geo(o),T.get('name','')))
    elif 'building' in T:
        if o.is_closed(): bld.append((num(T.get('building:levels','0')),num(T.get('height','0')),geo(o)))
    elif T.get('natural')=='coastline': coast.append(geo(o))
    elif (T.get('natural')=='water' or T.get('waterway')=='riverbank') and o.is_closed(): water.append(geo(o))
print(len(roads),len(bld),len(coast),len(water),time.time()-t)
for n,v in dict(roads=roads,buildings=bld,coast=coast,water=water).items(): pickle.dump(v,open(R+f'osm_{n}.pkl','wb'),protocol=5)
