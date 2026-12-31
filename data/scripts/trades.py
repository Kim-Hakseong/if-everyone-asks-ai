"""Trade ids (Uint8) and the written map: register classes -> GenRank trades. The ids never change; new trades are appended."""
import json,os
D=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# key: (rule, pool of extra trades that may answer the same question, note)
T=[
('places-cafes','I21201 카페 + I21001 빵/도넛',[],'exact'),
('places-dining','I2 음식 중 아래 네 갈래와 카페·빵·구내식당을 뺀 나머지(간이음식·주점·동남아·뷔페)',['places-dining-korean','places-dining-chinese','places-dining-japanese','places-dining-western'],'exact'),
('places-dining-korean','I201 한식',[],'exact'),
('places-dining-chinese','I202 중식',[],'exact'),
('places-dining-japanese','I203 일식',[],'exact'),
('places-dining-western','I204 서양식',[],'exact'),
('places-study-cafes','R10202 독서실/스터디 카페',[],'exact'),
('places-campsites','I10104 캠핑/글램핑',[],'exact'),
('places-golf-courses','등록부에 골프장 업종이 없음',[],'none'),
('services-beauty-hair','S20701 중 KSIC S96111(이용업)을 뺀 것',[],'exact'),
('services-beauty-barber','KSIC S96111 이용업',[],'broad: 일반 이발소 포함'),
('services-beauty-nails','S20703 네일숍',[],'exact'),
('services-beauty-skincare','S20702 피부 관리실(왁싱·속눈썹 상호 제외)',[],'exact'),
('services-beauty-waxing','S20702/S20703/S20803 중 상호에 왁싱',['services-beauty-skincare'],'name keyword'),
('services-beauty-lashes','S207 중 상호에 속눈썹·래쉬·반영구',['services-beauty-skincare','services-beauty-nails'],'name keyword'),
('services-beauty-tattoo','S2 중 상호에 타투·문신·피어싱',['services-beauty-skincare'],'name keyword, very incomplete'),
('services-beauty-spa','S20802 마사지/안마 + S20801 목욕탕/사우나 + S20803 체형/비만 관리',['services-beauty-skincare'],'broad'),
('services-fitness-gyms','R10307 헬스장 + R10306 종합 스포츠시설(PT 상호 제외)',['services-fitness-pt'],'exact'),
('services-fitness-pt','R103 중 상호에 PT·피티·퍼스널·트레이닝',['services-fitness-gyms'],'name keyword'),
('services-fitness-yoga','P10603 요가/필라테스 학원',[],'exact'),
('services-fitness-golf','R10311 골프 연습장',[],'exact'),
('services-fitness-martial-arts','P10601 태권도/무술학원',[],'exact'),
('services-pets-vets','M11101 동물병원',[],'exact'),
('services-pets-grooming','G22001 애완동물/애완용품 소매업 중 상호에 미용·살롱·그루밍',['shop-pet'],'poor: 등록부에 미용 업종이 없음'),
('services-pets-boarding','G22001 중 상호에 호텔·유치원',['shop-pet','services-pets-grooming'],'poor'),
('services-pets-funeral','등록부에 없음',[],'none'),
('services-realestate-agents','L10203 부동산 중개/대리업',[],'exact'),
('services-professional-accounting','M10401 공인회계사 + M10402 세무사 + M10499',[],'exact'),
('services-professional-labor','M10307 공인노무사',[],'exact'),
('services-professional-architecture','M10901 건축 설계',[],'exact'),
('services-legal','M10301 변호사',[],'exact'),
('services-legal-scriveners','M10303 법무사',[],'exact'),
('services-legal-divorce','변호사와 같은 집단',['services-legal'],'shared'),
('services-legal-criminal','변호사와 같은 집단',['services-legal'],'shared'),
('services-legal-personal-injury','변호사와 같은 집단',['services-legal'],'shared'),
('services-legal-bankruptcy','변호사·법무사와 같은 집단',['services-legal','services-legal-scriveners'],'shared'),
('services-legal-realestate','변호사와 같은 집단',['services-legal'],'shared'),
('services-legal-school-violence','변호사와 같은 집단',['services-legal'],'shared'),
('services-legal-estate','변호사·법무사와 같은 집단',['services-legal','services-legal-scriveners'],'shared'),
('services-education-math','P1 중 상호에 수학·매쓰',['edu-general'],'name keyword'),
('services-education-english','P1 중 상호에 영어·잉글리시·어학',['edu-general','services-education-language'],'name keyword'),
('services-education-language','P10615 외국어학원(영어 상호 제외)',['services-education-english'],'exact'),
('services-education-music','P10609 음악학원',[],'exact'),
('services-education-art','P10611 미술학원',[],'exact'),
('services-education-driving','P10623 운전학원',[],'exact'),
('services-education-certification','P10617 전문자격/고시학원 + P10625 기타 기술/직업 훈련학원',[],'broad'),
('services-education-study-abroad','P107 중 상호에 유학',[],'name keyword'),
('services-auto-repair','S20301 자동차 정비소',[],'exact'),
('services-auto-wash','S20302 자동차 세차장',[],'exact'),
('services-auto-tires','G20201 타이어 소매업',['services-auto-repair'],'low coverage'),
('services-auto-dealers','등록부에 자동차 판매 업종이 없음',[],'none'),
('services-health-dental','심평원 치과의원·치과병원',[],'exact'),
('services-health-oriental','심평원 한의원·한방병원',[],'exact'),
('services-health-dermatology','심평원 의원·병원: 상호 또는 피부과 전문의가 가장 많은 곳',['clinic-general'],'rule'),
('services-health-orthopedics','같은 규칙, 정형외과',['clinic-general','services-health-rehab'],'rule'),
('services-health-ent','같은 규칙, 이비인후과',['clinic-general'],'rule'),
('services-health-pediatrics','같은 규칙, 소아청소년과',['clinic-general'],'rule'),
('services-health-ophthalmology','같은 규칙, 안과',[],'rule'),
('services-health-obgyn','같은 규칙, 산부인과',['clinic-general'],'rule'),
('services-health-plastic-surgery','같은 규칙, 성형외과',['clinic-general','services-health-dermatology'],'rule'),
('services-health-urology','같은 규칙, 비뇨의학과',['clinic-general'],'rule'),
('services-health-mental','같은 규칙, 정신건강의학과(심리상담소는 등록부에 없음)',[],'rule, counselling centres missing'),
('services-health-checkup','종합병원·병원·의원 전체에서 고름',['hospital-general','clinic-general'],'shared'),
('services-health-hair-transplant','피부과·성형외과·일반의원과 같은 집단',['services-health-dermatology','services-health-plastic-surgery','clinic-general'],'shared'),
('services-health-fertility','산부인과·병원과 같은 집단',['services-health-obgyn','hospital-general'],'shared'),
('services-health-obesity','일반의원·한의원과 같은 집단',['clinic-general','services-health-oriental','services-health-dermatology'],'shared'),
('services-health-opticians','G21602 안경렌즈 소매업',[],'exact'),
('services-care-postpartum','등록부에 없음(산부인과 병원 부설만)',['services-health-obgyn'],'none'),
('services-care-senior','심평원 요양병원(요양원은 등록부에 없음)',[],'half: nursing homes missing'),
('services-care-homecare','등록부에 없음',[],'none'),
('services-care-childcare','등록부에 없음',[],'none'),
('services-care-funeral','S21001 장례식장 + S21002',[],'exact'),
('services-events-florists','G21901 꽃집',[],'exact'),
('services-events-photography','M11301 사진촬영업',[],'exact'),
('services-events-wedding','S21101 예식장업 + S21105 결혼 상담',[],'exact'),
('services-events-catering','등록부에 따로 없음',['places-dining'],'none'),
('services-events-banquet','I20702 뷔페와 같은 집단',['places-dining'],'shared'),
('services-home-cleaning','N10201 건축물 일반 청소업',[],'exact'),
('services-home-remodeling','M11201 인테리어 디자인업',[],'exact'),
('services-home-hvac','등록부에 없음(S20501 가전제품 수리업에 일부)',['repair-home'],'poor'),
('services-home-laundry','S20901 세탁소 + S20902 셀프 빨래방',[],'exact'),
('services-home-roofing','등록부에 없음(인테리어에 일부)',['services-home-remodeling'],'none'),
('services-home-electrical','등록부에 없음',[],'none'),
('services-home-plumbing','등록부에 없음',[],'none'),
('services-home-pest-control','N10203 소독·방제',[],'exact'),
('services-home-move-in','N10201과 같은 집단(입주청소)',['services-home-cleaning'],'shared'),
('services-logistics-moving','등록부에 없음',[],'none'),
]
# trades GenRank does not measure regionally: lights only
X=[('clinic-general','그 밖의 의원(내과·가정의학과·일반의 등)'),('hospital-general','종합병원·병원'),('services-health-rehab','재활의학과·마취통증의학과·신경외과 의원'),('health-public','보건소·보건지소·조산원'),
('pharmacy','약국'),('edu-general','입시·교과학원(수학·영어 상호 제외)'),('edu-other','그 밖의 교육'),('shop-convenience','편의점'),('shop-super','슈퍼마켓·종합소매'),('shop-food','식료품·음료·담배'),('shop-fashion','의류·신발·잡화·귀금속'),('shop-beauty','화장품·의료기기'),('shop-electronics','가전·통신·사무기기'),('shop-home','가구·철물·생활용품'),('shop-leisure','서점·문구·운동·장난감'),('shop-pet','애완동물·용품'),('shop-car','자동차·모터사이클 부품'),('shop-other','그 밖의 소매·중고'),('fuel','주유소·충전소·연료'),('stay','숙박'),('canteen','구내식당'),('play','노래방·PC방·당구장·오락'),('sports-other','그 밖의 스포츠시설'),('repair-home','컴퓨터·가전·생활용품 수리'),('office','사무·전문 서비스(광고·컨설팅·엔지니어링·디자인·대여·여행사)'),('personal-other','그 밖의 개인 서비스')]
ID={t[0]:i for i,t in enumerate(T)}; ID.update({x[0]:100+i for i,x in enumerate(X)})
CASE="""case
 when c3 in('I21201','I21001') then 'places-cafes' when c2='I201' then 'places-dining-korean' when c2='I202' then 'places-dining-chinese' when c2='I203' then 'places-dining-japanese' when c2='I204' then 'places-dining-western' when c3='I20701' then 'canteen' when c1='I2' then 'places-dining'
 when c3='R10202' then 'places-study-cafes' when c3='I10104' then 'places-campsites' when c1='I1' then 'stay'
 when c1='S2' and regexp_matches(n,'타투|문신|피어싱') then 'services-beauty-tattoo'
 when c3 in('S20702','S20703','S20803') and regexp_matches(n,'왁싱|waxing') then 'services-beauty-waxing'
 when c2='S207' and regexp_matches(n,'속눈썹|래쉬|래시|반영구|lash') then 'services-beauty-lashes'
 when c3='S20701' and ksic='S96111' then 'services-beauty-barber' when c3='S20701' then 'services-beauty-hair' when c3='S20702' then 'services-beauty-skincare' when c3='S20703' then 'services-beauty-nails' when c2='S208' then 'services-beauty-spa'
 when c2='R103' and regexp_matches(n,'pt|피티|퍼스널|트레이닝') and c3 in('R10306','R10307','R10314') then 'services-fitness-pt' when c3 in('R10306','R10307') then 'services-fitness-gyms' when c3='P10603' then 'services-fitness-yoga' when c3='R10311' then 'services-fitness-golf' when c3='P10601' then 'services-fitness-martial-arts' when c2='R103' then 'sports-other'
 when c3='M11101' then 'services-pets-vets' when c3='G22001' and regexp_matches(n,'미용|살롱|그루밍') then 'services-pets-grooming' when c3='G22001' and regexp_matches(n,'호텔|유치원') then 'services-pets-boarding' when c3='G22001' then 'shop-pet'
 when c3='L10203' then 'services-realestate-agents' when c2='M104' then 'services-professional-accounting' when c3='M10307' then 'services-professional-labor' when c3='M10901' then 'services-professional-architecture' when c3='M10301' then 'services-legal' when c3='M10303' then 'services-legal-scriveners'
 when c1='P1' and regexp_matches(n,'수학|매쓰|매스|math') then 'services-education-math' when c1='P1' and regexp_matches(n,'영어|잉글리|english|어학') then 'services-education-english' when c3='P10615' then 'services-education-language' when c3='P10609' then 'services-education-music' when c3='P10611' then 'services-education-art' when c3='P10623' then 'services-education-driving' when c3 in('P10617','P10625') then 'services-education-certification' when c2='P107' and regexp_matches(n,'유학') then 'services-education-study-abroad' when c3='P10501' then 'edu-general' when c1='P1' then 'edu-other'
 when c3='S20301' then 'services-auto-repair' when c3='S20302' then 'services-auto-wash' when c3='G20201' then 'services-auto-tires' when c2 in('G202','G203','S204') then 'shop-car'
 when c3='G21602' then 'services-health-opticians' when c2='S210' then 'services-care-funeral' when c3='G21901' then 'services-events-florists' when c3='M11301' then 'services-events-photography' when c3 in('S21101','S21105') then 'services-events-wedding'
 when c3='N10201' then 'services-home-cleaning' when c3='M11201' then 'services-home-remodeling' when c2='S209' then 'services-home-laundry' when c3='N10203' then 'services-home-pest-control'
 when c3='G21501' then 'pharmacy' when c3='G20405' then 'shop-convenience' when c2='G204' then 'shop-super' when c2 in('G205','G206','G207') then 'shop-food' when c2 in('G209','G217') then 'shop-fashion' when c2='G215' then 'shop-beauty' when c2 in('G208','G216') then 'shop-electronics' when c2 in('G210','G211','G212') then 'shop-home' when c2='G213' then 'shop-leisure' when c2='G214' then 'fuel' when c1='G2' then 'shop-other'
 when c2 in('R104') then 'play' when c2 in('S201','S202','S205','S206') then 'repair-home' when c1 in('M1','N1') then 'office' else 'personal-other' end"""
def names():
    C=json.load(open(os.path.join(D,'../cache/meta/categories.json'))); return {c['key']:c['name_ko'] for c in C['categories']}
