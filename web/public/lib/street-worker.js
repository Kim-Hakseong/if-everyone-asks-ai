// 거리 타일을 받아 그래픽 카드에 바로 올릴 수 있는 배열로 바꿉니다. 파일 모양은 dev/street.py 끝부분에 있습니다.
import earcut from "./vendor/earcut.js";
const WIDTH = [22, 22, 20, 15, 10, 6, 5, 3.5]; // 길 너비(m)

export function parse(buf) {
  const [ns, nb, nbv, nr, nrv] = new Uint32Array(buf, 0, 5);
  let o = 20;
  const i16 = (n) => { const a = new Int16Array(buf, o, n); o += n * 2; return a; };
  const u16 = (n) => { const a = new Uint16Array(buf, o, n); o += n * 2; return a; };
  const u8 = (n) => { const a = new Uint8Array(buf, o, n); o += n; return a; };
  const ref = new Uint32Array(buf, o, ns); o += ns * 4; // 구 번호 << 24 | 구 안의 순서(d/points와 같은 순서)
  const sx = i16(ns), sy = i16(ns), bn = u16(nb), bh = u16(nb), bx = i16(nbv), by = i16(nbv), rn = u16(nr), rx = i16(nrv), ry = i16(nrv);
  const g = u8(ns), f = u8(ns), a = u8(ns), w = u8(ns), lit = u8(nb), rk = u8(nr);
  // 점포: x, y (0.1 m), 층, 벽 방향, 업종 묶음, 간판 너비
  const shops = new ArrayBuffer(ns * 8), s16 = new Int16Array(shops), s8 = new Uint8Array(shops);
  for (let i = 0; i < ns; i++) { s16[i * 4] = sx[i]; s16[i * 4 + 1] = sy[i]; s8[i * 8 + 4] = f[i]; s8[i * 8 + 5] = a[i]; s8[i * 8 + 6] = g[i]; s8[i * 8 + 7] = w[i]; }
  // 건물: 벽과 지붕. x, y, 높이(0.1 m), 벽 방향(지붕은 -1), 점포가 있는지
  let walls = 0; for (let i = 0; i < nb; i++) walls += bn[i];
  const V = new Int16Array((walls * 4 + nbv) * 4), I = [];
  // 가게가 있는 건물을 먼저, 없는 건물을 뒤에 담아 따로 옅게 그릴 수 있게 한다
  const start = new Uint32Array(nb + 1); for (let i = 0; i < nb; i++) start[i + 1] = start[i] + bn[i];
  let v = 0, solid = 0;
  for (const want of [1, 0]) {
    for (let i = 0; i < nb; i++) {
      if (lit[i] !== want) continue; const p = start[i];
      const n = bn[i], h = Math.min(32767, bh[i]);
      for (let k = 0; k < n; k++) {
        const q = (k + 1) % n, x0 = bx[p + k], y0 = by[p + k], x1 = bx[p + q], y1 = by[p + q], ang = Math.round((Math.atan2(-(x1 - x0), y1 - y0) / Math.PI) * 16000);
        for (const [x, y, z] of [[x0, y0, 0], [x1, y1, 0], [x1, y1, h], [x0, y0, h]]) V.set([x, y, z, ang], v++ * 4);
        I.push(v - 4, v - 3, v - 2, v - 4, v - 2, v - 1);
      }
      const flat = []; for (let k = 0; k < n; k++) { flat.push(bx[p + k], by[p + k]); V.set([bx[p + k], by[p + k], h, 32767], (v + k) * 4); }
      for (const t of earcut(flat)) I.push(v + t);
      v += n;
    }
    if (want) solid = I.length;
  }
  let p = 0;
  // 길: 꺾이는 곳을 이어 붙인 띠. x, y, 가로 위치(-1..1 ×100), 등급
  const RV = [], RI = [];
  for (let i = 0; i < nr; i++) {
    const n = rn[i], half = WIDTH[rk[i]] * 5; let first = RV.length / 4;
    for (let k = 0; k < n; k++) {
      const a0 = Math.max(0, k - 1), b0 = Math.min(n - 1, k + 1);
      let dx = rx[p + b0] - rx[p + a0], dy = ry[p + b0] - ry[p + a0], l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      RV.push(rx[p + k] - dy * half, ry[p + k] + dx * half, 100, rk[i], rx[p + k] + dy * half, ry[p + k] - dx * half, -100, rk[i]);
      if (k) { const q = first + k * 2; RI.push(q - 2, q - 1, q, q, q - 1, q + 1); }
    }
    p += n;
  }
  return { ns, shops, ref: ref.slice(), bv: V.slice(0, v * 4), bi: new Uint32Array(I), solid, rv: new Int16Array(RV), ri: new Uint32Array(RI) };
}

if (typeof WorkerGlobalScope !== "undefined") onmessage = async ({ data: { key, url } }) => {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(String(res.status));
    const t = parse(await res.arrayBuffer());
    postMessage({ key, tile: t }, [t.shops, t.ref.buffer, t.bv.buffer, t.bi.buffer, t.rv.buffer, t.ri.buffer]);
  } catch (e) { postMessage({ key, error: String(e.message || e) }); }
};
