# demand -> shops -> sales: fit on training districts, test on held-out ones. run: OMP_NUM_THREADS=4 .venv/bin/python -I seoul/fit.py
import pandas as pd,numpy as np,shapefile,glob,shapely.geometry as sg,shapely,json,sys
from scipy.spatial import cKDTree
X='seoul/x/'; rd=lambda f:pd.read_csv(f,encoding='cp949')
# Seoul trade name -> register trade names (join by hand; trades whose meaning differs are left out)
M={'한식음식점':['백반/한정식','돼지고기 구이/찜','소고기 구이/찜','국/탕/찌개류','국수/칼국수','냉면/밀면','횟집','해산물 구이/찜','닭/오리고기 구이/찜','족발/보쌈','곱창 전골/구이','복 구이/찜','전/부침개','기타 한식 음식점'],
'커피-음료':['카페'],'분식전문점':['김밥/만두/분식'],'편의점':['편의점'],'슈퍼마켓':['슈퍼마켓'],'미용실':['미용실'],'의약품':['약국'],'치과의원':['치과의원'],'한의원':['한의원'],
'일반의원':['내과/소아과 의원','피부/비뇨기과 의원','정형/성형외과 의원','안과 의원','이비인후과 의원','산부인과 의원','신경/정신과 의원','일반외과 의원','기타 의원'],
'치킨전문점':['치킨'],'제과점':['빵/도넛'],'세탁소':['세탁소'],'중식음식점':['중국집'],'일식음식점':['일식 회/초밥','일식 면 요리','일식 카레/돈가스/덮밥','기타 일식 음식점'],'양식음식점':['경양식','파스타/스테이크'],'호프-간이주점':['요리 주점','생맥주 전문'],
'패스트푸드점':['버거','피자','토스트/샌드위치/샐러드'],'화장품':['화장품 소매업'],'노래방':['노래방'],'안경':['안경렌즈 소매업'],'당구장':['당구장'],'피부관리실':['피부 관리실'],'네일숍':['네일숍'],'육류판매':['정육점'],'화초':['꽃집'],'반찬가게':['반찬/식료품 소매업'],
'일반교습학원':['입시·교과학원'],'스포츠클럽':['헬스장'],'핸드폰':['핸드폰 소매업'],'철물점':['철물/공구 소매업'],'PC방':['PC방'],'자동차수리':['자동차 정비소'],'일반의류':['여성 의류 소매업','남성 의류 소매업','기타 의류 소매업'],'서적':['서점'],'골프연습장':['골프 연습장'],'청과상':['채소/과일 소매업'],'시계및귀금속':['시계/귀금속 소매업']}
def load():
    sh=pd.read_pickle(X+'sh.pkl'); names=set(sh['상권업종소분류명']); 
    for k,v in M.items():
        for n in v:
            if n not in names: print('missing in register',k,n)
    r=shapefile.Reader(glob.glob(X+'dong/*.shp')[0],encoding='utf-8'); D=[]
    P=[sg.shape(s.__geo_interface__).buffer(0) for s in r.shapes()]
    for i,rec in enumerate(r.records()): D.append((int(rec[0]),rec[1],P[i].centroid.x,P[i].centroid.y,P[i].area))
    D=pd.DataFrame(D,columns=['c','n','x','y','a']).set_index('c')
    def pop(f,cols):
        p=rd('seoul/raw/'+f); p=p[p['기준_년분기_코드'].between(20251,20254)].groupby('행정동_코드')[cols].mean(); return p
    p=pop('pop_res_dong.csv',['총_상주인구_수','연령대_10_상주인구_수','연령대_20_상주인구_수','연령대_30_상주인구_수','연령대_40_상주인구_수','연령대_50_상주인구_수','연령대_60_이상_상주인구_수']); w=pop('pop_work_dong.csv',['총_직장_인구_수']); f=pop('pop_float_dong.csv',['총_유동인구_수'])
    D['res']=p['총_상주인구_수'];D['old']=p['연령대_60_이상_상주인구_수']/p['총_상주인구_수'];D['work']=w['총_직장_인구_수'];D['flo']=f['총_유동인구_수']/90
    D=D.fillna({'res':0,'work':0,'flo':0,'old':0.25}); tr=shapely.STRtree(P); 
    q=tr.query(shapely.points(sh.x.values,sh.y.values),predicate='within'); di=np.full(len(sh),-1); di[q[0]]=q[1]; sh['di']=di; sh['gu']=np.where(di>=0,(D.index.values[di]//1000),0)
    ar=shapefile.Reader(glob.glob(X+'area/*.shp')[0],encoding='utf-8'); AP=[sg.shape(s.__geo_interface__).buffer(0) for s in ar.shapes()]
    A=pd.DataFrame([(int(q[2]),q[0],q[3],int(q[6])) for q in ar.records()],columns=['c','kind','n','gu'])
    q=shapely.STRtree(AP).query(shapely.points(sh.x.values,sh.y.values),predicate='within'); ai=np.full(len(sh),-1); ai[q[0]]=q[1]; sh['ai']=ai
    # finer cells: 250 m grid inside each dong, people spread evenly (no finer open source used here)
    G=[]
    for i,pg in enumerate(P):
        x0,y0,x1,y1=pg.bounds; gx,gy=np.meshgrid(np.arange(x0+125,x1,250),np.arange(y0+125,y1,250)); pt=shapely.points(gx.ravel(),gy.ravel()); m=shapely.contains(pg,pt)
        c=np.c_[gx.ravel()[m],gy.ravel()[m]] if m.any() else np.array([[pg.centroid.x,pg.centroid.y]])
        G+= [(a,b,i) for a,b in c]
    G=np.array(G); 
    sales=rd(X+'sales_dong_2025.csv').groupby(['행정동_코드','서비스_업종_코드_명'])[['당월_매출_금액','당월_매출_건수']].mean().reset_index(); sales.columns=['c','k','won','n']
    sa=rd(X+'sales_area_2025.csv').groupby(['상권_코드','서비스_업종_코드_명'])[['당월_매출_금액','당월_매출_건수']].mean().reset_index(); sa.columns=['c','k','won','n']
    return sh,D,A,G,sales,sa
if __name__=='__main__':
    import pickle
    r=load(); pickle.dump(r,open(X+'joined.pkl','wb')); sh,D,A,G,s,sa=r
    print(len(sh),(sh.di<0).sum(),(sh.ai<0).mean(),len(D),len(G),s.shape,sa.shape); print(D.describe()); print(s.groupby('k')[['won','n']].sum().sort_values('won').tail(12))
