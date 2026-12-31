// 밤의 한국. 불빛 하나가 가게 하나입니다. 지도 서비스도, 그리기 라이브러리도 쓰지 않습니다.
// 빛은 실제 양으로 더합니다: 칸(400 m, 100 m)이든 간판 하나든 같은 단위(점포 / km²)라서 나라에서 골목까지 끊기지 않습니다.
import { ORIGIN, SIZE, TILE, EARTH } from "./geo.js";

const FOV = 34 * Math.PI / 180;
// 업종 묶음의 빛 색(선형 RGB): 음식, 카페·술, 소매, 의료, 학원, 미용·생활, 부동산·사무, 놀이·숙박
export const TINT = [[1, .47, .13], [1, .66, .30], [.96, .86, .70], [.74, .92, 1], [1, .84, .50], [1, .50, .38], [.86, .90, 1], [1, .33, .24]];

const COMMON = `#version 300 es
precision highp float; precision highp int;
uniform mat4 uM; uniform vec3 uO; uniform float uPx, uLift;
// 지구의 둥긂까지 넣은 자리. p는 보는 곳을 원점으로 한 km
vec4 place(vec3 p) { p.z -= dot(p.xy, p.xy) / ${(2 * EARTH).toFixed(1)}; return uM * vec4(p, 1.); }
`;
const FRAG = `#version 300 es
precision highp float; precision highp int; out vec4 o;
`;
const HASH = `float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }`;
const TINTS = `const vec3 T[8] = vec3[8](${TINT.map((t) => `vec3(${t.map((v) => v.toFixed(3)).join(",")})`).join(",")});`;

