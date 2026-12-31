// server-data/named/{id}.json (full, private) -> web/public/d/marks/{id}.json, with the engine's own function (no second implementation)
import fs from 'node:fs'; import { toMarks } from '../../sim/src/decode.js'
const D = new URL('../../', import.meta.url).pathname, key = new Map(JSON.parse(fs.readFileSync(D + 'web/public/d/trade.json')).map(t => [String(t.id), t.key]))
const ids = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(D + 'server-data/named').map(f => f.slice(0, -5)); fs.mkdirSync(D + 'web/public/d/marks', { recursive: true }); let b = 0
for (const id of ids) { const n = JSON.parse(fs.readFileSync(D + `server-data/named/${id}.json`)), t = {}; for (const k in n.trades) t[key.get(k)] = toMarks({ ...n.trades[k], ent: n.trades[k].ent.filter(e => e.why !== 'not_a_shop') }); const s = JSON.stringify({ week: n.week, trades: t }); b += s.length; fs.writeFileSync(D + `web/public/d/marks/${id}.json`, s) }
console.log('marks', ids.length, 'districts', b, 'bytes')
