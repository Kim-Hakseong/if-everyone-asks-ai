# How far the model can be trusted
Real sales here are Seoul's estimates from card data (OA-22175, OA-15572, 2025), so part of the error is theirs. Closings: OA-22172. All tests without AI: nobody has data on what AI answers do to shops.

## 1. Sales without AI: a small gain over "every shop the same"
38 trades, 425 행정동. The five parts of the city are held out in turn; only one number per trade (sales per visit) comes from the other parts. Error = sum of the misses / all sales.

| | Our model | Every shop the same | Better in |
|---|---|---|---|
| Sales per 행정동 | 0.690 | 0.734 | 25 of 38 trades |
| Visits per 행정동 | 0.721 | 0.724 | 19 of 38 |
| Sales per commercial area (상권, about 1,600) | 0.776 | 0.804 | 24 of 38 |
| Visits per commercial area | 0.829 | 0.820 | 19 of 38 |

**That is a small gain for sales and none for visits.** The three distance parameters were chosen on the same city; when they are chosen without the held-out part, the errors for sales and visits are 0.701 and 0.731. Sending everybody to the nearest shop is much worse (1.03 and 0.98).
- Better: bars 0.35 against 0.50, Japanese food 0.49/0.64, cafes 0.41/0.55, hair 0.45/0.59, Korean food 0.25/0.32.
- Worse: dentists 0.45/0.39, pharmacies 0.66/0.61, supermarkets 0.61/0.58, car repair 0.60/0.55, PC방 0.75/0.68.
- Useless either way (error about 1 or more): clothes, books, fruit, side dishes, hardware, watches.
- Bias: a held-out part of the city is missed by −29 % to +67 % (10th to 90th percentile), median +4 %.

![Predicted and real sales](pics/1-sales.png)
![Error per trade](pics/2-trades.png)

**What follows.** The statements about the dial do not rest on this part: what unnamed shops lose and when the named are full depend on counts and seats, not on who lives where. The distance part carries only the streams, the distances and the choice of a corner.

## 2. The best corner: only for food and drink
Rank correlation between model and real sales per shop across 행정동: bars 0.58, Japanese 0.52, cafes 0.50, Chinese 0.49, Korean 0.46, convenience stores 0.43. Median of all trades 0.28 for sales, 0.21 for visits. Clinics 0.09, pharmacies 0.01, dentists 0.18; for visits to clinics it is negative (−0.38). `best()` returns this as `evidence`; without "some" the corner must not be shown.

## 3. Closures: not confirmed
Neighbourhoods where sales per shop fell by 30 to 50 % against the trade average had 0.98 to 1.05 times the usual closures in the same year, and 1.05 in the year after for falls of 20 to 40 %. Our setting expects about 2 times. Only the lowest end of our range (5 % of closures caused by sales) fits.
Averages of neighbourhoods may hide what happens to single shops, so this does not prove that sales do not matter. It does mean that **our closure figures have no support and must not be a headline**.

![Closures against sales](pics/3-closings.png)

