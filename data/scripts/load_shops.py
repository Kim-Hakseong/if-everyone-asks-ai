"""15083033 zip -> tmp/shops.parquet (all columns we use, text codes kept as text)"""
import zipfile,os,glob,duckdb
R='raw/15083033'; T='tmp/shops'
z=zipfile.ZipFile(f'{R}/f0.zip')
k=0
for i in z.infolist():
    if i.filename.endswith('.csv'):
        k+=1; p=f'{T}/{k:02d}.csv'
        with z.open(i) as a, open(p,'wb') as b:
            while (c:=a.read(1<<22)): b.write(c)
c=duckdb.connect(); c.execute("set threads=4; set memory_limit='5GB'")
c.execute(f"""create table s as select "상가업소번호" id,"상호명" nm,"지점명" br,"상권업종대분류코드" c1,"상권업종중분류코드" c2,"상권업종소분류코드" c3,"상권업종소분류명" c3n,"상권업종중분류명" c2n,"표준산업분류코드" ksic,"표준산업분류명" ksicn,"시도코드" sd,"시도명" sdn,"시군구코드" sg,"시군구명" sgn,"행정동코드" hd,"행정동명" hdn,"법정동명" bdn,"지번주소" jibun,"건물명" bld,"도로명주소" road,"건물관리번호" bno,"동정보" dong,"층정보" fl,"호정보" ho,try_cast("경도" as double) lon,try_cast("위도" as double) lat
 from read_csv('{T}/*.csv',all_varchar=true,header=true,quote='"',escape='"',ignore_errors=false)""")
print(c.execute("select count(*),count(distinct id),sum((lon is null)::int),min(lon),max(lon),min(lat),max(lat) from s").fetchall())
c.execute("copy (select * from s order by sg,id) to 'tmp/shops.parquet' (format parquet, compression zstd)")
print(c.execute("select sdn,sd,count(*) from s group by all order by 3 desc").fetchall())
print(c.execute("select fl,count(*) n from s group by 1 order by 2 desc limit 40").fetchall())
print(c.execute("select c1,c2,c2n,c3,c3n,count(*) n from s group by all order by c3").fetchall())
for p in glob.glob(T+'/*.csv'): os.remove(p)
