"""Seoul licence registers (서울 열린데이터광장, 인허가 정보) -> tmp/lic.parquet: name, status, dates, area, address, WGS84 point"""
import duckdb,csv
from pyproj import Transformer
c=duckdb.connect(); c.execute("set threads=4; set memory_limit='5GB'"); c.execute("create table l(kind varchar,id varchar,nm varchar,status varchar,opened varchar,closed varchar,area double,jibun varchar,road varchar,typ varchar,x double,y double,upd varchar)")
for i,k in {'OA-16094':'food','OA-16095':'cafe','OA-16063':'beauty','OA-16480':'clinic','OA-16142':'gym','OA-16007':'vet'}.items():
    f=f'raw/seoul/lic/{i}.csv'; u=f'tmp/{i}.csv'
    with open(f,encoding='cp949',errors='replace') as a,open(u,'w') as b:
        for x in a: b.write(x)
    cols=[r[0] for r in c.execute(f"describe select * from read_csv('{u}',all_varchar=true)").fetchall()]; g=lambda n:f'"{n}"' if n in cols else 'null'
    c.execute(f"""insert into l select '{k}',"관리번호","사업장명","영업상태명","인허가일자","폐업일자",try_cast({g('소재지면적')} as double),"지번주소","도로명주소",{g('업태구분명')},try_cast("좌표정보(X)" as double),try_cast("좌표정보(Y)" as double),{g('최종수정일자')} from read_csv('{u}',all_varchar=true,ignore_errors=true)""")
    import os; os.remove(u)
print(c.execute("select kind,status,count(*),max(opened),max(closed),max(upd),median(area) from l group by 1,2 order by 1,3 desc").fetchall())
with open('raw/seoul/lic/OA-23037.csv',encoding='cp949',errors='replace') as a,open('tmp/re.csv','w') as b: b.write(a.read())
c.execute("""insert into l select 'realty',"시스템등록번호","사업자상호",case when "상태구분"='영업중' then '영업/정상' else "상태구분" end,null,null,null,"주소","주소",'중개',null,null,null from read_csv('tmp/re.csv',all_varchar=true,ignore_errors=true)""")
r=c.execute("select rowid,x,y from l where x is not null").fetchnumpy(); lon,lat=Transformer.from_crs(5174,4326,always_xy=True).transform(r['x'],r['y'])
import numpy as np,polars as pl; pl.DataFrame(dict(r=r['rowid'],lon=lon,lat=lat)).write_parquet('tmp/ll.parquet')
c.execute("copy (select l.* exclude(x,y),lon,lat from l left join 'tmp/ll.parquet' t on t.r=l.rowid) to 'tmp/lic.parquet'(format parquet)")
