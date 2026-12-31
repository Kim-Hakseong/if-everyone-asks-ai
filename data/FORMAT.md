# Files in `web/public/d/` (version 2, 2026-12-26). This file decides when something else says otherwise.
All numbers little-endian. All text UTF-8. Every array in a `.bin` starts on a 4-byte boundary (padded with zeros).
Ids of districts: the GenRank slug for the 67 measured ones (`seoul-gangnam`), `k` + sigungu code for the other 166 (`k11290`-like). Together they are all of Korea.
A measured district can be several sigungu (수원시 = 4 구, 화성시 = 4 구): one file.

| file | what | kind of number |
|---|---|---|
| `districts.json` | week, dates, the six AI surfaces with GenRank's regional weights, 233 districts | measured |
| `trade.json` | trade ids, names, map to the register, coverage | measured |
| `points/{id}.bin` | every shop: x, y, trade, floor, flags, size | measured (register) |
| `names/{id}.json` | array of shop names, same order as `points`; load only when a visitor looks for the own shop | measured (register) |
| `marks/{id}.json` | which shops AIs named, reduced for the browser: index and number of surfaces | measured (GenRank) + our join |
| `demand/{id}.bin` | people in small cells | **computed**: official 행정동 totals split by a grid |
| `demand/{id}.json` | people per 행정동, age band, sex | measured (행안부) |
| `needs.json` | visits, spending, margins, survival per trade, each with source or `null` | measured / marked gaps |
| `sales/seoul.json` | real sales for validation | measured (card based estimate by the city) |
| `overview.bin` | whole country in one small file (first view, 216 KB gzip) | measured, aggregated |
| `full.json` | written by the engine part (`sim/refresh.sh`) | computed |

