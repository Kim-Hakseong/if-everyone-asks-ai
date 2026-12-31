// a made-up district with the shape of the real files: n shops in 4 trades, cells, named lists. Deterministic.
export function synth({ shops = 4000, cells = 400, named = 24, seed = 7, unplaced = 3, coarse = false } = {}) {
  let s = seed; const r = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  const g = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()), x = new Float32Array(shops), y = new Float32Array(shops), trade = new Uint8Array(shops)
  const hub = [[2000, 2500], [5000, 4000], [3500, 6000], [6500, 1500]]
  for (let i = 0; i < shops; i++) { const h = hub[Math.floor(r() * 4)], w = r() < 0.7 ? 500 : 1800; x[i] = h[0] + g() * w; y[i] = h[1] + g() * w; const u = r(); trade[i] = u < 0.6 ? 0 : u < 0.85 ? 1 : u < 0.95 ? 2 : 3 }
  const k = Math.round(Math.sqrt(cells)), n = k * k, c = { x: new Float32Array(n), y: new Float32Array(n), res: new Float32Array(n), old: new Float32Array(n), work: new Float32Array(n) }
  for (let i = 0; i < n; i++) { c.x[i] = 8000 * (i % k + .5) / k; c.y[i] = 8000 * (Math.floor(i / k) + .5) / k; c.res[i] = 300 + 1200 * r(); c.old[i] = c.res[i] * (0.1 + 0.4 * r()); c.work[i] = r() < .1 ? 5000 * r() : 100 * r() }
  const trades = ['places-cafes', 'places-dining-korean', 'services-health-dental', 'services-fitness-golf'].map(key => ({ key, need: null })), nm = {}, M = ['a', 'b', 'c', 'd', 'e', 'f']
  trades.forEach((t, q) => { const all = []; for (let i = 0; i < shops; i++) if (trade[i] === q) all.push(i); const L = []; const nn = Math.min(named, all.length >> 1); for (let i = 0; i < nn; i++) L.push({ shopIndex: all[Math.floor(i * all.length / nn)], models: [] }); for (let i = 0; i < unplaced; i++) L.push({ shopIndex: null, models: [] })
    for (const m of M) { const pick = L.filter(() => r() < 0.35); (pick.length ? pick : [L[0]]).forEach((l, i) => l.models.push({ m, rank: i + 1 })) } nm[t.key] = L.filter(l => l.models.length) })
  return { x, y, trade, trades, cells: c, named: nm, models: null }
}