New shops against tax figures (2023, [taxwatch](https://www.taxwatch.co.kr/article/tax/2025/08/13/0002)), our constant yearly rate:
| | Official | Ours |
|---|---|---|
| Convenience store, 3 years | 69.1 % | 65 % |
| Hair, 3 / 5 years | 73.4 / 57.1 % | 81 / 70 % |
| Chicken, 3 years | 45.4 % | 53 % |
| Cafe, 5 years | 34.6 % | 38 % |
| Korean food, 5 years | 34.0 % | 43 % |

New shops close faster than our average shop, by up to 13 points: an own shop is shown too rosy.

## 4. Capacity, the number the headline rests on
| Check | Result |
|---|---|
| Sales counts, busy neighbourhoods / average (first version) | Korean food 1.6, dentists 2.0 |
| Seats, official survey 2025 | Korean food: 47.1 seats, 57.4 visitors a day = 1.2 turns. At 4 turns (ours) 3.3 ×. Shops with 100 seats and more (4 %): 148 seats, 140 visitors |
| Clinics, visits per doctor and day | [2008](https://dailypharm.com/user/news/127791): 75 % of clinics up to 75, 15 % 76 to 100, 9 % 101 to 150, about 1 % above. The top is roughly 2.5 to 3 × the average, which fits our 3.1. Old data, class middles guessed |
| Size of named shops | Seats 1.5 × an average shop (13 cases, 강남구 and 마포구), doctors 1.7 × (19 cases) |

The first version was too low; food was raised to the seat figure, named shops got 1.5 × the room, and the upper end is now 10 × (clinics 5 ×).

## 5. When are the named shops full? All 67 districts
Closed form from distinct names, shops in the register and room per shop; clinics here with equal sizes. Median, lowest and highest district.

| Trade (districts) | Full at a dial of | Room 10 × | List 1.75 × | List 3 × | Room 10 × and list 3 × | Then still full before 100 % |
|---|---|---|---|---|---|---|
| 식당 (67) | 3.1 % (1.1 to 7.9) | 13 % | 5.5 % | 9.5 % | 41 % | 66 of 67 |
| 카페 (67) | 6.4 % (2.3 to 16.6) | 44 % | 11.5 % | 21 % | never | 14 of 67 |
| 미용실 (61) | 6.0 % (2.3 to 19.1) | 46 % | 11 % | 19 % | never | 10 of 61 |
| 치과 (65) | 31 % (8.7 to never) | never | 63 % | never | never | 0 |
| 정형외과 (64) | 41 % (10 to never) | never | 79 % | never | never | 0 |
| 이비인후과 (62) | 43 % (8.8 to never) | never | 83 % | never | never | 0 |
| 한의원 (65) | 51 % (18 to never) | never | never | never | never | 0 |
| 소아과 (42) | 55 % (19 to never) | never | never | never | never | 0 |
| 피부과 (64) | 59 % (14 to never) | never | never | never | never | 0 |

Short way against the full engine: for the first three rows at most 1.6 points off in any district, clinics up to 54 points off (MODEL.md, section 5). Read the clinic rows as "much later", not as numbers.

**강남구 is not typical**: it is among the first to fill in nearly every trade. "Pool" is not the trade: about 1,000 clinics can answer the dermatology question there, they are not 1,000 dermatologists.

**Everybody asks the same question** is the largest assumption. How many times longer must the list be to hold everybody (강남구, full engine)?
| | Dial 10 % | Dial 25 % | Dial 100 % |
|---|---|---|---|
| 식당 | 5.3 | 12.6 | 41 |
| 카페 | 4.2 | 9.7 | 29 |
| 한식당 | 2.7 | 6.6 | 22 |
| 미용실 | 2.9 | 6.6 | 19 |
| 치과 | 1.1 | 2.4 | 6.1 |
| 네일숍 | 0.3 | 0.8 | 2.5 |
| 안과 | 0.1 | 0.1 | 0.4 |

Repeating the question for 3 to 4 weeks gives 1.75 to 1.9 × as many names, endless repeating at least 2.9 ×. Asking in other words is not measured and may give more. So for restaurants and cafes "no room" survives everything we could measure if everybody asks; for a small dial of 10 % it survives in 강남구, but not with much to spare for Korean food and hair.

### Full engine 1.0.0, all measured districts
| | Districts | Full at: lowest / median / highest | Others lose at 25 % | Others lose at 100 % | AI users turned away at 25 % |
|---|---|---|---|---|---|
| 식당 | 67 | 1.1 / 3.3 / 7.9 | 1.1 / 3.3 / 8.1 | 1.2 / 3.5 / 8.6 | 64 / 84 / 95 |
| 카페 | 67 | 2.3 / 6.4 / 17.1 | 2.5 / 6.6 / 15.7 | 3.0 / 7.9 / 19.3 | 33 / 70 / 88 |
| 미용실 | 61 | 2.2 / 5.8 / 18.4 | 2.3 / 6.0 / 17.9 | 2.6 / 6.7 / 22.3 | 23 / 69 / 88 |
| 한의원 | 65 | 16 / 62 / never | 14 / 23 / 25 | 18 / 46 / 96 | 0 / 7 / 36 |
| 치과 | 65 | 9 / 35 / never | 10 / 21 / 25 | 11 / 35 / 81 | 0 / 12 / 55 |

**The range from the parameters is wide and must stand beside the number** (median district, 10th to 90th percentile, list 1 to 5 × as long included):
| | Others lose at 25 % | Others lose at 100 % |
|---|---|---|
| 식당 | 3.3 (1.9 to 24) | 3.5 (2.0 to 33) |
| 카페 | 6.6 (4.3 to 25) | 7.9 (5.6 to 93) |
| 미용실 | 6.0 (3.9 to 25) | 6.7 (4.6 to 92) |
| 한의원 | 23 (21 to 25) | 46 (40 to 100) |

"Full at" has the same width (short way, median district): 식당 3.1 % (1.8 to 27), 카페 6.4 % (4.3 to 78), 미용실 6.0 % (4.4 to 84).

The upper ends come from 10 × the room together with a list several times as long. Then the named shops hold nearly everybody, and what is left are few shops that nobody names.

**Shops counted by the tax office** (국세청, 2026-09; our register has 26 % more cafes, 5 % more restaurants, 8 % fewer hair shops). Median and worst district, short way: 카페 7.8 % and 19.9 % instead of 6.4 and 16.6; 식당 3.3 and 8.7 instead of 3.1 and 7.9; 미용실 5.3 and 18.0 instead of 6.0 and 19.1. The headline does not change.

### The counter-scene: 한의원
Rule: at a dial of 25 % the others lose at least 20 % and fewer than 10 % of the AI users find it full.
- **한의원 holds in 45 of 65 districts**, not in 강남구. Its data is good: 92 % of the names placed, only 한의원 in the pool, doctors known. At 25 % the others lose at least 20 % in 52 of 65 districts, and at least 3 times as much as restaurants in 64 of 65.
- 안과, 정신건강의학과, 동물병원 hold in 2 of 2 districts, in every parameter set. The data part rates them "yes, few names yet". They were measured in 강남구 and 노원구 only, so they may be shown there but not said of the country.
- 피부과 44 of 64, 소아과 26 of 42, 치과 28 of 65, 정형외과 29 of 64, 이비인후과 26 of 62. Except for 치과 their pools hold many general clinics.

## 6. What the other shops lose, by dial
The others together lose what the dial says until the named are full, then hardly more. Percent of customers, min(dial, full); the full engine gives the same within 1 point for cafes, restaurants and hair in 강남구, and up to 3 points at high dials elsewhere.

| District | Trade | Shops | Names | 5 % | 10 % | 25 % | 50 % | 100 % |
|---|---|---|---|---|---|---|---|---|
| 강남구 | 식당 | 9,479 | 54 | 1.9 | 1.9 | 1.9 | 1.9 | 1.9 |
| 강남구 | 카페 | 2,497 | 28 | 2.3 | 2.3 | 2.3 | 2.3 | 2.3 |
| 강남구 | 미용실 | 1,543 | 30 | 3.6 | 3.6 | 3.6 | 3.6 | 3.6 |
| 강남구 | 치과 | 537 | 23 | 5.0 | 8.7 | 8.7 | 8.7 | 8.7 |
| 마포구 | 식당 | 6,753 | 48 | 2.3 | 2.3 | 2.3 | 2.3 | 2.3 |
| 마포구 | 카페 | 2,264 | 39 | 3.6 | 3.6 | 3.6 | 3.6 | 3.6 |
| 마포구 | 미용실 | 1,103 | 28 | 4.7 | 4.7 | 4.7 | 4.7 | 4.7 |
| 마포구 | 치과 | 197 | 25 | 5.0 | 10.0 | 25.0 | 28.2 | 28.2 |
| 노원구 | 식당 | 3,394 | 46 | 4.5 | 4.5 | 4.5 | 4.5 | 4.5 |
| 노원구 | 카페 | 884 | 40 | 5.0 | 9.8 | 9.8 | 9.8 | 9.8 |
| 노원구 | 미용실 | 741 | 16 | 4.0 | 4.0 | 4.0 | 4.0 | 4.0 |
| 노원구 | 치과 | 201 | 28 | 5.0 | 10.0 | 25.0 | 31.4 | 31.4 |
| 해운대구 | 식당 | 4,075 | 46 | 3.7 | 3.7 | 3.7 | 3.7 | 3.7 |
| 해운대구 | 카페 | 966 | 34 | 5.0 | 7.5 | 7.5 | 7.5 | 7.5 |
| 해운대구 | 미용실 | 686 | 22 | 5.0 | 6.0 | 6.0 | 6.0 | 6.0 |
| 해운대구 | 치과 | 167 | 24 | 5.0 | 10.0 | 25.0 | 32.6 | 32.6 |
| 서구 | 식당 | 5,579 | 48 | 2.8 | 2.8 | 2.8 | 2.8 | 2.8 |
| 서구 | 카페 | 1,479 | 27 | 3.8 | 3.8 | 3.8 | 3.8 | 3.8 |
| 서구 | 치과 | 235 | 26 | 5.0 | 10.0 | 24.1 | 24.1 | 24.1 |
| 수성구 | 식당 | 4,371 | 50 | 3.8 | 3.8 | 3.8 | 3.8 | 3.8 |
| 수성구 | 카페 | 1,197 | 33 | 5.0 | 5.8 | 5.8 | 5.8 | 5.8 |
| 수성구 | 미용실 | 1,030 | 26 | 4.7 | 4.7 | 4.7 | 4.7 | 4.7 |
| 수성구 | 치과 | 198 | 37 | 5.0 | 10.0 | 25.0 | 44.6 | 44.6 |
| 청주시 | 식당 | 11,347 | 51 | 1.5 | 1.5 | 1.5 | 1.5 | 1.5 |
| 청주시 | 카페 | 2,419 | 43 | 3.7 | 3.7 | 3.7 | 3.7 | 3.7 |
| 청주시 | 미용실 | 2,087 | 33 | 2.9 | 2.9 | 2.9 | 2.9 | 2.9 |
| 청주시 | 치과 | 277 | 28 | 5.0 | 10.0 | 21.8 | 21.8 | 21.8 |
| 강릉시 | 식당 | 4,526 | 53 | 3.9 | 3.9 | 3.9 | 3.9 | 3.9 |
| 강릉시 | 카페 | 1,123 | 32 | 5.0 | 6.0 | 6.0 | 6.0 | 6.0 |
| 강릉시 | 미용실 | 631 | 28 | 5.0 | 8.4 | 8.4 | 8.4 | 8.4 |
| 강릉시 | 치과 | 68 | 26 | 5.0 | 10.0 | 25.0 | 50.0 | 100.0 |
| 아산시 | 식당 | 4,580 | 37 | 2.7 | 2.7 | 2.7 | 2.7 | 2.7 |
| 아산시 | 카페 | 930 | 40 | 5.0 | 9.3 | 9.3 | 9.3 | 9.3 |
| 아산시 | 미용실 | 690 | 33 | 5.0 | 9.1 | 9.1 | 9.1 | 9.1 |
| 아산시 | 치과 | 101 | 35 | 5.0 | 10.0 | 25.0 | 50.0 | 100.0 |
| 춘천시 | 식당 | 4,646 | 43 | 3.1 | 3.1 | 3.1 | 3.1 | 3.1 |
| 춘천시 | 카페 | 1,023 | 32 | 5.0 | 6.7 | 6.7 | 6.7 | 6.7 |
| 춘천시 | 미용실 | 824 | 30 | 5.0 | 6.8 | 6.8 | 6.8 | 6.8 |
| 춘천시 | 치과 | 88 | 30 | 5.0 | 10.0 | 25.0 | 50.0 | 100.0 |
| 창원시 | 식당 | 14,915 | 48 | 1.1 | 1.1 | 1.1 | 1.1 | 1.1 |
| 창원시 | 카페 | 2,857 | 48 | 3.5 | 3.5 | 3.5 | 3.5 | 3.5 |
| 창원시 | 미용실 | 2,410 | 31 | 2.4 | 2.4 | 2.4 | 2.4 | 2.4 |
| 창원시 | 치과 | 355 | 28 | 5.0 | 10.0 | 16.6 | 16.6 | 16.6 |

The change in kind is the point where the named are full. For an owner: **"AI가 부른 가게들의 빈자리를 다 합친 만큼만, 나머지 가게가 손님을 잃는다."**

## 7. Which results hold under all parameter ranges?
64 random parameter sets plus reach 1 and 3 km and the age gap, dial 25 %, 53 trades in 강남구 and 8 in 마포구.
| Statement | Holds in every variant |
|---|---|
| The others never lose a larger share than the dial says | 61 of 61 trades |
| Restaurants are full before 100 %, even with 10 × room and a list 3 × as long | 66 of 67 districts |
| The top tenth of shops gets a larger share | 36 of 61: not robust |
| More shops below costs in the first week | 50 of 61: not robust |
| Distances change by less than 15 % | 30 of 61, up to +47 %: not robust |
| At least 1 point more closures after five years | 7 of 61: not robust |

**How the 강남구 figures changed on 26 December** (others lose at 100 %, in brackets visits to names without a match, %):
| Step | 식당 | 카페 | 안과 | 정신건강의학과 | 동물병원 |
|---|---|---|---|---|---|
| First set quoted | 0.6 | 2.0 | 81 | 75 | 60 |
| Same engine, today's files (better matching, licence shops, own cells, workers) | 0.6 (0.3) | 1.9 (1.3) | 81.4 (10.0) | 76.6 (10.4) | 56.3 (12.7) |
| Unmatched clinics as big as the named ones, not one doctor each | 0.6 | 1.9 | **90.2 (18.4)** | **79.3 (12.8)** | 56.3 |
| Seats from the survey (food only, 1.6 to about 3 ×) | **1.3** (0.4) | 1.9 | 90.2 | 79.3 | 56.3 |
| Named shops 1.5 × the room | **2.0** (0.7) | **3.0** (2.0) | 90.2 | 79.3 | **68.3** (13.2) |

- The ring plays no part: it is not used, and what the others lose does not depend on where people live. Workers move these figures by at most 1.4 points. Rank and GenRank's surface weights were gone before the first set; on today's files, taking both out of the oldest engine changes restaurants and cafes by 0.0, eye clinics by 3, psychiatry by 6 and vets by 10 points.
- The rise from 10 to 18 % for eye clinics is not the equal weight (with and without: 10.0). Before, an unmatched clinic had room for one doctor's patients and most people were sent back; now it has the room of an average named one. The 18.4 % is simply its share of the votes: 5 clinics in other districts and one hospital outside the pool.
- **Names in other districts at full weight:** right for "people go where the AI sends them", but one-sided. Without them the others lose 85.6 instead of 90.2 % (안과), 76.4 instead of 79.3 (정신건강의학과), 64.5 instead of 68.3 (동물병원). The reverse flow exists too: in other districts 14 votes for restaurants and cafes point to 강남구, worth about 8 and 4 % of its own visits. It is not in the model; it would fill the named shops a little earlier. For clinics it is unknown (one other district measured).
- **Range at 100 %, everybody asks the same question:** 안과 90 (85 to 97; all draws 82 to 99), 정신건강의학과 79 (71 to 92; 63 to 96), 동물병원 68 (52 to 96; 41 to 100). A bare "90 %" is therefore wrong; at a dial of 25 % the three are firm (21 to 25 %).

**Match rate** (강남구, before the matcher was improved): what the others lose at 25 % was 9.0 % as matched, 8.3 % with half the matches lost, 8.3 % with all matched. AI visits to matched shops 3.5 / 2.1 / 8.8 % and the gain of the top tenth 1.7 / 0.9 / 3.2 points: these depend on the matching and are not headlines.

**Rank** (exponents 0.5 and 1, 53 trades): `fullAt` unchanged; what the others lose moves by 0.0 to 0.1 points at the median, at most 2 points for nine trades in ten up to a dial of 25 %, single trades up to 5. Dropped.

## 8. Tests
`npm test`: 23 tests (conservation of visits and money in 192 settings, dial 0, monotonic, limits, no shop above its room, flows add up to visits, marks/ against the full file, one group against shop by shop, own shop, damaged data and files, speed). `node test/chrome.mjs`: Chrome and Node give the same fingerprint.
Speed in Chrome on this machine, 강남구: dial 1.6 ms (worst 4.6), five years for one trade 4 ms, 34 usable trades with distances and five years 0.59 s, ranges 0.61 s, 2,000 flows 63 ms, 강남구 and 마포구 for the country run 0.18 s. The whole country (67 districts, 609 district × trade, five years, files included) takes 1.8 s. Not tested: a phone.

## 9. Three objections of an economist, and what the page must say
The headline: if everybody asks AI, there is no room in the restaurants it names.
1. **"Nobody asks for just 'a restaurant in 강남'. People ask for sushi near the station for four on Friday, and get other names."** The strongest objection. We have one question per district and trade. Repeated for weeks it gives 1.75 to 1.9 × as many names, by estimate at least 2.9 ×; other wordings are not measured. In 강남구 the restaurant list would have to be 41 × as long to hold everybody, 12.6 × for one person in four, 5.3 × for one in ten. In all districts restaurants stay full before 100 % in 66 of 67, even with a list 3 × as long and 10 × the room. The page says: "지역과 업종마다 질문 하나로 잰 결과입니다. 다르게 물으면 다른 가게도 불립니다. 강남구 식당은 목록이 41배 길어야 모두 앉을 수 있습니다."
2. **"Seats are not fixed. Winners grow, raise prices, take bookings, deliver."** True: room is derived from official averages (47 seats and 57 visitors a day for Korean food, 4 turns a day is our guess), and prices, delivery and opening hours are left out. With 10 × the room restaurants are full at 13 % instead of 3 %; cafes and hair at about 45 %. The page says: "자리 수는 세어 본 것이 아니라 공식 통계의 평균으로 계산했습니다", and gives cafes and hair only with their range.
3. **"You assume that people follow the answer. Nobody measured that, and your model hardly beats equal shares."** Both true. In a US survey 75 % looked elsewhere before contacting the shop, so the dial is a question and not a forecast: "이만큼이 정말 AI 말대로 간다면. 지금 몇 명인지는 아무도 모릅니다." And: "가게마다 똑같이 번다고 볼 때보다 조금 나은 정도입니다(매출 오차 69 % 대 73 %)." The headline does not need that part, only names, shops and seats.
