// data files (data/FORMAT.md, version 1) -> what engine.load() takes. Pure: bytes and JSON in, arrays out.
import { voteWeight } from './sim.js'
const POOR = /^(none|poor)/ // the register does not know these shops: no model there
// trade.json says how well the AI's names could be placed (join.use): "yes..." run, "care..." run and show the unmatched share, "no" or nothing: no model
const usable = t => /^(yes|care)/.test(t.join.use || '')
const pad = k => k + (-k & 3)
const head = (buf, magic) => { const v = new DataView(buf); const m = String.fromCharCode(...new Uint8Array(buf, 0, 4)); if (m !== magic) throw new Error(`not a ${magic} file`); return { n: v.getUint32(4, true), lon0: v.getFloat64(8, true), lat0: v.getFloat64(16, true), mx: v.getFloat32(24, true), my: v.getFloat32(28, true), unit: v.getFloat32(32, true) } }
export function decodePoints(buf) {
  const h = head(buf, 'SHP1'), n = h.n; if (buf.byteLength < 48 + 2 * pad(2 * n) + 4 * pad(n)) throw new Error('points file is cut off')
  let o = 48; const xi = new Int16Array(buf, o, n); o += pad(2 * n); const yi = new Int16Array(buf, o, n); o += pad(2 * n); const trade = new Uint8Array(buf, o, n); o += pad(n); const floor = new Int8Array(buf, o, n); o += pad(n); const flags = new Uint8Array(buf, o, n); o += pad(n); const size = new Uint8Array(buf, o, n)
  const x = new Float32Array(n), y = new Float32Array(n); for (let i = 0; i < n; i++) { const bad = flags[i] & 8; x[i] = bad ? NaN : xi[i] * h.unit; y[i] = bad ? NaN : yi[i] * h.unit }
  // one byte, two units: doctors for shops of the medical register (flag 2), steps of 2 m2 for Seoul's licences (1 = not known). Never mixed: the engine gets doctors only
  const doctors = size.map((v, i) => flags[i] & 2 ? v : 0), area = Uint16Array.from(size, (v, i) => flags[i] & 2 || v < 2 ? 0 : 2 * v)
  return { ...h, x, y, trade, floor, flags, doctors, area }
}
export function decodeDemand(buf, info) {
  const h = head(buf, 'DEM1'), n = h.n; if (buf.byteLength < 48 + 3 * pad(2 * n) + 4 * n) throw new Error('demand file is cut off')
  let o = 48; const xi = new Int16Array(buf, o, n); o += pad(2 * n); const yi = new Int16Array(buf, o, n); o += pad(2 * n); const dong = new Uint16Array(buf, o, n); o += pad(2 * n); const res = new Float32Array(buf, o, n)
  // the file goes on with a ring of 3 km around the district (dongs with out: true). The model keeps the border closed, so only the district's own cells are used
  const own = new DataView(buf).getUint32(36, true), k = own > 0 && own <= n ? own : n, D = info.dongs || []
  // 55 and older: bands 11.. ("55-59" on), known per 행정동 only, so every cell of a dong gets its share. Workers: per 행정동, spread evenly over its cells, as in the Seoul validation
  const share = D.map(d => { let a = 0, b = 0; for (const s of [d.m || [], d.f || []]) s.forEach((v, i) => { b += v; if (i >= 11) a += v }); return b ? a / b : 0 }), cnt = new Uint32Array(D.length); for (let i = 0; i < k; i++) cnt[dong[i]]++
  const x = new Float32Array(k), y = new Float32Array(k), old = new Float32Array(k), work = new Float32Array(k); for (let i = 0; i < k; i++) { const e = D[dong[i]] || {}; if (e.out) throw new Error('demand: ring cell among the own cells'); x[i] = xi[i] * h.unit; y[i] = yi[i] * h.unit; old[i] = res[i] * (share[dong[i]] || 0); if (e.work > 0) work[i] = e.work / cnt[dong[i]] }
  return { x, y, res: res.slice(0, k), old, work, dong: dong.slice(0, k) }
}
// The only place that knows how the named shops are stored. Full form (Node, local): {ent:[{i, why, m:[[surface, rank]]}]}. Browser form marks/: {a, s:[[shopIndex, n, w]], un:[entities, w], out:[entities, w]}
const AWAY = new Set(['outside', 'far'])
export function namedList(x) {
  if (Array.isArray(x.ent)) return x.ent.filter(e => e.why !== 'not_a_shop').map(e => ({ shopIndex: e.i, why: e.why, models: (e.m || []).map(([s, r]) => ({ m: String(s), rank: r })) }))
  if (Array.isArray(x.s)) { const L = x.s.map(([shopIndex, n, w]) => ({ shopIndex, surfaces: n, votes: w ?? n })); for (const [k, why] of [['un', 'not_found'], ['out', 'outside']]) if (x[k]?.[1] > 0) L.push({ shopIndex: null, n: x[k][0], votes: x[k][1], why }); return L }
  throw new Error('named shops: unknown layout')
}
// one trade of named/ -> one trade of marks/
export function toMarks(x) {
  const by = new Map(), un = [0, 0], out = [0, 0]
  for (const e of x.ent) { if (e.why === 'not_a_shop') continue; const m = (e.m || []).map(q => String(q[0])); if (!m.length) continue; if (Number.isInteger(e.i)) { by.set(e.i, [...(by.get(e.i) || []), ...m]) } else { const t = AWAY.has(e.why) ? out : un; t[0]++; t[1] += voteWeight(m) } }
  return { a: Object.keys(x.models || {}).length, s: [...by].sort((a, b) => a[0] - b[0]).map(([i, m]) => [i, voteWeight(m), voteWeight(m)]), un, out }
}
// parts: {points: ArrayBuffer, demand: ArrayBuffer, demandInfo, named = the file marks/ or named/ (or null), trades, models}
export function assemble({ points, demand, demandInfo, named, trades, needs }) {
  const p = decodePoints(points), c = decodeDemand(demand, demandInfo), by = new Map(trades.map(t => [t.id, t])), range = new Map(); p.trade.forEach((t, i) => { let a = range.get(t); if (!a) range.set(t, a = []); a.push(i) })
  const members = {}, nm = {}, skipped = [], quality = {}, anyJoin = trades.some(t => t.join)
  for (const t of trades) { if (!t.genrank) continue; if (POOR.test(t.coverage || '') || !(anyJoin ? t.join && usable(t) : true)) { if (named?.trades?.[t.id] || named?.trades?.[t.key]) skipped.push(t.key); continue }
    const a = []; for (const q of t.pool || [t.id]) for (const i of range.get(q) || []) a.push(i); if (!a.length) continue; members[t.key] = Uint32Array.from(a).sort(); if (t.join) quality[t.key] = { use: t.join.use, care: /^care/.test(t.join.use), fewDistricts: /few/.test(t.join.use), placed: t.join.share_votes }
    const x = named?.trades?.[t.key] || named?.trades?.[t.id]; if (x) nm[t.key] = namedList(x) }
  return { x: p.x, y: p.y, trade: p.trade, size: p.doctors, area: p.area, trades: Array.from({ length: 256 }, (_, i) => by.get(i) ? { key: by.get(i).key, need: needs?.[by.get(i).key] ?? null } : { key: `?${i}` }), members, cells: c, named: nm, skipped, quality, origin: { lon0: p.lon0, lat0: p.lat0, mx: p.mx, my: p.my, unit: p.unit } }
}
export async function decodeDistrict(id, meta, get) {
  const [points, demand, demandInfo, named] = await Promise.all([get(`points/${id}.bin`, 'arrayBuffer'), get(`demand/${id}.bin`, 'arrayBuffer'), get(`demand/${id}.json`, 'json'), get(`marks/${id}.json`, 'json').catch(() => null)])
  return assemble({ points, demand, demandInfo, named, trades: meta.trades, needs: meta.needs })
}