const SHADERS = {
  land: [`${COMMON} in vec2 a; uniform vec3 uE; out float s; void main() { vec3 p = vec3(a, 0.) + uO; vec3 w = vec3(p.xy, -dot(p.xy, p.xy) / 12742.); s = dot(normalize(uE - w), normalize(vec3(w.xy / 6371., 1.))); gl_Position = place(p); }`,
    `${FRAG} uniform vec4 uC; uniform vec3 uSky; uniform float uHaze; in float s; void main() { if (s <= .004) discard; o = vec4(uC.rgb * smoothstep(0., .25, s) + uSky * uHaze * uC.a * .045 / (max(s, 0.) + .045), uC.a); }`],
  // 칸: 실제 점포 수만큼의 빛
  cell: [`${COMMON} ${TINTS} in vec2 a; in float n; in float g; in float k; uniform float uCell, uFade, uLight, uPure, uMax; out vec3 c; out float s;
    void main() {
      vec4 p = place(vec3(a, 0.) + uO); gl_Position = p;
      float px = uPx / max(p.w, 1e-4);                      // 1 km가 화면에서 몇 화소인지
      float size = clamp(uCell * px * 1.2, 1.6, uMax); gl_PointSize = size * 1.6; s = size;
      float km = size / px;                      // 빛이 퍼지는 너비
      int gi = int(g); vec3 t = mix(T[gi & 7], T[(gi >> 4) & 7], .35); t = mix(t, vec3(1., .62, .30), uPure);
      c = min(t * n * (k * k * 16.) * uFade * uLight / (km * km), 2e4);
    }`,
    `${FRAG} in vec3 c; in float s; void main() { vec2 q = gl_PointCoord * 2. - 1.; float d = dot(q, q); if (d > 1.) discard; o = vec4(c * exp(-d * 3.2) * 1.6, 0.); }`],
  // 간판: 벽에 붙은 네모. 멀면 점, 가까우면 빛나는 판
  shop: [`${COMMON} ${TINTS} in vec2 q; in vec2 a; in vec4 b; in float k; uniform float uFade, uLight, uPure, uWet, uBlade; uniform vec2 uView; out vec3 c; out vec2 v; out float near; flat out float seed;
    void main() {
      float fl = b.x > 127. ? b.x - 256. : b.x, ang = b.y / 256. * 6.2831853, w = b.w / 20. * 1e-3;
      vec3 at = vec3(a * 1e-4, max(.0012, (max(fl, .75) - .28) * 3.4e-3)) + uO;
      vec4 p = place(at); float px = uPx / max(p.w, 1e-4);
      if (uWet > 0.) at.z = -at.z * 1.0; vec2 t = vec2(-sin(ang), cos(ang)); float hw = w * .5, hh = .00125 * (uWet > 0. ? 2.6 : 1.);
      near = smoothstep(3., 9., w * px); if (uWet > 0. && (near < .05 || fl > 6. || fl < 0.)) { gl_Position = vec4(2., 2., 2., 1.); return; }
      // 벽을 따라 놓인 판과, 카메라를 보는 점 사이를 잇는다
      // 벽에서 튀어나온 세로 간판: 가게 셋 가운데 둘쯤
      if (uBlade > 0.) { float pick = fract(a.x * .0713 + a.y * .0317); if (near < .05 || pick > .62 || fl < 1.) { gl_Position = vec4(2., 2., 2., 1.); return; }
        vec2 nn = vec2(cos(ang), sin(ang)); at.xy += nn * .00075 + t * hw * .9; at.z += .0006; t = nn; hw = .00036; hh = .0007 + .0009 * fract(pick * 37.); }
      float r = max(1.15, w * px * .5) / px; vec4 e = place(at + vec3(t * hw * q.x * 1.12, hh * q.y * 1.2));
      vec4 f = p; f.xy += q * r * 2.1 * uPx / uView * 2. * vec2(1.);
      gl_Position = mix(f, e, near); gl_Position.z -= .00002 * gl_Position.w;
      v = mix(q * 2.1, q * vec2(1.12, 1.2 * (uWet > 0. ? -1. : 1.)), near);
      float area = mix(max(r * r * 4., w * 1.4e-3), w * 2.6e-3, near); int gi = int(b.z) & 7; seed = fract(a.x * .0713 + a.y * .0317);
      vec3 tint = mix(T[gi], vec3(1., .62, .30), uPure);
      c = tint * (k * k * 16.) * uFade * uLight / area * mix(1., .34, near); if (uBlade > 0.) c = tint * (k * k * 16.) * uFade * uLight * 1.7e5; if (uWet > 0.) c *= uWet * near * exp(at.z * 90.); c = min(c, 2e4);
    }`,
    `${FRAG} uniform float uBlade; in vec3 c; in vec2 v; in float near; flat in float seed;
    void main() {
      float dot_ = exp(-dot(v, v) * 1.5) * 1.5;
      // 위는 간판, 아래는 가게 유리창
      vec2 e = abs(v); float in_ = smoothstep(1.03, .97, e.x), sign_ = smoothstep(.22, .30, v.y) * smoothstep(1.02, .94, v.y), win = smoothstep(-1.02, -.95, v.y) * smoothstep(.14, .06, v.y);
      float bars = smoothstep(.04, .09, abs(fract((v.x * .5 + .5) * 3. + .5) - .5)), glow = .6 + .4 * smoothstep(-1., .1, v.y);
      vec3 inside = mix(c, vec3(1., .72, .42) * max(c.r, max(c.g, c.b)), .6);
      if (uBlade > 0.) { float b_ = in_ * smoothstep(1.02, .95, e.y); float g_ = (.45 + .55 * smoothstep(.12, .2, abs(fract(v.y * 2. + seed) - .5))) * (1.25 - .8 * e.x * e.x); o = vec4(c * b_ * g_ * near * .8, 0.); return; }
      if (near > .5) { o = vec4((c * sign_ * (1.3 - .75 * e.x * e.x) * (.72 + .28 * smoothstep(.02, .1, abs(fract(v.x * 2.3 + seed * 7.) - .5))) + inside * win * bars * glow * (.07 + .09 * seed)) * in_ * near, 0.); return; }
      o = vec4(c * dot_ * (1. - near * .8), 0.);
    }`],
  // 땅에 고인 빛: 타일마다 한 장
  pool: [`${COMMON} ${TINTS} in vec2 a; in vec4 b; in float k; uniform float uRes, uPure; out vec3 c;
    void main() { float fl = b.x > 127. ? b.x - 256. : b.x; gl_Position = vec4(a * 1e-4 / 2.2, 0., 1.);
      float m = uRes / 4400.; gl_PointSize = max(3., 34. * m); vec3 t = mix(T[int(b.z) & 7], vec3(1., .62, .30), uPure);
      c = t * (k * k * 16.) * exp(-max(fl - 1., 0.) * .5) * (fl < 0. ? .3 : 1.) * min(1., 81. / (gl_PointSize * gl_PointSize / m / m) * 14.); }`,
    `${FRAG} in vec3 c; void main() { vec2 q = gl_PointCoord * 2. - 1.; float d = dot(q, q); if (d > 1.) discard; float f = (1. - d); o = vec4(c * f * f * f, 1.); }`],
  road: [`${COMMON} in vec4 a; out vec2 u; out float s; out float kind; void main() { vec2 p = a.xy * 1e-4; u = p / 4.4 + .5; s = a.z / 100.; kind = a.w; gl_Position = place(vec3(p, .00005) + uO); }`,
    `${FRAG} uniform sampler2D uPool; uniform float uFade, uLight, uBase; in vec2 u; in float s; in float kind;
    void main() { vec3 l = texture(uPool, u).rgb; float e = smoothstep(1., .82, abs(s)); float big = step(kind, 4.);
      o = vec4((l * uLight * 900. * (.75 + .25 * big) + vec3(.62, .62, .66) * uBase * (.5 + big)) * e * uFade, 0.); }`],
  wall: [`${COMMON} in vec4 a; out vec3 w; out float ang; void main() { vec3 p = vec3(a.xyz * 1e-4); w = p; ang = a.w; gl_Position = place(p + uO); }`,
    `${FRAG} ${HASH} uniform sampler2D uPool; uniform float uFade, uLight, uBase; in vec3 w; in float ang;
    void main() {
      vec3 col;
      if (ang > 20000.) col = vec3(.36, .46, .70) * uBase * .42 + texture(uPool, w.xy / 4.4 + .5).rgb * uLight * 14.;
      else {
        float t = ang / 16000. * 3.14159265; vec2 n = vec2(cos(t), sin(t)); float m = w.z * 1000., run = dot(w.xy, vec2(-n.y, n.x)) * 1000.;
        vec3 l = texture(uPool, (w.xy + n * .006) / 4.4 + .5).rgb;
        // 불 꺼진 창: 가게가 아닌 창은 켜지 않는다
        vec2 cell = vec2(run / 1.9, m / 3.4), f = abs(fract(cell) - .5), id = floor(cell); float px = fwidth(cell.x) + fwidth(cell.y), glass = smoothstep(.46, .43, f.x) * smoothstep(.30, .25, f.y) * smoothstep(.9, .25, px) * step(3.4, m);
        float tone = mix(1., .62 + .34 * hash(id + floor(n * 9.)), glass);
        col = l * uLight * 300. * exp(-m / 7.5) * mix(1., .74, glass) + vec3(.34, .45, .74) * uBase * (.62 + .45 * dot(n, vec2(-.45, .85))) * tone;
      }
      o = vec4(col, uFade);
    }`],
  ground: [`${COMMON} in vec2 q; out vec2 u; void main() { u = q * .5 * (4. / 4.4) + .5; gl_Position = place(vec3(q * 2., 0.) + uO); }`,
    `${FRAG} uniform sampler2D uPool; uniform float uFade, uLight, uBase; in vec2 u; void main() { o = vec4((texture(uPool, u).rgb * uLight * 260. + vec3(.30, .36, .52) * uBase) * uFade, 0.); }`],
  // 하늘과 바다: 눈길이 지구와 닿는지 풀어서 둥근 수평선과 얇은 대기를 그린다
  sky: [`#version 300 es
    in vec2 q; out vec2 u; void main() { u = q; gl_Position = vec4(q, 0., 1.); }`,
    `${FRAG} uniform vec3 uSky, uSea, uR, uU, uF, uE; uniform vec2 uK; uniform float uHaze; in vec2 u;
    void main() {
      vec3 d = normalize(uF + uR * u.x * uK.x + uU * u.y * uK.y); const float R = ${EARTH.toFixed(1)};
      vec3 e = uE + vec3(0., 0., R); float r = length(e), k = dot(e, d) / r, alt = r - R, b = r * sqrt(max(0., 1. - k * k)); vec3 c;
      if (k < 0. && b < R) { float s = sqrt(max(0., 1. - (b / R) * (b / R))); c = uSea * (.55 + .45 * s) + uSky * uHaze * .045 / (s + .045) * smoothstep(0., .02, s + .012); }
      else { float g = k < 0. ? exp(-(b - R) / 16.) : exp(-alt / 16.) * .07 / (k + .07); c = uSky * uHaze * g + vec3(.004, .006, .012); }
      o = vec4(c, 1.);
    }`],
  down: [`#version 300 es
    in vec2 q; out vec2 u; void main() { u = q * .5 + .5; gl_Position = vec4(q, 0., 1.); }`,
    `${FRAG} uniform sampler2D t; uniform vec2 d; uniform float uCut; in vec2 u;
    vec3 s(vec2 k) { vec3 c = texture(t, u + k * d).rgb; if (!(c.r + c.g + c.b < 1e6)) return vec3(0.); return uCut > 0. ? c / (1. + max(c.r, max(c.g, c.b)) / uCut) : c; }
    void main() { o = vec4((s(vec2(0)) * 4. + s(vec2(1)) + s(vec2(-1)) + s(vec2(1, -1)) + s(vec2(-1, 1))) / 8., 1.); }`],
  up: [`#version 300 es
    in vec2 q; out vec2 u; void main() { u = q * .5 + .5; gl_Position = vec4(q, 0., 1.); }`,
    `${FRAG} uniform sampler2D t; uniform vec2 d; uniform float g; in vec2 u; vec3 s(float x, float y) { return texture(t, u + vec2(x, y) * d).rgb; }
    void main() { o = vec4((s(-2., 0.) + s(2., 0.) + s(0., 2.) + s(0., -2.) + 2. * (s(-1., 1.) + s(1., 1.) + s(1., -1.) + s(-1., -1.))) / 12. * g, 1.); }`],
  // 필름처럼: 로그로 눌러 어두운 마을과 강남을 한 장에 담는다
  film: [`#version 300 es
    in vec2 q; out vec2 u; void main() { u = q * .5 + .5; gl_Position = vec4(q, 0., 1.); }`,
    `${FRAG} ${HASH} uniform sampler2D t, b; uniform float uToe, uSat, uExp, uBloom, uTime, uRange; in vec2 u;
    vec3 tone(vec3 c) { float l = max(max(c.r, max(c.g, c.b)), 1e-6); float m = log(1. + l) / log(1. + uRange); m = min(m, 1.15);
      vec3 h = c / l; h = mix(h, vec3(1.), smoothstep(.55, 1.08, m) * .82); return h * m; }
    void main() {
      vec3 c = texture(t, u).rgb, g = texture(b, u).rgb; if (!(c.r + c.g + c.b < 1e6)) c = vec3(0.);
      c = c + g * uBloom; c += g * vec3(1., .28, .10) * uBloom * .35;
      vec3 x = tone(c * uExp); x = max(x - uToe, 0.) * (1. + uToe); float y = dot(x, vec3(.3, .55, .15)); x = max(mix(vec3(y), x, uSat), 0.);
      vec2 e = u - .5; x *= 1. - dot(e, e) * .42;
      x = pow(max(x, 0.), vec3(1. / 1.9));
      float n = hash(gl_FragCoord.xy + fract(uTime) * 61.) + hash(gl_FragCoord.xy + 17.3) - 1.; x += n * (.011 + .018 * (1. - x.g) * x.g);
      o = vec4(x, 1.);
    }`],
};

