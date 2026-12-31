# sim.js: the contract (v1.1, 2026-12-26). Changes against v1 are marked NEW.
Pure ES module, no DOM, no fetch, no Date, no Math.random. The worker wrapper (`sim-worker.js`) does the fetching.
Every per-shop array has one entry per shop OF THE TRADE, in the order of the data file; `shop[n]` is the index in the data file
(= `shopIndex` in `named/`). The number of demand cells is read from the data, never assumed.

```js
import { createEngine, PARAMS, voteWeight } from './sim.js'
import { assemble } from './decode.js'                // NEW: files -> engine input
const e = createEngine({ seed = 1 })
e.load(id, assemble({ points, demand, demandInfo, named, trades }), { maxCells })   // named = marks/{id}.json (or the full file in Node) -> { shops, cells, trades:[...], warnings:[...] }
e.unload(id)
e.prepare(id, trade)                                  // optional: the one slow step (distances), else done by the first run()

const r = e.run({ district, trade, share,             // share 0..1 = the dial
                  aiMix,                              // NEW: Node only, needs the full file; marks/ holds no surfaces
                  weeks = 0,                          // 0 = steady first week; up to 260 = five years
                  own,                                // {x, y, size=1, namedBy=0..6}; x,y in the file's offsets
                  params,                             // {name: value}, see PARAMS (value, lo, hi, unit, source, kind)
                  feedback = false,                   // named more because visited more: an assumption, off
                  bands = false })                    // true: also low/high over the parameter ranges (slower)
r.version   '1.0.0'       NEW: quote it with every number; also in full() and full.json (`engine`)
r.data      { use, care, fewDistricts, placed }   // NEW: from trade.json join. care = true: the page must show `unplaced` beside the result. Trades with "no" or without join are not loaded, run() throws
r.shop      Uint32Array   index in the data file
r.visits0   Float32Array  visits a week without AI
r.visits    Float32Array  visits a week at the end of `weeks`, given the shop is still open
r.viaAI     Float32Array  part of `visits` that came because AI named the shop
r.turned    Float32Array  visits a week turned away (full)
r.ratio     Float32Array  visits / visits0
r.below     Float32Array  probability 0..1 that income is below costs
r.alive     Float32Array  probability 0..1 of still being open, relative to the same shop without AI = `alive / alive0`
r.alive0    Float32Array  the same without AI (official closing rate)
r.lit       Uint8Array    1/0: one seeded draw from alive/alive0, ONLY for drawing; never tell a real shop's name with it
r.named     Uint8Array    how many AIs name it (0 = "불리지 않음")
r.totals    { visits, visits0, money, money0, viaAI, turned, turnedAI, unplaced, leaving, unserved,   // conserved: visits + unplaced + unserved = visits0
              // unplaced = to named shops we could not match ("짝을 찾지 못한 가게로"), of which leaving = to shops outside; turnedAI = share of AI users who found it full
              top10share, top10share0, namedShops, namedNotFound, gini, gini0, hhi, hhi0,
              below, below0, closed, closed0, extraClosed, shops, namedShops, km, km0, lossUnnamed,
              threshold }   // threshold = share of customers an ordinary shop can LOSE before nothing is left (margin / (1 - variable costs)). NOT the dial and NOT "full"
r.series    { week:Uint16Array, visitsNamed, visitsUnnamed, below, closed, extraClosed, trust : Float32Array }  // per 4 weeks
r.bands     null | { <key of totals>: {lo, mid, hi} }  // 10th, 50th, 90th percentile over the parameter ranges
r.own       null | { visits, viaAI, income, cost, profitWeek, coverWeek, breakEvenWeek, open, series:Float32Array, bands }

const f = e.od({ ...same arguments, max = 2000 })     // the engine's own trips, cell -> shop
f.cell Uint32Array, f.shop Uint32Array (data-file index; 0xFFFFFFFF = own shop), f.visits Float32Array,
f.ai   Float32Array  part of that flow that follows AI's answer
f.n, f.rest, f.restByCell Float32Array, f.total       // sum(visits) + rest + unplaced = total; per cell too. max = Infinity: all.

const u = e.full({ district, trade, params, bands })  // NEW. The dial at which the named shops together have no room left, first week
// { dial | null (never), halfTurnedAt | null, seats, freeSeats, demand, named, matched, shops, turnedAtAll,
//   listToHold: {0.1, 0.25, 1: how many times longer the list must be to hold everybody at that dial}, bands: {dial, halfTurnedAt: {lo, mid, hi, min, max}} }
e.threshold({ district, trade })                      // the dial at which the unnamed lose `cushion`; null = never. Rarely what you want: use full()

e.best({ district, trade, share, size, namedBy, grid=32, params }) // -> { x, y, visits, map:Float32Array(grid*grid), bbox, evidence:'some'|'weak'|'none'|'untested', rankCorrelation, unknown:['rent','skill','taste','price','opening hours'] }
                                                      // show it only for evidence 'some'
e.country({ share, weeks, params }, onProgress)       // generator-free: calls onProgress(done, total) ; -> per district and trade totals
```
Worker: `new Worker('/lib/sim-worker.js', {type:'module'})`; send `{id, op, args}`, receive `{id, ok, result}` or `{id, progress:{done,total}}`
or `{id, ok:false, error}`. Ops: `init {base}`, `load {district}`, `run`, `full`, `od`, `best`, `threshold`, `country {share, weeks, districts?}`. The worker reads `marks/`, never `named/`. Typed arrays are transferred, not copied.

NEW `e.fullFromCounts({ trade, names, shops, params, bands })` -> `{dial|null, lo, hi}`: the short way, without the district's files.
NEW file `web/public/d/full.json` (written by `sim/refresh.sh [week]`, run it after the data part has rebuilt its files each week), computed values only:
`{ week, engine, kind, source, columns, note, trades: {key: {districts, median, lowest, highest, fullBeforeAll, median175, taxOffice?: {districts, median, highest}, rough?, hardestFullBeforeAll}}, districts: {id: {key: [shops, names, full, low, high, full with list 1.75 x, full with 10 x room and list 3 x]}} }`; null = never full.
`rough` trades (clinics): do not print a number for one district from this file, use `full()` where marks/ exists.
`totals.lossUnnamed` is null when every shop is named.
