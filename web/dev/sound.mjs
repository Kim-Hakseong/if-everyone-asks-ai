// 시연 영상의 소리: 음악과 효과음을 이 파일이 처음부터 셈해 만든다(녹음도, 남의 소리도 쓰지 않는다).
// 화면의 기록(<out>.json)을 읽어, 가게가 만석이 되는 순간에 종이 울리고 안과가 손님을 잃는 만큼 음이 사라진다.
// 실행: node dev/sound.mjs video/demo.mp4
import fs from "node:fs";
import { spawnSync } from "node:child_process";
const out = process.argv[2] || "video/demo.mp4", L = JSON.parse(fs.readFileSync(`${out}.json`)), SR = 48000, BAR = L.bar, BEAT = BAR / 4;
const len = Math.ceil(L.length * SR), dry = [new Float32Array(len), new Float32Array(len)], wet = [new Float32Array(len), new Float32Array(len)], bed = [new Float32Array(len), new Float32Array(len)];
let seed = 20261229; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const hz = (m) => 440 * 2 ** ((m - 69) / 12), T = 2 * Math.PI, sc = Object.fromEntries(L.scenes.map((x, k) => [x.i, { a: x.t, b: L.scenes[k + 1]?.t ?? L.length }]));
/** 소리 하나를 놓는다: f(t)는 -1~1, pan -1~1, send 는 울림으로 보내는 몫 */
const put = (t0, dur, f, { gain = 1, pan = 0, send = .3, to = dry } = {}) => {
  const s0 = Math.round(t0 * SR), n = Math.round(dur * SR), l = Math.cos((pan + 1) * Math.PI / 4) * gain, r = Math.sin((pan + 1) * Math.PI / 4) * gain;
  for (let i = Math.max(0, -s0); i < n && s0 + i < len; i++) { const v = f(i / SR, i); to[0][s0 + i] += v * l; to[1][s0 + i] += v * r; wet[0][s0 + i] += v * l * send; wet[1][s0 + i] += v * r * send; }
};
const edge = (t, d, a, r) => Math.min(1, t / a) * Math.min(1, Math.max(0, (d - t) / r));
const piano = (t, m, vel = .5, pan = 0) => { const f = hz(m), d = 3.4 - (m - 48) * .03; put(t, d, (x) => { let v = 0; for (let k = 1; k <= 7; k++) { const fk = f * k * Math.sqrt(1 + .0004 * k * k); if (fk > 9000) break; v += Math.sin(T * fk * x) * Math.exp(-x * (1.1 + .75 * k) * (1 + (m - 60) * .012)) / k ** (1.9 - vel * .5); } return v * Math.min(1, x / .004) * edge(x, d, .002, .3); }, { gain: vel * .5, pan, send: .45 }); };
const bell = (t, m, g = .1, pan = 0) => { const f = hz(m); put(t, 2.6, (x) => (Math.sin(T * f * x) * Math.exp(-x * 2.2) + .5 * Math.sin(T * f * 2.76 * x) * Math.exp(-x * 4.5) + .22 * Math.sin(T * f * 5.4 * x) * Math.exp(-x * 9)) * Math.min(1, x / .002) * edge(x, 2.6, .001, .2), { gain: g, pan, send: .7 }); };
const pluck = (t, m, g = .1, pan = 0, bright = 1) => { const f = hz(m); put(t, .9, (x) => Math.sin(T * f * x + 1.6 * bright * Math.exp(-x * 14) * Math.sin(T * f * 2 * x)) * Math.exp(-x * 6.5) * Math.min(1, x / .003), { gain: g, pan, send: .35 }); };
const pad = (t, d, m, g = .05, dark = 1) => { for (const [cents, pan] of [[-6, -.7], [5, .7], [0, 0]]) { const f = hz(m) * 2 ** (cents / 1200), ph = rnd() * T, lfo = rnd() * T; put(t, d + 1.4, (x) => { let v = 0; const w = 1.75 + dark * .55 + .25 * Math.sin(T * .11 * x + lfo); for (let k = 1; k <= 6; k++) v += Math.sin(T * f * k * x + ph * k) / k ** w; return v * edge(x, d + 1.4, .7, 1.5); }, { gain: g, pan, send: .35, to: bed }); } };
const bass = (t, d, m, g = .2) => { const f = hz(m); put(t, d, (x) => Math.tanh(1.5 * (Math.sin(T * f * x) + .28 * Math.sin(T * f * 2 * x))) * edge(x, d, .012, .12), { gain: g, send: .04, to: bed }); };
const kicks = [], kick = (t, g = .5) => { kicks.push(t); put(t, .4, (x) => Math.sin(T * (46 * x + 5.2 * (1 - Math.exp(-x * 26)))) * Math.exp(-x * 9) * Math.min(1, x / .002), { gain: g, send: .05 }); };
const noise = (t, d, f0, f1, g0, { q = .5, env = (x) => Math.sin(Math.PI * x), pan0 = 0, pan1 = 0, send = .4 } = {}) => { const g = g0 * (d > .3 ? .62 : 1); let lo = 0, bd = 0; const s0 = Math.round(t * SR), n = Math.round(d * SR); for (let i = 0; i < n && s0 + i < len; i++) { const x = i / n, f = 2 * Math.sin(Math.PI * Math.min(.16, f0 * (f1 / f0) ** x / SR)), hi = rnd() * 2 - 1 - lo - q * bd; bd += f * hi; lo += f * bd; const v = bd * env(x) * g, p = pan0 + (pan1 - pan0) * x, l = v * Math.cos((p + 1) * Math.PI / 4), r = v * Math.sin((p + 1) * Math.PI / 4), j = s0 + i; if (j < 0) continue; dry[0][j] += l; dry[1][j] += r; wet[0][j] += l * send; wet[1][j] += r * send; } };
const hat = (t, g = .05, pan = .2) => noise(t, .05, 7600, 7000, g, { q: 1.1, env: (x) => Math.exp(-x * 6), pan0: pan, pan1: pan, send: .12 });
const boom = (t, g0 = .55, g = g0 * .55) => put(t, 2.6, (x) => Math.sin(T * (34 * x + 6 * (1 - Math.exp(-x * 9)))) * Math.exp(-x * 1.7) * Math.min(1, x / .004), { gain: g, send: .3 });
const cues = (type, a = -1, b = 1e9) => L.cues.filter((c) => c.type === type && c.t >= a - .001 && c.t < b);
const dialAt = (t) => L.dial[Math.min(L.dial.length - 1, Math.max(0, Math.round(t * L.fps)))] ?? 0;
const lossAt = (o, p) => { const s = p ** 2.6; let i = o.at.findIndex((x) => x >= s); if (i < 0) return o.loss.at(-1); if (i === 0) return o.loss[0] * s / o.at[0]; const k = (s - o.at[i - 1]) / (o.at[i] - o.at[i - 1]); return o.loss[i - 1] + k * (o.loss[i] - o.loss[i - 1]); };

