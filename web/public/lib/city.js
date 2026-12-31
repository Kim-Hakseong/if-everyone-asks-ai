// 한 구, 한 업종의 한 주: 길 위의 걸음, AI가 부른 가게, 자리가 없어 서 있는 사람들. 값은 모두 엔진(sim.js)에서 옵니다.
const V = `#version 300 es
precision highp float; precision highp int; uniform mat4 uM; uniform vec3 uO; uniform float uPx, uH; uniform vec2 uView;
vec4 place(vec3 p) { p.z -= dot(p.xy, p.xy) / 12742.; return uM * vec4(p, 1.); }`;
const F = `#version 300 es
precision highp float; out vec4 o; uniform float uFade;`;
// 색: 평소 걸음은 황금빛, AI의 답을 따라가는 걸음은 하늘빛, 자리가 없어 돌아서는 사람은 부드러운 살구빛
const DAILY = "vec3(1., .68, .12)", ASKED = "vec3(.24, .82, 1.)", GUEST = "vec3(.96, .40, .52)";
// 밝기·흐름 식의 상수: 두 업종을 나란히 볼 때도 양쪽 모두 이 식과 상수를 그대로 쓴다(점 크기만 업종 가게 수에 따라 다름)
export const SCALE = Object.freeze({ flowPow: .66, daily: .54, asked: 1.48, guest: .66, shopPow: 1.85, shopTop: 4.9, sizeBase: .48, sizeSpan: .52, sizePow: 1.25 });
const SH = {
  // 길 하나의 세 가지 걸음은 길 번호로 찾는 작은 그림(texture)에 있다. 변화를 눈으로 읽을 수 있게 비선형(pow)으로 키운다
  flow: [`${V} in vec2 a; in vec2 n; in vec3 b; uniform highp sampler2D uFlow; uniform float uGain; out vec2 v; out vec3 f;
    void main() { int e = int(b.x); f = texelFetch(uFlow, ivec2(e & 255, e >> 8), 0).xyz * uGain; float big = abs(f.x) + abs(f.y) + abs(f.z); if (big < .004) { gl_Position = vec4(2., 2., 2., 1.); return; }
      vec4 p = place(vec3(a, .0004) + uO); float px = uPx / max(p.w, 1e-4), w = clamp((.8 + .75 * sqrt(big)) * uH, .8, 4.8 * uH), half_ = max(w / px, .0010);
      v = vec2(b.z, b.y); gl_Position = place(vec3(a + n * half_ * b.z * 1.7, .0004) + uO); }`,
    `${F} uniform float uTime, uDash; in vec2 v; in vec3 f;
    float walk(float dir, float gap, float speed) { float s = fract(v.y / gap - sign(dir) * uTime * speed); return mix(1., .45 + 2.2 * s * s * smoothstep(1., .93, s), uDash); }
    float feel(float x) { return x > 0. ? pow(x, ${SCALE.flowPow}) : 0.; }
    void main() { float s = exp(-v.x * v.x * 3.6); float ax = feel(abs(f.x)), ay = feel(abs(f.y)), az = feel(abs(f.z));
      vec3 c = ${DAILY} * ax * ${SCALE.daily} * walk(f.x, 240., .05) + ${ASKED} * ay * ${SCALE.asked} * walk(f.y, 170., .22) + ${GUEST} * az * ${SCALE.guest} * walk(f.z, 130., .13); o = vec4(c * s * uFade, 0.); }`],
  // 이 업종의 가게. 손님 수 비를 따르되 변화를 눈에 띄게 비선형으로 키운다. 두 칸이 같은 식·상수를 쓰고, 점 크기만 업종마다 다르다
  shop: [`${V} in vec2 a; in float k; uniform float uSize; uniform float uTop; out float g; void main() { gl_Position = place(vec3(a, .004) + uO);
      float r = min(k * k * 16. / 2.2, 1.25); gl_PointSize = uSize * uH * (${SCALE.sizeBase} + ${SCALE.sizeSpan} * pow(clamp(r, 0., 1.), ${SCALE.sizePow})); g = exp(pow(r, ${SCALE.shopPow}) * uTop) - 1.; }`,
    `${F} uniform float uSoft; in float g; void main() { vec2 q = gl_PointCoord * 2. - 1.; float d = dot(q, q); if (d > 1.) discard; float core = exp(-d * mix(9.2, 5.2, uSoft)) + exp(-d * mix(3.0, 2.0, uSoft)) * mix(.15, .22, uSoft); o = vec4(vec3(1., .65, .18) * core * g * uFade, 0.); }`],
  // 자리가 없는 사람들. 점 하나 = 한 주에 돌아선 걸음 500번. 황금빛 가게 아래에 겹쳐도 번지지 않게 놓는다
  guest: [`${V} in vec2 q; in vec2 a; in vec2 c; in vec4 t; uniform float uDial, uTime, uFar; out vec2 v; out float g;
    void main() { float on = smoothstep(0., .010, uDial - t.x); if (on <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
      float late = 1. - smoothstep(0., .05, uDial - t.x), ang = t.z * 6.2831853, sway = sin(uTime * (.6 + t.w) + t.w * 40.);
      vec4 street = place(vec3(a + vec2(sway) * .00012, .0009) + uO), door = place(vec3(c, .001) + uO);
      door.xy += vec2(cos(ang), sin(ang) * .82) * (t.y * (1. + .28 * late) + sway * .2) * uH * 2. / uView * door.w;
      vec4 p = mix(street, door, uFar); float px = uPx / max(p.w, 1e-4), r = mix(max(1.3, .00040 * px), 1.85 * uH, uFar), h = mix(max(r, .00085 * px), r, uFar);
      p.xy += q * vec2(r, h) * 2. / uView * p.w; gl_Position = p; v = q; g = on * (.68 + .42 * t.w) * (1. + late * .4); }`,
    `${F} in vec2 v; in float g; void main() { float d = dot(v, v); if (d > 1.) discard; o = vec4(${GUEST} * exp(-d * 2.1) * g * uFade, 0.); }`],
  // AI가 부른 가게. 자리가 있는 동안은 별, 다 차면 문이 닫힌 고리
  star: [`${V} in vec2 a; in float n; in float c; uniform float uDial; out float g; out float s; out float shut; void main() { gl_Position = place(vec3(a, .004) + uO); s = 30. * uH; gl_PointSize = s; g = .6 + .14 * n; shut = smoothstep(-.004, .012, uDial - c); }`,
    `${F} uniform float uDial; in float g; in float s; in float shut; void main() { float d = length(gl_PointCoord * 2. - 1.) * 15.; if (d > 15.) discard;
      vec3 open = vec3(.72, .93, 1.) * (exp(-d * d * .17) * 9.5 + exp(-d * .38) * .62) * g * (.28 + .72 * uDial);
      float ring = exp(-pow((d - 5.8) * 1.0, 2.)) * 3.5 + exp(-d * d * .75) * .85;
      o = vec4(mix(open, vec3(1., .76, .80) * ring * (.75 + .25 * uDial), shut) * uFade, 0.); }`],
  beam: [`${V} in vec2 q; in vec2 a; in float n; in float c; uniform float uDial, uTall; out vec2 v; out float g; void main() { float shut = smoothstep(-.004, .012, uDial - c), h = uTall * (.4 + .1 * n) * (.25 + .75 * uDial) * (1. - .88 * shut); vec4 p = place(vec3(a, h * (q.y * .5 + .5)) + uO); p.x += q.x * 1.55 * uH * 2. / uView.x * p.w; gl_Position = p; v = q; g = .5 + .12 * n; }`,
    `${F} in vec2 v; in float g; void main() { float y = v.y * .5 + .5; o = vec4(vec3(.70, .93, 1.) * exp(-v.x * v.x * 2.3) * pow(1. - y, 1.5) * g * uFade, 0.); }`],
};
const RINGS = 2.9, FIRST = 9.8; // 고리 사이와 첫 고리의 반지름(화소, 높이 900일 때)