const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };

export class Night {
  /** base: 그림 자료가 있는 주소. look: 빛의 처리 */
  constructor(canvas, { base = "/g/", look = {}, quality = 1 } = {}) {
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: false });
    if (!gl) throw new Error("no-webgl2");
    if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) throw new Error("no-float");
    gl.getExtension("OES_texture_float_linear");
    Object.assign(this, { gl, canvas, base, quality, tiles: new Map(), mids: new Map(), spots: new Map(), time: 0 });
    this.look = { pure: 0, exposure: 1, range: 1000, cut: 400, wet: 0, ghost: .16, moon: .34, toe: .014, sat: 1.4, bloom: .42, haze: 1, sky: [.32, .62, 1.15], land: [.040, .062, .095], sea: [.014, .030, .058], coast: .5, ...look };
    this.cam = { x: 0, y: -40, dist: 900, pitch: .8, bearing: 0 };
    this.P = {}; for (const [k, [v, f]] of Object.entries(SHADERS)) this.P[k] = this.program(v, f, k);
    this.quad = this.buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
    this.white = null; this.dead = false;
  }
  program(vs, fs, name) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`${name}: ${gl.getShaderInfoLog(h)}`); gl.attachShader(p, h); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`${name}: ${gl.getProgramInfoLog(p)}`);
    const o = { p, u: {}, a: {} };
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; o.u[n] = gl.getUniformLocation(p, n); }
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i++) { const n = gl.getActiveAttrib(p, i).name; o.a[n] = gl.getAttribLocation(p, n); }
    return o;
  }
  buffer(data, target = this.gl.ARRAY_BUFFER) { const b = this.gl.createBuffer(); this.gl.bindBuffer(target, b); this.gl.bufferData(target, data, this.gl.STATIC_DRAW); return b; }
  /** 속성을 붙입니다. list: [이름, 버퍼, 개수, 형식, 정규화, 간격, 시작, 나눔] */
  vao(prog, list, index) {
    const gl = this.gl, v = gl.createVertexArray(); gl.bindVertexArray(v);
    for (const [n, b, size, type, norm = false, stride = 0, off = 0, div = 0] of list) { const l = prog.a[n]; if (l === undefined) continue; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, type, norm, stride, off); if (div) gl.vertexAttribDivisor(l, div); }
    if (index) gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
    gl.bindVertexArray(null); return v;
  }

  // ---------- 자료 ----------
  async loadCountry() {
    const get = async (n, k = "arrayBuffer") => { const r = await fetch(this.base + n); if (!r.ok) throw new Error(`${n} ${r.status}`); return r[k](); };
    const [meta, coast] = await Promise.all([get("land.json", "json"), get("coast.bin")]);
    this.meta = meta; this.street = new Set((meta.street || "").split(" ")); this.coast(coast); return meta;
  }
  /** 전국의 모든 가게(칸). 첫 막은 식당만 그리므로 둘째 막에 갈 때 받는다 */
  loadLand() { return this.landing ||= fetch(`${this.base}land.bin`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`land.bin ${r.status}`)))).then((b) => { this.land = this.cells(b, this.meta.land); this.dirty = true; }).catch((e) => { this.landing = null; throw e; }); }
  cells(buf, n, ox = ORIGIN[0], oy = ORIGIN[1], size = SIZE) {
    const gl = this.gl, S = size / 65535, x = new Uint16Array(buf, 0, n), y = new Uint16Array(buf, n * 2, n), c = new Uint16Array(buf, n * 4, n), g = new Uint8Array(buf, n * 6, n);
    const v = new Float32Array(n * 4); for (let i = 0; i < n; i++) { v[i * 4] = ox + x[i] * S; v[i * 4 + 1] = oy + y[i] * S; v[i * 4 + 2] = c[i]; v[i * 4 + 3] = g[i]; }
    const b = this.buffer(v), k = this.buffer(new Uint8Array(n).fill(64)), F = gl.FLOAT;
    return { n, xy: v, k, vao: this.vao(this.P.cell, [["a", b, 2, F, false, 16, 0], ["n", b, 1, F, false, 16, 8], ["g", b, 1, F, false, 16, 12], ["k", k, 1, gl.UNSIGNED_BYTE, true]]) };
  }
  coast(buf) {
    const gl = this.gl, [nv, ni, ns, nl, nd, ndl] = new Uint32Array(buf, 0, 6); let o = 24;
    const f = (n) => { const a = new Float32Array(buf, o, n); o += n * 4; return a; }, u = (n) => { const a = new Uint32Array(buf, o, n); o += n * 4; return a; };
    const V = f(nv * 2), I = u(ni), seg = u(ns), L = f(nl * 2), ds = u(nd), D = f(ndl * 2);
    const lines = (seg, L) => { const out = []; let p = 0; for (const n of seg) { for (let i = 1; i < n; i++) out.push(L[(p + i - 1) * 2], L[(p + i - 1) * 2 + 1], L[(p + i) * 2], L[(p + i) * 2 + 1]); p += n; } return new Float32Array(out); };
    const a = lines(seg, L), d = lines(ds, D), F = gl.FLOAT;
    this.C = { fill: this.vao(this.P.land, [["a", this.buffer(V), 2, F]], this.buffer(I, gl.ELEMENT_ARRAY_BUFFER)), ni, line: this.vao(this.P.land, [["a", this.buffer(a), 2, F]]), nl: a.length / 2, dmz: this.vao(this.P.land, [["a", this.buffer(d), 2, F]]), nd: d.length / 2 };
  }
  /** 갈 곳의 자료를 미리 받습니다. */
  prefetch(x, y, to = 1.2) { if (!this.meta) return; const cam = this.cam; for (const dist of [60, 20, 12, 1.2]) { if (dist < to * .6) continue; this.cam = { ...cam, x, y, dist, pitch: 1 }; this.want(); } this.cam = cam; }
  /** 보이는 곳의 자료를 찾아 받습니다. */
  /** only: 거리 타일만, 이 반지름(km) 안에서 */
  want(only) {
    const c = this.cam, seen = [];
    if (!only && c.dist < 130 && c.dist > 14) this.wantCells(this.mids, this.meta.mid, this.meta.midSize, Math.min(120, c.dist * 1.6 + 6), (k) => `mid_${k}.bin`);
    if (!only && c.dist < 34 && c.dist > (this.city ? 2 : 5)) this.wantCells(this.spots, this.meta.spot, this.meta.spotSize, Math.min(26, c.dist * 1.35 + 3), (k) => `b/${k}.bin`, true);
    if (only || c.dist < (this.city ? 5 : 14)) {
      const r = only || Math.min(this.reach ?? 5.2, c.dist * 1.5 + 1.2), s = Math.sin(c.bearing), k0 = Math.cos(c.bearing), f = Math.min(3, c.dist * Math.tan(c.pitch) * .5), cx = c.x + s * f, cy = c.y + k0 * f;
      for (let i = Math.floor((cx - r - ORIGIN[0]) / TILE); i <= Math.floor((cx + r - ORIGIN[0]) / TILE); i++) for (let j = Math.floor((cy - r - ORIGIN[1]) / TILE); j <= Math.floor((cy + r - ORIGIN[1]) / TILE); j++) seen.push(`${i}_${j}`);
      seen.sort((a, b) => this.far(a) - this.far(b));
      for (const k of seen) if (!this.tiles.has(k) && (!this.street.size || this.street.has(k))) this.fetchTile(k);
      if (this.tiles.size > 24) for (const [k, t] of this.tiles) if (t && !seen.includes(k) && this.far(k) > 16) this.dropTile(k, t);
    }
  }
  wantCells(map, list, T, r, name, local) {
    for (const [k, n] of Object.entries(list)) {
      if (map.has(k)) continue;
      const [i, j] = k.split("_").map(Number), x0 = ORIGIN[0] + i * T, y0 = ORIGIN[1] + j * T;
      if (Math.abs(x0 + T / 2 - this.cam.x) > r + T / 2 || Math.abs(y0 + T / 2 - this.cam.y) > r + T / 2) continue;
      map.set(k, null);
      fetch(this.base + name(k)).then((q) => (q.ok ? q.arrayBuffer() : Promise.reject(q.status))).then((b) => { map.set(k, { ...(local ? this.cells(b, n, x0, y0, T) : this.cells(b, n)), at: this.time }); this.dirty = true; }).catch((e) => { if (e === 404) map.set(k, false); else setTimeout(() => map.delete(k), 5000); });  // 없는 칸(견본)은 다시 묻지 않는다
    }
  }
  far(k) { const [i, j] = k.split("_").map(Number); return Math.hypot(ORIGIN[0] + (i + .5) * TILE - this.cam.x, ORIGIN[1] + (j + .5) * TILE - this.cam.y); }
  fetchTile(k) {
    this.tiles.set(k, null);
    if (!this.worker) { this.worker = new Worker(new URL("./street-worker.js", import.meta.url), { type: "module" }); this.worker.onmessage = ({ data }) => { if (data.error) { this.tiles.set(data.key, false); if (!/404/.test(data.error)) setTimeout(() => this.tiles.delete(data.key), 5000); } else this.addTile(data.key, data.tile); this.dirty = true; }; }
    this.worker.postMessage({ key: k, url: new URL(`${this.base}s/${k}.bin`, location.href).href });
  }
  addTile(key, t) {
    const gl = this.gl, S = gl.SHORT, U = gl.UNSIGNED_BYTE, [i, j] = key.split("_").map(Number);
    const sb = this.buffer(t.shops), k = this.buffer(new Uint8Array(t.ns).fill(64)), shop = [["a", sb, 2, S, false, 8, 0, 1], ["b", sb, 4, U, false, 8, 4, 1], ["k", k, 1, U, true, 0, 0, 1]];
    const o = { key, n: t.ns, k, x: ORIGIN[0] + (i + .5) * TILE, y: ORIGIN[1] + (j + .5) * TILE, at: this.time, ref: t.ref,
      shop: this.vao(this.P.shop, [["q", this.quad, 2, gl.FLOAT], ...shop]), pool: this.vao(this.P.pool, shop.map((s) => [...s.slice(0, 7), 0])),
      road: this.vao(this.P.road, [["a", this.buffer(t.rv), 4, S]], this.buffer(t.ri, gl.ELEMENT_ARRAY_BUFFER)), nr: t.ri.length,
      wall: this.vao(this.P.wall, [["a", this.buffer(t.bv), 4, S]], this.buffer(t.bi, gl.ELEMENT_ARRAY_BUFFER)), nb: t.bi.length, solid: t.solid };
    this.tiles.set(key, o); o.poolDirty = true; if (this.paints) o.stale = true;
  }
  dropTile(k, t) { const gl = this.gl; this.tiles.delete(k); for (const n of ["shop", "pool", "road", "wall"]) gl.deleteVertexArray(t[n]); gl.deleteBuffer(t.k); if (t.tex) { gl.deleteTexture(t.tex.t); gl.deleteFramebuffer(t.tex.f); } }

  /** 구 하나의 가게 밝기를 바꾼다. k는 d/points와 같은 순서, 다른 구의 가게는 other. 밝기 = (k/255)²×16, 64가 보통 */
  paint(no, k, other = 64) { this.paints = { no, k, other }; for (const t of this.tiles.values()) if (t) t.stale = true; this.dirty = true; }
  unpaint() { if (!this.paints) return; this.paints.k = null; this.paints.other = 64; for (const t of this.tiles.values()) if (t) this.paintTile(t); this.paints = null; }
  paintTile(t) {
    t.stale = false; const { no, k, other } = this.paints, a = t.kk ||= new Uint8Array(t.n), gl = this.gl; for (let i = 0; i < t.n; i++) { const r = t.ref[i]; a[i] = k && r >>> 24 === no ? k[r & 0xFFFFFF] : other; }
    gl.bindBuffer(gl.ARRAY_BUFFER, t.k); gl.bufferSubData(gl.ARRAY_BUFFER, 0, a); t.poolDirty = true;
  }

  // ---------- 그리기 ----------
  target(w, h, { depth = false, linear = true, internal } = {}) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, internal || gl.RGBA16F, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, linear ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_MAG_FILTER, linear ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    let d = null; if (depth) { d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d); }
    return { t, f, d, w, h };
  }
  free(x) { const gl = this.gl; gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); if (x.d) gl.deleteRenderbuffer(x.d); }
  resize(w, h) {
    w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h)); if (this.W === w && this.H === h) return;
    this.canvas.width = this.W = w; this.canvas.height = this.H = h;
    if (this.scene) { this.free(this.scene); this.chain.forEach((c) => this.free(c)); }
    this.scene = this.target(w, h, { depth: true }); this.chain = [];
    for (let i = 0, a = w, b = h; i < 6 && Math.min(a, b) > 8; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.chain.push(this.target(a, b)); }
    this.dirty = true;
  }
  view() {
    const c = this.cam, d = c.dist, asp = this.W / this.H, f = 1 / Math.tan(FOV / 2), n = Math.max(.0008, d * .02), F = d < 20 ? d * 30 + 25 : d * 6 + 900;
    const sp = Math.sin(c.pitch), cp = Math.cos(c.pitch), sb = Math.sin(c.bearing), cb = Math.cos(c.bearing);
    // 보는 곳이 원점. 카메라는 d만큼 떨어져 pitch만큼 누웠다
    const right = [cb, -sb, 0], fw = [sb * sp, cb * sp, -cp], up = [sb * cp, cb * cp, sp], eye = fw.map((v) => -v * d), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const V = new Float32Array([right[0], up[0], -fw[0], 0, right[1], up[1], -fw[1], 0, right[2], up[2], -fw[2], 0, -dot(right, eye), -dot(up, eye), dot(fw, eye), 1]);
    const sh = c.shift || [0, 0];
    const P = new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, -sh[0], -sh[1], (F + n) / (n - F), -1, 0, 0, 2 * F * n / (n - F), 0]);
    this.M = mul(P, V); this.px = f * this.H / 2; this.eye = eye;
    this.basis = { right, up, fw, k: [asp / f, 1 / f] };
    return this.M;
  }
  /** 땅 위의 한 점이 화면 어디인지. [x, y, 앞에 있는지] (css 화소) */
  project(x, y, z = 0) {
    const M = this.M, a = x - this.cam.x, b = y - this.cam.y, c = z - (a * a + b * b) / (2 * EARTH), w = M[3] * a + M[7] * b + M[11] * c + M[15], r = this.canvas.clientWidth / 2, h = this.canvas.clientHeight / 2;
    return [(1 + (M[0] * a + M[4] * b + M[8] * c + M[12]) / w) * r, (1 - (M[1] * a + M[5] * b + M[9] * c + M[13]) / w) * h, w > 0];
  }
  use(name, x, y) { const gl = this.gl, p = this.P[name]; gl.useProgram(p.p); if (p.u.uM) gl.uniformMatrix4fv(p.u.uM, false, this.M); if (p.u.uO) gl.uniform3f(p.u.uO, x - this.cam.x, y - this.cam.y, 0); if (p.u.uPx) gl.uniform1f(p.u.uPx, this.px); if (p.u.uPure) gl.uniform1f(p.u.uPure, this.look.pure + .5 * Math.min(1, Math.max(0, (Math.log10(this.cam.dist) - .3) / 1.2))); if (p.u.uLight) gl.uniform1f(p.u.uLight, this.exposure()); return p.u; }
  at(u, t) { this.gl.uniform3f(u.uO, t.x - this.cam.x, t.y - this.cam.y, 0); }
  makePool(t) {
    const gl = this.gl, res = this.quality > .6 ? 1024 : 512; t.tex ||= this.target(res, res);
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.tex.f); gl.viewport(0, 0, res, res); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    const u = this.use("pool", 0, 0); gl.uniform1f(u.uRes, res); gl.bindVertexArray(t.pool); gl.drawArrays(gl.POINTS, 0, t.n); t.poolDirty = false;
  }
  /** 한 다이얼, 두 업종: 같은 구를 두 번 그려 화면을 나눈다. twin: [{ city, shift, rect: [x, y, w, h](0..1, 아래에서 위로) }] */
  render(dt = 0) {
    if (!this.twin) return this.draw(dt); const cam = this.cam, city = this.city, t = this.time;
    this.twin.forEach((q, i) => { this.cam = { ...cam, shift: q.shift }; this.city = q.city; this.clip = [Math.round(q.rect[0] * this.W), Math.round(q.rect[1] * this.H), Math.round(q.rect[2] * this.W), Math.round(q.rect[3] * this.H)]; if (i) this.time = t; this.draw(dt); });
    this.cam = cam; this.city = city; this.clip = null; this.view();
  }
  draw(dt = 0) {
    const gl = this.gl, c = this.cam, L = this.look; if (!this.meta || !this.chain?.length || gl.isContextLost()) return;
    this.time += dt; if (this.city) this.city.fade += (this.city.want - this.city.fade) * Math.min(1, dt * 3); if (this.eyes) this.eyes.step(dt, this.still); const other = this.eyes ? 1 - this.eyes.go : 1; if (other > 0) this.want(); this.view();
    const near = [...this.tiles.values()].filter(Boolean), ease = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
    const street = other * (this.city && this.city.fade > .5 ? 1 - ease(2.4, 4.2, c.dist) : 1 - ease(7, 12, c.dist)), mid = 1 - ease(60, 120, c.dist), solid = 1 - ease(2.2, 5, c.dist);
    if (street > 0) for (const t of near) { if (t.stale && this.paints) this.paintTile(t); if (t.poolDirty) this.makePool(t); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.scene.f); gl.viewport(0, 0, this.W, this.H); if (this.clip) { gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST); gl.scissor(...this.clip); } gl.depthMask(true); gl.clearColor(...L.sea, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    let u = this.use("sky", 0, 0); const B = this.basis; gl.uniform3f(u.uSky, ...L.sky); gl.uniform3f(u.uSea, ...L.sea.map((v) => v * (.3 + .7 * ease(8, 300, c.dist)) * (this.eyes ? Math.max(other, this.eyes.wide) : 1))); gl.uniform1f(u.uHaze, L.haze); gl.uniform3f(u.uE, ...this.eye); gl.uniform3f(u.uR, ...B.right); gl.uniform3f(u.uU, ...B.up); gl.uniform3f(u.uF, ...B.fw); gl.uniform2f(u.uK, ...B.k);
    this.bindQuad("sky"); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    u = this.use("land", 0, 0); gl.uniform3f(u.uE, ...this.eye); gl.uniform3f(u.uSky, ...L.sky); gl.uniform1f(u.uHaze, L.haze); const plain = this.eyes ? Math.max(other, this.eyes.wide) : 1, dim = (.12 + .88 * ease(8, 300, c.dist)) * plain; gl.uniform1f(u.uHaze, L.haze * plain); gl.uniform4f(u.uC, ...L.land.map((v) => v * dim), dim); gl.bindVertexArray(this.C.fill); gl.drawElements(gl.TRIANGLES, this.C.ni, gl.UNSIGNED_INT, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    const ln = L.coast * (.35 + .65 * ease(8, 60, c.dist)) * (this.eyes ? Math.max(other, this.eyes.wide) : 1); gl.uniform4f(u.uC, ln * .55, ln * .72, ln, 0); gl.bindVertexArray(this.C.line); gl.drawArrays(gl.LINES, 0, this.C.nl);
    // 거리: 땅에 고인 빛, 길, 건물
    const fade = (t) => Math.min(1, (this.time - t.at) / .7);
    if (street > 0) {
      gl.activeTexture(gl.TEXTURE0);
      u = this.use("ground", 0, 0); gl.uniform1f(u.uFade, street * solid); gl.uniform1f(u.uBase, L.moon * .16); for (const t of near) { this.at(u, t); this.bindQuad("ground"); gl.bindTexture(gl.TEXTURE_2D, t.tex.t); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      gl.blendEquation(gl.MAX); u = this.use("road", 0, 0); gl.uniform1f(u.uBase, L.moon * .5); for (const t of near) { gl.uniform1f(u.uFade, street * fade(t)); this.at(u, t); gl.bindTexture(gl.TEXTURE_2D, t.tex.t); gl.bindVertexArray(t.road); gl.drawElements(gl.TRIANGLES, t.nr, gl.UNSIGNED_INT, 0); }
      gl.blendEquation(gl.FUNC_ADD);
      // 젖은 길에 비친 간판. 뒤에 그리는 건물이 길이 아닌 곳을 덮는다
      if (solid > 0 && L.wet) { u = this.use("shop", 0, 0); gl.uniform2f(u.uView, this.W, this.H); gl.uniform1f(u.uFade, solid); gl.uniform1f(u.uWet, L.wet); gl.uniform1f(u.uBlade, 0); for (const t of near) { this.at(u, t); gl.bindVertexArray(t.shop); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, t.n); } }
      if (solid > 0) {
        gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); u = this.use("wall", 0, 0); gl.uniform1f(u.uBase, L.moon);
        for (const t of near) { gl.uniform1f(u.uFade, solid * fade(t)); this.at(u, t); gl.bindTexture(gl.TEXTURE_2D, t.tex.t); gl.bindVertexArray(t.wall); gl.drawElements(gl.TRIANGLES, t.solid, gl.UNSIGNED_INT, 0); }
        // 가게가 없는 건물은 비치게
        gl.depthMask(false); for (const t of near) { gl.uniform1f(u.uFade, solid * fade(t) * L.ghost); this.at(u, t); gl.bindTexture(gl.TEXTURE_2D, t.tex.t); gl.bindVertexArray(t.wall); gl.drawElements(gl.TRIANGLES, t.nb - t.solid, gl.UNSIGNED_INT, t.solid * 4); }
        gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE);
      }
    }
    // 멀면 칸, 가까우면 건물 자리, 더 가까우면 간판. 다음 단계가 다 온 만큼만 넘어간다
    u = this.use("cell", 0, 0); gl.uniform1f(u.uMax, 4.2 * this.H / 900);
    const come = (map) => { const v = [...map.values()].filter(Boolean); return [v, v.length ? Math.min(1, ...v.map((m) => (this.time - m.at) / .6)) : 0]; };
    const [mids, gm] = come(this.mids), [spots, gs] = come(this.spots), st = street * come(this.tiles)[1], sp = (1 - ease(18, 30, c.dist)) * gs, m = mid * gm;
    const hush = (this.city ? 1 - this.city.fade * (1 - ease(this.city.reach * 1.8, this.city.reach * 4, c.dist)) * .988 : 1) * (this.lanes ? 1 - .8 * this.lanes.go : 1) * other, hushNear = this.city ? 1 - this.city.fade * .965 * ease(.8, 2.4, c.dist) : 1;
    const draw = (list, cell, f) => { if (f <= 0) return; gl.uniform1f(u.uCell, cell); gl.uniform1f(u.uFade, f * hush); for (const k of list) { gl.bindVertexArray(k.vao); gl.drawArrays(gl.POINTS, 0, k.n); } };
    const s1 = 1 - st, s2 = s1 * (1 - sp), s3 = s2 * (1 - m);
    if (this.land) draw([this.land], .4, s3); draw(mids, .1, s2 * m); draw(spots, .03, s1 * sp);
    if (st > 0) { u = this.use("shop", 0, 0); gl.uniform1f(u.uWet, 0); gl.uniform2f(u.uView, this.W, this.H); gl.uniform1f(u.uFade, st * hushNear);
      for (const blade of c.dist < 1.2 ? [0, 1] : [0]) { gl.uniform1f(u.uBlade, blade); for (const t of near) { if (blade && this.far(t.key) > 4.5) continue; this.at(u, t); gl.bindVertexArray(t.shop); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, t.n); } } }
    const lay = (this.lanes ? 1 - Math.min(1, this.lanes.go * 1.6) : 1) * other;
    if (this.city) this.city.draw(c, (1 - ease(this.city.reach * 1.8, this.city.reach * 4, c.dist)) * lay);
    // 첫 막의 동네 화면: 어디인지 알아볼 만큼만 길을 희미하게 깐다. 가게의 빛은 싣지 않는다
    const lane = this.eyes ? this.eyes.near * this.eyes.go * (1 - ease(9, 13, c.dist)) : 0;
    if (lane > .01) { this.want(Math.min(3, c.dist * .5 + .4)); gl.blendEquation(gl.MAX); u = this.use("road", 0, 0); gl.uniform1f(u.uLight, 0); gl.uniform1f(u.uBase, .32); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null); for (const t of near) { gl.uniform1f(u.uFade, lane * fade(t)); this.at(u, t); gl.bindVertexArray(t.road); gl.drawElements(gl.TRIANGLES, t.nr, gl.UNSIGNED_INT, 0); } gl.blendEquation(gl.FUNC_ADD); }
    if (this.eyes) this.eyes.draw(c);
    if (this.nation) { gl.disable(gl.DEPTH_TEST); this.nation.draw(c, dt); }
    if (this.lanes) { gl.disable(gl.DEPTH_TEST); this.lanes.draw(c, dt); }
    gl.disable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.SCISSOR_TEST); this.post(); this.dirty = false;
  }
  get loading() { return [this.tiles, this.mids, this.spots].some((m) => [...m.values()].some((v) => v === null || (v && this.time - v.at < .8))); }
  bindQuad(name) { const gl = this.gl; this.qv ||= {}; this.qv[name] ||= this.vao(this.P[name], [["q", this.quad, 2, gl.FLOAT]]); gl.bindVertexArray(this.qv[name]); }
  post() {
    const gl = this.gl, L = this.look; gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE0);
    let src = this.scene, u = this.P.down.u; gl.useProgram(this.P.down.p); this.bindQuad("down");
    this.chain.forEach((c, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, c.f); gl.viewport(0, 0, c.w, c.h); gl.bindTexture(gl.TEXTURE_2D, src.t); gl.uniform2f(u.d, 1 / src.w, 1 / src.h); gl.uniform1f(u.uCut, i ? 0 : L.cut); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); src = c; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); u = this.P.up.u; gl.useProgram(this.P.up.p); this.bindQuad("up");
    for (let i = this.chain.length - 1; i > 0; i--) { const a = this.chain[i], b = this.chain[i - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); gl.bindTexture(gl.TEXTURE_2D, a.t); gl.uniform2f(u.d, 1 / a.w, 1 / a.h); gl.uniform1f(u.g, .62); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.W, this.H); if (this.clip) { gl.enable(gl.SCISSOR_TEST); gl.scissor(...this.clip); } u = this.P.film.u; gl.useProgram(this.P.film.p); this.bindQuad("film");
    gl.bindTexture(gl.TEXTURE_2D, this.scene.t); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.chain[0].t); gl.uniform1i(u.t, 0); gl.uniform1i(u.b, 1); gl.activeTexture(gl.TEXTURE0);
    const twinBloom = this.twin ? (this.canvas.clientWidth < 700 ? .24 : .56) : 1;
    gl.uniform1f(u.uExp, 1); gl.uniform1f(u.uToe, L.toe); gl.uniform1f(u.uSat, L.sat); gl.uniform1f(u.uRange, L.range); gl.uniform1f(u.uBloom, L.bloom * twinBloom * (this.eyes ? 1 - .62 * this.eyes.go : 1) * (.5 + .5 * Math.min(1, Math.max(0, (Math.log10(this.cam.dist) + .3) / 2.3)))); gl.uniform1f(u.uTime, this.time);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.SCISSOR_TEST);
  }
  /** 노출: 나라 전체를 볼 때는 시골 마을도 보이게, 골목에서는 간판이 타지 않게 */
  exposure() {
    const k = Math.log10(Math.max(.05, this.cam.dist)), E = [[-1.3, -2.55], [-.3, -2.7], [.5, -2.95], [1.1, -2.85], [2, -2.3], [3, -1.55]]; // [log10 거리, log10 노출]
    let i = 1; while (i < E.length - 1 && k > E[i][0]) i++; const [a, b] = [E[i - 1], E[i]], t = Math.min(1, Math.max(0, (k - a[0]) / (b[0] - a[0]))), u = t * t * (3 - 2 * t);
    return this.look.exposure * 10 ** (a[1] + (b[1] - a[1]) * u);
  }
  dispose() { this.worker?.terminate(); this.gl.getExtension("WEBGL_lose_context")?.loseContext(); }
}
