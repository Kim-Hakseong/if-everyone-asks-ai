"""raw registers -> tmp/master.parquet: every shop once, with district, trade id, floor, size, stable order (trade,id) inside a district."""
import duckdb,json,re,sys,os
sys.path.insert(0,'scripts'); import trades as T
c=duckdb.connect(); c.execute("set threads=4; set memory_limit='5GB'")
c.execute("create table tid(k varchar,i utinyint)"); c.executemany("insert into tid values(?,?)",list(T.ID.items()))
def norm(x): return f"regexp_replace(lower({x}),'[^0-9a-z가-힣]','','g')"
c.create_function('flr',lambda s:floor(s),['VARCHAR'],'TINYINT',null_handling='special')
def floor(s):
    if not s: return 0
    s=s.strip().upper()
    m=re.fullmatch(r'(?:B|지하|-)(\d{1,2})층?',s)
    if m: return -min(int(m[1]),9)
    if s in('지','지하','B','지층'): return -1
    m=re.fullmatch(r'0?(\d{1,3})층?',s)
    if not m: return 0
    n=int(m[1])
    if n>=101 and n%100<=60: n//=100   # room number written as floor
    return n if 1<=n<=80 else 0
# 1 register without its medical classes (Q1 is replaced by the HIRA register), without pure duplicates
c.execute(f"""create table s as select *, lower(replace(nm||coalesce(br,''),' ','')) n, {norm('nm')} nn, flr(fl) f from 'tmp/shops.parquet'""")
raw=c.execute("select count(*) from s").fetchone()[0]
c.execute("""create table med as select * from s where c1='Q1' and c3<>'Q10402'"""); c.execute("delete from s where c1='Q1' and c3<>'Q10402'")
q1=c.execute("select count(*) from med").fetchone()[0]
c.execute("""create table d as select * exclude(r) from (select *, row_number() over (partition by sg,nn,coalesce(road,jibun),c1, case when f=0 then mf else f end order by (f<>0)::int desc,(br is not null)::int desc,id) r
  from (select *, max(f) over (partition by sg,nn,coalesce(road,jibun),c1) mf from s)) where r=1""")
dd=c.execute("select count(*) from d").fetchone()[0]
c.execute(f"""create table a as select id,nm,coalesce(br,'') br,nn,sg,sdn,sgn,hd,hdn,bdn,coalesce(road,jibun) addr,coalesce(bld,'') bld,lon,lat,f,0::utinyint size,'S' src,c3,{T.CASE} k,'' homepage from d""")
# 2 HIRA
c.execute("create table h0 as select * from read_csv('tmp/hira/1.csv',all_varchar=true)")
c.execute("create table dep as select 암호화요양기호 hid,진료과목코드명 dep,try_cast(\"과목별 전문의수\" as int) n from read_csv('tmp/hira/5.csv',all_varchar=true)")
DEP={'피부과':'dermatology','정형외과':'orthopedics','이비인후과':'ent','소아청소년과':'pediatrics','안과':'ophthalmology','산부인과':'obgyn','성형외과':'plastic-surgery','비뇨의학과':'urology','정신건강의학과':'mental'}
W=[('성형','plastic-surgery'),('피부','dermatology'),('정형외과','orthopedics'),('이비인후','ent'),('소아','pediatrics'),('아동병원','pediatrics'),('안과','ophthalmology'),('산부인과|여성의원|여성병원','obgyn'),('비뇨','urology'),('정신|마음','mental'),('재활의학|통증|신경외과','rehab'),('내과|가정의학|외과|신경과|영상의학','')]
rows=c.execute("""select 암호화요양기호,요양기관명,종별코드명 from h0""").fetchall()
sp={}
for h,d,n in c.execute("select hid,dep,n from dep where n>0").fetchall(): sp.setdefault(h,{})[d]=n
def tr(h,nm,t):
    if t in('치과의원','치과병원'): return 'services-health-dental'
    if t in('한의원','한방병원'): return 'services-health-oriental'
    if t=='요양병원': return 'services-care-senior'
    if t in('종합병원','상급종합'): return 'hospital-general'
    if t=='정신병원': return 'services-health-mental'
    if t in('보건소','보건지소','보건진료소','보건의료원','조산원'): return 'health-public'
    for w,k in W:
        if re.search(w,nm): return ('services-health-'+k) if k else ('clinic-general' if t=='의원' else 'hospital-general')
    s=sp.get(h,{})
    if s:
        d,n=max(s.items(),key=lambda x:x[1])
        if d in DEP: return 'services-health-'+DEP[d]
        if d in('재활의학과','마취통증의학과','신경외과'): return 'services-health-rehab'
    return 'clinic-general' if t=='의원' else 'hospital-general'
