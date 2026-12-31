# 모두가 AI에게 물어본다면

출처: [GenRank.com](https://www.genrank.com/ko-kr). 코드는 MIT, OpenStreetMap에서 만든 `web/public/g/`는 ODbL입니다.

## GenRank.com API를 쓰는 곳

`https://www.genrank.com/api/v2`의 여섯 경로를 씁니다. 화면을 여는 사람 때문에 부르는 일은 없습니다.

| 경로 | 하는 일 | 부르는 코드 |
|---|---|---|
| `GET /regions` | 구마다 재는 업종 목록 | [data/scripts/newweek.py](data/scripts/newweek.py) |
| `GET /categories` | 업종의 이름 | [data/scripts/newweek.py](data/scripts/newweek.py) |
| `GET /models?scope=regional` | 답하는 여섯 AI | [data/scripts/newweek.py](data/scripts/newweek.py) |
| `GET /runs?scope=regional` | 새 측정 주가 끝났는지 | [data/scripts/newweek.py](data/scripts/newweek.py), [src/refresh.js](web/src/refresh.js) |
| `GET /questions/{업종}--{구}/results` | 여섯 AI의 답에 나온 가게와 근거로 든 곳 | [data/scripts/harvest.py](data/scripts/harvest.py) |
| `GET /questions/results?slugs=…` | 새 주의 답을 15개씩 묶어 읽기(Worker) | [src/refresh.js](web/src/refresh.js) |

## 코드만 보아서는 보이지 않는 것

아래 사진은 이 코드를 로컬 서버에서 자료를 모두 만든 사본으로 띄워 Chromium에서 찍은 것입니다(`node dev/docs-shots.mjs`). 저장소의 견본만으로는 첫 화면의 서울과 구의 지도가 열리지 않습니다.

<img src="web/docs/first-phone.jpg" alt="휴대폰 첫 화면: 물음 한 줄과 단추 둘" width="240"> <img src="web/docs/dial-phone.jpg" alt="휴대폰의 강남구 식당: 지도와 다이얼" width="240"> <img src="web/docs/todo-phone.jpg" alt="휴대폰의 월요일 할 일: 열기, 문장 복사, 알림 파일" width="240"> <img src="web/docs/district-text-phone.jpg" alt="휴대폰의 구 페이지 글: 업종마다의 수, 출처와 링크" width="240">

![데스크톱 첫 화면: 서울의 식당 하나가 불빛 하나](web/docs/first-desktop.jpg)
![데스크톱의 업종마다: 불리지 않은 가게가 잃는 손님, 줄마다 GenRank 질문과 분야 링크](web/docs/trades-desktop.jpg)

- **첫 화면의 두 문.** ‘AI의 눈으로 보기’와 ‘내 가게 찾기’(`/?in=seoul-gangnam&find=1`)가 나란히 있습니다. 가게 주인은 구를 고르고 이름을 치면 됩니다. 지도를 그릴 수 없는 브라우저에서는 두 번째 단추가 글 페이지의 이름 목록으로 갑니다.
- **휴대폰 화면을 따로 짰습니다.** 가로세로 4:5 이하이거나 700px 이하면 글은 위, 지도는 가운데, 다이얼과 걸음은 아래에 놓고, 시트는 아래에서 올라오며, 업종의 줄은 스크롤 목록이 됩니다([public/style.css](web/public/style.css)의 `@media`). [dev/check-browser.mjs](web/dev/check-browser.mjs)가 360×740, 390×844, 1440×900, 1920×1080에서 옆으로 넘치지 않는지 봅니다. 진짜 휴대폰 기기에서 잰 것은 아닙니다.
- **색과 글꼴을 이 작품에 맞춰 정했습니다.** 밤 `#04070d`, 글 `#f3efe6`, 등불 `#ffc24d`, 돌아선 발길 `#ec8492`. 제목과 셈한 수는 Hahmlet, 본문은 IBM Plex Sans KR이고 글꼴 파일을 함께 둡니다([public/fonts.css](web/public/fonts.css)). 카드와 숫자 상자는 쓰지 않습니다.
- **구마다, 업종마다 주소가 따로 있습니다.** `/{구}`, `/{구}/{업종}`, `/trade/{업종}`(예: `/seoul-gangnam`, `/seoul-gangnam/places-dining`, `/trade/places-cafes`). 자료를 모두 만든 사본의 사이트맵은 3,140개이고(첫 화면, 셈하는 법, 구 67, 업종 87, 구×업종 2,984), 제목과 설명이 모두 서로 다릅니다. og:image는 103가지입니다: 구 페이지 67곳은 저마다의 그림이 있고, 업종 페이지는 87곳 가운데 33곳이 저마다의 그림, 나머지는 함께 쓰는 그림입니다. 구×업종 페이지는 그 구의 그림을 씁니다(강남구는 업종 그림이 있으면 그것). 세는 법: [dev/urls.mjs](web/dev/urls.mjs). 저장소에는 강남구와 업종의 그림만 있습니다. 제 그림이 없는 업종 페이지 54곳은 구의 그림이 아니라 함께 쓰는 `/og/trade.jpg`입니다. 견본으로 열리는 주소 셋:

  | 주소 | 제목(`<title>`, og:title) | og:image |
  |---|---|---|
  | `https://night.testbench.tools/seoul-gangnam` | 강남구, 모두가 AI에게 물어본다면 | `/og/seoul-gangnam.jpg` |
  | `https://night.testbench.tools/seoul-gangnam/places-dining` | 강남구 식당, AI가 부른 곳과 나머지 | `/og/t/places-dining.jpg` |
  | `https://night.testbench.tools/trade/places-cafes` | 카페 및 베이커리, 구마다 AI가 부른 이름과 자리 | `/og/t/places-cafes.jpg` |

  설명(description)도 주소마다 그곳의 수로 씁니다. 표의 제목과 그림은 [test/readme.test.mjs](web/test/readme.test.mjs)가 서버의 답과 맞대어 봅니다.
- **서버가 글을 그려 보냅니다.** 제목, 설명, canonical, og 태그, 수와 링크, 할 일이 첫 HTML에 있고 스크립트 없이도 읽힙니다([src/pages.js](web/src/pages.js), [src/worker.js](web/src/worker.js)).
- **결과 다음에 화면에서 이어 합니다.** 할 일에는 그 자리에서 할 것이 붙습니다: 지도와 근거 페이지 열기, 붙여 쓸 문장 복사(가게를 알면 이름이 들어갑니다), 달력 알림 파일, 마침 표시(브라우저에 남습니다). 이대로 하면 AI가 부른다는 증거는 없다고 함께 적습니다([public/lib/todo.js](web/public/lib/todo.js), `src/pages.js`의 `monday()`).
- **다시 올 이유.** ‘내 가게 기억하기’를 누르면 다음에 열 때 첫 화면에서 가장 새 측정 주의 답과 저장할 때의 답을 견줍니다. 저장은 브라우저에만 합니다([public/lib/mine.js](web/public/lib/mine.js)). 새 주는 아래처럼 읽었을 때만 나타납니다.
- **새 측정 주를 알아채고 다시 만듭니다.** [dev/weekly.sh](web/dev/weekly.sh)가 `GET /runs`로 끝난 주를 알아채고, 하루 몫만큼 읽고, 다 읽으면 다시 셈해 시험이 통과할 때만 0으로 끝납니다(`dev/weekly.sh && npm run deploy`). 자기 키(`~/.genrank_key`), 파이썬 환경 `data/.venv`(requests, numpy, pandas, polars, duckdb, scipy, rapidfuzz, pyproj, shapely, pyshp), 처음 한 번의 만들기(`data/scripts/build_*.py`, `load_*.py`와 아래 ‘실행’)가 필요합니다. 새 주를 이 파일로 처음부터 끝까지 돌려 본 일은 아직 없고, 타이머에도 걸지 않았습니다. 지금 읽는 양은 1월 20일부터의 한도로는 다 못 읽어, 그때는 저장해 둔 주를 보여 줍니다. 언제 무엇을 하는지는 [test/weekly.test.mjs](web/test/weekly.test.mjs)가 모의 단계로 시험합니다(키와 API 없이).
- **받는 중, 빈 답, 실패를 말합니다.** 화면의 말은 [public/lib/states.js](web/public/lib/states.js)에 모았습니다.

  | 때 | 화면이 하는 말 | 파일 |
  |---|---|---|
  | 받는 중, 8초 넘게 느림 | ‘자료를 받는 중입니다’, ‘다시 열기’ | [public/lib/states.js](web/public/lib/states.js) `watchBusy()` |
  | 지도·답·셈을 받지 못함 | 무엇을 못 받았는지와 ‘다시’ | [public/app.js](web/public/app.js) `fail()`, [public/lib/act.js](web/public/lib/act.js) |
  | 가게 검색: 찾는 중, 실패, 그 이름 없음 | ‘등록부에 그 이름이 없습니다’ | [public/lib/states.js](web/public/lib/states.js) |
  | 읽지 않은 답, 이름·근거 없는 답, 404, 500 | 서버가 글로 | [src/pages.js](web/src/pages.js), [src/worker.js](web/src/worker.js) |

  시험: [test/states.test.mjs](web/test/states.test.mjs), [test/actions.test.mjs](web/test/actions.test.mjs), [dev/check-browser.mjs](web/dev/check-browser.mjs).
- **자료 덩어리마다 바로 아래에 “출처: GenRank.com”**, 그 질문이나 분야 페이지 링크, 측정 주가 있습니다(`src/pages.js`의 `from()`).

## 저장소 구성

| 폴더 | 하는 일 |
|---|---|
| `web/` | 화면, 서버(Cloudflare Worker), 시험. 아래 설명의 명령은 모두 이 폴더에서 실행합니다 |
| `sim/` | 다이얼 뒤의 셈(엔진 1.0.1): 식과 가정은 `MODEL.md`, 틀린 만큼은 `VALIDATION.md` |
| `data/` | 자기 키로 GenRank 답을 읽고 가게·사람 자료와 잇는 길: `scripts/newweek.py` → `scripts/harvest.py` → `scripts/chain.sh` → `sim/refresh.sh` → `web/dev/rebuild.sh` (이 순서를 `web/dev/weekly.sh`가 돌립니다). 파일 형식은 `FORMAT.md`, 자료와 이용 조건은 `SOURCES.md` |

GenRank의 색인, 내려받은 원자료, AI의 답에서 만든 지도 파일은 저장소에 없습니다. `web/public/d/`에는 등록부와 셈에서 나온 강남구 견본만 있고, AI가 부른 이름과 근거는 들어 있지 않습니다. 견본만으로는 첫 화면, 셈하는 법, 구와 업종의 글 페이지가 열립니다. 구의 무대(지도 위의 다이얼)는 자기 키로 `data/`를 돌려 지도 파일을 만든 뒤에 열리며, AI의 답이 있어야 하는 시험은 건너뜁니다.

---


## 첫 막: AI의 눈

첫 화면은 밤의 서울입니다. 불빛 하나가 등록된 식당 하나이고, 모두 107,602곳입니다. **‘AI의 눈으로 보기’를 누르면 AI 여섯 곳의 답에 나온 식당만 남습니다. 이름은 1,187개, 불이 남는 곳은 961곳입니다.** 이어서 우리 동네에 불이 남았는지, 내 가게에 불이 남았는지 보고, AI가 근거로 든 곳과 월요일에 할 일로 갑니다. 여기까지는 셈한 것이 없고 센 것만 있습니다. (2026년 12월 20일 주, 구마다 질문 하나)

- 전국 67개 도시·구: 식당 357,460곳 가운데 이름 3,188개.
- 식당이 2,105~3,483곳인 16곳에서도, 6,355~14,915곳인 16곳에서도 이름은 48개입니다(중앙값). 목록의 길이는 도시의 크기를 따르지 않습니다.
- 행정동 1,458곳 가운데 787곳에는 불린 식당이 없습니다. 거기 13,958,027명이 삽니다. 자리를 찾은 이름만으로 센 것입니다.

등록부 전체와 맞대어야 보이는 사실이라 순위표에는 나오지 않습니다. 불리지 않았다는 것은 못한 가게라는 뜻이 아니고, 다르게 물으면 다른 가게가 불립니다.

## 둘째 막: 손님은 어디로

대한민국의 가게 274만 곳이 불빛 하나씩인 밤의 지도입니다. 가게 주인의 물음에서 시작합니다: **“모두가 AI에게 물어보면, 내 가게 손님은 어디로 갈까요?”** 동네와 업종을 고르고, 다이얼 하나를 밀어 식당과 안과를 나란히 보거나 내 가게를 이름으로 찾아 확인합니다.

모두가 같은 질문을 한다면, 강남구에서 AI가 부르지 않은 **식당은 손님 2%(1.1~20%)를, 안과는 90%(85~100%)를 잃습니다.** 다만 식당 2%는 넓은 질문 기준이며, 좁혀 물으면 더 잃습니다(강남구 중식당 약 32%, 19~100%). 까닭은 자리입니다. 불린 곳에 자리가 없으면 손님은 돌아오고, 자리가 있으면 돌아오지 않습니다. 그래서 식당은 100명 중 3명만 AI에게 물어도 AI가 부른 곳이 만석이 됩니다(측정한 67개 도시·구의 중앙값, 가정을 바꾸면 1.8~27%). (엔진 1.0.1판, 2026년 12월 20일 주)

## 누가 언제 여나

가게를 하는 사람이, “요즘 다들 AI에게 물어본다는데 우리 가게도 거기 나와야 하나” 싶을 때 엽니다. 첫 화면의 단추를 눌러 우리 동네와 내 가게에 불이 남았는지 보고, 둘째 막에서 두 업종을 한 다이얼 아래 나란히 비교하고, 내 가게를 이름으로 찾아 측정한 주에 어느 AI가 불렀는지 확인하고, 월요일에 할 일을 그 자리에서 합니다. 내 가게를 기억해 두면 다음에 첫 화면에서 새 측정 주의 답과 견줍니다. 가게 하나의 손님은 이 셈에서 가장 불확실하므로 늘 엔진의 범위로만 적고, 중요하지 않은 업종에는 중요하지 않다고 말합니다.

구마다, 업종마다 수와 범위, 측정 주, GenRank 분야·질문 링크가 있는 서버 렌더 글 페이지와 내려받을 수 있는 결과가 따로 있어, 기사나 보고서에는 그쪽이 맞습니다.

## 무엇이 보이나

| | |
|---|---|
| AI의 눈 | 식당 하나가 점 하나. 누르면 AI의 답에 나오지 않은 점의 밝기만 0으로 내립니다. 남은 점을 키우거나 밝히지 않으며, 점의 크기는 보는 거리로만 정합니다. 다시 누르면 처음으로 돌아옵니다 |
| 우리 동네 | 구와 업종을 고르고 행정동을 누르면 가게 수, 불린 수. 한 곳도 없으면 없다고 적고, 자리를 찾지 못한 이름이 몇 개인지 옆에 적습니다 |
| 내 가게 | 이름으로 찾으면 그 주에 불이 켜져 있는지, 어느 AI가 불렀는지. ‘지금 할 일 하기’는 월요일 할 일과 AI가 근거로 든 곳이며, 이대로 하면 불린다는 증거는 없다고 적습니다 |
| 불빛 하나 | 등록부의 가게 하나. 가까이 가면 등록된 층에 간판을 답니다. 가게가 아닌 창은 켜지 않습니다 |
| 흐르는 빛 | 한 주의 발길(최단 경로). 발길 수를 따라가되 눈으로 읽을 수 있게 차이를 실제보다 크게 그립니다. 평소 발길은 황금빛, AI 추천 발길은 하늘빛, 돌아선 발길은 살구빛 |
| 고리로 닫히는 별 | AI가 부른 가게가 만석이 된 순간 |
| 서 있는 점 하나 | 한 주에 돌아선 발길 500번(살구빛). 셈한 것이지 본 것이 아닙니다 |
| 두 업종 나란히 | 같은 구, 한 다이얼 아래 식당과 안과(또는 한의원)가 함께 움직입니다. 양쪽 모두 같은 밝기 식과 상수를 쓰되 변화를 실제보다 크게 그렸고, 점 크기는 업종마다 다릅니다. 정확한 값은 옆의 수입니다 |
| 업종마다 | 줄의 길이는 불리지 않은 가게가 잃는 손님 비율이며, 줄마다 측정 주와 GenRank 질문·분야 링크가 붙습니다. 휴대폰에서는 모든 업종을 스크롤 목록으로 봅니다 |
| 월요일 할 일 | 다이얼 장면과 내 가게 장면에서 모두 열 수 있으며, 체크 상태가 브라우저에 저장됩니다. 인용 페이지 URL이 있으면 직접 링크하고, 없으면 그 사이트 검색으로 잇습니다. 붙여 쓸 문장을 복사하고 달력 알림 파일을 받을 수 있습니다 |
| 글자 굵기 | 아래 글과 표에서는 굵게는 잰 것, 가늘게는 셈한 것, 점선은 정한 것 |

## 실행

Node 24만 있으면 됩니다. 설치할 패키지가 없습니다.

```sh
npm run dev                 # http://127.0.0.1:8790 (로컬 서버)
npm test                    # 서버 글, 측정 주, 새 주 읽기, 내 가게 범위, 길 위의 흐름
node dev/urls.mjs           # 사이트맵의 주소마다 제목, 설명, og:image, 서버 글(자료를 모두 만든 사본)
dev/weekly.sh               # 새 측정 주가 있으면 읽어서 다시 만들기(자기 키 필요, GenRank API를 부릅니다)
node dev/check-browser.mjs  # 실제 Chromium+GPU로 화면·자판·모바일·오류 복구 확인(npm i --no-save playwright-core)
```

로컬에서 KV 대신 폴더의 이름·출처 자료를 써서 시험하려면 `SERVER_DATA=/경로/server-data npm run dev`로 엽니다. 새 주 읽기(`src/refresh.js`)는 실제 API를 부르지 않고 `test/refresh.test.mjs`의 모의 응답으로 시험합니다.

저장소에는 강남구 자료와 업종별 공유 그림(`public/og/t/`)이 견본으로 들어 있습니다. AI의 답에서 만드는 지도 파일(`public/d/marks/`)은 넣지 않아, 견본만으로는 구의 무대가 열리지 않고 첫 화면과 글 페이지가 열립니다. 나머지 구는 크기와 약관 때문에 넣지 않았고, 아래처럼 만듭니다.

```sh
# 1. 받을 것(한 번만)
#    상가(상권)정보            https://www.data.go.kr/data/15083033/fileData.do
#    병의원 및 약국 현황        https://www.data.go.kr/data/15051059/fileData.do
#    주민등록 인구(행정동)      https://www.data.go.kr/data/15097972/fileData.do
#    행정동 경계(admdongkor)    https://github.com/vuski/admdongkor
#    인구 격자(WorldPop)        https://hub.worldpop.org/
#    서울 상권분석 추정매출     https://data.seoul.go.kr/dataList/OA-15572/S/1/datasetView.do
#    OpenStreetMap 대한민국     https://download.geofabrik.de/asia/south-korea-latest.osm.pbf  -> .raw/kr.osm.pbf
#    해안선(이웃 나라)          https://www.naturalearthdata.com/ (10m land, minor islands, boundary lines) -> .raw/ne/
python dev/osm.py && python dev/coast.py && python dev/street.py prep
# 2. 불빛, 길, 건물, 구마다의 결과 (약 25분)
dev/build.sh
#    첫 막의 자리, 행정동, 불린 곳: public/e/ (numpy, shapely 2.1 이상. 행정동 경계는 DONG=/경로/dong.geojson)
python dev/eyes.py && node dev/eyes-stills.mjs
# 3. 첫 그림과 구별·업종별 공유 그림
node dev/stills.mjs
#    업종별 공유 그림만 다시 찍기: node dev/stills.mjs trades
```

배포는 Cloudflare Workers 무료 요금제입니다. `npm run deploy`가 코드와 그림 자료를 올리고, AI가 부른 이름과 근거를 KV에 넣습니다. GenRank의 키는 올리지 않습니다. 새 측정 주는 만드는 사람의 PC에서 [dev/weekly.sh](web/dev/weekly.sh)로 다시 만들어 올립니다.

## GenRank 답을 다루는 법

- 읽은 답은 저장해 두고 다시 묻지 않습니다. 화면을 여는 사람 때문에 API를 부르는 일은 없습니다.
- 새 측정 주는 만드는 사람의 PC가 [dev/weekly.sh](web/dev/weekly.sh)로 며칠에 걸쳐 읽고(하루 1,000번, 한 달 10,000번 한도 안), 다 읽은 뒤에 다시 셈해 시험을 통과하면 올립니다. 1월 20일부터의 한도(하루 100번, 한 달 1,000번)로는 모든 구와 업종을 다시 읽을 수 없어 저장해 둔 주를 보여 줍니다. Worker가 직접 읽는 길(`src/refresh.js`, 하루 90번)도 있지만 크론과 키를 넣어야 돌고, CPU를 한 번에 약 0.1초 써서 유료 요금제가 필요합니다.
- 지도를 그리는 파일(가게 번호와 그 가게를 부른 AI의 수, `public/d/marks`와 `public/e/ai`)은 이 작품의 화면에만 씁니다. 저장소에 넣지 않고, 파일 주소로 내주거나 내려받게 하지 않습니다.
- 한도에 걸리거나 API가 멈추면 저장해 둔 주를 그대로 보여 주고 무대와 글에 알립니다. 브라우저에서 자료를 받지 못하면 모든 단계에서 오류 문구와 **다시** 버튼을 보여 줍니다.
- 지도를 그리려고 브라우저가 받는 것은 가게 번호와 그 가게를 부른 AI의 수뿐입니다. AI의 답에 있는 이름은 가게 하나를 찾거나 눌렀을 때 그 하나만 받고, 이름과 근거는 한 구, 한 업종 페이지에 일부만 싣고 GenRank의 페이지(분야·질문·브랜드)로 잇습니다. 색인을 내려받게 하지 않습니다.
- AI가 부른 순서는 품질이나 매출의 순위가 아닙니다. 부르지 않은 가게는 ‘불리지 않음’일 뿐입니다.

## 어떻게 셈하나

다이얼이 가리키는 만큼의 사람은 AI가 부른 이름 가운데 하나로 갑니다. 나머지는 평소처럼 가까운 곳, 가게가 모인 곳으로 갑니다. 가게마다 받을 수 있는 손님에 끝이 있어, 넘친 사람은 동네의 다른 가게로 갑니다. 식, 가정, 근거, 틀린 만큼은 화면의 **셈하는 법**에 있습니다. 가장 큰 약점은 셋입니다.

1. 구와 업종마다 질문 하나로 쟀습니다. 다르게 물으면 다른 가게도 불립니다. 화면의 ‘저마다 다르게 묻는다면’이 이름을 세 배로 놓고 다시 셈합니다.
2. 자리 수는 세어 본 것이 아니라 공식 통계의 평균입니다.
3. 몇 사람이 AI의 말대로 가는지는 아무도 모릅니다. 그래서 예측이 아니라 다이얼입니다. AI를 뺀 부분을 서울의 추정매출과 견주면 오차가 69%로, 가게마다 똑같이 번다고 볼 때(73%)보다 조금 나은 정도입니다.

## 코드

| | |
|---|---|
| `src/` | 서버: 주소, 글, 업종별 측정 주, 새 주 읽기 |
| `public/lib/act.js`, `eyes.js`, `dev/eyes.py` | 첫 막: AI의 눈 · 우리 동네 · 내 가게. 엔진을 쓰지 않습니다. 수는 `dev/eyes.py`가 세고 `test/eyes.test.mjs`가 원자료에서 다시 셉니다 |
| `public/lib/mine.js`, `todo.js`, `states.js` | 내 가게 기억과 새 주 견주기 · 문장 복사와 알림 파일 · 받는 중, 느림, 실패, 빈 답 |
| `public/app.js` | 무대와 둘째 막: 다섯 걸음(모든 가게 · 두 업종 · 다이얼 · 업종마다 · 내 가게)과 자유로운 놀이 |
| `public/lib/night.js`, `street-worker.js` | WebGL2로 그리는 밤. 그리기 라이브러리와 지도 서비스를 쓰지 않습니다 |
| `public/lib/city.js`, `streets.js`, `lanes.js`, `dial.js`, `share.js` | 발길, 길 찾기, 업종의 줄, 다이얼, 그림·영상 저장 |
| `public/lib/sim.js`, `econ.js`, `decode.js` | 셈하는 엔진(1.0.1, 식은 1.0.0 동결판과 같음) |
| `dev/` | 새 주 읽고 다시 만들기(`weekly.sh`), 자료 만들기, 구별·업종별 그림 찍기, 브라우저 확인, 속도 재기 |

WebGL2가 없거나 자료를 받지 못하면 같은 자리에서 찍어 둔 그림과 글이 남습니다. 움직임 줄이기 설정을 따르고, 1분 동안 만지지 않으면 그리기를 멈춥니다.

## 자료와 저작권

GenRank.com · 소상공인시장진흥공단 상가(상권)정보 · 건강보험심사평가원 전국 병의원 및 약국 현황(공공누리 제1유형) · 행정안전부 주민등록 인구 · 국민연금공단 · 국세청(단순경비율, 사업자 현황) · 농림축산식품부·한국농촌경제연구원(외식업체 경영실태조사) · 서울특별시 인허가 정보 · 국가데이터처 SGIS 행정구역(공공누리 제1유형), 편집 admdongkor(CC BY 4.0) · 서울 열린데이터광장 · WorldPop(CC BY 4.0) · 길과 건물과 해안선 © OpenStreetMap 기여자(ODbL) · Natural Earth. 글꼴 Hahmlet, IBM Plex Sans KR(OFL 1.1). 다각형 나누기 earcut(ISC). 작품에는 음악이 없고, 시연 영상의 소리는 `dev/sound.mjs`가 셈해 만들었습니다(남의 음원 없음).

OpenStreetMap에서 만든 파일(`public/g/`)은 ODbL로, 우리 코드는 MIT로 나눕니다.

## AI가 한 일

이 작품은 Claude Code(Anthropic)와 Gemini(Google)를 함께 써서 만들었습니다. 자료 조사와 정리, 엔진과 그림과 화면의 초안은 Claude가 맡았고, 완성된 화면의 비평과 새 첫 화면·두 업종 나란히 비교·내 가게 범위·휴대폰 화면·시험 보강은 Gemini가 맡았으며, 첫 막 ‘AI의 눈’의 자료, 화면, 시험은 Claude가 만들었고, 참가자는 방향(큰 규모의 작품)을 정하고 결과를 보며 고칠 곳과 공개 여부를 결정했습니다. 주제의 구체안, 어떤 말까지 할 수 있는지, 무엇을 버릴지는 주로 AI가 제안하고 진행했습니다. 화면에 나오는 수 가운데 AI가 지어낸 것은 없습니다. 모두 위 자료와 엔진에서 나옵니다.
