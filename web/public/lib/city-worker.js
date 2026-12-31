// 화면과 따로 도는 셈: 엔진(sim.js)을 돌리고, 엔진이 낸 이동을 길 위의 흐름으로 바꿉니다.
// 엔진은 둘입니다. 숫자는 동네 칸을 모두 쓰는 엔진, 흐름 그림은 칸을 묶어 가볍게 한 엔진(같은 식, 같은 자료).
import { createEngine } from "./sim.js";
import { decodeDistrict } from "./decode.js";
import { readGraph, nearest, tree, pour, crowd } from "./streets.js";
import { world } from "./geo.js";

// 불린 가게의 자리(marks/)만은 서버가 이번 주 것으로 고쳐 준다
const get = async (p, kind) => { const r = await fetch(p.startsWith("marks/") ? `/m/${p.slice(6)}` : `/d/${p}`, { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(`${p}: ${r.status}`); return r[kind](); };
const exact = createEngine(), light = createEngine(), D = new Map(); let meta, cells = 240;
export const DOT = 500; // 문 앞의 점 하나 = 한 주에 돌아선 걸음 500번. 어디서나 같다
// 다이얼 눈금: 앞쪽(0~10%)을 넓게. 자리 p(0..1)의 값은 p^2.6
export const shareAt = (p) => p ** 2.6;
const STEPS = 41;

async function open(id) {
  meta ||= (async () => { const [trades, d] = await Promise.all([get("trade.json", "json"), get("districts.json", "json")]); return { trades, models: d.models, districts: d.districts }; })().catch((e) => { meta = null; throw e; });
  const m = await meta; if (D.has(id)) return D.get(id);
  const info = m.districts.find((d) => d.id === id); if (!info) throw new Error("no-district");
  let marks = null; const [d, graph] = await Promise.all([
    decodeDistrict(id, m, async (p, k) => { const r = await get(p, k); if (p.startsWith("marks/")) marks = r; return r; }),
    fetch(`/g/w/${id}.bin`, { signal: AbortSignal.timeout(60000) }).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`graph ${r.status}`)))).then(readGraph),
  ]);
  if (!marks) throw new Error(`marks/${id}.json: 404`); // 지도 파일이 없으면 0곳이라고 셈하지 않고 없다고 알린다
  exact.load(id, d); const c = light.load(id, d, { maxCells: cells });
  // 자료의 미터 좌표 -> 그림 좌표(km)
  const w = (x, y) => world(info.origin[0] + x / info.mx, info.origin[1] + y / info.my), S = new Float32Array(d.x.length * 2);
  for (let i = 0; i < d.x.length; i++) { if (Number.isNaN(d.x[i])) { S[i * 2] = NaN; continue; } const q = w(d.x[i], d.y[i]); S[i * 2] = q[0] - graph.ox; S[i * 2 + 1] = q[1] - graph.oy; }
  const D2 = await get(`demand/${id}.json`, "json"), dongs = (D2.dongs || []).filter((q) => !q.out).map((q) => { const z = w(q.x * info.unit, q.y * info.unit); return [q.name, z[0], z[1], q.pop]; });
  const weeks = Object.fromEntries(Object.entries(marks?.trades || {}).map(([k, t]) => [k, t.week || marks.week])), o = { id, d, info, dongs, weeks, graph, S, w, cells: c.cells, node: new Int32Array(d.x.length).fill(-1), trade: null, trees: new Map(), keys: new Set(Object.keys(d.members)), named: d.named };
  if (D.size > 2) { const old = D.keys().next().value; D.delete(old); exact.unload(old); light.unload(old); }
  D.set(id, o); return o;
}
const nodeOf = (o, i) => { if (o.node[i] < 0) o.node[i] = nearest(o.graph, o.S[i * 2], o.S[i * 2 + 1]); return o.node[i]; };

