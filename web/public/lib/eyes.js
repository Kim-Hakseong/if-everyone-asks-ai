// 첫 막 ‘AI의 눈’의 불빛. 가게 하나가 점 하나이고, 점의 크기와 밝기는 끄기 전과 끈 뒤가 같다.
// 끄기는 불리지 않은 점의 밝기를 0으로 내리는 일뿐이다. 남은 점을 키우거나 밝히지 않는다.
const VS = `#version 300 es
precision highp float; uniform mat4 uM; uniform vec3 uO; uniform float uSize, uEye; in vec2 a; in float k; out float g;
float hash(vec2 p) { p = fract(p * vec2(12.9898, 78.233)); p += dot(p, p + 37.719); return fract(p.x * p.y * 43.17); }
void main() {
  // 저마다 다른 때에 꺼진다. 눈에는 밝기가 로그로 보이므로, 남은 불의 수가 고르게(같은 시간에 같은 비율로) 줄게 한다. 불린 곳(k = 1)은 그대로 있다
  float at = min(.8, -log(1. - hash(a) * .988) / 5.4), on = k > .5 ? 1. : 1. - smoothstep(at, at + .2, uEye);
  if (on <= 0.) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 1.; g = 0.; return; }
  vec3 p = vec3(a, .003) + uO; p.z -= dot(p.xy, p.xy) / 12742.; gl_Position = uM * vec4(p, 1.); gl_PointSize = uSize; g = on;
}`;
const FS = `#version 300 es
precision highp float; out vec4 o; uniform float uLight; in float g;
void main() { vec2 q = gl_PointCoord * 2. - 1.; float d = dot(q, q); if (d > 1.) discard; o = vec4(vec3(1., .72, .36) * (exp(-d * 6.) + .06 * (1. - d)) * uLight * g, 0.); }`;

