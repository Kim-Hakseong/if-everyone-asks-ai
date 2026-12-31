# The model behind the dial
Engine 1.0.1. Formulas and defaults frozen on 2026-12-26 (1.0.0); 1.0.1 (2026-12-29) stops counting names that are not a shop (map and booking services, institutes) in the national short way. Every result carries the version.

One sentence: people who ask an AI go to the few shops it names until those are full; everybody else goes on as before; what a shop earns is held against official margins.

## 1. What the literature says, and what we take from it
| Topic | Source | What it says | Used here |
|---|---|---|---|
| Store choice | Huff 1963/64; [ArcGIS on the Huff model](https://pro.arcgis.com/en/pro-app/2.7/tool-reference/business-analyst/understanding-huff-model.htm) | Chance of a shop = attraction / distance^λ, over the sum for all shops; λ usually 1.5 to 2 | Form of the choice without AI |
| Measured λ | [Liang et al. 2020](https://ar5iv.labs.arxiv.org/html/2003.10857), phone data, 10 US cities | λ mostly 0.4 to 1.6 | Range 0.7 to 2 |
| Restaurants | [Davis, Dingel, Monras, Morales 2019](https://www.nber.org/papers/w23822), Yelp, New York | Half the travel time = visited 2 times (public transport) to 4 times (car) as often | λ between 1 and 2 |
| Clusters | [Fotheringham 1983](https://ideas.repec.org/a/sae/envira/v15y1983i1p15-36.html), competing destinations | Plain gravity models are misspecified; people first choose a cluster | Exponent `crowd` on the number of shops nearby |
| Recommenders | [Fleder, Hosanagar 2009](https://archive.nyu.edu/handle/2451/28488) | Common recommenders can lower total diversity even if each user sees more variety | Expect concentration; our short lists are the extreme case |
| Superstars | [Salganik, Dodds, Watts 2006](https://www.cs.toronto.edu/~bor/303s19/docs/salganik_dodds_watts.pdf), 14,341 people | Seeing others' choices raises inequality and makes winners unpredictable | The feedback switch (off by default) |
| Ratings | [Luca 2011](https://www.library.hbs.edu/working-knowledge/the-yelp-factor-are-consumer-reviews-good-for-business) | One Yelp star = 5 to 9 % revenue, only for independent restaurants | A warning: real effects of being recommended may be far smaller than ours |
| Capacity | [Anderson, Magruder 2012](https://are.berkeley.edu/~mlanderson/pdf/Anderson%20and%20Magruder.pdf) | Half a star more = sold out 19 points (49 %) more often | Recommended places run full: a limit is needed |
| AI use for places | [Yext 2026 and others](https://www.yext.com/go/explore-consumer-search-behaviors-data-2026/), USA | 28 % tried a new local business because of an AI; most check elsewhere first | The dial means people who really follow the answer, not people who ask |
| Survival | [Parsa et al. 2005](https://news.osu.edu/restaurant-failure-rate-much-lower-than-commonly-assumed-study-finds/); [국세청 via 세계일보/경향](https://www.khan.co.kr/article/202504291507001) | 59 % of restaurants gone after 3 years (Columbus); Korea 2023: 53.8 % of new shops alive after 3 years, 39.6 % after 5 | Check of the closing rates |
| Reserves | [JPMorgan Chase Institute 2016](https://www.jpmorganchase.com/institute/all-topics/business-growth-and-entrepreneurship/report-cash-flows-balances-and-buffer-days) | Median restaurant has 16 days of cash | Not modelled; reason why "below costs" can end fast |

Read as abstracts, summaries or tables, not all in full: Huff, Fleder/Hosanagar, Salganik, Luca, Anderson/Magruder, Parsa.

## 2. Formulas
Indices: i = cell of people, j = shop of the trade (and the trades that compete with it, `pool`), s = the dial (0..1), t = weeks.

**Demand.** D_i = c · (residents_i + ω · workers_i). c makes the total equal official need if known, otherwise (shops × ordinary visits per shop in Seoul). Total demand never changes: AI moves trips, it does not create them.

**Choice without AI.** g_ij = size_j · (1 + shops of any trade in the same 200 m square)^δ · (d_ij² + r²)^(−λ/2); P⁰_ij = g_ij / Σ_j g_ij; V⁰_j = Σ_i D_i P⁰_ij.
size = number of doctors for clinics, 1 otherwise. r = half the distance between cells, at least 150 m.

**Choice with AI.** Votes v_j = number of AI surfaces that name shop j (`voteWeight`; rank in the answer was tested and dropped, see VALIDATION.md). P¹_ij = v_j d_ij^(−θλ) / Σ over named shops. Named shops we did not find in the register keep their share of votes in an own total, "짝을 찾지 못한 가게로".
Trips: (1 − s·τ) P⁰ + s·τ P¹, with τ = 1 in the first week.

**Full houses.** Shop j takes at most κ · (1+γ)^(t/52) · max(ρ_j · average visits, V⁰_j). ρ_j = 1 for ordinary shops and `room` for named ones; for clinics the number of doctors against the average doctor. Named shops we did not find have seats too, minus the room their own regulars take. Who does not get in goes to shops with room, in proportion to V⁰.

**The dial at which the named shops are full** (`full()`, first week, all named shops together): B(1 − s) + s·D = C, so s = (C − B) / (D − B), with C = all seats of the named, B = their ordinary visits, D = all visits. The same number is, nearly, the most that the other shops together can lose.

**Longer list** (`list` = k). If people ask differently, k times as many shops get named. Which ones is not known: a seeded draw, never shown as named.

**Learning, every 4 weeks.** τ ← τ + ℓ · ((1 − share turned away)(1 − q) − τ). People who found it full or were let down go back to habit.

**Money.** Cushion c_k = margin / (1 − variable cost share): the share of customers an ordinary shop can lose before nothing is left. Share of shops below costs when a shop keeps the ratio ρ of its visits: Φ((1 − ρ − c_k) · z / c_k), with z set so that at ρ = 1 the share is `red`. The owner's own pay is not a cost here (as in the tax statistics).

**Closing (an assumption, not confirmed, see VALIDATION.md).** Yearly rate h = h_k · (1 − a + a · below(ρ)/below(1)). A shop that closes as often as without AI is replaced; only extra closures pass their customers on.

**Feedback switch, off.** v_j ← v_j · (visits_j / average)^0.5 every 4 weeks: shops with many visits get named more. No source for the 0.5.

**Own shop.** One more j with size and k votes. Weekly result = visits · ticket · (1 − variable share) − fixed costs of an average shop · size. New shops become known with 1 − e^(−t/T). Break-even = week in which the results add up to the start-up money.

Why the dial is instant: V⁰_j and the named trips are sums that do not depend on s, so each position of the dial is one pass over the shops.

## 3. Parameters
| Name | Value | Range | Origin |
|---|---|---|---|
| λ `decay` | 1 | 0.7 to 2 | One value for 38 trades fitted to Seoul sales; literature above |
| ω `work` (one worker in residents) | 3 | 0.3 to 5 | Fitted to Seoul sales; by trade 0.2 to 5 (upper bound of the search) |
| δ `crowd` | 0.4 | 0 to 0.5 | Fitted to Seoul sales |
| θ `aiDecay` | 1 | 0 to 1 | 우리가 정함 |
| `reach` (how far AI users go) | off | 3 km to off | 우리가 정함, no source |
| `ageGap` (AI use of 55+ against the rest) | off (1) | 0.19 to 1 | [2025 서울시민 디지털역량 실태조사](https://v.daum.net/v/20260421063146389): 12.2 % and 63.9 % |
| κ `cap` | per trade 1.8 to 3.5 | up to 10 (clinics 5) | Food: seats × 4 turns a day / visitors a day, [외식업체 경영실태조사 2025](https://www.mafra.go.kr/bbs/home/798/595247/download.do) tables 29 and 60 (Korean 47.1 seats, 57.4 visitors); the 4 turns are 우리가 정함. Cafes and all others: Seoul visits per shop, 95th percentile of neighbourhoods / average. Upper end: restaurants with 100 seats and more hold 148 on average, about 10 × |
| ρ `room` of a named shop | 1.5 | 1 to 2.5 | Seoul licence areas turned into seats with table 12/29 of the survey: median 1.52 (0.91 to 2.31) over 13 cases in 강남구 and 마포구. Elsewhere, and for trades without areas, the same value is assumed. Clinics: number of doctors |
| k `list` | 1 | 1 to 5 | Data part: 1.75 × as many names in 3 weeks as in one; ours: 1.9 × in 4 weeks, and at least 2.9 × (Chao2, median of 594 district × trade; 10th to 90th 1.8 to 4.7) if one kept asking |
| γ `grow` | 0.1 a year | 0 to 0.5 | 우리가 정함 |
| q `letdown` | 0.1 | 0 to 0.3 | 우리가 정함 |
| ℓ `learn` | 0.25 per 4 weeks | 0.1 to 0.5 | 우리가 정함 |
| `margin` | per trade | × 0.7 to 1.3 | 1 − 단순경비율, 국세청 고시 제2026-14호. Restaurants 10.3 %; the restaurant survey 2024 says [8.7 %](https://www.newsis.com/view/NISX20260328_0003567838) |
| `vc` variable cost share | per group | per group | Food 0.41 = ingredients 40.7 % (same survey). All others 우리가 정함: cafes 0.38, retail 0.72, clinics 0.15, services 0.12, teaching 0.06, offices 0.05 |
| `red` already below costs | 0.25 | 0.1 to 0.4 | 우리가 정함 |
| h_k `close` | per trade 2.7 to 18 % a year | × 0.8 to 1.2 | Seoul register of closings 2023 to 2025 (OA-22172) |
| a `cause` | 0.5 | 0.05 to 0.7 | 50.2 % of closures in 2024 for 사업부진 ([국세청](https://www.segye.com/newsView/20250706503716)); lower end because Seoul's data shows almost no link |
| `invest` | 83 million won | 40 to 170 | Average start-up cost, 소상공인실태조사 2024; range 우리가 정함 |
| T `ramp` | 13 weeks | 4 to 39 | 우리가 정함 |

Trades without an own row in the Seoul data use the nearest similar trade (`exact: 0` in econ.js). Clinics share one row (일반의원) for closings, ticket and capacity.
`bands` runs 32 fixed combinations over all ranges (Latin hypercube) and gives the 10th, 50th and 90th percentile and the extremes.

## 4. Is the loss really the same for every shop that is not named?
It follows from two assumptions: AI use is the same everywhere, and AI users choose only among named shops. We checked both.
- **AI use by age: there is a source, and it changes nothing.** With the Seoul figures (55+ use AI at 0.19 times the rate of others) and the age mix of every 행정동, the loss of unnamed shops in 강남구 at a dial of 25 % differs by 0.6 to 0.7 points between the 5th and the 95th shop. People travel across neighbourhoods, which evens it out. Kept as a control, off.
- **Too far to go: no source for the size.** Surveys show that most people check an AI answer elsewhere before going; none gives a distance. With `reach` 3 km the loss falls (eye clinics 25 % to 17 % in 강남구, cafes about the same) and differs by 2 to 5 points between shops. Kept as a control, off. It is part of the test for robust findings.
So the equal loss is a consequence of the assumption, stated as such. Do not draw streets as hit harder by the model.

## 5. The short way for all districts, and how far it is off
`fullFromCounts()` (all67.py, full.json) knows only the number of distinct names n and of shops N: dial = (κρ − 1) n / (N − n). It assumes that AI users spread evenly over the named shops, that all shops have the same size, and that people stay in the district (seats of shops an AI named elsewhere are counted as if they were here).

| Full at, in % | 강남구 short / engine | 마포구 | 강릉시 |
|---|---|---|---|
| 식당 | 1.9 / 1.8 | 2.3 / 2.3 | 3.9 / 4.0 |
| 카페 | 2.3 / 2.3 | 3.6 / 3.5 | 6.0 / 6.5 |
| 미용실 | 3.6 / 3.2 | 4.7 / 4.5 | 8.4 / 8.1 |
| 치과 | 8.7 / 9.2 | 28 / 32 | never / never |
| 이비인후과 | 8.8 / 10.3 | 36 / 18 | 95 / 40 |
| 성형외과 | 5.3 / 20 | | |

- **Headline trades, all districts:** 식당 differs by 0.1 points at the median and 0.4 at most (67 districts), 카페 0.2 and 1.6 (67), 미용실 0.3 and 1.4 (61).
- **Clinics: 6 to 15 points off at the median, up to 54**, because the named ones have many doctors and "the clinics that could answer" are mostly other clinics. `full.json` marks them `rough`; no number for a single district may be printed from it.
- **People do not spread evenly.** Votes differ, so the most named shops are full earlier and some still have seats at the "full" dial: there about 10 % of the AI users in restaurants, cafes and hair shops are already turned away (median district), and the others lose slightly more in the end (강남구 cafes 3.0 % instead of 2.3 %). "Full" means the named shops together, not each of them.

## 6. Left out on purpose
Rent by place, prices, quality, opening hours, online orders, regular customers (they are the people the dial does not move), chains as one firm, trips that end in another district unless the AI named a shop there, new trips created by AI, people entering from outside.
The district border is closed: people near it may shop on the other side. The files hold a 3 km ring of people around each district; it is not used, because the shops there are not in the same file. The dial's results do not depend on it.
Workers per 행정동 are spread evenly over its cells, as in the Seoul test.