/** 업종 하나의 흐름을 길에 붙인다. 다이얼과 상관없는 모양만 미리 셈하고, 양은 다이얼마다 엔진 값으로 곱한다. */
function lay(o, key, r0, params) {
  const g = o.graph, f = light.od({ district: o.id, trade: key, share: .5, max: Infinity, params });
  const rush = []; r0.shop.forEach((s, j) => { if (r0.named[j]) rush.push({ shop: s, j, node: nodeOf(o, s), ai: 0, flow: new Float32Array(g.ne), dir: new Float32Array(g.ne), back: new Float32Array(g.ne) }); });
  const at = o.cellAt ||= cellCentres(o), n = at.length, near = new Float32Array(g.ne), dirN = new Float32Array(g.ne), slot = new Map(rush.map((q, i) => [q.shop, i])), byCell = Array.from({ length: n }, () => []);
  for (let i = 0; i < f.n; i++) byCell[f.cell[i]]?.push(i);
  const load = new Float64Array(g.nn), t = {}; let everyday = 0;
  for (let c = 0; c < n; c++) {
    if (!byCell[c].length) continue; tree(g, at[c], t); load.fill(0);
    for (const i of byCell[c]) { const v = f.visits[i] - f.ai[i]; if (v > 0 && !slot.has(f.shop[i])) { load[nodeOf(o, f.shop[i])] += v; everyday += v; } }
    pour(g, t, load, near, dirN, 1);
    for (const i of byCell[c]) { const k = slot.get(f.shop[i]); if (k === undefined || !f.ai[i]) continue; const q = rush[k]; q.ai += f.ai[i]; let v = q.node; while (v !== at[c] && t.P[v] >= 0) { const e = t.P[v], u = g.A[e] === v ? g.B[e] : g.A[e]; q.flow[e] += f.ai[i]; q.dir[e] += g.A[e] === u ? f.ai[i] : -f.ai[i]; v = u; } }
  }
  // 돌아선 사람이 가는 곳: 엔진은 불리지 않은 가게들에 평소 손님 수에 비례해 나눈다. 같은 비율로 그 가게 문 앞에서 길을 잇는다
  load.fill(0); let all = 0; r0.shop.forEach((s, j) => { if (!r0.named[j] && r0.visits0[j] > 0) { load[nodeOf(o, s)] += r0.visits0[j]; all += r0.visits0[j]; } }); for (let i = 0; i < g.nn; i++) load[i] /= all || 1;
  for (const q of rush) { const d = new Float32Array(g.ne); tree(g, q.node, t); pour(g, t, load, q.back, d, 1); for (let e = 0; e < g.ne; e++) if (d[e] < 0) q.back[e] = -q.back[e]; for (let e = 0; e < g.ne; e++) { q.flow[e] /= q.ai || 1; if (q.dir[e] < 0) q.flow[e] = -q.flow[e]; } }
  for (let e = 0; e < g.ne; e++) near[e] = (dirN[e] < 0 ? -near[e] : near[e]) / (everyday || 1);
  return { near, rush };
}
function cellCentres(o) {
  // sim.js의 merge()와 같은 규칙으로 칸을 묶어 자리를 얻는다(칸 수가 같은지 확인한다)
  const c = o.d.cells, max = cells, g = o.graph, put = (x, y) => { const q = o.w(x, y); return nearest(g, q[0] - g.ox, q[1] - g.oy); };
  if (c.x.length <= max) return Array.from(c.x, (x, i) => put(x, c.y[i]));
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let i = 0; i < c.x.length; i++) { x0 = Math.min(x0, c.x[i]); x1 = Math.max(x1, c.x[i]); y0 = Math.min(y0, c.y[i]); y1 = Math.max(y1, c.y[i]); }
  for (let s = Math.max(150, Math.sqrt((x1 - x0) * (y1 - y0) / max)); ; s *= 1.15) {
    const m = new Map(); for (let i = 0; i < c.x.length; i++) { const k = Math.floor((c.x[i] - x0) / s) * 65536 + Math.floor((c.y[i] - y0) / s), w = c.res[i] + (c.work ? c.work[i] : 0); let a = m.get(k); if (!a) m.set(k, a = [0, 0, 0]); a[0] += w; a[1] += w * c.x[i]; a[2] += w * c.y[i]; }
    const L = [...m.values()].filter((a) => a[0] > 0); if (L.length > max) continue;
    if (L.length !== o.cells) throw new Error("cells differ from engine"); return L.map((a) => put(a[1] / a[0], a[2] / a[0]));
  }
}

