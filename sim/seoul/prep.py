# joins Seoul open data into two tables: dong x trade and area x trade; run: .venv/bin/python -I seoul/prep.py
import pandas as pd,numpy as np,shapefile,glob,shapely.geometry as sg,shapely
from pyproj import Transformer
rd=lambda f:pd.read_csv(f,encoding='cp949')
X='seoul/x/'
sh=pd.read_pickle(X+'shops.pkl')
t=Transformer.from_crs(4326,5181,always_xy=True)
sh['x'],sh['y']=t.transform(sh['경도'].values,sh['위도'].values)
sh=sh[['행정동코드','시군구명','상권업종대분류명','상권업종소분류명','표준산업분류명','x','y','층정보']].copy()
def shp(d):
    r=shapefile.Reader(glob.glob(X+d+'/*.shp')[0],encoding='utf-8' ,encodingErrors='replace'); print(d,r.shapeType,[f[0] for f in r.fields][1:],len(r)); 
    print(open(glob.glob(X+d+'/*.prj')[0]).read()[:160]); return r
a=shp('area'); d=shp('dong')
print(a.record(0),d.record(0), a.shape(0).bbox, d.shape(0).bbox, sh[['x','y']].describe())
sh.to_pickle(X+'sh.pkl')
s=rd(X+'sales_dong_2025.csv'); print(s['서비스_업종_코드_명'].value_counts().to_dict()); print(s['기준_년분기_코드'].unique())
