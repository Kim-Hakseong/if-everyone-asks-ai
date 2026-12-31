// 업종마다 장면: 도시의 불빛이 길을 떠나 업종별로 줄을 섭니다. 줄의 길이는 불리지 않은 가게가 잃는 손님 비율입니다.
const SH = [`#version 300 es
precision highp float; uniform mat4 uM; uniform vec3 uO; uniform vec4 uBox; uniform float uGo, uH, uRows; uniform highp sampler2D uLoss; in vec2 a; in vec4 r; in float d; out vec3 c;
void main() { vec4 p = uM * vec4(vec3(a, .004) + uO, 1.); p /= max(p.w, 1e-3); float t = clamp(uGo * 1.7 - r.w * .7, 0., 1.); t = t * t * (3. - 2. * t);
  float loss = texelFetch(uLoss, ivec2(int(r.x), 0), 0).r, bar = max(.025, loss);
  float h = (uBox.w - uBox.y) / uRows, y = uBox.w - h * (r.x + .5) + (r.z - .5) * h * .46; vec2 q = vec2(uBox.x + (uBox.z - uBox.x) * r.y * bar, y), m = mix(p.xy, q, t); m.y += sin(t * 3.14159) * .10 * (r.w - .3);
  gl_Position = vec4(m, 0., 1.); gl_PointSize = mix(3.2, clamp(2.6 + d * 2.2, 2.6, 6.2), t) * uH;
  vec3 gold = vec3(1., .64, .18), cool = vec3(.44, .78, 1.);
  vec3 col = mix(gold, cool, smoothstep(.08, .55, loss) * t);
  float gain = mix(14., clamp(.85 + d * 5.2, .85, 16.), t);
  c = col * gain; }`,
`#version 300 es
precision highp float; uniform float uFade; in vec3 c; out vec4 o; void main() { vec2 q = gl_PointCoord * 2. - 1.; float d = dot(q, q); if (d > 1.) discard; o = vec4(c * exp(-d * 2.4) * uFade, 0.); }`];
export class Lanes {
  /** rows: city-worker의 all 결과 가운데 보여 줄 줄, 위에서 아래로 */
  constructor(night, city, rows, { listOnly = false } = {}) {
    const gl = night.gl; Object.assign(this, { night, city, rows, go: 0, want: 1, listOnly, width: rows.map((r) => Math.max(.025, r.loss.at(-1))) }); this.P = night.lanesProgram ||= night.program(...SH, "lanes");
    const D = [];
    rows.forEach((r, i) => {
      const n = r.shop.length, sub = Math.max(1, Math.min(4, Math.round(n / 600))), dens = Math.min(2.2, 160 / Math.max(25, n));
      r.shop.forEach((s, j) => { const w = Math.abs(Math.sin(j * 12.9898 + i * 4.1) * 43758.5) % 1; D.push(city.xy[s * 2], city.xy[s * 2 + 1], i, (j + .5) / n, (j % sub + .5) / sub, w, dens); });
    });
    this.n = D.length / 7; const b = this.b = night.buffer(new Float32Array(D)), T = gl.FLOAT; this.vao = night.vao(this.P, [["a", b, 2, T, false, 28, 0], ["r", b, 4, T, false, 28, 8], ["d", b, 1, T, false, 28, 24]]);
    this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R32F, rows.length, 1); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); this.setDial(1);
  }
  loss(r, p) { const n = r.loss.length - 1, i = Math.min(n - 1, Math.floor(p * n)), f = p * n - i; return Math.max(0, r.loss[i] * (1 - f) + r.loss[i + 1] * f); }
  setDial(p) { const gl = this.night.gl, L = Float32Array.from(this.rows, (r) => this.loss(r, p)); this.width = Array.from(L, (v) => Math.max(.025, v)); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.rows.length, 1, gl.RED, gl.FLOAT, L); this.night.dirty = true; }
  /** 화면에서 줄이 놓일 네모(css 화소) */
  place(x, y, w, h) { const W = this.night.canvas.clientWidth, H = this.night.canvas.clientHeight; this.box = [x / W * 2 - 1, 1 - (y + h) / H * 2, (x + w) / W * 2 - 1, 1 - y / H * 2]; }
  draw(cam, dt) {
    this.go += Math.sign(this.want - this.go) * Math.min(Math.abs(this.want - this.go), dt / 2.2); if (this.go <= 0 || this.listOnly || !this.box) return;
    const gl = this.night.gl, N = this.night, u = this.P.u;
    gl.useProgram(this.P.p); gl.uniformMatrix4fv(u.uM, false, N.M); gl.uniform3f(u.uO, this.city.x - cam.x, this.city.y - cam.y, 0); gl.uniform4f(u.uBox, ...this.box); gl.uniform1f(u.uGo, this.go); gl.uniform1f(u.uH, N.H / N.canvas.clientHeight); gl.uniform1f(u.uRows, this.rows.length); gl.uniform1f(u.uFade, (1 - .52 * this.go) * Math.min(1, this.go * 5));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.uniform1i(u.uLoss, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(this.vao); gl.drawArrays(gl.POINTS, 0, this.n);
  }
  get moving() { return this.go !== this.want; }
  dispose() { const gl = this.night.gl; gl.deleteBuffer(this.b); gl.deleteVertexArray(this.vao); gl.deleteTexture(this.tex); }
}