// 화음(라단조에서 시작해 바장조로 풀린다): [밑음, 화음 소리들]
const C = { Dm: [38, [57, 60, 64, 65]], Bb: [34, [58, 62, 65, 69]], F: [41, [57, 60, 65, 67]], C: [36, [55, 60, 62, 64]], Gm: [43, [58, 62, 65, 70]], A: [33, [57, 61, 64, 67]], Bbm: [34, [58, 61, 65, 68]] };
const plan = []; // {t, d, c, scene}
const lay = (i, list) => { if (!sc[i]) return; let t = sc[i].a; while (t < sc[i].b - .01) for (const [c, bars] of list) { if (t >= sc[i].b - .01) break; const d = Math.min(bars * BAR, sc[i].b - t); plan.push({ t, d, c: C[c], scene: i }); t += d; } };
lay(1, [["Dm", 1], ["Bb", 1]]); lay(2, [["F", 1], ["C", 1]]); lay(3, [["Dm", 1], ["Bb", 1], ["C", 1]]); lay(4, [["F", 1], ["C", .5], ["Bb", 1]]); lay(5, [["Dm", 1.75], ["Bbm", 1.25], ["A", .5]]);
lay(6, [["Gm", 1], ["Dm", 1], ["A", 1]]); lay(7, [["Bb", 1], ["F", 1], ["C", 1], ["C", 1]]); lay(8, [["F", 1], ["C", 1], ["Dm", 1], ["Bb", 1]]); lay(9, [["Gm", 1], ["Bbm", 1], ["C", .5]]); lay(10, [["Dm", 1], ["C", 1], ["C", .5]]); lay(11, [["Bb", .5], ["F", 2]]);
// 첫 막(AI의 눈): 21 켜진 서울, 22 불 끄기, 23 전국, 24 우리 동네, 25 내 가게, 26 볼 곳
lay(21, [["Dm", 1], ["Bb", 1]]); lay(22, [["Dm", 1], ["Bbm", 1], ["A", 1]]); lay(23, [["Gm", 1], ["Dm", 1]]); lay(24, [["Bb", 1], ["C", 1]]); lay(25, [["F", 1], ["C", 1], ["Dm", 1], ["Bb", 1]]); lay(26, [["F", 1], ["C", 1]]);
const level = { 21: .65, 22: .6, 23: .7, 24: .75, 25: .8, 26: .85, 1: .5, 2: .7, 3: .8, 4: 1, 5: .6, 6: .85, 7: .8, 8: .95, 9: .85, 10: 1.05, 11: .85 };
for (const x of plan) {
  const g = level[x.scene], cold = x.scene === 5 || x.scene === 22;
  for (const m of x.c[1]) pad(x.t, x.d, m, .034 * g, cold ? 1.6 : 1);
  pad(x.t, x.d, x.c[0] + 12, .02 * g, 1.6);
  const last = x.scene === 11, soft = x.scene === 1 || x.scene === 21;
  if (soft || last || cold) bass(x.t, x.d, x.c[0] + 12, .05);
  else for (let b = 0; b < x.d / BEAT - .01; b++) { bass(x.t + b * BEAT, BEAT * .9, x.c[0] + (x.c[0] < 36 ? 12 : 0), .075); if (b % 2) bass(x.t + (b + .5) * BEAT, BEAT * .4, x.c[0] + 24, .03); }
}
// 뛰는 음: 16분음표. 안과 장면에서는 잃은 만큼 음이 빠진다
for (const x of plan) {
  if ([1, 11, 21, 22].includes(x.scene)) continue;
  const quiet = x.scene >= 23;
  const notes = [...x.c[1], x.c[1][0] + 12, x.c[1][2] + 12], order = [0, 2, 4, 1, 3, 5, 2, 4], n = Math.round(x.d / (BEAT / 2));
  for (let i = 0; i < n; i++) {
    const t = x.t + i * BEAT / 2, p = dialAt(t); let g = .1 * level[x.scene];
    if (x.scene === 2) g *= .4 + .6 * (t - sc[2].a) / (sc[2].b - sc[2].a);
    if (([6, 7, 9].includes(x.scene) || quiet) && i % 2) continue;
    if (x.scene === 7) g *= .75;
    const drop = [6, 9].includes(x.scene) ? 12 : 0;
    if (x.scene === 9 && t > sc[9].a + BAR && rnd() < .5) continue;
    if (x.scene === 5 && rnd() < lossAt(L.eye, p) * 1.05) continue;
    pluck(t, notes[order[(i + (x.scene === 8 ? 3 : x.scene === 10 ? 5 : 0)) % 8]] + 12 - drop, g * (i % 2 ? .75 : 1), Math.sin(i * 1.7) * .6, x.scene === 5 ? .4 : .6 + p * .7);
  }
}
// 북: 이야기가 움직일 때만
for (const x of plan) {
  if (![3, 4, 6, 7, 8, 9, 10].includes(x.scene)) continue;
  for (let b = 0; b < x.d / BEAT - .01; b++) { const t = x.t + b * BEAT; if (![3, 6, 7, 9].includes(x.scene) || b % 2 === 0) kick(t, .3 * level[x.scene]); if ([4, 8, 10].includes(x.scene)) { hat(t + BEAT / 2, .045, .25); if ([4, 9, 10].includes(x.scene)) { hat(t + BEAT / 4, .02, -.3); hat(t + BEAT * .75, .02, -.3); } } }
}
// 피아노 가락: [박, 음]
const tune = { 21: [[0, 69], [2, 72], [4, 76], [6, 81]], 22: [[4, 64], [6, 61], [8, 57]], 23: [[0, 70], [3, 69], [4, 65]], 24: [[0, 74], [2, 77], [4, 72], [6, 69]], 25: [[0, 72], [4, 76], [8, 77], [10, 74], [12, 74], [13, 77]], 26: [[0, 81], [2, 76], [4, 79]], 1: [[0, 69], [1.5, 72], [2, 76], [4, 74], [5.5, 72], [6, 69]], 2: [[0, 72], [2, 69], [4, 67], [6, 64]], 4: [[0, 81], [1, 79], [1.5, 77], [2.5, 76], [4, 79], [5, 76], [6, 74], [7, 77], [8, 74], [9, 72]], 5: [[0, 69], [2, 65], [4, 64], [7, 61], [9, 58], [12, 57]], 6: [[0, 70], [3, 69], [4, 65], [7, 64], [8, 61], [10, 64]], 7: [[0, 74], [2, 77], [4, 72], [6, 69], [8, 76], [9, 79], [10, 84], [12, 79], [14, 76]], 8: [[0, 81], [1.5, 79], [2, 76], [4, 79], [5.5, 76], [6, 74], [8, 77], [9.5, 76], [10, 74], [12, 74], [13, 77]], 9: [[0, 74], [1, 77], [2, 82], [4, 80], [6, 77], [8, 76], [9, 79]], 10: [[0, 81], [1, 79], [2, 77], [3, 76], [4, 79], [5.5, 76], [6, 79], [7, 84]], 11: [[0, 82], [1, 81], [2, 84], [4, 81], [6, 77]] };
for (const [i, list] of Object.entries(tune)) if (sc[i]) for (const [b, m] of list) { const t = sc[i].a + b * BEAT; if (t < sc[i].b - .05) { piano(t, m, .5 * (+i === 1 || +i === 5 ? .85 : 1), (m - 72) / 40); if (b % 4 === 0) piano(t, m - 12, .3, -.2); } }