export class City {
  constructor(night, city, no) {
    const gl = night.gl; Object.assign(this, { night, gl, no, n: city.shops, trade: city.trade, xy: city.xy, x: city.origin[0], y: city.origin[1], dial: 0, fade: 0, want: 1, reach: 9 });
    night.cityPrograms ||= Object.fromEntries(Object.entries(SH).map(([k, [v, f]]) => [k, night.program(v, f, k)])); this.P = night.cityPrograms;
    const { at, gx, gy, sc } = city.lines, ne = at.length - 1; let m = 0; for (let e = 0; e < ne; e++) m += at[e + 1] - at[e];
    const V = new Float32Array(m * 2 * 7), I = new Uint32Array((m - ne) * 6); let v = 0, i = 0;
    for (let e = 0; e < ne; e++) { let s = 0; for (let k = at[e]; k < at[e + 1]; k++) {
      const a = Math.max(at[e], k - 1), b = Math.min(at[e + 1] - 1, k + 1); let dx = gx[b] - gx[a], dy = gy[b] - gy[a]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      if (k > at[e]) s += Math.hypot(gx[k] - gx[k - 1], gy[k] - gy[k - 1]) * sc * 1000;
      for (const side of [-1, 1]) V.set([gx[k] * sc, gy[k] * sc, -dy, dx, e, s, side], v++ * 7);
      if (k > at[e]) { I.set([v - 4, v - 3, v - 2, v - 2, v - 3, v - 1], i); i += 6; } } }
    const b = this.vb = night.buffer(V), T = gl.FLOAT; this.ib = night.buffer(I, gl.ELEMENT_ARRAY_BUFFER); this.ni = i; this.ne = ne;
    this.lines = night.vao(this.P.flow, [["a", b, 2, T, false, 28, 0], ["n", b, 2, T, false, 28, 8], ["b", b, 3, T, false, 28, 16]], this.ib);
    this.H = Math.ceil(ne / 256); this.data = new Float32Array(256 * this.H * 4); this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, 256, this.H); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    this.k = new Uint8Array(this.n);
  }
  /** 업종을 고른다. t: city-worker의 trade 결과 */
  setTrade(t) {
    const gl = this.gl, N = this.night, T = gl.FLOAT, K = t.rush.length; this.free(); this.t = t;
    this.total = t.visits0.reduce((a, b) => a + b, 0); this.size = Math.min(20, Math.max(3.8, 48 / t.shop.length ** .27)); this.soft = Math.min(1, Math.max(0, (Math.log10(1500) - Math.log10(Math.max(20, t.shop.length))) / 1.5));
    // 사람마다 나타나는 다이얼 자리와, 둘러설 고리의 자리
    const all = [], first = []; t.rush.forEach((q, k) => {
      const d = t.dots[k]; let i = 0, ring = 0, left = 0, r = FIRST, turn = k * 2.4; first.push(9);
      const when = (need) => { while (i < t.n - 1 && t.turned[(i + 1) * K + k] < need) i++; const a = t.turned[i * K + k], b = t.turned[Math.min(t.n - 1, i + 1) * K + k]; return (i + (b > a ? Math.max(0, (need - a) / (b - a)) : 1)) / (t.n - 1); };
      const full = when(1e-3); if (t.turned[(t.n - 1) * K + k] > 0) first[k] = full; i = 0;
      for (let m = 0; m < d.length / 2; m++) { if (!left) { r = FIRST + ring++ * RINGS; left = Math.floor((2 * Math.PI * r) / 3.8); turn += .7; } const cap = Math.floor((2 * Math.PI * r) / 3.8), w = Math.abs(Math.sin(m * 12.9898 + k) * 43758.5) % 1; all.push(d[m * 2], d[m * 2 + 1], q.at[0], q.at[1], when((m + 1) * t.dot), r + (w - .5) * .9, (cap - left + w * .35) / cap + turn, w); left--; }
    });
    this.fullAt = first; this.nd = all.length / 8; const B = this.B = {}, A = this.A = {}; B.guest = N.buffer(new Float32Array(all)); A.guest = N.vao(this.P.guest, [["q", N.quad, 2, T], ["a", B.guest, 2, T, false, 32, 0, 1], ["c", B.guest, 2, T, false, 32, 8, 1], ["t", B.guest, 4, T, false, 32, 16, 1]]);
    const xy = new Float32Array(t.shop.length * 2), cnt = new Map(); t.shop.forEach((q, j) => { xy[j * 2] = this.xy[q * 2]; xy[j * 2 + 1] = this.xy[q * 2 + 1]; if (t.named[j]) cnt.set(q, t.named[j]); }); this.ns = t.shop.length; B.xy = N.buffer(xy); B.k = N.buffer(new Uint8Array(this.ns)); A.shop = N.vao(this.P.shop, [["a", B.xy, 2, T], ["k", B.k, 1, gl.UNSIGNED_BYTE, true]]);
    this.nb = K; B.star = N.buffer(new Float32Array(t.rush.flatMap((q, k) => [q.at[0], q.at[1], cnt.get(q.shop) || 1, first[k]]))); const s = [["a", B.star, 2, T, false, 16, 0], ["n", B.star, 1, T, false, 16, 8], ["c", B.star, 1, T, false, 16, 12]];
    A.star = N.vao(this.P.star, s); A.beam = N.vao(this.P.beam, [["q", N.quad, 2, T], ...s.map((x) => [...x, 1])]);
    this.setDial(this.dial, true);
  }
  free() { const gl = this.gl; for (const b of Object.values(this.B || {})) gl.deleteBuffer(b); for (const v of Object.values(this.A || {})) gl.deleteVertexArray(v); this.B = this.A = null; }
  /** 다이얼 자리(0..1, 눈금은 고르지 않다)에서 배열 값을 잇는다 */
  at(arr, w = 1, j = 0, p = this.dial) { const n = this.t.n - 1, i = Math.min(n - 1, Math.floor(p * n)), f = p * n - i; return arr[i * w + j] * (1 - f) + arr[(i + 1) * w + j] * f; }
  total_(key, p = this.dial) { const n = this.t.n - 1, i = Math.min(n - 1, Math.floor(p * n)), f = p * n - i; return this.t.totals[i][key] * (1 - f) + this.t.totals[i + 1][key] * f; }
  setDial(p, force) {
    if (!this.t || (p === this.dial && !force)) { this.dial = p; return; } this.dial = p;
    const t = this.t, D = this.data, K = t.rush.length, n = t.shop.length, i = Math.min(t.n - 2, Math.floor(p * (t.n - 1))), f = p * (t.n - 1) - i, day = this.at(t.everyday);
    for (let e = 0; e < this.ne; e++) { D[e * 4] = t.near[e] * day; D[e * 4 + 1] = D[e * 4 + 2] = 0; }
    // AI에게 물은 사람은 먼저 불린 가게로 간다(들어간 사람 + 돌아선 사람). 돌아선 사람은 거기서 동네 가게로 옮겨 간다
    for (let k = 0; k < K; k++) { const q = t.rush[k], back = this.at(t.turned, K, k), go = this.at(t.via, K, k) + back; if (!go) continue; for (let e = 0; e < this.ne; e++) { D[e * 4 + 1] += q.flow[e] * go; D[e * 4 + 2] += q.back[e] * back; } }
    const gl = this.gl; gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, this.H, gl.RGBA, gl.FLOAT, D);
    const own = new Uint8Array(n); this.k.fill(this.rest ?? 26); for (let j = 0; j < n; j++) { const r = t.ratio[i * n + j] * (1 - f) + t.ratio[(i + 1) * n + j] * f; own[j] = this.k[t.shop[j]] = Math.min(255, Math.sqrt((r * 2.2) / 16) * 255); }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.B.k); gl.bufferSubData(gl.ARRAY_BUFFER, 0, own); if (!this.second) this.night.paint(this.no, this.k, this.rest ?? 26); this.night.dirty = true;
  }
  draw(cam, fade) {
    const gl = this.gl, N = this.night; if (!this.t) return; const f = this.fade * fade; if (f < .004) return;
    const dpr = N.H / Math.max(1, N.canvas.clientHeight), mobTwin = !!(N.twin && N.canvas.clientWidth < 700), twinScale = N.twin ? (mobTwin ? .54 : .86) : 1, h = Math.sqrt(N.canvas.clientWidth * N.canvas.clientHeight) / 1138 * dpr * Math.min(1.25, Math.max(.8, this.reach / cam.dist)) * twinScale, far = Math.min(1, Math.max(0, (cam.dist - .5) / .9));
    const use = (n, v) => { const p = this.P[n], u = p.u; gl.useProgram(p.p); gl.uniformMatrix4fv(u.uM, false, N.M); gl.uniform3f(u.uO, this.x - cam.x, this.y - cam.y, 0); if (u.uPx) gl.uniform1f(u.uPx, N.px); if (u.uH) gl.uniform1f(u.uH, h); if (u.uView) gl.uniform2f(u.uView, N.W, N.H); if (u.uTime) gl.uniform1f(u.uTime, N.still ? 1 : N.time); if (u.uDial) gl.uniform1f(u.uDial, this.dial); gl.uniform1f(u.uFade, f * v); return u; };
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    let u = use("flow", (.35 + .65 * far) * (mobTwin ? .82 : 1)); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(u.uFlow, 0); gl.uniform1f(u.uGain, 210 / this.total); gl.uniform1f(u.uDash, N.still ? .25 : 1); gl.bindVertexArray(this.lines); gl.drawElements(gl.TRIANGLES, this.ni, gl.UNSIGNED_INT, 0);
    if (this.nd) { gl.blendEquation(gl.MAX); u = use("guest", (28 + (1 - far) * 5) * (mobTwin ? .72 : 1)); gl.uniform1f(u.uFar, far); gl.bindVertexArray(this.A.guest); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.nd); gl.blendEquation(gl.FUNC_ADD); }
    if (far > 0) { u = use("shop", far * (mobTwin ? .56 : 1)); gl.uniform1f(u.uTop, SCALE.shopTop); gl.uniform1f(u.uSize, this.size); gl.uniform1f(u.uSoft, this.soft); gl.bindVertexArray(this.A.shop); gl.drawArrays(gl.POINTS, 0, this.ns); }
    const beamOn = this.dial ** .75, starOn = this.dial > 0 ? 1 : 0;
    if (beamOn > .005) { u = use("beam", beamOn * (mobTwin ? 20 : 32)); gl.uniform1f(u.uTall, Math.min(1.25, .10 * cam.dist)); gl.bindVertexArray(this.A.beam); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.nb); }
    if (starOn > .005) { use("star", mobTwin ? 26 : 46); gl.bindVertexArray(this.A.star); gl.drawArrays(gl.POINTS, 0, this.nb); }
  }
  dispose() { const gl = this.gl; this.free(); gl.deleteBuffer(this.vb); gl.deleteBuffer(this.ib); gl.deleteVertexArray(this.lines); gl.deleteTexture(this.tex); this.t = null; }
}