const even = (x) => { x &= 0x55555555; x = (x ^ (x >>> 1)) & 0x33333333; x = (x ^ (x >>> 2)) & 0x0f0f0f0f; x = (x ^ (x >>> 4)) & 0x00ff00ff; return (x ^ (x >>> 8)) & 0xffff; };
/** e/*.bin: 구마다 이어 놓은 자리. 모턴 순서로 놓고 차이만 적었다(dev/eyes.py). 돌려주는 것: 자리(km)와 구마다의 시작 번호 */
export function readLights(buf) {
  const h = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, h))), B = new Uint8Array(buf, 4 + h), n = H.d.reduce((a, d) => a + d[1], 0), xy = new Float32Array(n * 2), at = new Map(); let o = 0, i = 0;
  for (const [id, m, ox, oy] of H.d) { at.set(id, i); let key = 0; for (const end = i + m; i < end; i++) {
    let s = 0, v = 0, b; do { b = B[o++]; v += (b & 127) * 2 ** s; s += 7; } while (b > 127); key += v;
    // 칸 안의 자리는 자료에 없으므로 고르게 흩는다(바둑판이 보이지 않게, 15 m 안)
    const r = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1, q = (r * 7919) % 1; xy[i * 2] = (ox + even(key) + r) * H.step; xy[i * 2 + 1] = (oy + even(key >>> 1) + q) * H.step; } }
  return { n, xy, at };
}
/** 점이 이 고리들 안에 있는가. 고리는 [x, y, x, y, ...] */
export const inside = (rings, x, y) => { let c = false; for (const r of rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > y !== r[j + 1] > y && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const segments = (list) => { const out = []; for (const r of list) for (let i = 2; i < r.length; i += 2) out.push(r[i - 2], r[i - 1], r[i], r[i + 1]); return new Float32Array(out); };

export class Eyes {
  constructor(night) { Object.assign(this, { night, gl: night.gl, all: [], one: null, lines: {}, eye: 0, want: 0, go: 1, goal: 1, near: 0, nearGoal: 0, wide: 0, wideGoal: 0 }); this.P = night.program(VS, FS, "eyes"); }
  layer(xy, k) { const gl = this.gl, N = this.night, b = N.buffer(xy), c = N.buffer(k); return { n: k.length, xy, k, b, c, v: N.vao(this.P, [["a", b, 2, gl.FLOAT], ["k", c, 1, gl.UNSIGNED_BYTE]]) }; }
  free(l) { if (!l) return; const gl = this.gl; gl.deleteBuffer(l.b); gl.deleteBuffer(l.c); gl.deleteVertexArray(l.v); }
  /** 나라 그림의 식당. rest: 서울 밖(전국을 볼 때만 켠다). 불린 곳을 알기 전에는 모두 불리지 않은 것으로 둔다 */
  add(buf, rest = false) { const q = readLights(buf), l = this.layer(q.xy, new Uint8Array(q.n)); l.at = q.at; l.rest = rest; this.all.push(l); if (this.lit) this.mark(l); this.night.dirty = true; }
  /** 불린 곳. d: { 구: [[나라 그림의 번호(없으면 -1), 부른 AI의 수(0이면 불리지 않음), x, y], ...] } */
  setLit(d) { this.lit = d; for (const l of this.all) this.mark(l); const more = (rest) => { const L = Object.entries(d).filter(([id]) => /^seoul-/.test(id) !== rest).flatMap(([, v]) => v).filter((q) => q[0] < 0); return this.layer(new Float32Array(L.flatMap((q) => [q[2], q[3]])), Uint8Array.from(L, (q) => (q[1] ? 1 : 0))); }; this.free(this.extra); this.free(this.extraRest); this.extra = more(false); this.extraRest = more(true); this.night.dirty = true; }
  mark(l) { for (const [id, from] of l.at) for (const q of this.lit[id] || []) if (q[0] >= 0) l.k[from + q[0]] = 1; const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, l.c); gl.bufferSubData(gl.ARRAY_BUFFER, 0, l.k); }
  /** 한 구, 한 업종의 가게. 정확한 자리로 그린다 */
  setOne(xy, k) { this.free(this.one); this.one = xy ? this.layer(xy, k) : null; this.night.dirty = true; }
  outline(name, rings) { const old = this.lines[name]; if (old) { this.gl.deleteVertexArray(old.v); this.gl.deleteBuffer(old.b); delete this.lines[name]; } if (rings?.length) { const s = segments(rings), b = this.night.buffer(s); this.lines[name] = { n: s.length / 2, b, v: this.night.vao(this.night.P.land, [["a", b, 2, this.gl.FLOAT]]) }; } this.night.dirty = true; }
  get moving() { return this.eye !== this.want || this.go !== this.goal || this.near !== this.nearGoal || this.wide !== this.wideGoal; }
  step(dt, calm) { const f = (v, to, s) => (calm ? to : v < to ? Math.min(to, v + dt / s) : Math.max(to, v - dt / s)); this.eye = f(this.eye, this.want, this.want ? 2.6 : 1.5); this.go = f(this.go, this.goal, .7); this.near = f(this.near, this.nearGoal, .8); this.wide = f(this.wide, this.wideGoal, 1.2); }
  /** 점의 크기(css 화소)는 보는 거리로만 정한다. 켜고 끄는 것과는 상관이 없다 */
  static size(dist) { return Math.min(8, Math.max(1.5, 1.95 * (60 / dist) ** .45)); }
  draw(cam) {
    if (this.go < .004) return; const gl = this.gl, N = this.night, dpr = N.H / Math.max(1, N.canvas.clientHeight), u = this.P.u;
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    const line = (name, v) => { const l = this.lines[name]; if (!l || v <= 0) return; const q = N.use("land", 0, 0); gl.uniform3f(q.uE, ...N.eye); gl.uniform1f(q.uHaze, 0); gl.uniform4f(q.uC, .62 * v, .76 * v, 1. * v, 0); gl.bindVertexArray(l.v); gl.drawArrays(gl.LINES, 0, l.n); };
    line("seoul", .30 * this.go * (1 - this.near * .6)); line("edge", .22 * this.go * this.wide * (1 - this.near)); line("dong", .24 * this.go * this.near); line("own", .9 * this.go * this.near); line("pick", 5 * this.go * this.near);
    gl.useProgram(this.P.p); gl.uniformMatrix4fv(u.uM, false, N.M); gl.uniform3f(u.uO, -cam.x, -cam.y, 0); gl.uniform1f(u.uSize, Eyes.size(cam.dist) * dpr * 1.7); gl.uniform1f(u.uEye, this.eye);
    const put = (l, f) => { if (!l || !l.n || f <= 0) return; gl.uniform1f(u.uLight, LIGHT * f * this.go); gl.bindVertexArray(l.v); gl.drawArrays(gl.POINTS, 0, l.n); };
    for (const l of this.all) put(l, (1 - this.near) * (l.rest ? this.wide : 1)); put(this.extra, 1 - this.near); put(this.extraRest, (1 - this.near) * this.wide); put(this.one, this.near);
  }
}
const LIGHT = 40;
