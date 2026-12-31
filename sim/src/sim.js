// The model behind the dial. Pure: no DOM, no fetch, no clock, no Math.random. Contract: sim/API.md, formulas: sim/MODEL.md.
//   createEngine({seed}) -> { load, unload, prepare, run, od, best, threshold, full, fullFromCounts, country, info }
import { ECON } from './econ.js'

// 1.0.1 (2026-12-29): the engine's formulas and defaults are those of 1.0.0; the counts behind full.json no longer include names that are not a shop.
export const VERSION = '1.0.1' // frozen 2026-12-26. Any change of a formula, a default or econ.js raises it; numbers quoted anywhere carry it

const S = 'source', U = 'us' // kind: from a source, or decided by us ("우리가 정함")
// value, low, high: the range is what `bands` walks through. Trade values (null here) come from ECON.
export const PARAMS = {
  decay:   { v: 1, lo: 0.7, hi: 2, unit: '', kind: S, ko: '거리가 멀수록 덜 가는 정도', src: '서울 추정매출 38업종에 한 값으로 맞춤: 1(범위 안쪽 1~1.5). 문헌: 1.5~2(ArcGIS Huff 문서), 뉴욕 식당 1~2(Davis 외 2019), 미국 매장 0.4~1.6(Liang 외 2020)' },
  work:    { v: 3, lo: 0.3, hi: 5, unit: '주민 1명 = 1', kind: S, ko: '직장인 한 사람의 몫', src: '서울 추정매출로 맞춘 값: 업종에 따라 0.2~5' },
  crowd:   { v: 0.4, lo: 0, hi: 0.5, unit: '', kind: S, ko: '가게가 모인 곳으로 더 가는 정도', src: 'Fotheringham 1983(competing destinations), 서울 추정매출로 맞춘 값 0.2~0.4' },
  aiDecay: { v: 1, lo: 0, hi: 1, unit: '× decay', kind: U, ko: 'AI에게 물은 사람도 거리를 따지는 정도', src: '우리가 정함' },
  reach:   { v: Infinity, lo: 3000, hi: Infinity, unit: 'm', kind: U, ko: 'AI가 부른 가게까지 갈 마음이 있는 거리', src: '우리가 정함(근거 없음, 기본은 끔)' },
  ageGap:  { v: 1, lo: 0.19, hi: 1, unit: '', kind: S, ko: '고령층의 AI 이용(그 밖의 사람 = 1)', src: '2025 서울시민 디지털역량 실태조사: 55세 이상 12.2%, 55세 미만 63.9%. 기본은 끔(1)' },
  cap:     { v: null, lo: null, hi: null, unit: '× 평균 손님', kind: S, ko: '한 가게가 받을 수 있는 손님', src: '음식점: 외식업체 경영실태조사 2025의 좌석 수 × 하루 4회전(우리가 정함) ÷ 하루 방문객. 그 밖: 서울 추정매출 건수, 손님이 많은 동네(상위 5%) ÷ 평균. 위쪽 끝은 10배(100석 넘는 음식점), 의원 5배' },
  room:    { v: 1.5, lo: 1, hi: 2.5, unit: '× 평균 가게', kind: S, ko: '불린 가게의 자리(평균 가게 = 1)', src: '서울 인허가 면적과 외식업체 경영실태조사의 면적별 좌석 수: 강남·마포 13개 업종에서 가운데 값 1.5(0.9~2.3). 의원은 의사 수를 그대로 쓴다. 서울 밖과 면적을 모르는 업종에는 같은 값을 가정' },
  list:    { v: 1, lo: 1, hi: 5, unit: '×', kind: S, ko: '사람마다 다르게 물을 때 불리는 가게의 수(한 주 이름 수의 몇 배)', src: '같은 질문을 되풀이할 때 이름이 늘어나는 정도에서 정한 범위. 지금 자료로 잰 값은 위의 세 가지 반론에 있다' },
  grow:    { v: 0.1, lo: 0, hi: 0.5, unit: '/년', kind: U, ko: '넘치는 가게가 자리를 늘리는 속도', src: '우리가 정함' },
  letdown: { v: 0.1, lo: 0, hi: 0.3, unit: '', kind: U, ko: '가 보고 실망하는 비율', src: '우리가 정함' },
  learn:   { v: 0.25, lo: 0.1, hi: 0.5, unit: '/4주', kind: U, ko: '못 들어가거나 실망한 사람이 습관을 바꾸는 속도', src: '우리가 정함' },
  margin:  { v: null, lo: 0.7, hi: 1.3, unit: '× 업종 값', kind: S, ko: '매출에서 남는 몫', src: '국세청 단순경비율(2025년 귀속, 고시 제2026-14호)' },
  vc:      { v: null, lo: null, hi: null, unit: '', kind: S, ko: '손님 수를 따라 늘고 주는 비용', src: '음식: 식재료비 40.7%(외식업체 경영실태조사 2024). 그 밖은 우리가 정함' },
  red:     { v: 0.25, lo: 0.1, hi: 0.4, unit: '', kind: U, ko: '지금 이미 적자인 가게의 비율', src: '우리가 정함' },
  close:   { v: null, lo: 0.8, hi: 1.2, unit: '× 업종 값', kind: S, ko: '한 해에 문 닫는 비율', src: '서울시 상권분석서비스(점포) 2023~2025' },
  cause:   { v: 0.5, lo: 0.05, hi: 0.7, unit: '', kind: S, ko: '폐업 가운데 장사가 안 되어서인 몫', src: '국세청 2024년 폐업 사유 사업부진 50.2%. 아래쪽 끝은 서울 자료에서 매출과 폐업의 관계가 거의 보이지 않아서' },
  invest:  { v: 83e6, lo: 4e7, hi: 1.7e8, unit: '원', kind: S, ko: '가게를 여는 돈', src: '소상공인실태조사 2024: 평균 창업비용 8,300만 원(범위는 우리가 정함)' },
  ramp:    { v: 13, lo: 4, hi: 39, unit: '주', kind: U, ko: '새 가게가 알려지는 데 걸리는 시간', src: '우리가 정함' },
}
// The weight of a named shop: how many different AI surfaces name it. Rank was tested and changes nothing we report (VALIDATION.md). The only implementation; the script for marks/ uses it too.
export const voteWeight = surfaces => new Set(surfaces).size
export const UNKNOWN = ['rent', 'skill', 'taste', 'price', 'opening hours']
const NEAR = 150, STEP = 4, MAXW = 260, CLASSES = 4, OWN = 0xFFFFFFFF

const Phi = x => { // normal distribution, Zelen & Severo 26.2.17, error < 1e-7
  const a = Math.abs(x); if (a > 8) return x > 0 ? 1 : 0
  const t = 1 / (1 + 0.2316419 * a)
  const p = 0.3989422804014327 * Math.exp(-a * a / 2) * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
  return x > 0 ? 1 - p : p
}
const PhiInv = p => { let a = -8, b = 8; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (Phi(m) < p) a = m; else b = m } return (a + b) / 2 }
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
const clamp = (x, a, b) => x < a ? a : x > b ? b : x
const num = (x, d) => Number.isFinite(x) ? x : d
const sum = a => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s }

