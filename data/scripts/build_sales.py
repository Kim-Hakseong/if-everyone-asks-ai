"""Seoul 상권분석서비스 2025 -> ../web/public/d/sales/seoul.json : per 행정동 and trade: sales (won, year), sales counts, shops (mean of quarters), openings, closings"""
import csv,io,zipfile,collections,json,os
def rd(f):
    z=zipfile.ZipFile(f); b=z.read(z.infolist()[0]); 
    for e in('utf-8-sig','cp949'):
        try: return list(csv.DictReader(io.StringIO(b.decode(e))))
        except UnicodeDecodeError: pass
MAP={'한식음식점':'places-dining-korean','중식음식점':'places-dining-chinese','일식음식점':'places-dining-japanese','양식음식점':'places-dining-western','커피-음료':'places-cafes','제과점':'places-cafes','패스트푸드점':'places-dining','치킨전문점':'places-dining','분식전문점':'places-dining','호프-간이주점':'places-dining','미용실':'services-beauty-hair','네일숍':'services-beauty-nails','피부관리실':'services-beauty-skincare','치과의원':'services-health-dental','한의원':'services-health-oriental','일반의원':'clinic-general','스포츠클럽':'services-fitness-gyms','골프연습장':'services-fitness-golf','외국어학원':'services-education-language','예술학원':'services-education-art','일반교습학원':'edu-general','자동차수리':'services-auto-repair','자동차미용':'services-auto-wash','세탁소':'services-home-laundry','화초':'services-events-florists','안경':'services-health-opticians','부동산중개업':'services-realestate-agents','편의점':'shop-convenience','슈퍼마켓':'shop-super','의약품':'pharmacy','PC방':'play','노래방':'play','당구장':'play','스포츠 강습':'services-fitness-yoga'}
A=collections.defaultdict(lambda:[0]*5); un=collections.Counter(); Q=set()
for r in rd('raw/seoul/OA-22175_7.zip'):
    k=MAP.get(r['서비스_업종_코드_명']); 
    if not k: un[r['서비스_업종_코드_명']]+=float(r['당월_매출_금액']); continue
    a=A[(r['행정동_코드'],k)]; a[0]+=float(r['당월_매출_금액'] or 0); a[1]+=float(r['당월_매출_건수'] or 0); Q.add(r['기준_년분기_코드'])
for r in rd('raw/seoul/OA-22172_7.zip'):
    k=MAP.get(r['서비스_업종_코드_명'])
    if k: a=A[(r['행정동_코드'],k)]; a[2]+=float(r['유사_업종_점포_수'] or 0)/4; a[3]+=float(r['개업_점포_수'] or 0); a[4]+=float(r['폐업_점포_수'] or 0)
print(sorted(Q),len(A),'not mapped',[(k,round(v/1e8)) for k,v in un.most_common(12)])
out=collections.defaultdict(dict)
for (d,k),a in A.items(): out[k][d]=[round(a[0]/1e4),round(a[1]),round(a[2],1),round(a[3]),round(a[4])]
os.makedirs('../web/public/d/sales',exist_ok=True); json.dump(dict(year=2025,quarters=sorted(Q),columns=['sales_10000won','sales_count','shops_mean','opened','closed'],source='서울 상권분석서비스(추정매출-행정동 OA-22175, 점포-행정동 OA-22172), 서울신용보증재단; estimated by the city from card data',key='행정동 code, 8 digits',trades=out),open('../web/public/d/sales/seoul.json','w'),ensure_ascii=False,separators=(',',':'))
for k in('places-cafes','places-dining-korean','services-beauty-hair','services-health-dental','services-realestate-agents'):
    v=out[k].values(); s=[sum(x[i] for x in v) for i in range(5)]; print(k,'per shop and month: %.0f x10,000 won, %.0f sales'%(s[0]/s[2]/12,s[1]/s[2]/12),'open %.1f%% close %.1f%% a year'%(100*s[3]/s[2],100*s[4]/s[2]))
print(os.path.getsize('../web/public/d/sales/seoul.json'))
