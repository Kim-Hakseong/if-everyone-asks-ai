// 나라 전체에서 골목까지 한 번에 가는 길. 넓이는 로그로, 옮겨 가기는 넓을 때 먼저 합니다(van Wijk & Nuij 2003).
const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => t * t * t * (t * (6 * t - 15) + 10);
/** 높이에 따라 카메라를 얼마나 눕힐지 */
const TILT = [[-.85, 1.44], [-.3, 1.2], [.5, 1.02], [1.15, .92], [2, .74], [2.95, .70]];
export function tilt(dist) { const k = Math.log10(dist); let i = 1; while (i < TILT.length - 1 && k > TILT[i][0]) i++; const [a, b] = [TILT[i - 1], TILT[i]], t = Math.min(1, Math.max(0, (k - a[0]) / (b[0] - a[0]))); return lerp(a[1], b[1], t * t * (3 - 2 * t)); }
export function flight(a, b, { rho = 1.25, turn = true } = {}) {
  const w0 = a.dist, w1 = b.dist, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), r2 = rho * rho;
  let S, at;
  if (d < 1e-4 * Math.max(w0, w1)) { S = Math.abs(Math.log(w1 / w0)) / rho || 1e-6; const k = Math.sign(w1 - w0) || 1; at = (s) => [s / S, w0 * Math.exp(k * rho * s)]; }
  else {
    const b0 = (w1 * w1 - w0 * w0 + r2 * r2 * d * d) / (2 * w0 * r2 * d), b1 = (w1 * w1 - w0 * w0 - r2 * r2 * d * d) / (2 * w1 * r2 * d);
    const r0 = Math.log(-b0 + Math.sqrt(b0 * b0 + 1)), r1 = Math.log(-b1 + Math.sqrt(b1 * b1 + 1)); S = (r1 - r0) / rho;
    at = (s) => [w0 / (r2 * d) * (Math.cosh(r0) * Math.tanh(rho * s + r0) - Math.sinh(r0)), w0 * Math.cosh(r0) / Math.cosh(rho * s + r0)];
  }
  const pa = a.pitch - tilt(a.dist), pb = b.pitch - tilt(b.dist);
  let db = (b.bearing || 0) - (a.bearing || 0); if (turn) db = ((db + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  return { length: S, at(t) { const [u, w] = at(t * S); return { x: a.x + dx * u, y: a.y + dy * u, dist: w, pitch: tilt(w) + lerp(pa, pb, t), shift: [0, 1].map((i) => lerp(a.shift?.[i] || 0, b.shift?.[i] || 0, smooth(t))), bearing: (a.bearing || 0) + db * smooth(Math.max(0, (t - .35) / .65)) }; } };
}