export function createEngine({ seed = 1, econ = ECON } = {}) {
  const D = new Map()

  // d: { x,y: metres (any origin), trade: index per shop, trades:[{key,...}], cells:{x,y,res,old,work}, named:{key:[{shopIndex,models:[{m,rank}]} or {shopIndex|null, votes, n, why}]} }
  function load(id, d, { maxCells = Infinity } = {}) {
    const warn = [...(d.skipped || []).map(k => `${k}: the register does not know these shops, no model`)], n = d.x.length, c = maxCells < d.cells.x.length ? merge(d.cells, maxCells) : d.cells, nc = c.x.length
    if (d.y.length !== n || d.trade.length !== n) throw new Error('shops: columns differ in length')
    if (!nc) throw new Error('no demand cells')
    const by = new Map(); let bad = 0
    for (let i = 0; i < n; i++) {
      if (!Number.isFinite(d.x[i]) || !Number.isFinite(d.y[i]) || !d.trades[d.trade[i]]) { bad++; continue }
      const k = d.trades[d.trade[i]].key; let a = by.get(k); if (!a) by.set(k, a = []); a.push(i)
    }
    if (d.members) by.clear()
    if (d.members) for (const k in d.members) by.set(k, Array.from(d.members[k]).filter(i => i >= 0 && i < n && Number.isFinite(d.x[i]))) // a shop may belong to several trades
    if (bad) warn.push(`${bad} shops without position or trade left out`)
    const clean = (a, name) => { const o = new Float64Array(nc); let b = 0; for (let i = 0; i < nc; i++) { const v = a ? a[i] : 0; if (v >= 0 && Number.isFinite(v)) o[i] = v; else b++ } if (b) warn.push(`${b} cells with a bad ${name}: counted as 0`); return o }
    const res = clean(c.res, 'population'), work = clean(c.work, 'work'), old = clean(c.old, 'old'), cx = clean2(c.x), cy = clean2(c.y)
    for (let i = 0; i < nc; i++) if (Number.isNaN(cx[i]) || Number.isNaN(cy[i])) { res[i] = work[i] = 0; cx[i] = cy[i] = 0; warn.push('cell without position') }
    if (!(sum(res) + sum(work) > 0)) throw new Error('no people in the demand cells')
    // blur of a cell: half the distance to its neighbour, so that a coarse cell does not favour the shop beside its centre
    const nn = [], st = Math.max(1, Math.floor(nc / 300)); for (let i = 0; i < nc; i += st) { let m = Infinity; for (let j = 0; j < nc; j++) if (i !== j) { const q = (cx[i] - cx[j]) ** 2 + (cy[i] - cy[j]) ** 2; if (q > 0 && q < m) m = q } if (m < Infinity) nn.push(Math.sqrt(m)) }
    nn.sort((a, b) => a - b); const blur = Math.max(NEAR, nn.length ? nn[nn.length >> 1] / 2 : 500)
    D.set(id, { id, x: d.x, y: d.y, size: d.size || null, by, cx, cy, res, work, old, nc, blur, named: d.named || {}, dens: density(d.x, d.y), quality: d.quality || {}, trades: new Map(d.trades.map(t => [t.key, t])), prep: new Map() })
    return { shops: n, cells: nc, trades: [...by.keys()], blur, warnings: warn }
  }
  const clean2 = a => Float64Array.from(a, v => Number.isFinite(v) ? v : NaN)
  // fewer, bigger cells for the run over the whole country
  function merge(c, max) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let i = 0; i < c.x.length; i++) { x0 = Math.min(x0, c.x[i]); x1 = Math.max(x1, c.x[i]); y0 = Math.min(y0, c.y[i]); y1 = Math.max(y1, c.y[i]) }
    for (let g = Math.max(150, Math.sqrt((x1 - x0) * (y1 - y0) / max)); ; g *= 1.15) {
      const m = new Map(); for (let i = 0; i < c.x.length; i++) { const k = Math.floor((c.x[i] - x0) / g) * 65536 + Math.floor((c.y[i] - y0) / g), w = c.res[i] + (c.work ? c.work[i] : 0); let a = m.get(k); if (!a) m.set(k, a = [0, 0, 0, 0, 0, 0]); a[0] += w; a[1] += w * c.x[i]; a[2] += w * c.y[i]; a[3] += c.res[i]; a[4] += c.old ? c.old[i] : 0; a[5] += c.work ? c.work[i] : 0 }
      const L = [...m.values()].filter(a => a[0] > 0); if (L.length > max) continue
      return { x: Float32Array.from(L, a => a[1] / a[0]), y: Float32Array.from(L, a => a[2] / a[0]), res: Float32Array.from(L, a => a[3]), old: Float32Array.from(L, a => a[4]), work: Float32Array.from(L, a => a[5]) }
    }
  }
  // shops of any trade in the same 200 m square
  function density(x, y) { const c = new Map(), k = (a, b) => Math.floor(a / 200) * 65536 + Math.floor(b / 200); for (let i = 0; i < x.length; i++) { const q = k(x[i], y[i]); c.set(q, (c.get(q) || 0) + 1) } return (a, b) => c.get(k(a, b)) || 0 }
  const get = id => { const d = D.get(id); if (!d) throw new Error(`district ${id} is not loaded`); return d }

  function resolve(key, p = {}) {
    const e = econ[key] || { margin: 0.13, vc: 0.2, vcLo: 0.05, vcHi: 0.6, close: 0.1, cap: 2.4, capLo: 1.8, capHi: 4, ticket: null, visitsShopWeek: null, fallback: true }
    for (const k in p) if (!(k in PARAMS)) throw new Error(`unknown parameter ${k}`)
    const g = k => p[k] === undefined || p[k] === null ? PARAMS[k].v : +p[k]
    const r = { decay: g('decay'), work: g('work'), crowd: g('crowd'), aiDecay: g('aiDecay'), reach: g('reach'), ageGap: g('ageGap'), grow: g('grow'), letdown: g('letdown'), learn: g('learn'), room: g('room'), list: Math.max(1, g('list')), red: g('red'), cause: g('cause'), invest: g('invest'), ramp: g('ramp'),
      cap: p.cap ?? e.cap, margin: e.margin * (p.margin ?? 1), vc: p.vc ?? e.vc, close: e.close * (p.close ?? 1) }
    for (const k in r) if (Number.isNaN(r[k])) throw new Error(`parameter ${k} is not a number`)
    r.cap = Math.max(1, r.cap); r.margin = clamp(r.margin, 0.005, 0.95); r.vc = clamp(r.vc, 0, 0.95); r.red = clamp(r.red, 0.01, 0.49); r.close = clamp(r.close, 0.001, 0.9)
    r.cushion = r.margin / (1 - r.vc) // share of customers an ordinary shop can lose before nothing is left
    r.ticket = e.ticket; r.e = e; return r
  }

  // The slow step: distances. Everything the dial needs is linear in these sums.
  function prepare(id, key, q, own) {
    const d = get(id), P = q || resolve(key), idx = d.by.get(key)
    if (!idx || !idx.length) throw new Error(`no shops of ${key} in ${id}`)
    const tag = `${key}|${P.decay}|${P.work}|${P.crowd}|${P.ageGap}|${own ? [own.x, own.y, own.size].join() : ''}`
    let m = d.prep.get(tag); if (m) return m
    const J = idx.length + (own ? 1 : 0), I = d.nc, X = new Float32Array(J), Y = new Float32Array(J), sz = new Float32Array(J).fill(1), dn = new Float32Array(J).fill(1)
    for (let j = 0; j < idx.length; j++) { X[j] = d.x[idx[j]]; Y[j] = d.y[idx[j]]; if (d.size && d.size[idx[j]]) sz[j] = Math.min(30, d.size[idx[j]]) } // doctors, where known
    if (own) { X[J - 1] = own.x; Y[J - 1] = own.y; sz[J - 1] = own.size }
    if (P.crowd) for (let j = 0; j < J; j++) dn[j] = Math.pow(1 + d.dens(X[j], Y[j]), P.crowd)
    const at = new Float32Array(J); for (let j = 0; j < J; j++) at[j] = sz[j] * dn[j] // what draws people
    const D0 = new Float64Array(I), oldS = new Float64Array(I)
    for (let i = 0; i < I; i++) { D0[i] = d.res[i] + P.work * d.work[i]; oldS[i] = D0[i] > 0 ? Math.min(1, Math.min(d.old[i], d.res[i]) / D0[i]) : 0 }
    // trips a week in this trade: official need if there is one, else the shops' ordinary Seoul visits, else 1 per shop and week = shares only
    const t = d.trades.get(key) || {}, pop = sum(d.res), base = Number.isFinite(t.need) && t.need > 0 && pop > 0 ? pop * t.need / 52 : idx.length * (P.e.visitsShopWeek || 1)
    const scale = base / sum(D0), h = -P.decay / 2, b2 = d.blur * d.blur
    for (let i = 0; i < I; i++) D0[i] *= scale
    // classes of cells by share of older people (one class when the age effect is off)
    const C = P.ageGap === 1 ? 1 : CLASSES, cls = new Uint8Array(I), u = new Float64Array(C).fill(1)
    if (C > 1) {
      const o = Array.from({ length: I }, (_, i) => i).sort((a, b) => oldS[a] - oldS[b] || a - b); let acc = 0; const w = new Float64Array(C), a = new Float64Array(C)
      for (const i of o) { const c = Math.min(C - 1, Math.floor(acc / base * C)); cls[i] = c; acc += D0[i]; w[c] += D0[i]; a[c] += D0[i] * (1 - oldS[i] + P.ageGap * oldS[i]) }
      const mean = sum(a) / base; for (let c = 0; c < C; c++) u[c] = w[c] ? a[c] / w[c] / mean : 1
    }
    const keep = I * J <= 6e6, F = keep ? new Float32Array(I * J) : null, A = new Float64Array(I), V = Array.from({ length: C }, () => new Float64Array(J)), T0 = new Float64Array(J), row = new Float32Array(J)
    for (let i = 0; i < I; i++) {
      const cx = d.cx[i], cy = d.cy[i], di = D0[i]; let s = 0
      if (h === -0.75) for (let j = 0; j < J; j++) { const dx = X[j] - cx, dy = Y[j] - cy, r = Math.sqrt(dx * dx + dy * dy + b2); s += row[j] = at[j] / (r * Math.sqrt(r)) }
      else if (h === -1) for (let j = 0; j < J; j++) { const dx = X[j] - cx, dy = Y[j] - cy; s += row[j] = at[j] / (dx * dx + dy * dy + b2) }
      else if (h === -0.5) for (let j = 0; j < J; j++) { const dx = X[j] - cx, dy = Y[j] - cy; s += row[j] = at[j] / Math.sqrt(dx * dx + dy * dy + b2) }
      else for (let j = 0; j < J; j++) { const dx = X[j] - cx, dy = Y[j] - cy; s += row[j] = at[j] * Math.pow(dx * dx + dy * dy + b2, h) }
      A[i] = s; const v = V[cls[i]], g = di / s
      for (let j = 0; j < J; j++) { const f = row[j] * g, dx = X[j] - cx, dy = Y[j] - cy; v[j] += f; T0[j] += f * Math.sqrt(dx * dx + dy * dy) }
      if (keep) F.set(row, i * J)
    }
    const V0 = new Float64Array(J); for (const v of V) for (let j = 0; j < J; j++) V0[j] += v[j]
    m = { key, J, X, Y, sz, at, idx, D0, A, F, cls, C, u, V, V0, T0, own: !!own, total: base, mean: base / sum(sz), sized: sz.some((v, j) => v !== 1 && !(own && j === J - 1)), scale, blur: d.blur, P, near: null }
    const lim = 24; if (d.prep.size >= lim) d.prep.delete(d.prep.keys().next().value)
    d.prep.set(tag, m); return m
  }
  const kern = (m, d, P, i, j) => { const dx = m.X[j] - d.cx[i], dy = m.Y[j] - d.cy[i]; return Math.pow(dx * dx + dy * dy + m.blur * m.blur, -P.decay * P.aiDecay / 2) }

  // who the AIs name. One surface that names a shop = one vote; every AI user picks among the named shops by votes (and distance).
  // Entries we could not match to the register keep their votes in `un`: those visits go into an own total, never to the matched shops.
  function namedWeights(d, key, P, aiMix, own, J) {
    const list = d.named[key] || [], pos = d.by.get(key), at = new Map(); pos.forEach((i, j) => at.set(i, j))
    const w = new Map(), cnt = new Map(), seen = new Map(); let W = 0, unw = 0, away = 0, nun = 0
    for (const s of list) {
      const j = Number.isInteger(s.shopIndex) ? at.get(s.shopIndex) ?? -1 : -1; let v = 0, c = 0, sn = seen.get(j); if (j >= 0 && !sn) seen.set(j, sn = new Set())
      if (s.models) { const m = s.models.map(a => a.m).filter(a => !sn || !sn.has(a)); if (sn) m.forEach(a => sn.add(a)); if (aiMix) for (const a of new Set(m)) { const q = num(aiMix[a], 0); if (q > 0) { v += q; c++ } } else v = c = voteWeight(m) } // two entries can mean the same shop: a surface votes once
      else { v = Math.max(0, num(s.votes, 0)); c = Math.max(0, num(s.surfaces, v)) }
      if (!v) continue; W += v
      if (j < 0) { unw += v; nun += num(s.n, 1); if (s.why === 'outside' || s.why === 'far') away += v } else { w.set(j, (w.get(j) || 0) + v); cnt.set(j, (cnt.get(j) || 0) + c) }
    }
    if (own && own.namedBy > 0) { const m = aiMix ? Object.values(aiMix).filter(v => v > 0) : [1], v = own.namedBy * sum(m) / (m.length || 1); if (v > 0) { w.set(J - 1, v); cnt.set(J - 1, own.namedBy); W += v } }
    // everybody asks a little differently: the list is `list` times as long. Which shops the longer list holds is not known: a seeded draw, never shown as named
    const extra = new Set(), base = w.size + nun - (own && own.namedBy > 0 ? 1 : 0)
    if (P.list > 1 && base > 0) { const free = []; for (let j = 0; j < pos.length; j++) if (!w.has(j)) free.push(j); const v = W / base, n = Math.min(free.length, Math.round((P.list - 1) * base)), rnd = rng(seed ^ pos.length); for (let i = 0; i < n; i++) { const q = i + Math.floor(rnd() * (free.length - i)), j = free[q]; free[q] = free[i]; w.set(j, v); cnt.set(j, 0); extra.add(j); W += v } }
    const js = [...w.keys()].sort((a, b) => a - b)
    return { js, extra, own: own ? J - 1 : -1, w: Float64Array.from(js, j => w.get(j) / W), un: W ? unw / W : 0, nun, away: unw ? away / unw : 0, cnt, any: W > 0 }
  }

  // AI trips per named shop and class of cell; `lose` = habit trips that those people no longer make
  function pull(d, m, P, N, w = N.w) {
    const K = N.js.length, C = m.C, I = d.nc, n = Array.from({ length: C }, () => new Float64Array(K)), un = new Float64Array(C), dc = new Float64Array(C), t = new Float64Array(K), acc = new Float64Array(I).fill(1), limited = P.reach < Infinity
    if (!N.any) return null
    const R = N.R && N.Rk === P.decay * P.aiDecay ? N.R : (N.Rk = P.decay * P.aiDecay, N.R = new Float32Array(I * K)); if (!R.done) { for (let i = 0; i < I; i++) for (let k = 0; k < K; k++) R[i * K + k] = kern(m, d, P, i, N.js[k]); R.done = true }
    for (let i = 0; i < I; i++) {
      const c = m.cls[i], D = m.D0[i]; dc[c] += D; let s = 0; for (let k = 0; k < K; k++) s += w[k] * R[i * K + k]
      const placed = s > 0 ? 1 - N.un : 0; let a = 0
      for (let k = 0; k < K; k++) { let q = s > 0 ? placed * w[k] * R[i * K + k] / s : 0; if (!q) continue
        const dx = m.X[N.js[k]] - d.cx[i], dy = m.Y[N.js[k]] - d.cy[i], r2 = dx * dx + dy * dy; if (limited) q /= 1 + r2 / (P.reach * P.reach); a += q; n[c][k] += D * q; t[k] += D * q * Math.sqrt(r2) }
      const o = s > 0 ? N.un : 1; un[c] += D * o; acc[i] = a + o
    }
    let lose = m.V
    if (limited) { lose = Array.from({ length: C }, () => new Float64Array(m.J)); for (let i = 0; i < I; i++) { const g = m.D0[i] * acc[i] / m.A[i], v = lose[m.cls[i]]; for (let j = 0; j < m.J; j++) v[j] += g * frow(m, d, P, i, j) } }
    return { n, un, lose, acc, t }
  }
  const frow = (m, d, P, i, j) => m.F ? m.F[i * m.J + j] : m.at[j] * Math.pow((m.X[j] - d.cx[i]) ** 2 + (m.Y[j] - d.cy[i]) ** 2 + m.blur * m.blur, -P.decay / 2)

  const shareOf = (m, s) => Float64Array.from(m.u, u => s <= 0 ? 0 : s >= 1 ? 1 : u === 1 ? s : s * u / (1 + s * (u - 1)))

  // room of a shop, in times the visits of an average shop (clinics: of an average doctor). Named shops are bigger: measured where we could
  const roomOf = (m, N, P) => { const a = Float64Array.from(m.sz); if (!m.sized) for (const j of N.js) if (!m.own || j !== N.own) a[j] *= P.room; return a }
  const lostSize = (m, N, P) => { if (!m.sized) return [P.room, 1]; let s = 0, n = 0; for (const j of N.js) if (!N.extra.has(j) && j !== N.own) { s += m.sz[j]; n++ } const v = n ? s / n : sum(m.sz) / m.sz.length; return [v, v] } // named, not found: [room, usual visits]
  const mean = (sc, m) => { if (m.C === 1) return sc[0]; let a = 0, b = 0; for (let c = 0; c < m.C; c++) { const v = sum(m.V[c]); a += sc[c] * v; b += v } return a / b }
  // one week: arrivals, full houses, people sent on to shops with room
  function week(m, N, B, sc, capG, A, P, out) {
    const room = out.room, lost = out.lost
    const { J } = m, v = out.v, ai = out.ai, turned = out.turned; let un = 0, want = 0
    let live = 0, tot = 0
    for (let j = 0; j < J; j++) { let x = m.V0[j]; if (B) for (let c = 0; c < m.C; c++) if (sc[c]) x -= sc[c] * B.lose[c][j]; v[j] = Math.max(0, x); tot += v[j]; live += v[j] * A[j]; ai[j] = 0; turned[j] = 0 }
    const G = live > 0 ? tot / live : 0; for (let j = 0; j < J; j++) v[j] *= G
    let lostAI = 0
    if (B) { for (let k = 0; k < N.js.length; k++) { let x = 0; for (let c = 0; c < m.C; c++) x += sc[c] * B.n[c][k]; ai[N.js[k]] = x; want += x } for (let c = 0; c < m.C; c++) un += sc[c] * B.un[c]; want += un }
    let over = 0; const cap0 = P.cap * m.mean
    if (B) for (const j of N.js) if (A[j] < 1) over += ai[j] * (1 - A[j]) // the AI named a shop that has closed: its visitors go on to others
    for (let j = 0; j < J; j++) { const a = v[j] + ai[j]; if (!ai[j] && G === 1) continue; const cap = Math.max(cap0 * room[j], P.cap * m.V0[j]) * capG; if (a > cap) { const f = cap / a, t = a - cap; lostAI += ai[j] * (1 - f) * A[j]; turned[j] = t; over += t * A[j]; v[j] *= f; ai[j] *= f } }
    let unT = 0; if (un > 0) { const cap = Math.max(0, m.mean * N.nun * (P.cap * capG * lost[0] - lost[1] * (1 - mean(sc, m)))); if (un > cap) { unT = un - cap; un = cap; over += unT; lostAI += unT } }
    for (let r = 0; r < 6 && over > 1e-9 * m.total; r++) { // refill in proportion to ordinary pull, only where there is room
      let w = 0; for (let j = 0; j < J; j++) if (!turned[j]) w += m.V0[j] * A[j]
      if (!(w > 0)) break; const g = over / w; let left = 0
      for (let j = 0; j < J; j++) if (!turned[j] && A[j] > 0) { const cap = Math.max(cap0 * room[j], P.cap * m.V0[j]) * capG, x = v[j] + ai[j] + m.V0[j] * g; if (x > cap) { left += (x - cap) * A[j]; v[j] = cap - ai[j]; turned[j] = 1e-12 } else v[j] += m.V0[j] * g }
      over = left
    }
    out.un = un; out.unT = unT; out.over = over; out.want = want; out.lostAI = lostAI; out.G = G
    return out
  }

  function simulate(id, key, P, opt) {
    const d = get(id), own = opt.own, M = prepare(id, key, P, own), s = opt.share, W = opt.weeks
    const full = namedWeights(d, key, P, opt.aiMix, own, M.J), B0 = s > 0 ? pull(d, M, P, full) : null
    // With one class of people and no distance limit all unnamed shops keep the same ratio: they are computed as one group (exact, tested against the long way)
    const short = M.C === 1 && P.reach === Infinity && !opt.long, map = short ? [...new Set(own ? [...full.js, M.J - 1] : full.js)].sort((a, b) => a - b) : null
    let m = M, N = full, B = B0, cnt = null
    if (short && map.length < M.J) {
      const K = map.length, inMap = new Uint8Array(M.J), V0 = new Float64Array(K + 1), sz = new Float32Array(K + 1); let v = 0, z = 0; map.forEach((j, k) => { inMap[j] = 1; V0[k] = M.V0[j]; sz[k] = M.sz[j] }); for (let j = 0; j < M.J; j++) if (!inMap[j]) { v += M.V0[j]; z += M.sz[j] }
      V0[K] = v; sz[K] = z; const to = new Map(map.map((j, k) => [j, k])); m = { ...M, J: K + 1, V0, sz, V: [V0] }; N = { ...full, js: full.js.map(j => to.get(j)), cnt: new Map([...full.cnt].map(([j, c]) => [to.get(j), c])), extra: new Set([...full.extra].map(j => to.get(j))) }; if (B0) B = { ...B0, lose: [V0] }; cnt = new Float64Array(K + 1).fill(1); cnt[K] = M.J - K
    }
    const J = m.J, oj = own ? (cnt ? map.length - 1 : J - 1) : -1; N.own = oj
    let bb = B; const A = new Float64Array(J).fill(1), a0 = new Float64Array(1).fill(1), alive = new Float64Array(J).fill(1), out = { v: new Float64Array(J), ai: new Float64Array(J), turned: new Float64Array(J), room: roomOf(m, N, P), lost: lostSize(M, full, P) }
    const sc0 = shareOf(m, B ? s : 0), z = PhiInv(P.red), h0 = P.close, p0 = P.red
    const below = r => Phi((1 - r - P.cushion) * -z / P.cushion)
    const steps = Math.floor(W / STEP), ser = { week: new Uint16Array(steps + 1), visitsNamed: new Float32Array(steps + 1), visitsUnnamed: new Float32Array(steps + 1), below: new Float32Array(steps + 1), closed: new Float32Array(steps + 1), extraClosed: new Float32Array(steps + 1), trust: new Float32Array(steps + 1) }
    const isN = new Uint8Array(J), isX = new Uint8Array(J); for (const j of N.js) { isN[j] = Math.min(255, N.cnt.get(j)); if (N.extra.has(j)) isX[j] = 1 }; const os = own ? new Float32Array(steps + 1) : null
    let trust = 1, hl = -1, hq = 1
    for (let t = 0; t <= steps; t++) {
      const sc = sc0.map(x => x * trust); week(m, N, bb, sc, 1 + P.grow * t * STEP / 52, A, P, out)
      let vn = 0, vu = 0, nn = 0, nu = 0, bl = 0, cl = 0
      for (let j = 0; j < J; j++) { if (j === oj) continue; const x = out.v[j] + out.ai[j]; if (isN[j]) { vn += x * A[j]; nn += m.V0[j] } else if (!isX[j]) { vu += x * A[j]; nu += m.V0[j] } }
      const ur = nu ? vu / nu : 1 // unnamed shops share one fate unless age or reach is on: compute it once
      let lastR = -1, lastP = 0
      for (let j = 0; j < J; j++) { if (j === oj) continue; const q = cnt ? cnt[j] : 1, r = (out.v[j] + out.ai[j]) / m.V0[j]; if (Math.abs(r - lastR) > 1e-7) { lastR = r; lastP = below(r) } bl += lastP * q; cl += (1 - alive[j]) * q
        if (t < steps) { const h = Math.min(0.98, h0 * (1 - P.cause + P.cause * lastP / p0)); if (h !== hl) { hl = h; hq = Math.pow(1 - h, STEP / 52) } alive[j] *= hq } }
      const n = M.J - (own ? 1 : 0); ser.week[t] = t * STEP; ser.visitsNamed[t] = nn ? vn / nn : 1; ser.visitsUnnamed[t] = ur; ser.below[t] = bl / n; ser.closed[t] = cl / n; ser.extraClosed[t] = (cl - n * (1 - a0[0])) / n; ser.trust[t] = trust
      if (own) os[t] = out.v[oj] + out.ai[oj]
      if (t < steps) {
        a0[0] *= Math.pow(1 - h0, STEP / 52) // without AI: the official closing rate, and a new shop for each one that closes
        for (let j = 0; j < J; j++) A[j] = j === oj ? 1 : Math.min(1, alive[j] / a0[0])
        if (bb) { const f = out.want > 0 ? out.lostAI / out.want : 0; trust += P.learn * ((1 - f) * (1 - P.letdown) - trust); trust = clamp(trust, 0, 1) }
        if (opt.feedback && B) { const mv = m.mean, w = Float64Array.from(N.js, (j, k) => N.w[k] * Math.pow((out.v[j] + out.ai[j] + 1e-9) / mv, 0.5)), q = (sum(N.w)) / (sum(w) || 1); const L = pull(d, M, P, full, w.map(x => x * q)); bb = cnt ? { ...L, lose: B.lose } : L }
      }
    }
    if (cnt) { // back to one entry per shop
      const L = M.J, x = { v: new Float64Array(L), ai: new Float64Array(L), turned: new Float64Array(L), un: out.un, unT: out.unT, over: out.over, want: out.want, lostAI: out.lostAI, G: out.G }, AA = new Float64Array(L), al = new Float64Array(L), nn = new Uint8Array(L), xx = new Uint8Array(L), g = J - 1, f = out.v[g] / m.V0[g]
      for (let j = 0; j < L; j++) { x.v[j] = M.V0[j] * f; AA[j] = A[g]; al[j] = alive[g] } map.forEach((j, k) => { x.v[j] = out.v[k]; x.ai[j] = out.ai[k]; x.turned[j] = out.turned[k]; AA[j] = A[k]; al[j] = alive[k]; nn[j] = isN[k]; xx[j] = isX[k] })
      return { d, m: M, N: full, B: bb ? { ...bb, lose: B0.lose } : null, P, A: AA, alive: al, a0: a0[0], out: x, ser, isN: nn, isX: xx, os, trust, sc: sc0.map(x => x * trust), below, steps }
    }
    return { d, m, N, B: bb, P, A, alive, a0: a0[0], out, ser, isN, isX, os, trust, sc: sc0.map(x => x * trust), below, steps }
  }

  function check(o) {
    if (!o || typeof o !== 'object') throw new Error('run: an object is needed')
    const s = +o.share; if (!(s >= 0 && s <= 1)) throw new Error('share must be 0..1')
    const w = o.weeks === undefined ? 0 : +o.weeks; if (!(w >= 0 && w <= MAXW)) throw new Error(`weeks must be 0..${MAXW}`)
    let own = null; if (o.own) { own = { x: +o.own.x, y: +o.own.y, size: clamp(num(+(o.own.size ?? 1), 1), 0.2, 10), namedBy: Math.round(clamp(num(+(o.own.namedBy ?? 0), 0), 0, 6)) }; if (!Number.isFinite(own.x) || !Number.isFinite(own.y)) throw new Error('own shop needs x and y') }
    return { share: s, weeks: w, own, aiMix: o.aiMix || null, feedback: !!o.feedback, long: !!o.long }
  }

  function totals(r) {
    const { m, out, A, P, N, isN, alive, a0 } = r, J = m.J, n = m.own ? J - 1 : J, x = new Float64Array(J), x0 = Float64Array.from(m.V0)
    let vis = 0, ai = 0, turned = 0, km = 0, un = 0, un0 = 0, bl = 0, cl = 0, nn = 0, lr = -1, lp = 0
    for (let j = 0; j < J; j++) { x[j] = (out.v[j] + out.ai[j]) * A[j]; vis += x[j]; ai += out.ai[j] * A[j]; if (out.turned[j] > 1e-9) turned += out.turned[j] * A[j]
      if (m.V0[j] > 0) km += out.v[j] * A[j] * m.T0[j] / m.V0[j]
      if (j < n) { if (isN[j]) nn++; else if (!r.isX[j]) { un += x[j]; un0 += m.V0[j] } const q = (out.v[j] + out.ai[j]) / m.V0[j]; if (Math.abs(q - lr) > 1e-9) { lr = q; lp = r.below(q) } bl += lp; cl += 1 - alive[j] } }
    if (r.B) { let T = 0, V = 0; for (let k = 0; k < N.js.length; k++) { let a = 0; for (let c = 0; c < m.C; c++) a += r.B.n[c][k]; if (a > 0) km += out.ai[N.js[k]] * A[N.js[k]] * r.B.t[k] / a; T += r.B.t[k]; V += a } }
    const placed = vis || 1, conc = a => { const s = Float64Array.from(a).sort(), t = sum(s), k = Math.max(1, Math.round(J / 10)); let top = 0, g = 0, h = 0; for (let j = J - k; j < J; j++) top += s[j]; for (let j = 0; j < J; j++) { g += (2 * (j + 1) - J - 1) * s[j]; h += (s[j] / t) ** 2 } return [top / t, g / (J * t), h] }
    const c1 = conc(x), c0 = conc(x0), tk = P.ticket
    return { visits: vis, visits0: m.total, money: tk ? vis * tk : null, money0: tk ? m.total * tk : null, viaAI: ai, turned: turned + out.unT, turnedAI: out.want > 0 ? out.lostAI / out.want : 0, unplaced: out.un, leaving: out.un * N.away, unserved: out.over, top10share: c1[0], top10share0: c0[0], gini: c1[1], gini0: c0[1], hhi: c1[2], hhi0: c0[2],
      below: bl / n, below0: P.red, closed: cl / n, closed0: 1 - a0, extraClosed: cl / n - (1 - a0), shops: n, namedShops: nn, namedNotFound: N.nun, votesNotFound: N.un, km: km / placed / 1000, km0: sum(m.T0) / m.total / 1000, lossUnnamed: un0 ? 1 - un / un0 : null, // null: every shop is named, there are no others
      threshold: P.cushion, trust: r.trust, absolute: !!(P.e.visitsShopWeek || (r.d.trades.get(m.key) || {}).need) }
  }

  function ownResult(r, opt) {
    const { m, P, os, steps } = r; if (!opt.own) return null
    const j = m.J - 1, mean = m.total / (sum(m.sz) - opt.own.size), tk = P.ticket, visits = r.out.v[j] + r.out.ai[j]
    const o = { visits, viaAI: r.out.ai[j], turned: r.out.turned[j] > 1e-9 ? r.out.turned[j] : 0, ratioToMean: visits / mean, income: null, cost: null, profitWeek: null, coverWeek: null, breakEvenWeek: null, open: null, series: os, unknown: UNKNOWN }
    // costs of an average shop of this trade, times size: fixed part = what is left after variable costs and the average margin
    const cu = 1 - P.vc, fix = mean * (cu - P.margin) * opt.own.size
    o.needVisits = fix / cu; o.enough = visits >= o.needVisits; o.open = 1 - r.below(1 + (visits - mean * opt.own.size) / (mean * opt.own.size))
    if (tk) {
      o.income = visits * tk; o.cost = (fix + visits * P.vc) * tk; o.profitWeek = o.income - o.cost
      let cash = -P.invest * opt.own.size; for (let w = 1; w <= 1040; w++) { const v = (steps ? os[Math.min(steps, Math.floor(w / STEP))] : visits) * (1 - Math.exp(-w / P.ramp)), p = (v * cu - fix) * tk; if (o.coverWeek === null && p >= 0) o.coverWeek = w; cash += p; if (cash >= 0) { o.breakEvenWeek = w; break } }
    }
    return o
  }

  function run(o) {
    const opt = check(o), P = resolve(o.trade, o.params), r = simulate(o.district, o.trade, P, opt), { m, out, A, alive, a0, isN } = r, n = m.own ? m.J - 1 : m.J
    const f = () => new Float32Array(n), res = { version: VERSION, data: r.d.quality[o.trade] || null, shop: Uint32Array.from(m.idx), visits0: f(), visits: f(), viaAI: f(), turned: f(), ratio: f(), below: f(), alive: f(), alive0: f().fill(a0), lit: new Uint8Array(n), named: isN.slice(0, n) }
    const rnd = rng(seed ^ 0x9E3779B9)
    for (let j = 0; j < n; j++) { const v = out.v[j] + out.ai[j]; res.visits0[j] = m.V0[j]; res.visits[j] = v; res.viaAI[j] = out.ai[j]; res.turned[j] = out.turned[j] > 1e-9 ? out.turned[j] : 0; res.ratio[j] = v / m.V0[j]; res.below[j] = r.below(v / m.V0[j]); res.alive[j] = alive[j]; res.lit[j] = rnd() < A[j] ? 1 : 0 }
    res.totals = totals(r); res.series = r.ser; res.own = ownResult(r, opt); res.bands = o.bands ? bands(o, opt) : null; return res
  }

  // Latin hypercube over the parameter ranges, fixed by the seed. Distance settings come from a grid of 9 so that distances are computed once.
  function draws(key, n = 32, fixed = {}) {
    const e = econ[key] || {}, r = rng(seed * 7919), names = ['aiDecay', 'cap', 'room', 'list', 'grow', 'letdown', 'learn', 'margin', 'vc', 'red', 'close', 'cause', 'invest', 'ramp'], out = Array.from({ length: n }, (_, i) => ({ decay: [0.7, 1, 2][i % 3], work: [0.3, 3, 5][Math.floor(i / 3) % 3], crowd: [0, 0.4, 0.5][(i + Math.floor(i / 3)) % 3] }))
    for (const k of names) {
      const p = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]] }
      const mid = k === 'cap' ? e.cap ?? 2.4 : k === 'vc' ? e.vc ?? 0.2 : k === 'margin' || k === 'close' ? 1 : PARAMS[k].v, lo = k === 'cap' ? e.capLo ?? 1.8 : k === 'vc' ? e.vcLo ?? 0.05 : PARAMS[k].lo, hi = k === 'cap' ? e.capHi ?? 4 : k === 'vc' ? e.vcHi ?? 0.6 : PARAMS[k].hi
      for (let i = 0; i < n; i++) { const u = (p[i] + r()) / n; out[i][k] = u < 0.5 ? lo + (mid - lo) * 2 * u : mid + (hi - mid) * (2 * u - 1) } // half below, half above the middle value
    }
    for (const q of out) Object.assign(q, fixed); return out
  }
  function bands(o, opt, n = 32) {
    const all = [], ownAll = []
    for (const p of draws(o.trade, n, o.params)) { const P = resolve(o.trade, p), r = simulate(o.district, o.trade, P, opt); all.push(totals(r)); if (opt.own) { const w = ownResult(r, opt); ownAll.push(w) } }
    const q = (list, k) => { const a = list.map(t => t[k] === null ? Infinity : t[k]).sort((x, y) => x - y), at = f => { const v = a[Math.min(a.length - 1, Math.round(f * (a.length - 1)))]; return v === Infinity ? null : v }; return { lo: at(.1), mid: at(.5), hi: at(.9), min: at(0), max: at(1) } }
    const b = {}; for (const k in all[0]) if (all.some(t => typeof t[k] === 'number')) b[k] = k === 'lossUnnamed' ? q(all.filter(t => t[k] !== null), k) : q(all, k)
    if (opt.own) b.own = Object.fromEntries(['visits', 'ratioToMean', 'profitWeek', 'coverWeek', 'breakEvenWeek'].map(k => [k, q(ownAll, k)]))
    b.draws = n; return b
  }

  // trips from cell to shop, the same numbers as run(): first by shop exactly; per cell exact at weeks = 0
  function od(o) {
    const opt = check(o), P = resolve(o.trade, o.params), r = simulate(o.district, o.trade, P, opt), { d, m, N, B, A, out, sc } = r, I = d.nc, J = m.J, max = o.max === undefined ? 2000 : o.max
    const K = N.js.length, at = new Int32Array(J).fill(-1); N.js.forEach((j, k) => at[j] = k)
    // split each shop's visits: habit trips that got in, AI trips that got in, people sent on from full shops
    const habit = new Float64Array(J), aiF = new Float64Array(J), refill = new Float64Array(J); let sumRef = 0
    const pre = { v: new Float64Array(J) }; let tot = 0, live = 0
    for (let j = 0; j < J; j++) { let x = m.V0[j]; if (B) for (let c = 0; c < m.C; c++) x -= sc[c] * B.lose[c][j]; pre.v[j] = Math.max(0, x); tot += pre.v[j]; live += pre.v[j] * A[j] }
    const G = live > 0 ? tot / live : 0, aiIn = new Float64Array(J)
    if (B) for (let k = 0; k < K; k++) { let x = 0; for (let c = 0; c < m.C; c++) x += sc[c] * B.n[c][k]; aiIn[N.js[k]] = x }
    for (let j = 0; j < J; j++) { const a = pre.v[j] * G; aiF[j] = aiIn[j] > 0 ? out.ai[j] / aiIn[j] : 0; const f = a > 0 ? Math.min(1, aiIn[j] > 0 ? aiF[j] : out.v[j] / a) : 0; habit[j] = f; refill[j] = Math.max(0, out.v[j] - a * f) * A[j]; sumRef += refill[j] }
    const total = m.total, restBy = new Float32Array(I), cells = [], push = [], unF = out.un / (out.un + out.unT || 1)
    const wR = N.R, E = new Float64Array(J), Q = new Float64Array(J); let heap = [], kept = 0
    const all = max === Infinity || I * J <= max, cut = all ? 0 : null, fl = []
    const rowOf = i => { // expected trips of cell i to every shop
      const D = m.D0[i], s = B ? sc[m.cls[i]] : 0, acc = B ? B.acc[i] : 0; let used = 0
      for (let j = 0; j < J; j++) { const x = D * (1 - s * acc) * frow(m, d, P, i, j) / m.A[i] * G * A[j] * habit[j]; Q[j] = 0; E[j] = x; used += x }
      if (B && s > 0) { let t = 0; const w = r.w || N.w; for (let k = 0; k < K; k++) t += w[k] * wR[i * K + k]
        if (t > 0) for (let k = 0; k < K; k++) { const j = N.js[k]; let q = (1 - N.un) * w[k] * wR[i * K + k] / t; if (P.reach < Infinity) q /= 1 + ((m.X[j] - d.cx[i]) ** 2 + (m.Y[j] - d.cy[i]) ** 2) / (P.reach * P.reach); q *= D * s * aiF[j] * A[j]; Q[j] = q; E[j] += q; used += q }
        used += D * s * (t > 0 ? N.un : 1) * unF }
      const o = Math.max(0, D - used); if (sumRef > 0 && o > 0) for (let j = 0; j < J; j++) E[j] += o * refill[j] / sumRef
    }
    if (opt.feedback) throw new Error('od does not support feedback')
    let thr = 0
    if (!all) { // threshold from a sample of rows, then exact cut to `max`
      const sm = []; const st = Math.max(1, Math.floor(I / 40)); for (let i = 0; i < I; i += st) { rowOf(i); for (let j = 0; j < J; j++) sm.push(E[j]) } sm.sort((a, b) => b - a); thr = sm[Math.min(sm.length - 1, Math.floor(sm.length * Math.min(1, 1.5 * max / (I * J))))] }
    let sumAll = 0
    for (let i = 0; i < I; i++) { rowOf(i); let rest = 0; for (let j = 0; j < J; j++) { sumAll += E[j]; if (E[j] > 0 && E[j] >= thr) fl.push([i, j, E[j], Math.min(Q[j], E[j])]); else rest += E[j] } restBy[i] = rest }
    fl.sort((a, b) => b[2] - a[2] || a[0] - b[0] || a[1] - b[1]); if (fl.length > max) { for (const q of fl.splice(max)) restBy[q[0]] += q[2] }
    const n = fl.length, c = new Uint32Array(n), sh = new Uint32Array(n), vi = new Float32Array(n), ai = new Float32Array(n); fl.forEach((q, i) => { c[i] = q[0]; sh[i] = m.own && q[1] === J - 1 ? OWN : m.idx[q[1]]; vi[i] = q[2]; ai[i] = q[3]; kept += q[2] })
    return { cell: c, shop: sh, visits: vi, ai, n, rest: sumAll - kept, restByCell: restBy, total, unplaced: out.un, unserved: out.over }
  }

  // where would a new shop of this trade find most visits? People and rivals only.
  function best(o) {
    const opt = check({ ...o, own: null, weeks: 0 }), P = resolve(o.trade, o.params), d = get(o.district), m = prepare(o.district, o.trade, P), g = clamp(Math.round(o.grid || 32), 4, 96), size = clamp(num(+(o.size ?? 1), 1), 0.2, 10), by = clamp(num(+(o.namedBy ?? 0), 0), 0, 6)
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let j = 0; j < m.J; j++) { x0 = Math.min(x0, m.X[j]); x1 = Math.max(x1, m.X[j]); y0 = Math.min(y0, m.Y[j]); y1 = Math.max(y1, m.Y[j]) }
    const map = new Float32Array(g * g), h = -P.decay / 2, b2 = m.blur ** 2, N = namedWeights(d, o.trade, P, opt.aiMix, { namedBy: by }, m.J + 1), s = opt.share, ha = h * P.aiDecay, k0 = N.js.indexOf(m.J), wo = k0 < 0 ? 0 : N.w[k0], cap = P.cap * m.mean * size
    const Aai = new Float64Array(d.nc); for (let i = 0; i < d.nc; i++) for (let k = 0; k < N.js.length; k++) if (k !== k0) Aai[i] += N.w[k] * Math.pow((m.X[N.js[k]] - d.cx[i]) ** 2 + (m.Y[N.js[k]] - d.cy[i]) ** 2 + b2, ha)
    // only where shops of any trade stand: a lease needs a building
    const occ = new Uint8Array(g * g), sx = (x1 - x0) / (g - 1) || 1, sy = (y1 - y0) / (g - 1) || 1; for (let i = 0; i < d.x.length; i++) { const a = Math.round((d.x[i] - x0) / sx), b = Math.round((d.y[i] - y0) / sy); if (a >= 0 && b >= 0 && a < g && b < g) occ[b * g + a] = 1 }
    let bi = -1; const mean = m.mean, eff = N.any ? s : 0, habit = 1 - (totals(simulate(o.district, o.trade, P, opt)).lossUnnamed ?? 0) // people sent on from full shops included
    for (let b = 0; b < g; b++) for (let a = 0; a < g; a++) { const c = b * g + a; if (!occ[c]) { map[c] = NaN; continue } const x = x0 + a * sx, y = y0 + b * sy, pull0 = size * (P.crowd ? Math.pow(1 + d.dens(x, y), P.crowd) : 1); let v = 0
      for (let i = 0; i < d.nc; i++) { const r2 = (x - d.cx[i]) ** 2 + (y - d.cy[i]) ** 2 + b2, f = pull0 * Math.pow(r2, h); v += m.D0[i] * habit * f / (m.A[i] + f); if (wo && eff) { const q = wo * Math.pow(r2, ha); v += m.D0[i] * eff * (1 - N.un) * q / (Aai[i] + q) } }
      map[c] = Math.min(v, cap) / mean; if (bi < 0 || map[c] > map[bi]) bi = c }
    return { x: x0 + (bi % g) * sx, y: y0 + Math.floor(bi / g) * sy, visits: map[bi] * mean, ratioToMean: map[bi], map, grid: g, bbox: [x0, y0, x1, y1], evidence: P.e.place === undefined || P.e.place === null ? 'untested' : P.e.place >= 0.35 ? 'some' : P.e.place >= 0.15 ? 'weak' : 'none', rankCorrelation: P.e.place ?? null, unknown: UNKNOWN }
  }

  // The dial at which the named shops TOGETHER have no room left, first week. Shops named but not found in the register count with the seats of an average shop.
  // Closed form: ordinary visits shrink with (1 - s), all AI users arrive at the named: B(1 - s) + s D = seats.
  function full(o) {
    const opt = check({ ...o, share: 1, weeks: 0, own: null })
    const one = p => {
      const P = resolve(o.trade, p), d = get(o.district), m = prepare(o.district, o.trade, P), N = namedWeights(d, o.trade, P, opt.aiMix, null, m.J); if (!N.any) return null
      const room = roomOf(m, N, P), lost = lostSize(m, N, P); let C = N.nun * P.cap * m.mean * lost[0], B = N.nun * m.mean * lost[1]; for (const j of N.js) { C += Math.max(P.cap * m.mean * room[j], P.cap * m.V0[j]); B += m.V0[j] }
      const n = N.js.length + N.nun, D = m.total, dial = D > B && C < D ? (C - B) / (D - B) : null
      const t = s => { const r = simulate(o.district, o.trade, P, { ...opt, share: s }); return r.out.want > 0 ? r.out.lostAI / r.out.want : 0 }; let half = null; if (t(1) >= .5) { let a = 0, b = 1; for (let i = 0; i < 14; i++) { const q = (a + b) / 2; if (t(q) < .5) a = q; else b = q } half = b }
      return { dial, halfTurnedAt: half, seats: C, freeSeats: C - B, demand: D, named: n, matched: N.js.length, shops: m.J, turnedAtAll: Math.max(0, D - C) }
    }
    const r = one(o.params || {}); if (!r) return null
    r.version = VERSION
    if (o.bands) { const a = draws(o.trade, 32, o.params).map(p => one(p)), q = k => { const v = a.map(x => x[k] === null ? Infinity : x[k]).sort((x, y) => x - y), at = f => v[Math.round(f * 31)] === Infinity ? null : v[Math.round(f * 31)]; return { lo: at(.1), mid: at(.5), hi: at(.9), min: at(0), max: at(1) } }; r.bands = { dial: q('dial'), halfTurnedAt: q('halfTurnedAt') } }
    // how many times longer the list must be before the named shops hold everybody who asks at this dial (each shop with the room the named have on average)
    const f = r.freeSeats / r.named, b = (r.seats - r.freeSeats) / r.named; r.listToHold = {}; for (const s of [.1, .25, 1]) r.listToHold[s] = s * r.demand / (r.named * (f + s * b))
    return r
  }

  // The same without the shops themselves: only the number of distinct names and of shops. Assumes that AI users spread evenly over the named shops, all of average size x `room`. Difference to full(): MODEL.md
  function fullFromCounts({ trade, names, shops, params, bands }) {
    if (!(names > 0) || !(shops > 0)) return null
    const one = p => { const P = resolve(trade, p), n = Math.min(shops, names * P.list), C = P.cap * P.room; return shops > C * n ? (C - 1) * n / (shops - n) : null }, r = { dial: one(params) }
    if (bands) { const v = draws(trade, 64, params).map(p => one(p) ?? Infinity).sort((a, b) => a - b), at = f => v[Math.round(f * 63)] === Infinity ? null : v[Math.round(f * 63)]; r.lo = at(.1); r.hi = at(.9) }
    return r
  }

  // smallest dial at which an ordinary unnamed shop earns nothing; null = never, because named shops are full first
  function threshold(o) {
    const loss = s => { const r = simulate(o.district, o.trade, resolve(o.trade, o.params), check({ ...o, share: s, weeks: o.weeks || 0 })); return totals(r).lossUnnamed ?? 0 }, c = resolve(o.trade, o.params).cushion, max = loss(1)
    if (max < c) return { dial: null, cushion: c, maxLoss: max }
    let a = 0, b = 1; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (loss(m) < c) a = m; else b = m } return { dial: b, cushion: c, maxLoss: max }
  }

  function country(o, onProgress) {
    const out = [], jobs = []; for (const d of D.values()) for (const k of d.by.keys()) if (d.named[k] && d.named[k].length && d.by.get(k).length >= 3) jobs.push([d.id, k])
    jobs.forEach(([id, k], i) => { const P = resolve(k, o.params), opt = check({ share: o.share, weeks: o.weeks || 0 }); out.push({ district: id, trade: k, ...totals(simulate(id, k, P, opt)) }); get(id).prep.clear(); if (onProgress && (i % 8 === 7 || i === jobs.length - 1)) onProgress(i + 1, jobs.length) })
    return out
  }
  return { load, unload: id => D.delete(id), prepare: (id, k) => { prepare(id, k); return true }, run, od, best, threshold, full, fullFromCounts, country, draws, bands: (o, n) => bands(o, check(o), n), resolve, info: () => [...D.keys()] }
}
