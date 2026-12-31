"""Join: every entity that an AI named -> one shop of the register, or a reason why not.  match.py <week> [district ...]  -> tmp/match/<week>/<district>.json
Conservative by design: an unsure name stays unmatched."""
import bisect,json,re,glob,os,sys,collections,duckdb
from rapidfuzz import fuzz
sys.path.insert(0,'scripts'); import trades as T
W=sys.argv[1]; ONLY=sys.argv[2:]
MEDT={i for n,i in T.ID.items() if n.startswith('services-health-') or n in('clinic-general','hospital-general','services-care-senior')}
KEY={v:k for k,v in T.ID.items()}
POOL={t[0]:{T.ID[t[0]],*[T.ID[x] for x in t[2]]} for t in T.T}
RULE={t[0]:t[3] for t in T.T}
FOOD={T.ID[k] for k in T.ID if k.startswith('places-dining') or k=='places-cafes'}
for k in list(POOL):
    if k.startswith('places-dining') : POOL[k]|=FOOD
    if k=='places-cafes': POOL[k]|={T.ID['places-dining'],T.ID['places-dining-western']}
    if k.startswith('services-health-') and k!='services-health-opticians': POOL[k]|={i for n,i in T.ID.items() if (n.startswith('services-health-') and n!='services-health-opticians') or n in('clinic-general','hospital-general','services-care-senior','health-public')} 
    if k.startswith('services-beauty-'): POOL[k]|={i for n,i in T.ID.items() if n.startswith('services-beauty-') or n in('clinic-general','services-health-dermatology','services-health-plastic-surgery','services-health-oriental')}
    if k.startswith('services-education-'): POOL[k]|={i for n,i in T.ID.items() if n.startswith('services-education-') or n.startswith('edu-')}
    if k.startswith('services-legal') or k.startswith('services-professional'): POOL[k]|={T.ID[x] for x in('services-legal','services-legal-scriveners','services-professional-accounting','services-professional-labor','office')}
    if k.startswith('services-pets-'): POOL[k]|={T.ID[x] for x in('services-pets-vets','services-pets-grooming','services-pets-boarding','shop-pet')}
    if k.startswith('services-auto-'): POOL[k]|={T.ID[x] for x in('services-auto-repair','services-auto-wash','services-auto-tires','shop-car')}
    if k.startswith('services-fitness-'): POOL[k]|={i for n,i in T.ID.items() if n.startswith('services-fitness-') or n=='sports-other'}
    if k.startswith('services-home-'): POOL[k]|={i for n,i in T.ID.items() if n.startswith('services-home-') or n in('repair-home','shop-home')}
    if k=='places-study-cafes': POOL[k]|={T.ID['places-cafes'],T.ID['edu-other'],T.ID['play']}