**Private, never under `web/public`, never in a repository:** `lab-aicity/server-data/named/{id}.json` and `server-data/sources/{id}.json` (full detail for the Worker's pages of one district and trade; show a limited list, each entry with its GenRank link).

## Offsets to longitude and latitude
`lon = lon0 + x * unit / mx`, `lat = lat0 + y * unit / my`. `x*unit`, `y*unit` are metres east and north of the origin. `points` and `demand` of one district have the same origin and unit, so they can be used together without conversion.

## points/{id}.bin
Header 48 bytes: `"SHP1"`, u32 n, f64 lon0, f64 lat0, f32 mx, f32 my, f32 unit, f32 0, u32 0 (byte 40), **u32 register shops (byte 44)**.
Then: Int16 x[n], Int16 y[n], Uint8 trade[n], Int8 floor[n], Uint8 flags[n], Uint8 size[n].
- **Order is the shop index** used everywhere (`marks`, `names`, engine). Register shops first, sorted by trade id, then register number: all shops of one trade are one contiguous range. After them (from the number at byte 44 on) the few shops that an AI named and that only Seoul's licence register knows; those are not sorted. The order changes only when a new register is loaded (quarterly) or the week changes the added ones.
- `floor`: 0 = unknown, 1.. = floor, negative = basement. Known for half of the shops nationwide, 73 % in 강남구.
- `flags`: 1 = named by at least one AI this week; 2 = from the medical register (심평원); 4 = has a branch name; 8 = the point lies outside its own district (wrong coordinate in the register, 0.09 %): draw without weight or not at all; 16 = added from the licence register.
- `size`: **0 = unknown**. Medical shops: number of doctors (255 = 255 or more). Seoul's restaurants, cafes, beauty shops, gyms and vets: licensed floor area in steps of 2 m2 (1 = up to 3 m2, 255 = 509 m2 or more), known for about two thirds. All other shops and all other cities: 0. Test flag 2 before reading it as doctors.
```js
const b=await (await fetch(url)).arrayBuffer(), v=new DataView(b), n=v.getUint32(4,true); const p=k=>k+(-k&3); let o=48;
const x=new Int16Array(b,o,n); o+=p(2*n); const y=new Int16Array(b,o,n); o+=p(2*n);
const trade=new Uint8Array(b,o,n); o+=p(n); const floor=new Int8Array(b,o,n); o+=p(n); const flags=new Uint8Array(b,o,n); o+=p(n); const size=new Uint8Array(b,o,n);
const lon0=v.getFloat64(8,true), lat0=v.getFloat64(16,true), mx=v.getFloat32(24,true), my=v.getFloat32(28,true), unit=v.getFloat32(32,true);
```

## demand/{id}.bin
Header 48 bytes: `"DEM1"`, u32 n cells, f64 lon0, f64 lat0, f32 mx, f32 my, f32 unit, **u32 own cells (byte 36)**, u32 number of dongs (byte 40), 4 bytes 0.
Then: Int16 x[n], Int16 y[n], Uint16 dong[n] (index into `demand/{id}.json.dongs`), Float32 people[n]. Own cells first, sorted by dong; then the cells of the neighbours within 3 km of an own cell (their dongs have `out:true`). Who does not want the ring stops at the number of byte 36. The shops of the neighbours are in the neighbours' files, not here.
**Computed, say so on the screen:** no open official Korean population grid can be downloaded without an account (국토정보플랫폼 has one behind its map). We spread the official 행정동 totals (주민등록 2026-11) over cells of about 150 x 185 m with the weights of WorldPop 2026 (100 m, building based, CC BY 4.0). The sum per 행정동 is the official number exactly. Age and sex are known per 행정동 only.
`demand/{id}.json`: `{month, ages:[18 bands: 0-4 ... 80-84, 85+], dongs:[{code,name,x,y,pop,m:[18],f:[18],work,wsrc,wx,wy,out?}]}`; x,y = population centre; wx,wy = mean position of the shops.
`work` = people who work there. Seoul (`wsrc:"official"`): 직장인구 of the city, 2026 Q2. Elsewhere (`"computed"`): members of the National Pension by workplace (2026-11), at most 1,000 per workplace because head offices register everybody at one address, times 1.49 (Seoul official / Seoul computed). In Seoul's 414 dongs the computed values correlate 0.90 with the official ones, 0.76 in logarithms: good for the pattern, not for a single dong. For ring dongs `pop` and `work` are the full dong; only the cells are cut at 3 km.

## marks/{id}.json (browser)
`{week, trades:{"<trade key>": {a: surfaces that answered, s:[[shopIndex, n, w]...], un:[entities, w], out:[entities, w]}}}`. n = number of different surfaces naming the shop, w = the engine's weight (written by `scripts/marks.mjs` with the engine's own `toMarks()`), un = no match in this district, out = the shop exists in another district. Names that are no shops at all (Naver booking, apps, authorities) are left out of both.

## server-data/named/{id}.json (private)
`{id, week, source, trades:{ "<trade id>": {q, text, week, models:{surface:number of names}, ent:[{i, name, slug, m:[[surface, rank]...], why, reg?, at?, closed?}]}}}`
- `i` = shop index, or `null`; then `why`: `outside` / `far` the shop is in another district of the same / of another province (`at:[district, index]`), `several` several shops here fit (chain without a clear branch), `chain_elsewhere` a common name with no shop here, `other_trade`, `unsure`, `no_register` the register has no such trade, `closed` Seoul's licence register has this name in this district as closed (`closed` = date), `person` a lawyer or accountant by personal name, `not_a_shop`, `no_point`, `not_found`. **None of these means "does not exist".**
- `reg` = registered name when spelled differently. `ent` is in **our** order: number of surfaces, then mean position. Two entities can point to the same `i`: count shops, not entities.
- Links: question `https://www.genrank.com/ko-kr/q/{q}`, entity `https://www.genrank.com/ko-kr/e/{slug}`, category `https://www.genrank.com/ko-kr/c/{key}` (pattern of the national pages; not opened by us for regional ones, check three by hand).

## server-data/sources/{id}.json (private)
`trades:{ "<trade id>": {answers: answers that cite something, domains:[{d, type, m:[surfaces], pages:[[url,title]...up to 3]}]}}`, most surfaces first.

