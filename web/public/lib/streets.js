// 걷는 길의 그물. 엔진이 낸 '어느 동네에서 어느 가게로 몇 번'을 실제 길 위의 흐름으로 바꿉니다.
// 가장 짧은 길로 걷는다고 셈한 것이고, 사람을 따라가며 잰 것이 아닙니다.
export function readGraph(buf) {
  const [nn, ne, ng] = new Uint32Array(buf, 0, 4), [ox, oy, sc] = new Float32Array(buf, 16, 8), pad = (n) => n + (-n & 3); let o = 48;
  const i16 = (n) => { const a = new Int16Array(buf, o, n); o += n * 2; return a; };
  const nx = i16(nn), ny = i16(nn), A = new Uint32Array(buf, o, ne); o += ne * 4; const B = new Uint32Array(buf, o, ne); o += ne * 4;
  const len = new Uint16Array(buf, o, ne); o += pad(ne * 2); const gn = new Uint16Array(buf, o, ne); o += pad(ne * 2);
  const gx = i16(ng), gy = i16(ng), cls = new Uint8Array(buf, o, ne), X = new Float32Array(nn), Y = new Float32Array(nn);
  for (let i = 0; i < nn; i++) { X[i] = nx[i] * sc; Y[i] = ny[i] * sc; }
  // 이웃 목록(한 줄로 이은 배열)
  const start = new Uint32Array(nn + 1); for (let e = 0; e < ne; e++) { start[A[e] + 1]++; start[B[e] + 1]++; } for (let i = 0; i < nn; i++) start[i + 1] += start[i];
  const fill = start.slice(), to = new Uint32Array(ne * 2), by = new Uint32Array(ne * 2);
  for (let e = 0; e < ne; e++) { to[fill[A[e]]] = B[e]; by[fill[A[e]]++] = e; to[fill[B[e]]] = A[e]; by[fill[B[e]]++] = e; }
  const at = new Uint32Array(ne + 1); for (let e = 0; e < ne; e++) at[e + 1] = at[e] + gn[e];
  return { nn, ne, ox, oy, X, Y, A, B, len, gn, at, gx, gy, sc, cls, start, to, by, grid: makeGrid(X, Y) };
}
function makeGrid(X, Y, c = .15) { const m = new Map(); for (let i = 0; i < X.length; i++) { const k = Math.floor(X[i] / c) * 1e5 + Math.floor(Y[i] / c); (m.get(k) || m.set(k, []).get(k)).push(i); } return { m, c }; }
/** 가장 가까운 갈림길 */
export function nearest(g, x, y) {
  const { m, c } = g.grid, a = Math.floor(x / c), b = Math.floor(y / c); let best = -1, bd = Infinity;
  for (let r = 0; r < 40; r++) {
    for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; for (const n of m.get((a + i) * 1e5 + b + j) || []) { const d = (g.X[n] - x) ** 2 + (g.Y[n] - y) ** 2; if (d < bd) { bd = d; best = n; } } }
    if (best >= 0 && Math.sqrt(bd) <= r * c) break;
  }
  return best;
}
// 큰길은 조금 더 걷기 좋다고 본다(우리가 정함)
const EASE = [1, .9, .85, .85, .9, 1, .95, 1.2];
/** 한 점에서 모든 갈림길까지. parent: 돌아가는 길, order: 가까운 순서 */
export function tree(g, root, out = {}) {
  const n = g.nn, D = out.D ||= new Float64Array(n), P = out.P ||= new Int32Array(n), O = out.O ||= new Uint32Array(n), H = out.H ||= new Uint32Array(g.ne * 2 + 8), K = out.K ||= new Float64Array(g.ne * 2 + 8);
  D.fill(Infinity); P.fill(-1); let h = 0, c = 0; const done = out.done ||= new Uint8Array(n); done.fill(0);
  const push = (v, k) => { let i = h++; while (i) { const p = (i - 1) >> 1; if (K[p] <= k) break; H[i] = H[p]; K[i] = K[p]; i = p; } H[i] = v; K[i] = k; };
  const pop = () => { const v = H[0], k = K[--h], x = H[h]; let i = 0; for (;;) { let l = i * 2 + 1; if (l >= h) break; if (l + 1 < h && K[l + 1] < K[l]) l++; if (K[l] >= k) break; H[i] = H[l]; K[i] = K[l]; i = l; } H[i] = x; K[i] = k; return v; };
  D[root] = 0; push(root, 0);
  while (h) { const v = pop(); if (done[v]) continue; done[v] = 1; O[c++] = v; for (let i = g.start[v]; i < g.start[v + 1]; i++) { const w = g.to[i], e = g.by[i], d = D[v] + g.len[e] * EASE[g.cls[e]]; if (d < D[w]) { D[w] = d; P[w] = e; push(w, d); } } }
  out.n = c; return out;
}
/** 나무 끝에서 뿌리로 흐름을 모은다. load[v]: v에 닿는 사람 수. into[e] += 양, 방향은 뿌리에서 바깥으로(sign) */
export function pour(g, t, load, into, dir, sign) {
  const F = t.F ||= new Float64Array(g.nn); F.set(load);
  for (let i = t.n - 1; i > 0; i--) { const v = t.O[i], e = t.P[v], f = F[v]; if (e < 0 || !f) continue; const u = g.A[e] === v ? g.B[e] : g.A[e]; into[e] += f; dir[e] += (g.A[e] === u ? f : -f) * sign; F[u] += f; }
}
/** 가게 앞에 선 사람들: 가까운 길부터 채운다. 결과는 가까운 순서의 자리들 [x, y] (그물 원점 기준 km) */
export function crowd(g, root, count, spacing = .0011) {
  const t = tree(g, root), P = new Float32Array(count * 2), edges = []; for (let i = 0; i < t.n; i++) { const v = t.O[i]; for (let k = g.start[v]; k < g.start[v + 1]; k++) edges.push(g.by[k]); }
  const seen = new Uint8Array(g.ne); let n = 0; let s = 1234567 + root; const rnd = () => { s = Math.imul(s ^ (s >>> 15), 2246822519); s = Math.imul(s ^ (s >>> 13), 3266489917); return ((s ^= s >>> 16) >>> 0) / 4294967296; };
  for (const e of edges) {
    if (seen[e]) continue; seen[e] = 1; if (n >= count) break;
    const back = t.D[g.B[e]] < t.D[g.A[e]], a = g.at[e], b = g.at[e + 1], half = [.011, .011, .010, .0075, .005, .003, .0025, .002][g.cls[e]] * .9;
    for (let q = 0; q < b - a - 1 && n < count; q++) {
      const i = back ? b - 1 - q : a + q, j = back ? i - 1 : i + 1, x0 = g.gx[i] * g.sc, y0 = g.gy[i] * g.sc, dx = g.gx[j] * g.sc - x0, dy = g.gy[j] * g.sc - y0, L = Math.hypot(dx, dy); if (!L) continue;
      const row = Math.max(1, Math.round(half * 2 / .0012)), m = Math.max(1, Math.floor(L / spacing));
      for (let u = 0; u < m && n < count; u++) for (let r = 0; r < row && n < count; r++) { const f = (u + rnd()) / m, w = (rnd() * 2 - 1) * half; P[n * 2] = x0 + dx * f - dy / L * w; P[n * 2 + 1] = y0 + dy * f + dx / L * w; n++; }
    }
  }
  return P.subarray(0, n * 2);
}