// 화면에서 일어난 일
if (sc[0]) { const { a, b } = sc[0]; for (const [m, g] of [[38, .035], [50, .02], [57, .008]]) put(a, b - a + 1.5, (x) => (Math.sin(T * hz(m) * x) + .3 * Math.sin(T * hz(m) * 2.003 * x)) * edge(x, b - a + 1.5, 2.5, 1.6), { gain: g, send: .3 }); }
// 불을 끄는 2.6초: 켜진 빛만큼 빽빽하던 소리가 꺼지는 빛과 같은 비율로 성겨지고, 남은 몇 개가 종이 된다
for (const c of cues("off")) { const k = [69, 72, 76, 77, 81, 84]; boom(c.t, .5); for (let i = 0; i < 260; i++) { const x = Math.min(2.6, -Math.log(1 - rnd() * .988) / 5.4 * 2.6); pluck(c.t + x, k[Math.floor(rnd() * 6)] + 12, .014, rnd() * 1.8 - .9, .4); } for (let i = 0; i < 5; i++) bell(c.t + 2.8 + i * .22, k[i] + 12, .04, rnd() * 1.4 - .7); }
for (const c of cues("key")) { noise(c.t, .03, 1700 + rnd() * 500, 1200, .2, { q: .7, env: (x) => Math.min(1, x * 12) * Math.exp(-x * 7), pan0: rnd() * .3 - .15, send: .12 }); put(c.t, .05, (x) => Math.sin(T * 190 * x) * Math.exp(-x * 90), { gain: .16, send: .05 }); }
for (const c of cues("few")) { const k = [69, 76, 81, 84]; for (let i = 0; i < 9; i++) bell(c.t + i * .075, k[i % 4] + (i > 4 ? 12 : 0), .06, rnd() * 1.4 - .7); boom(c.t, .22); }
// 가게 9,513곳: 아주 많은 작은 빛이 한꺼번에
for (const c of cues("many")) { const k = [57, 60, 64, 65, 69, 72, 76, 77, 81]; for (let i = 0; i < 420; i++) { const x = rnd() ** .8 * 2.1; pluck(c.t + x, k[Math.floor(rnd() * 9)] + 12, .012 * Math.min(1, .3 + x), rnd() * 1.8 - .9, .3); } noise(c.t + BAR * .45, BAR * .55, 300, 5200, .11, { env: (x) => x * x * (x > .97 ? (1 - x) / .03 : 1) }); }
for (const c of cues("title")) { boom(c.t, .6); bell(c.t, 69, .07); }
for (const c of cues("fly")) noise(c.t, 2 * BAR, 240, 2400, .1, { env: (x) => Math.sin(Math.PI * x) ** 1.6, pan0: -.6, pan1: .6 });
for (const c of cues("swoop")) { boom(c.t, .4); noise(c.t, 1.25 * BAR, 1900, 260, .15, { env: (x) => Math.sin(Math.PI * x) ** 1.3, pan0: .6, pan1: -.5 }); }
if (sc[3] && L.fullAt) { // 만석: 다이얼이 그 가게의 자리 끝을 지날 때마다 종 하나
  const done = new Set(), k = [57, 60, 62, 64, 65, 69, 72, 74]; let last = -1;
  for (let f = Math.round(sc[3].a * L.fps); f < sc[3].b * L.fps; f++) L.fullAt.forEach((x, i) => { if (!done.has(i) && Number.isFinite(x) && L.dial[f] >= x) { done.add(i); const t = Math.max(f / L.fps, last + .055); last = t; if (t < sc[4]?.a - .1) bell(t, k[(i * 5) % 8] + 12, .045, rnd() * 1.5 - .75); } });
  console.log("만석 종", done.size);
}
for (const c of cues("turn")) boom(c.t, .4);
for (const c of cues("drain")) put(c.t, 1.6 * BAR, (x) => Math.sin(T * (150 * x - 14 * x * x)) * edge(x, 1.6 * BAR, .5, 1.6), { gain: .06, send: .8 }), boom(c.t, .5), piano(c.t, 50, .8), piano(c.t, 38, .7);
for (const c of cues("lanes")) { boom(c.t, .35); for (let i = 0; i < 20; i++) pluck(c.t + .25 * BAR + i * .11, [70, 67, 65, 62, 58][i % 5] + 12 - 12 * Math.floor(i / 5), .05, i / 10 - 1, .3); }
for (const c of cues("pin")) { put(c.t, .25, (x) => Math.sin(T * (880 * x + 6 * (1 - Math.exp(-x * 40)))) * Math.exp(-x * 22), { gain: .22, send: .5 }); noise(c.t + .2, 1.6, 1500, 300, .09, { pan0: .4, pan1: -.3 }); }
for (const c of cues("lamp")) for (const [i, m] of [72, 76, 79, 84].entries()) bell(c.t + i * .07, m, .09, i * .3 - .4);
for (const c of cues("sheet")) noise(c.t, .35, 900, 3800, .1);
for (const [i, c] of cues("check").entries()) { bell(c.t, 84 + i * 3, .1, .4); put(c.t, .05, (x) => Math.sin(T * 520 * x) * Math.exp(-x * 80), { gain: .2 }); }
for (const c of cues("city")) boom(c.t, .4);
for (const c of cues("phones")) for (const i of [0, 1, 2]) { bell(c.t + i * BEAT / 2, [72, 76, 81][i], .07, i * .7 - .7); noise(c.t + i * BEAT / 2, .3, 700, 2600, .07); }
for (const c of cues("end")) { boom(c.t, .55); noise(c.t - BAR * .7, BAR * .7, 400, 6000, .08, { env: (x) => x * x * (x > .96 ? (1 - x) / .04 : 1) }); }

