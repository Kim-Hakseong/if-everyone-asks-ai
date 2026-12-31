// Worker around sim.js: fetches the data files, keeps the engine off the drawing thread. Contract: sim/API.md
import { createEngine } from './sim.js'
import { decodeDistrict } from './decode.js'
let countryEngine = null, engine = createEngine(), base = '/d/', meta = null
const loading = new Map()
const get = async (p, kind) => { const r = await fetch(base + p); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r[kind]() }
const getMeta = async () => { const [trades, d] = await Promise.all([get('trade.json', 'json'), get('districts.json', 'json')]); return { trades, models: d.models, districts: d.districts } }
async function load(district, opt) {
  if (engine.info().includes(district)) return { cached: true }
  if (!loading.has(district)) loading.set(district, (async () => { meta ||= await getMeta(); const d = await decodeDistrict(district, meta, get); return engine.load(district, d, opt) })().finally(() => loading.delete(district)))
  return loading.get(district)
}
const buffers = (o, s = new Set()) => { if (o && typeof o === 'object') { if (ArrayBuffer.isView(o)) s.add(o.buffer); else for (const k in o) buffers(o[k], s) } return [...s] }
self.onmessage = async e => {
  const { id, op, args = {} } = e.data || {}
  try {
    let r
    if (op === 'init') { if (args.base) base = args.base.endsWith('/') ? args.base : args.base + '/'; if (args.seed !== undefined) engine = createEngine({ seed: args.seed }); r = { ready: true } }
    else if (op === 'load') r = await load(args.district)
    else if (['run', 'od', 'best', 'threshold', 'full'].includes(op)) { await load(args.district); r = engine[op](args) }
    else if (op === 'country') { meta ||= await getMeta(); const list = args.districts || meta.districts.filter(d => d.named_trades?.length).map(d => d.id), keep = engine; engine = countryEngine ||= createEngine()
      try { for (let i = 0; i < list.length; i++) { await load(list[i], { maxCells: 150 }); self.postMessage({ id, progress: { step: 'load', done: i + 1, total: list.length } }) } r = engine.country(args, (done, total) => self.postMessage({ id, progress: { step: 'run', done, total } })) } finally { engine = keep } }
    else throw new Error(`unknown op ${op}`)
    self.postMessage({ id, ok: true, result: r }, buffers(r))
  } catch (err) { self.postMessage({ id, ok: false, error: String(err && err.message || err) }) }
}
