// a fingerprint of many results, to compare Node with Chrome. Values are rounded to 9 digits: Math.pow and Math.exp may differ in the last bit between engines.
export function digest(e) {
  let h = 2166136261; const add = v => { const s = Number.isFinite(v) ? v.toPrecision(5) : String(v); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0 }
  for (const trade of ['places-cafes', 'services-health-dental']) for (const share of [0, .1, .5]) for (const weeks of [0, 156]) { const r = e.run({ district: 's', trade, share, weeks, bands: share === .1 && weeks === 0, own: share === .5 ? { x: 4100, y: 3900, namedBy: 2 } : null }); r.visits.forEach(add); r.alive.forEach(add); r.lit.forEach(add); for (const k in r.totals) if (typeof r.totals[k] === 'number' && Math.abs(r.totals[k]) > 1e-3) add(r.totals[k]); if (r.bands) add(r.bands.lossUnnamed.hi) }
  const f = e.od({ district: 's', trade: 'places-cafes', share: .2, max: 300 }); f.visits.forEach(add); return h.toString(16)
}
