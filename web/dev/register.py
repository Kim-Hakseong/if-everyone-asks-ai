# 상가(상권)정보 zip -> .raw/shops.parquet (그림과 국토 전체 불빛 층에 쓰는 열만)
import zipfile, polars as pl, re, sys, os
H=os.path.dirname(os.path.abspath(__file__)); R=H+'/../.raw/'
z=zipfile.ZipFile(H+'/../../data/raw/15083033/f0.zip'); out=[]
for i in z.infolist():
    if not i.filename.endswith('.csv'): continue
    d=pl.read_csv(z.read(i),infer_schema=False,columns=['상가업소번호','상호명','지점명','상권업종소분류코드','상권업종소분류명','시군구코드','시군구명','행정동코드','행정동명','도로명','도로명주소','건물관리번호','층정보','경도','위도'])
    d=d.with_columns(pl.col('경도').cast(pl.Float64,strict=False),pl.col('위도').cast(pl.Float64,strict=False)); out.append(d); print(i.filename[-14:],d.height,flush=True)
d=pl.concat(out); print(d.height, d.null_count().to_dicts()[0]); print(d['층정보'].value_counts(sort=True).head(30).rows())
d.write_parquet(R+'shops.parquet')
