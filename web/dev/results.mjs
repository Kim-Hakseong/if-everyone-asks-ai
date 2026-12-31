// 구마다 업종마다의 결과를 엔진으로 셈해 public/d/results/에 둔다. 글 페이지와 내려받기가 쓴다. 사용: node dev/results.mjs [구 ...]
import fs from "node:fs"; import { createEngine } from "../public/lib/sim.js"; import { decodeDistrict } from "../public/lib/decode.js";
const D = new URL("../public/d/", import.meta.url).pathname, get = async (p, k) => { const b = fs.readFileSync(D + p); return k === "json" ? JSON.parse(b) : b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const m = { trades: await get("trade.json", "json"), ...(await get("districts.json", "json")) }, AT = [.01, .03, .05, .1, .25, .5, 1], g3 = (v) => (v == null ? null : +v.toPrecision(3));
fs.mkdirSync(D + "results", { recursive: true });
// 처음 보여 줄 네모: 가게의 가운데 94%가 들어오는 자리
const views = {}; for (const d of m.districts) { const f = `${D}points/${d.id}.bin`; if (!d.measured || !fs.existsSync(f)) continue; const b = fs.readFileSync(f), n = b.readUInt32LE(4), p = 2 * n + (-(2 * n) & 3), X = Array.from(new Int16Array(b.buffer.slice(b.byteOffset + 48, b.byteOffset + 48 + 2 * n))).sort((a, c) => a - c), Y = Array.from(new Int16Array(b.buffer.slice(b.byteOffset + 48 + p, b.byteOffset + 48 + p + 2 * n))).sort((a, c) => a - c), q = (a, t) => a[Math.floor(t * (n - 1))]; views[d.id] = [[X, .03, 0, d.mx], [Y, .03, 1, d.my], [X, .97, 0, d.mx], [Y, .97, 1, d.my]].map(([a, t, k, m]) => +(d.origin[k] + q(a, t) * d.unit / m).toFixed(5)); }
fs.writeFileSync(`${D}views.json`, JSON.stringify(views)); if (process.argv[2] === "views") process.exit(0);
for (const d of m.districts) {
  if (!d.measured || !fs.existsSync(`${D}points/${d.id}.bin`) || !fs.existsSync(`${D}marks/${d.id}.json`) || (process.argv.length > 2 && !process.argv.slice(2).some((a) => a === d.id || (/^\d\/\d$/.test(a) && m.districts.indexOf(d) % +a[2] === +a[0])))) continue;
  const e = createEngine(), x = await decodeDistrict(d.id, m, get), t0 = Date.now(), out = {}; e.load(d.id, x);
  const use = new Map(m.trades.map((t) => [t.key, t.join?.use || ""])); // 이름의 60% 이상을 등록부에서 찾은 업종만 셈한다
  for (const k of Object.keys(x.named)) { if (!x.members[k] || !/^(yes|care)/.test(use.get(k))) continue; const o = { district: d.id, trade: k }, r = AT.map((s) => e.run({ ...o, share: s }).totals), f = e.full({ ...o, bands: true }); if (r.some((q) => q.lossUnnamed == null)) continue; /* 모든 가게가 불린 업종 */ const B = AT.map((s) => e.bands({ ...o, share: s }).lossUnnamed); out[k] = { lossLo: B.map((q) => g3(Math.max(0, q.lo ?? 0))), lossHi: B.map((q) => g3(Math.max(0, q.hi ?? 0))), shops: r[0].shops, named: r[0].namedShops, unmatched: r[0].namedNotFound, visits: g3(r[0].visits0), at: AT, loss: r.map((q) => g3(Math.max(0, q.lossUnnamed))), turned: r.map((q) => g3(q.turned)), full: g3(f?.dial), lo: g3(f?.bands?.dial.lo), hi: g3(f?.bands?.dial.hi) }; }
  fs.writeFileSync(`${D}results/${d.id}.json`, JSON.stringify({ week: m.week, engine: (await get("full.json", "json")).engine, kind: "computed", trades: out })); console.log(d.id, Object.keys(out).length, Date.now() - t0);
}