const ops = {
  init: ({ maxCells }) => { cells = maxCells || cells; return {}; },
  async load({ district }) {
    const o = await open(district), g = o.graph;
    return { dongs: o.dongs, weeks: o.weeks, shops: o.d.x.length, trades: [...o.keys], named: Object.keys(o.named), xy: o.S.slice(), trade: o.d.trade.slice(), origin: [g.ox, g.oy], base: [...o.info.origin, o.info.mx, o.info.my], lines: { at: g.at.slice(), gx: g.gx.slice(), gy: g.gy.slice(), sc: g.sc, cls: g.cls.slice() } };
  },
  /** 업종을 고르면 한 번: 다이얼 눈금마다의 값과, 길 위의 흐름, 문 앞의 자리 */
  async trade({ district, trade, params }) {
    const o = await open(district), g = o.graph, N = STEPS, shares = Float32Array.from({ length: N }, (_, i) => shareAt(i / (N - 1))), steps = Array.from(shares, (s) => exact.run({ district, trade, share: s, params }));
    const r0 = steps[0], n = r0.shop.length, T = lay(o, trade, r0, params), K = T.rush.length, ratio = new Float32Array(n * N), turned = new Float32Array(K * N), via = new Float32Array(K * N), everyday = new Float32Array(N);
    steps.forEach((r, i) => {
      ratio.set(r.ratio, i * n); let un = 0, back = 0; for (let j = 0; j < n; j++) if (!r.named[j]) un += r.visits[j];
      T.rush.forEach((q, k) => { turned[i * K + k] = r.turned[q.j]; via[i * K + k] = r.viaAI[q.j]; back += r.turned[q.j]; });
      everyday[i] = Math.max(0, un - back); // 집에서 바로 간 걸음. 문 앞에서 옮겨 간 걸음은 따로 그린다
    });
    // 거리에서 볼 때의 자리: 가까운 길부터
    const dots = T.rush.map((q, k) => { let m = 0; for (let i = 0; i < N; i++) m = Math.max(m, turned[i * K + k]); return crowd(g, q.node, Math.min(9000, Math.floor(m / DOT))).slice(); });
    return { key: trade, n: N, shares, shop: r0.shop, named: r0.named, visits0: r0.visits0, ratio, rush: T.rush.map((q) => ({ shop: q.shop, flow: q.flow, back: q.back, at: [o.S[q.shop * 2], o.S[q.shop * 2 + 1]] })), turned, via, everyday, dots, near: T.near, totals: steps.map((r) => r.totals), dot: DOT };
  },
  /** 불린 가게가 모두 차는 다이얼 값. bands면 가정을 바꿔 가며 본 범위까지(느림) */
  async full({ district, trade, bands, params }) { await open(district); return exact.full({ district, trade, bands, params }); },
  /** 새 측정 주의 손실 범위: 빌드 주(dev/results.mjs)와 같은 구 엔진(exact.bands)으로 셈한다 */
  async lossBands({ district, trade, params }) {
    await open(district);
    const at = [.01, .03, .05, .1, .25, .5, 1];
    const B = at.map((s) => exact.bands({ district, trade, share: s, params }).lossUnnamed);
    return { at, lossLo: B.map((q) => Math.max(0, q.lo ?? 0)), lossHi: B.map((q) => Math.max(0, q.hi ?? 0)) };
  },
  /** 등록부에서 이름으로 찾기. 받은 이름은 브라우저를 떠나지 않는다 */
  async find({ district, text }) {
    const o = await open(district), bare = (s) => String(s).toLowerCase().replace(/[^0-9a-z가-힣]/g, ""); o.names ||= get(`names/${district}.json`, "json").then((n) => ({ n, b: n.map(bare) })).catch((e) => { o.names = null; throw e; }); const { n, b } = await o.names, q = bare(text), out = [], more = []; if (q.length < 2) return [];
    for (let i = 0; i < b.length; i++) { if (o.d.trade[i] === undefined || Number.isNaN(o.S[i * 2])) continue; if (b[i].startsWith(q)) out.push(i); else if (b[i].includes(q)) more.push(i); if (out.length > 400) break; }
    return [...out, ...more].sort((x, y) => b[x].length - b[y].length).slice(0, 7).map((i) => ({ i, name: n[i], trade: o.d.trade[i], at: [o.graph.ox + o.S[i * 2], o.graph.oy + o.S[i * 2 + 1]] }));
  },
  /** 가게 번호로 자리와 등록 이름을 찾는다 */
  async at({ district, i }) { const o = await open(district); o.names ||= get(`names/${district}.json`, "json").then((n) => ({ n, b: n.map((s) => String(s).toLowerCase().replace(/[^0-9a-z가-힣]/g, "")) })); const { n } = await o.names; return n[i] === undefined || Number.isNaN(o.S[i * 2]) ? null : { i, name: n[i], trade: o.d.trade[i], at: [o.graph.ox + o.S[i * 2], o.graph.oy + o.S[i * 2 + 1]] }; },
  /** 내 가게의 손님 수와 배수: 가정을 32번 바꿔(sim.js bands와 같은 표본), 열에 여덟이 드는 폭(10~90%) */
  async ownRange({ district, trade, share, x, y, size, by }) {
    await open(district);
    const v0 = [], m0 = [], v1 = [], ratio = [];
    for (const params of exact.draws(trade, 32)) {
      const a = exact.run({ district, trade, share, params, own: { x, y, size, namedBy: 0 } }).own;
      v0.push(a.visits); m0.push(a.ratioToMean);
      if (by) { const b = exact.run({ district, trade, share, params, own: { x, y, size, namedBy: by } }).own; v1.push(b.visits); ratio.push(b.visits / Math.max(1e-6, a.visits)); }
    }
    const q = (a) => { a.sort((u, v) => u - v); return [a[Math.round(.1 * (a.length - 1))], a[Math.round(.9 * (a.length - 1))]]; };
    return { v0: q(v0), m0: q(m0), v1: by ? q(v1) : null, ratio: by ? q(ratio) : null };
  },
  async run(a) { await open(a.district); return exact.run(a); },
  async threshold(a) { await open(a.district); return exact.threshold(a); },
  async best(a) { await open(a.district); return exact.best(a); },
  /** 이 구의 업종마다, 다이얼 눈금마다 불리지 않은 가게가 잃는 몫 */
  async all({ district, trades }) {
    const o = await open(district), L = [], N = STEPS; for (const k of trades || Object.keys(o.named)) { if (!o.keys.has(k) || !o.named[k]) continue; const loss = new Float32Array(N); let r; for (let i = 0; i < N; i++) { r = exact.run({ district, trade: k, share: shareAt(i / (N - 1)) }); loss[i] = r.totals.lossUnnamed; } L.push({ key: k, loss, shops: r.totals.shops, named: r.totals.namedShops, shop: r.shop, mark: r.named }); }
    return L;
  },
};
const buffers = (o, s = new Set()) => { if (o && typeof o === "object") { if (ArrayBuffer.isView(o)) s.add(o.buffer); else for (const k in o) buffers(o[k], s); } return [...s]; };
self.onmessage = async ({ data: { id, op, args } }) => { try { const r = await ops[op](args || {}); postMessage({ id, ok: true, result: r }, buffers(r)); } catch (e) { postMessage({ id, ok: false, error: String(e?.message || e) }); } };
