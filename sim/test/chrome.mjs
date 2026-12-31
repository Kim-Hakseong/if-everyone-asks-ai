// same numbers in Chrome and Node, and the worker with the real files. run: node test/chrome.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import os from 'node:os'
import { createEngine } from '../src/sim.js'; import { synth } from './synth.js'; import { digest } from './digest.js'
const R = path.resolve(new URL('..', import.meta.url).pathname), W = path.resolve(R, '../web/public'), T = { '.js': 'text/javascript', '.json': 'application/json', '.html': 'text/html' }
const page = `<!doctype html><script type="module">
import { createEngine } from '/sim/src/sim.js'; import { synth } from '/sim/test/synth.js'; import { digest } from '/sim/test/digest.js'
const out = {}; const say = async () => { await fetch('/done', { method: 'POST', body: JSON.stringify(out) }) }
try { const e = createEngine(); e.load('s', synth()); out.digest = digest(e)
const w = new Worker('/lib/sim-worker.js', { type: 'module' }); let k = 0; const wait = new Map(); w.onerror = m => { out.error = 'worker ' + m.message; say() }; w.onmessage = m => { const d = m.data; if (d.progress) { out.progress = (out.progress || 0) + 1; return } wait.get(d.id)(d) }
const ask = (op, args) => new Promise(r => { const id = ++k; wait.set(id, r); w.postMessage({ id, op, args }) })
let t = performance.now(); const l = await ask('load', { district: 'seoul-gangnam' }); out.load = performance.now() - t; if (!l.ok) throw new Error(l.error)
const o = { district: 'seoul-gangnam', trade: 'places-cafes' }; await ask('run', { ...o, share: .1 }); const a = []; for (let i = 0; i <= 50; i++) { t = performance.now(); await ask('run', { ...o, share: i / 50 }); a.push(performance.now() - t) } a.sort((x, y) => x - y); out.dialMedian = a[25]; out.dialWorst = a[50]
t = performance.now(); const b = await ask('run', { ...o, share: .25, weeks: 260 }); out.fiveYears = performance.now() - t; out.loss = b.result.totals.lossUnnamed
t = performance.now(); let n = 0; for (const trade of l.result.trades) { const r = await ask('run', { ...o, trade, share: .25, weeks: 260 }); if (r.ok) n++ } out.allTrades = performance.now() - t; out.tradesRun = n
t = performance.now(); const c = await ask('run', { ...o, share: .25, bands: true }); out.bands = performance.now() - t; out.lo = c.result.bands.lossUnnamed
t = performance.now(); const f = await ask('od', { ...o, share: .25, max: 2000 }); out.od = performance.now() - t; out.flows = f.result.n
t = performance.now(); const g = await ask('country', { share: .25, weeks: 260 }); out.country = performance.now() - t; out.countryRows = g.ok ? g.result.length : g.error
out.bad = (await ask('run', { ...o, share: 7 })).error } catch (x) { out.error = String(x && x.stack || x) } say()
</script>`
const srv = http.createServer((q, s) => { if (q.url === '/done') { let b = ''; q.on('data', c => b += c); q.on('end', () => { s.end(); done(JSON.parse(b)) }); return } const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') { s.setHeader('content-type', 'text/html'); return s.end(page) } const f = u.startsWith('/sim/') ? path.join(R, u.slice(4)) : path.join(W, u); if (!(f.startsWith(R) || f.startsWith(W)) || !fs.existsSync(f)) { s.statusCode = 404; return s.end() } s.setHeader('content-type', T[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(s) })
let done; const res = new Promise(r => done = r); await new Promise(r => srv.listen(0, '127.0.0.1', r))
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'simchrome-')), ch = spawn('google-chrome', ['--headless=new', '--no-first-run', '--disable-gpu', `--user-data-dir=${dir}`, `http://127.0.0.1:${srv.address().port}/`], { stdio: 'ignore' })
const r = await Promise.race([res, new Promise(q => setTimeout(() => q({ error: 'timeout' }), 120000))]); ch.kill(); srv.close()
const e = createEngine(); e.load('s', synth()); const nd = digest(e); console.log(r); console.log('Node', nd, 'Chrome', r.digest, nd === r.digest ? 'SAME' : 'DIFFERENT'); setTimeout(() => { fs.rmSync(dir, { recursive: true, force: true }); process.exit(nd === r.digest && !r.error ? 0 : 1) }, 500)