## trade.json
`[{id, key, name, genrank, shops, pool, rule, coverage, url, reg?, tax?, join?}]`. `reg` = register categories (상권업종소분류명) it was joined from; `tax` = active businesses of the same trade at the tax office (국세청, 2026-09) where the classes can be compared; `join` = {names, share_names, share_votes, use}: how much of what the AIs named we could place, and whether the model may run on it. Ids 0-99 are GenRank trades, 100+ are trades GenRank does not measure by district (lights only).
`pool` = trade ids whose shops can answer that question (e.g. 식당 = 한식+중식+일식+양식+나머지; 이혼 변호사 = 변호사): **the engine takes the shops of `pool` as the competitors.** `coverage` "none" or "poor" = the register does not know these shops: do not run the model there.

## districts.json
`{week, register, population, models:[{i,id,name,provider,weight}], districts:[{id,name,sido,measured,center,bbox,origin,unit,mx,my,shops,population,cells,dongs,trades?,named_trades?,points?,added?,clinics?}]}`. `clinics` = {trade id: [clinics and hospitals with a board-certified specialist, those that list the department]}, general hospitals not counted: **use the first number when the page speaks of specialists, never the size of `pool`.** `trades` = measured by GenRank; `named_trades` = already read and present in `named/`. A trade in `trades` and not in `named_trades` is "아직 읽지 않음", not dark.
`weight` is GenRank's weight of a surface, **not** a share of users. Shares of users are in `needs.json`.

## needs.json and needs_sources.json
`needs[trade key] = { visits, per?, kind, source, year, note, by?, visits_at_clinics?, capacity?, money?, survival_registered?, industry_rates?, household_won_per_month? }`, `needs._common = { ai_use:[...], note }`.
- **`visits`** = visits per resident and year (`per` says so when it is per adult), or `null` = no figure found. `kind` "measured" or "derived". The engine reads `needs[key].visits`.
- `by` = the same for the residents of one measured district (ten clinic trades, 2024, all institutions, by department).
- `visits_at_clinics` = visits per resident at clinics whose signboard names the specialty (2025). Use this one together with `capacity.visits_per_clinic_and_year`: both come from the same count.
- Every other value is `[value, i]`, i = number of the figure in `needs_sources.json.figures` (`i` field: value, definition, publisher, title, URL, quote, licence). `capacity`: seats, area_m2, eat_in_per_day, takeaway_per_day, delivery_per_day, eat_in_per_seat_and_day, days_per_month, hours_per_day, workers, shops_by_seats; the same with `_seoul`, and `bakery_...` under places-cafes; for clinics visits_per_clinic_and_year, visits_per_clinic_and_opening_day. `money`: country, seoul (sales, operating_profit in million won, margin_pct), won_per_customer, industry (totals).
- Never compare `survival_registered` (tax office, business registrations, 2023) with `industry_rates` (statistics office, active firms, 2024/25): different definitions.
- `ai_use`: `official:false` = private online panel. Nobody asks how many choose a local shop with AI; closest is 8.4 % who use generative AI first for everyday information (OpenSurvey, 2026).
- Gaps are listed in `needs_sources.json.gaps`: above all salon visits and customers per hairdresser, cafe visits with drinks, vet visits.

## sales/seoul.json
Per trade key and 행정동 (8 digits): [sales in 10,000 won, number of sales, mean number of shops, opened, closed] for 2025. The city's own estimate from card data. Not mapped trades are left out.

## overview.bin
`"OVR1"`, u32 n, f64 lon0, f64 lat0, f32 step lon, f32 step lat; Uint16 cx[n], Uint16 cy[n], Uint16 shops[n], Uint8 group[n] (0 food, 1 other shops, 2 beauty, 3 medical, 4 education, 5 services). Position = lon0 + (cx + 0.5) * step. Sorted by number of shops, biggest first: the first 19,452 cells hold 90 % of all shops, so a small phone takes only those.