c.execute("create table ht(hid varchar,k varchar)"); 
import csv
with open('tmp/ht.csv','w',newline='') as f: csv.writer(f).writerows([(h,tr(h,nm,t)) for h,nm,t in rows])
c.execute("insert into ht select * from read_csv('tmp/ht.csv',header=false,all_varchar=true)")
c.execute(f"""create table h as select 암호화요양기호 id,요양기관명 nm,{norm('요양기관명')} nn,주소 addr,try_cast("좌표(X)" as double) lon,try_cast("좌표(Y)" as double) lat,읍면동 bdn,
  flr(regexp_extract(주소,'((?:지하 ?)?[0-9]{{1,2}})층',1)) f,least(coalesce(try_cast(총의사수 as int),0),255)::utinyint size,k,coalesce(병원홈페이지,'') homepage,
  split_part(주소,' ',1) w1,split_part(주소,' ',2) w2,split_part(주소,' ',3) w3, 종별코드명 kind from h0 join ht on hid=암호화요양기호""")
sg=c.execute("select distinct sg,sdn,sgn from d").fetchall(); M={}
for g,sd,sn in sg: M[(sd,sn)]=g
R=[]
for i,w1,w2,w3 in c.execute("select id,w1,w2,w3 from h").fetchall():
    g=M.get((w1,w2+' '+w3)) or M.get((w1,w2)) or (M.get((w1,'세종특별자치시')) if w1.startswith('세종') else None); R.append((i,g))
with open('tmp/hg.csv','w',newline='') as f: csv.writer(f).writerows([(a,b or '') for a,b in R])
c.execute("create table hg as select column0 id,column1 sg from read_csv('tmp/hg.csv',header=false,all_varchar=true)")
print('HIRA without district',c.execute("select count(*) from hg where sg is null or sg=''").fetchone())
# district and dong from the nearest register shop when the address does not give it; floors from the register by name in the same district
c.execute("""create table hs as select h.*,hg.sg from h join hg using(id) where hg.sg<>''""")
c.execute("""create table fl as select sg,nn,max(f) f,any_value(hd) hd,any_value(hdn) hdn,any_value(id) sid,count(distinct road) n from med group by 1,2""")
c.execute("""create table sgx as select distinct sg,sdn,sgn from d""")
c.execute("""insert into a select hs.id,hs.nm,'',hs.nn,hs.sg,sgx.sdn,sgx.sgn,case when fl.n=1 then fl.hd end,case when fl.n=1 then fl.hdn end,hs.bdn,hs.addr,'',hs.lon,hs.lat,case when hs.f<>0 then hs.f when fl.n=1 then fl.f else 0 end,hs.size,'H',hs.kind,hs.k,hs.homepage
 from hs join sgx using(sg) left join fl on fl.sg=hs.sg and fl.nn=hs.nn""")
noco=c.execute("select count(*) from a where lon is null or lon not between 124 and 132 or lat not between 33 and 39.5").fetchone()[0]
c.execute("delete from a where lon is null or lon not between 124 and 132 or lat not between 33 and 39.5")
# 3 districts: GenRank unit or the plain sigungu
regs=[r for r in json.load(open('../cache/meta/regions.json'))['regions'] if r['level'] in('sigungu','sido')]; sido={r['id']:r['name_ko'] for r in regs if r['level']=='sido'}
used=set(); dm=[]
for r in regs:
    if r['level']!='sigungu': continue
    sd=sido[r['parent_id']]; al={'광주광역시':'전남광주통합특별시','전라남도':'전남광주통합특별시','경기':'경기도'}
    sd2=al.get(sd,sd); hit=[g for g,s,n in sg if s==sd2 and (n==r['name_ko'] or n.startswith(r['name_ko']+' '))]
    if not hit: print('NO SIGUNGU FOR',r['slug'],sd,r['name_ko'])
    for g in hit: dm.append((g,r['slug'],sd,r['name_ko'],True)); used.add(g)
for g,s,n in sg:
    if g not in used: dm.append((g,'k'+g,s,n,False))
c.execute("create table dm(sg varchar,did varchar,sido varchar,dname varchar,measured boolean)"); c.executemany("insert into dm values(?,?,?,?,?)",dm)
c.execute("""create table m as select a.*,i trade,did,sido,dname,measured,(row_number() over(partition by did order by i,a.id)-1)::int idx from a join tid on tid.k=a.k join dm using(sg)""")
c.execute("copy (select * exclude(k),k from m order by did,idx) to 'tmp/master.parquet'(format parquet,compression zstd)")
c.execute("copy dm to 'tmp/districts.parquet'(format parquet)")
st=dict(register_rows=raw,register_medical_rows_replaced=q1,register_after_dedup=dd,duplicates_removed=raw-q1-dd,hira_rows=c.execute("select count(*) from h0").fetchone()[0],without_coordinates=noco,total=c.execute("select count(*) from m").fetchone()[0],ids_unique=c.execute("select count(distinct id) from m").fetchone()[0],districts=len(set(x[1] for x in dm)),measured=len({x[1] for x in dm if x[4]}),floor_known=c.execute("select sum((f<>0)::int) from m").fetchone()[0])
print(st); json.dump(st,open('tmp/shops_stats.json','w'))
print(c.execute("select k,count(*) from m group by 1 order by 2 desc").fetchall())
print(c.execute("select did,count(*) from m where measured group by 1 order by 2 desc limit 5").fetchall())