_V={1:5,3:7,10:11,15:11}
def ph(s):   # spelling that sounds the same: ㅐ=ㅔ, ㅒ=ㅖ, ㅙ=ㅞ=ㅚ
    o=[]
    for ch in s:
        c=ord(ch)-0xAC00
        if 0<=c<11172 and (c//28)%21 in _V: c=(c//588)*588+_V[(c//28)%21]*28+c%28; ch=chr(c+0xAC00)
        o.append(ch)
    return ''.join(o)
def N(s): return ph(N0(s))
def N0(s): return re.sub(r'[^0-9a-z가-힣]','',s.lower().replace('&','앤') if '&' in s and re.search('[가-힣]',s) else s.lower())
MED=[(a,b) for a,b in [(r'치과교정과치과의원$|치과교정과의원$|교정치과의원$','교정치과'),(r'치과(의원|병원)$','치과'),(r'한방병원$','한의원'),(r'(과)(의원|병원)$',r'\1'),(r'동물(의료센터|메디컬센터|메디컬|병원|의원|클리닉)$','동물'),(r'(건강검진센터|종합검진센터|검진센터|의원|병원|클리닉|메디컬센터|의료센터)$','')]]
SUF=[(r'(미용실|헤어샵|헤어살롱|헤어)$','헤어'),(r'(네일샵|네일숍|네일아트)$','네일'),(r'(공인중개사사무소|공인중개사무소|부동산중개사무소|부동산중개|공인중개사|공인중개|부동산)$','부동산'),(r'(필라테스|요가)(스튜디오|센터|학원)?$',r'\1'),(r'(휘트니스|피트니스|헬스장|헬스클럽|헬스|짐|gym|fitness|pt|피티|퍼스널트레이닝|휘트니스pt|짐pt)(센터|클럽|샵|스튜디오|앤필라테스|필라테스)?$','짐'),(r'(스크린골프|골프연습장|스크린골프장|골프아카데미|스크린|골프클럽|골프)$','골프'),(r'(손세차장|셀프세차장|세차장|디테일링|디테일링샵|광택)$','세차'),(r'(왁싱샵|왁싱스튜디오|왁싱)$','왁싱'),(r'(사진관|포토스튜디오|스튜디오|사진|studio)$','포토'),(r'(플라워샵|플라워|꽃집|꽃배달)$','플라워'),(r'(스터디카페|독서실)$','스터디'),(r'(영어|수학|미술|음악|어학|입시)?학원$',r'\1'),(r'(교습소|아카데미)$',''),(r'(세무회계|세무회계사무소|세무사사무소|세무사|회계법인|세무법인)$','세무'),(r'(법률사무소|변호사사무소|변호사|법무법인)$','법률'),(r'(공인노무사사무소|노무사사무소|노무법인|노무사)$','노무'),(r'(합동법무사사무소|법무사합동사무소|법무사사무소|법무사)$','법무'),(r'(동물미용실|애견미용실|애견미용|애견샵|애견호텔|애견유치원)$','펫'),(r'(커피로스터스|로스터리카페|로스터리|로스터스|베이커리카페|커피숍|커피|coffee|카페|cafe)$','')]
LEG=re.compile(r'^(주식회사|유한회사|노무법인|법무법인유한|법무법인|세무법인|회계법인|건축사사무소|법률사무소)(?=.{2})')
DEPT=re.compile(ph(r'(?<=병원|의원|재단)(내과|외과|정형외과|신경외과|성형외과|피부과|산부인과|소아과|소아청소년과|안과|이비인후과|비뇨의학과|비뇨기과|치과|정신건강의학과|재활의학과|신경과|종합|건강검진센터|검진센터|건강증진센터|종합검진센터)+$'))
PRE=re.compile(ph(r'^(의료법인|학교법인|재단법인|사회복지법인|사단법인)?.{0,12}?(대학교의과대학|의과대학부속|의과대학|대학교부속|대학교|의료재단|복지재단|재단|학원)(?=.{4,})'))
LAT=dict(zip('abcdefghijklmnopqrstuvwxyz','에이 비 씨 디 이 에프 지 에이치 아이 제이 케이 엘 엠 엔 오 피 큐 알 에스 티 유 브이 더블유 엑스 와이 제트'.split()))
SAME=[(ph(a),ph(b)) for a,b in [('고려대학교의과대학부속','고대'),('고려대학교','고대'),('고려대','고대'),('대구한의대학교부속','대구한의대'),('대구한의대학교','대구한의대'),('한림대학교',''),('소아청소년과','소아과'),('마취통증의학과','통증의학과'),('비뇨의학과','비뇨기과'),('정신건강의학과','정신과'),('정신의학과','정신과'),('대학교병원','대병원'),('대학교치과병원','대치과병원'),('치과교정과치과','교정치과'),('치과교정과','교정치과'),('치과보철과치과','치과'),('국민건강보험공단일산병원','일산병원'),('국민건강보험일산병원','일산병원'),('차의과학대학교부속',''),('차의과학대학교',''),('cha의과학대학교',''),('여성병원','병원')]]
def canon(s):
    s=DEPT.sub('',s)
    for a,b in SAME: s=s.replace(a,b)
    s=re.sub(r'(?<![a-z])[a-z]{1,3}(?![a-z])',lambda q:ph(''.join(LAT[c] for c in q[0])),s)
    m=LEG.match(s)
    if m: s=s[m.end():]+{'노':'노무법인','법':'법무법인','세':'세무법인','회':'세무법인'}.get(m[1][0],'')
    for a,b in MED:
        t=re.sub(a,b,s)
        if t!=s and len(t)>=2: s=t; break
    for a,b in SUF:
        t=re.sub(a,b,s)
        if t!=s and len(t)>=2: s=t; break
    return s
MED=[(ph(a),ph(b)) for a,b in MED]; SUF=[(ph(a),ph(b)) for a,b in SUF]; DEPT_=None
BR=re.compile(r'^(.*?)([가-힣0-9a-z]{0,8}?(?:본점|지점|직영점|호점|역점|점))$')
def split_name(raw):
    """-> list of (core variants), branch hint text"""
    par=' '.join(re.findall(r'[(\[（]([^)\]）]*)[)\]）]',raw)); s=re.sub(r'[(\[（][^)\]）]*[)\]）]',' ',raw).strip(); tok=s.split(); br=''
    if len(tok)>1 and re.search(r'(점|호점|센터|캠퍼스|분원|본원|지사|분사무소|지점|본사)$',tok[-1]) and len(tok[-1])<=9 and not re.search(r'(검진|의료|메디컬|휘트니스|피트니스)센터$',tok[-1]): br=tok[-1]; tok=tok[:-1]
    return ' '.join(tok),br,par,s
GEN=re.compile(ph(r'^(연세|서울|우리|제일|하나|삼성|현대|중앙|미소)?(이비인후과|정형외과|피부과|소아과|소아청소년과|안과|산부인과|비뇨기과|비뇨의학과|치과|한의원|한방병원|성형외과|내과|외과|의원|병원|통증의학과|네일|헤어|카페|커피|식당|부동산|공인중개사|동물병원|동물|필라테스|요가|짐|골프|포토|스튜디오|플라워|꽃집|세차|왁싱|수학|영어|미술|음악|어학원|학원|베이커리|국밥|칼국수|횟집|갈비|김밥|떡볶이|치킨|미용실|세무|법률|노무|법무|스터디|펫)?(의원|병원)?$'))
def variants(raw,places):
    base,br,par,s=split_name(raw); out={}
    def add(x,w):
        for y,p in((N(x),0),(canon(N(x)),2)):
            if len(y)>=2 and out.get(y,0)<w-p and (w>=97 or not GEN.match(y)): out[y]=w-p
    add(s,100); add(base,97)
    q=re.match(r'^(.*(?:의원|병원|치과|한의원|피부과|이비인후과|정형외과|소아과|소아청소년과|안과|산부인과|비뇨기과|클리닉)) (\S+)$',base)
    if q and not re.search(r'(의원|병원|과|센터|클리닉|닥터|에스테틱)$',q[2]): add(q[1],96); br=br or q[2]
    if q and q[2]=='나만의닥터': add(q[1],96)
    tok=base.split()
    if len(tok)>1:
        if N(tok[0]) in places: add(' '.join(tok[1:]),93)
        if N(tok[-1]) in places: add(' '.join(tok[:-1]),94); br=br or tok[-1]
    b=N(base)
    for p in sorted(places,key=len,reverse=True):
        if b.startswith(p) and len(b)-len(p)>=3: add(b[len(p):],88); break
    for p in sorted(places,key=len,reverse=True):
        if b.endswith(p) and len(b)-len(p)>=3: add(b[:-len(p)],88); br=br or p; break
    if br=='' :
        m=re.match(r'^(.{2,}?)((?:[가-힣]{2,5}?)(?:본점|직영점|역점|점))$',b)
        if m and any(q in m[2] for q in places if len(q)>1): add(m[1],92); br=m[2]
    if par and not re.search(r'[동구시역점]$|\d',par) and len(N(par))>=3: add(par,85)
    return out,N(br),N(par)
def road(s): return [re.sub(r'\s','',x) for x in re.findall(r'((?:[가-힣A-Za-z0-9·]+(?:대로|로|길))\s?(?:\d+번?[가나다라]?길)?\s?(?:지하\s?)?\d+(?:-\d+)?)(?!\s?(?:년|월|일|시|분|명|개|층|번 출구|호선))',s) if not re.search(r'(으로|대로|로)\d+$',re.sub(r'\s','',x)) or re.search(r'(대로|로|길)\d',re.sub(r'\s','',x))]
def ctx(texts,name):
    """text right after each mention, until the next line or 160 characters"""
    out=[]; nm=re.sub(r'[(\[（].*?[)\]）]','',name).strip(); pat=r'\s*'.join(map(re.escape,re.sub(r'\s','',nm)))
    for t in texts:
        for m in list(re.finditer(pat,t,re.I))[:3]: out.append(t[max(0,m.start()-10):m.end()+170])
    return ' '.join(out)
def xx_(a,s):   # short name, but the longer written form with its second spelling is the same too: 셉(Sep) = 셉(sep)
    a=N(a); return len(a)>=4 and a in(N(s[2]),N(s[2]+s[3]))
con=duckdb.connect(); con.execute("set threads=4")
regs={r['slug']:r for r in json.load(open('../cache/meta/regions.json'))['regions']}; byid={r['id']:r for r in regs.values()}
def load(where): return con.execute(f"select did,idx,nm,br,addr,trade,hdn,bdn,bld,f,size,id,lon,lat from 'tmp/master.parquet' where {where} order by did,idx").fetchall()
SD=collections.defaultdict(list)
for d,s in con.execute("select distinct did,sido from 'tmp/districts.parquet'").fetchall(): SD[s].append(d)
SIDO={d:s for s,l in SD.items() for d in l}
_g={}
NOSHOP=re.compile(ph(r'^(나만의닥터|땡큐닥|캐시닥|똑딱|닥톡|달빛어린이병원|인모드|울쎄라|써마지|토스|굿닥|하이닥|메디스캔|119|응급의료포털|이젠|손닥터|네이버|카카오|구글|네이버예약|네이버지도|카카오맵|강남언니|바비톡|굿닥|모두닥|똑닥|여신티켓|숨고|당근|배달의민족|캐치테이블|테이블링|내일배움카드|건강보험심사평가원|국세청|국민건강보험공단|대한변호사협회|법률구조공단|대한법률구조공단|블루리본|미쉐린가이드|챗gpt|chatgpt|유튜브|인스타그램|다방|직방|호갱노노|네이버부동산|크몽|오늘의집|집닥|마이리얼트립|야놀자|여기어때)(예약|지도|맵|앱|플레이스|블로그)?$'))
LTR={'커피숍':'places-cafes','다방':'places-cafes','까페':'places-cafes','과자점':'places-cafes','전통찻집':'places-cafes','아이스크림':'places-cafes','떡카페':'places-cafes','라이브카페':'places-cafes','한식':'places-dining-korean','중국식':'places-dining-chinese','일식':'places-dining-japanese','횟집':'places-dining-japanese','경양식':'places-dining-western','패밀리레스트랑':'places-dining-western','일반미용업':'services-beauty-hair','피부미용업':'services-beauty-skincare','네일아트업':'services-beauty-nails','메이크업업':'services-beauty-lashes','치과의원':'services-health-dental','한의원':'services-health-oriental','의원':'clinic-general','중개':'services-realestate-agents'}
KTR={'food':'places-dining','cafe':'places-cafes','beauty':'services-beauty-hair','gym':'services-fitness-gyms','vet':'services-pets-vets','clinic':'clinic-general','realty':'services-realestate-agents'}
_L={}
def lic(gu):
    if not _L:
        for id,nm,st,op,cl,ar,ji,ro,ty,k,lo,la in con.execute("select id,nm,status,opened,closed,area,jibun,road,typ,kind,lon,lat from 'tmp/lic.parquet' where nm is not null").fetchall():
            a=ro or ji or ''; g=re.search(r'서울특별시 (\S+구)',a)
            if g and ty not in('편의점','푸드트럭','출장조리','이동조리'): _L.setdefault(g[1],[]).append((None,'L:'+id,nm,'',a,T.ID[LTR.get(ty,KTR[k])],'',(re.search(r'\(([가-힣0-9]+[동가])',a) or [0,''])[1],'',0,0,id,lo,la,st,(op or '').strip(),(cl or '').strip(),ar,k))
    return _L.get(gu,[])
_lo={}
def lic_out():
    if not _lo:
        lic('')
        for g,l in _L.items():
            for x in l:
                if x[14]=='영업/정상':
                    for v in {canon(N(x[2])),N(x[2])}:
                        if len(v)>=3: _lo.setdefault(v,set()).add((g,x[5],x[4]))
    return _lo
def global_index():
    if _g: return _g
    for did,idx,nm,br,tr in con.execute("select did,idx,nm,br,trade from 'tmp/master.parquet' where trade<100 or trade in(100,101,102)").fetchall():
        for v in {canon(N(nm)),canon(N(nm+br))}:
            if len(v)>=3: _g.setdefault(v,[]).append((did,idx,tr))
    return _g
def run(slug):
    reg=regs[slug]; S=load(f"did='{slug}'"); n0=len(S); LL=lic(reg['name_ko']) if slug.startswith('seoul-') else []; S=S+[x for x in LL if x[14]=='영업/정상']; CL=collections.defaultdict(list)
    for x in LL:
        if x[14]=='폐업' and x[16]>='2015':
            for k in {canon(N(x[2]))}: CL[k].append(x)
    fs=sorted(glob.glob(f'../cache/w{W}/{slug}/*.json')); 
    if not fs: return None
    pl={N(x) for x in [reg['name_ko'],reg['name_ko'][:-1] if len(reg['name_ko'])>2 else reg['name_ko'],*reg['aliases'],byid[reg['parent_id']]['name_ko'],*byid[reg['parent_id']]['aliases'][:1]] if x}
    for x in reg['name_ko'].split(): pl|={N(x),N(x[:-1]) if len(x)>2 else N(x)}
    dongs={s[6] for s in S[:n0] if s[6]}|{s[7] for s in S[:n0] if s[7]}
    for d in dongs: pl|={N(d),N(re.sub(r'\d*동$|읍$|면$|\d가$','',d))}
    pl={p for p in pl if len(p)>=2}; pl|={p+'역' for p in list(pl)}
    ix=collections.defaultdict(dict)
    def put(k,i,w):
        if len(k)>=2 and ix[k].get(i,0)<w: ix[k][i]=w
    for i,s in enumerate(S):
        full=s[2]+s[3]; n=N(s[2]); put(N(full),i,100); put(n,i,99); put(canon(N(full)),i,97); put(canon(n),i,97)
        if s[5] in MEDT:
            q_=PRE.sub('',n)
            if q_!=n: put(q_,i,96); put(canon(q_),i,95)
        v,_,_=variants(s[2]+(' '+s[3] if s[3] else ''),pl)
        for k,w in v.items(): put(k,i,min(w,96))
    keys=list(ix); skeys=sorted(k for k in ix if len(k)>=3); bylen=collections.defaultdict(list)
    for k in keys:
        if len(k)>=4: bylen[k[:2]].append(k)
    sfx=collections.Counter(k[z_:] for k in skeys for z_ in range(0,max(1,len(k)-2)))   # how many names here end with these words: 정육식당, 스크린골프 ... are no names of their own
    addr=collections.defaultdict(list)
    for i,s in enumerate(S):
        m=re.search(r'([가-힣A-Za-z0-9·]+(?:대로|로|길))\s?(\d+번?[가나다라]?길)?\s?(?:지하 ?)?(\d+(?:-\d+)?)',s[4] or '')
        if m: addr[(m[1]+(m[2] or '')+m[3])].append(i)
    out={}
    for f in fs:
        q=json.load(open(f)); tk=os.path.basename(f)[:-5]
        if 'responses' not in q: continue
        pool=POOL[tk]; own={T.ID[tk],*[T.ID[x] for x in next(t for t in T.T if t[0]==tk)[2]]}; ent={}
        texts=[r['response_text'] or '' for r in q['responses']]
        for r in q['responses']:
            for e in r['entities']: ent.setdefault(e['id'],dict(id=e['id'],slug=e['slug'],name=e['name'],m={}))['m'][r['model_id']]=e['rank']
        res=[]
        for e in ent.values():
            v,br,par=variants(e['name'],pl); c=ctx(texts,e['name']); rd=set(road(c)); cn=N(c); cand={}
            for k,w in v.items():
                for i,w2 in ix.get(k,{}).items():
                    sc=min(w,w2); 
                    if sc>cand.get(i,(0,))[0]: cand[i]=(sc,k)
            fuzzy=False
            if not any(S[i][5] in pool for i in cand):
                for k,w in v.items():
                    if len(k)<4 or w<92: continue
                    for k2 in bylen.get(k[:2],()):
                        if abs(len(k2)-len(k))>3: continue
                        r=fuzz.ratio(k,k2)
                        ext=len(min(k,k2,key=len))>=4 and (k.startswith(k2) or k2.startswith(k)) and tk[:15]!='services-health' and sfx[min(k,k2,key=len)]<4
                        if ext: r=97
                        if r>=86 or (len(min(k,k2,key=len))>=4 and (k.startswith(k2) or k2.startswith(k))):
                            for i,w2 in ix[k2].items():
                                if S[i][5] in pool: cand.setdefault(i,(min(w,w2,r)-(8 if ext else 12),k2)); fuzzy=True
            # the register often adds words behind the name (district, menu), an answer often adds a place before it: accepted only if one single shop of the very trade fits
            if tk[:15]!='services-health' and not any(S[i][5] in pool for i in cand):
                for k,w in v.items():
                    if w<92 or len(k)<3 or GEN.match(k) or k in pl: continue
                    a_=bisect.bisect_left(skeys,k); hit=set()
                    while a_<len(skeys) and skeys[a_].startswith(k):
                        hit|={i for i,w2 in ix[skeys[a_]].items() if S[i][5] in own and w2>=96}; a_+=1
                        if len(hit)>12: break
                    ad_={(road(S[i][4] or '') or [S[i][4]])[0] for i in hit}
                    if hit and len(ad_)==1: cand.setdefault(min(hit),(88 if len(k)==3 else 86,k+'+')); fuzzy=True; break
                    for z_ in range(1,len(k)-3):
                        k2=k[z_:]
                        if k2 in ix and not GEN.match(k2) and k2 not in pl and sfx[k2]<4:
                            hit={i for i,w2 in ix[k2].items() if S[i][5] in own and w2>=97}; ad_={(road(S[i][4] or '') or [S[i][4]])[0] for i in hit}
                            if hit and len(ad_)==1: cand.setdefault(min(hit),(86,k2+'+')); fuzzy=True
                            break
            # an address in the answer: any shop of the right trade at that address whose name is similar
            for a in rd:
                for i in addr.get(a,()):
                    if S[i][5] in pool and i not in cand:
                        r=max(fuzz.partial_ratio(k,canon(N(S[i][2]))) if len(k)>=3 and len(N(S[i][2]))>=3 else 0 for k in v) if v else 0
                        if r>=75: cand[i]=(72,'addr')
            L=[]
            for i,(sc,k) in cand.items():
                s=S[i]; ex=[]; p=sc
                if s[5] in own: p+=6
                elif s[5] in pool: p+=2
                else: p-=25
                if i>=n0: p-=1.5
                full=N(s[2]+s[3])
                if br and len(br)>1:
                    bb=re.sub(r'(본점|지점|직영점|호점|역점|점)$','',br)
                    if br in full or (len(bb)>1 and bb in full): p+=8; ex.append('branch')
                    elif s[3] or re.search(r'점$',s[2]): p-=22
                    elif len(bb)>1 and (bb in N(s[4] or '') or bb.rstrip('역') in N((s[6] or '')+(s[7] or ''))): p+=4; ex.append('branch~dong')
                    if 'branch' not in ex and 'branch~dong' not in ex and not s[3] and len(bb)>1 and bb.rstrip('역') not in pl and len(global_index().get(canon(N(s[2])),()))>=2: p-=16; ex.append('other branch?')
                ra=road(s[4] or '')
                if rd:
                    if ra and ra[0] in rd: p+=22; ex.append('address')
                    elif ra and any(x.split('길')[0]==ra[0].split('길')[0] for x in rd): p+=3
                    elif k!='addr' : p-=8; ex.append('address differs')
                dg=[N(x) for x in(s[6],s[7]) if x]
                if any(len(re.sub(r'\d*(동|가)$','',x))>1 and re.sub(r'\d*(동|가)$','',x) in cn for x in dg): p+=4; ex.append('dong')
                L.append((p,i,k,ex))
            L.sort(key=lambda x:(-x[0],x[1])); r=dict(e,s=None,why=None,score=0); short=min((len(k) for k in v),default=0)
            if L and L[0][1]>=n0:   # licence entry chosen: is the same shop in the register under a slightly different name in the same building?
                p,i,k,ex=L[0]; m_=re.search(r'([가-힣A-Za-z0-9·]+(?:대로|로|길))\s?(\d+번?[가나다라]?길)?\s?(?:지하 ?)?(\d+(?:-\d+)?)',S[i][4] or ''); a_=canon(N(S[i][2])); best=None
                for j in addr.get(m_[1]+(m_[2] or '')+m_[3],()) if m_ else ():
                    if j>=n0 or S[j][5] not in pool: continue
                    b_=canon(N(S[j][2]+S[j][3])); b2=canon(N(S[j][2])); 
                    for z_ in(b_,b2):
                        lo,hi=sorted((a_,z_),key=len); q_=100 if a_==z_ else 95 if len(lo)>=2 and (hi.startswith(lo) or hi.endswith(lo)) and lo not in pl else fuzz.ratio(a_,z_) if len(lo)>=4 else 0
                        if q_>=84 and (best is None or q_>best[0]): best=(q_,j)
                if best: L.insert(0,(p+.5,best[1],k,ex+['register twin'])); L=[x for x in L if x[1]!=i]
            if L:
                p,i,k,ex=L[0]; k=k if len(k)>2 or not xx_(e['name'],S[i]) else k+'__'; same=[x for x in L if x[0]>=p-3 and x[1]!=i and S[x[1]][5] in pool]; intrade=S[i][5] in pool; xn=N(re.sub(r'[(（].*?[)）]','',e['name'])); exact=len(xn)>=4 and xn in(N(S[i][2]),N(S[i][2]+S[i][3])) and sum(1 for x in L if x[0]>=p-3)==1
                need=94 if len(k)<=2 else 90 if len(k)==3 else 86
                if 'address' in ex: need-=14
                ad=lambda q:(road(S[q][4] or '') or [S[q][4]])[0]; diff={ad(x[1]) for x in same if not(i<n0<=x[1])}|{ad(i)}
                if not intrade and 'address' not in ex and not exact: 
                    r.update(why='other_trade',near=[S[i][2]+' '+S[i][3],KEY[S[i][5]]],score=p)
                elif p<need and not(exact and not intrade): r.update(why='unsure',near=[S[i][2]+' '+S[i][3],S[i][4]],score=p)
                elif len(diff)>1:
                    r.update(why='several',n=len(diff),cand=[x[1] for x in [L[0]]+same][:12],score=p)
                else: r.update(s=S[i][1],score=p,by=('address' if 'address' in ex else 'fuzzy' if fuzzy else 'name'),ex=ex,reg=(S[i][2]+' '+S[i][3]).strip(),addr=S[i][4],rt=KEY[S[i][5]],lic=S[i][11] if i>=n0 else None)
            if r['s'] is None and r['why'] in(None,'unsure','other_trade') and CL:
                hit=[x for k,w in v.items() if len(k)>=3 and w>=92 for x in CL.get(k,()) if x[5] in pool]
                if hit: x=max(hit,key=lambda x:x[16]); r.update(why='closed',closed=x[16],opened=x[15],creg=x[2],caddr=x[4])
            if r['s'] is None and NOSHOP.match(N(re.sub(r'[(（].*','',e['name']))): r['why']='not_a_shop'
            if r['s'] is None and r['why'] is None and tk.startswith(('services-legal','services-professional')) and re.fullmatch(r'(대표 ?)?[가-힣]{2,4} ?(세무사|변호사|노무사|법무사|회계사)?',e['name'].strip()): r['why']='person'
            pid=next((z[1] for t in texts for z in [re.search(re.escape(e['name'])+r'[^\n\]]{0,6}\]?\(https://map\.naver\.com/p/entry/place/(\d+)',t)] if z),None); r['np']=pid
            if r['s'] is None: r['v']=max(v,key=v.get) if v else ''; r['ctx']=c[:260]; r['rd']=sorted(rd)[:3]
            res.append(r)
        # one shop named twice under two entity ids is one shop: kept, both point to it
        for r in res:
            if r['why'] in(None,) and r['s'] is not None: continue
            if r['why'] in('several','closed','not_a_shop','person'): continue
            g=global_index(); hits=[]
            vv,_,_=variants(r['name'],pl)
            for k,w in vv.items():
                if len(k)>=3 and w>=88: hits+=[h for h in g.get(k,()) if h[2] in pool and h[0]!=slug]
            if not hits and slug.startswith('seoul-'):
                lo={h[0] for k,w in vv.items() if len(k)>=3 and w>=88 for h in lic_out().get(k,()) if h[1] in pool and h[0]!=reg['name_ko']}
                if 0<len(lo)<=3: r['why']='outside'; r['where']=sorted(lo); continue
            hs=sorted(set(hits)); near=[h for h in hs if SIDO.get(h[0])==SIDO.get(slug)]
            if RULE[tk]=='none' : r['why']='no_register'
            elif near and len({h[0] for h in near})<=3: r['why']='outside'; r['where']=sorted({h[0] for h in near}); r['oidx']=[[h[0],h[1]] for h in near][:3]
            elif hs and len(hs)<=2 and len(r['v'])>=4: r['why']='far'; r['where']=sorted({h[0] for h in hs})
            elif len(hs)>8: r['why']='chain_elsewhere'
            elif r['why'] is None: r['why']='not_found'
        out[tk]=dict(q=q['question']['slug'],text=q['question']['text'],week=q['week_start'],asked=len(q['responses']),surfaces={r['model_id']:len(r['entities']) for r in q['responses']},ent=res)
    return out
if __name__=='__main__':
    os.makedirs(f'tmp/match/{W}',exist_ok=True); tot=collections.Counter()
    for slug in ONLY or sorted(regs):
        if regs[slug]['level']!='sigungu': continue
        o=run(slug)
        if o is None: continue
        json.dump(o,open(f'tmp/match/{W}/{slug}.json','w'),ensure_ascii=False); c=collections.Counter(e['why'] or 'matched' for t in o.values() for e in t['ent']); tot+=c; print(slug,len(o),dict(c),flush=True)
    n=sum(tot.values()); print('ALL',n,{k:f'{v} {v/n:.1%}' for k,v in tot.most_common()})