/** 나라 전체의 다이얼: 측정한 도시·구마다 별 하나. AI가 부른 식당이 다 차는 값에서 고리로 닫힌다 */
export class Nation {
  constructor(night, list) {
    const gl = night.gl; Object.assign(this, { night, gl, dial: 0, fade: 0, want: 1, n: list.length }); night.cityPrograms ||= Object.fromEntries(Object.entries(SH).map(([k, [v, f]]) => [k, night.program(v, f, k)])); this.P = night.cityPrograms;
    const b = this.b = night.buffer(new Float32Array(list.flatMap((q) => [q.x, q.y, 1.5, q.full ?? 9]))); this.v = night.vao(this.P.star, [["a", b, 2, gl.FLOAT, false, 16, 0], ["n", b, 1, gl.FLOAT, false, 16, 8], ["c", b, 1, gl.FLOAT, false, 16, 12]]);
  }
  setDial(p) { this.dial = p; this.night.dirty = true; }
  draw(cam, dt) {
    const go = this.want - this.fade; this.fade += go * Math.min(1, dt * 4); const near = Math.min(1, Math.max(0, (cam.dist - 120) / 200)), f = this.fade * near; if (f < .01) return; const gl = this.gl, N = this.night, u = this.P.star.u;
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(this.P.star.p); gl.uniformMatrix4fv(u.uM, false, N.M); gl.uniform3f(u.uO, -cam.x, -cam.y, 0); gl.uniform1f(u.uH, N.H / 900 * .62); gl.uniform1f(u.uDial, this.dial); gl.uniform1f(u.uFade, f * 26 * (.45 + .55 * Math.min(1, this.dial * 6))); gl.bindVertexArray(this.v); gl.drawArrays(gl.POINTS, 0, this.n);
  }
  get moving() { return Math.abs(this.want - this.fade) > .01; }
}