// 북이 칠 때 바탕을 살짝 눌러 숨 쉬게 한다
{ const duck = new Float32Array(len).fill(1); for (const t of kicks) { const s0 = Math.round(t * SR); for (let i = 0; i < .3 * SR && s0 + i < len; i++) duck[s0 + i] = Math.min(duck[s0 + i], .55 + .45 * i / (.3 * SR)); } for (const k of [0, 1]) for (let i = 0; i < len; i++) dry[k][i] += bed[k][i] * duck[i]; }
// 울림(되먹임 빗살 여덟, 전역 통과 넷)
for (const k of [0, 1]) {
  const x = wet[k], sum = new Float32Array(len);
  for (const c of [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116]) { const n = Math.round((c + k * 23) * 1.35), B = new Float32Array(n); let j = 0, lp = 0; for (let i = 0; i < len; i++) { const y = B[j]; lp = y * .68 + lp * .32; B[j] = x[i] + lp * .86; sum[i] += y; if (++j === n) j = 0; } }
  for (const c of [225, 556, 441, 341]) { const n = c + k * 23, B = new Float32Array(n); let j = 0; for (let i = 0; i < len; i++) { const y = B[j], v = sum[i]; sum[i] = y - v; B[j] = v + y * .5; if (++j === n) j = 0; } }
  let hp = 0; for (let i = 0; i < len; i++) { hp += (sum[i] - hp) * .022; dry[k][i] += (sum[i] - hp) * .075; }
}
const buf = Buffer.alloc(len * 8), fade = 2.2 * SR; let peak = 0;
for (let i = 0; i < len; i++) for (const k of [0, 1]) { const v = Math.tanh(dry[k][i] * .9) * Math.min(1, (len - i) / fade); peak = Math.max(peak, Math.abs(v)); buf.writeFloatLE(v, (i * 2 + k) * 4); }
const raw = `${out}.f32`, input = ["-f", "f32le", "-ar", String(SR), "-ac", "2", "-i", raw]; fs.writeFileSync(raw, buf);
// 전체 크기만 맞춘다(-15 LUFS). 조용한 앞부분과 큰 뒷부분의 차이는 남긴다
const I = +spawnSync("ffmpeg", ["-hide_banner", ...input, "-af", "highpass=f=32,ebur128", "-f", "null", "-"]).stderr.toString().match(/I:\s+(-?[\d.]+) LUFS\s+Threshold/)[1];
const r = spawnSync("ffmpeg", ["-v", "error", "-y", "-i", out.replace(/\.mp4$/, ".silent.mp4"), ...input, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-af", `highpass=f=32,volume=${(-15 - I).toFixed(2)}dB,alimiter=limit=0.84:attack=4:release=80:level=0`, "-ar", "48000", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", out], { stdio: "inherit" });
fs.unlinkSync(raw);
console.log("소리", out, `${(len / SR).toFixed(1)}s`, "가장 큰 값", peak.toFixed(2)); process.exitCode = r.status || 0;
