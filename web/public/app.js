// 무대: 첫 막(lib/act.js, 잰 것만: AI의 눈, 우리 동네, 내 가게)과 둘째 막(다이얼의 다섯 걸음). 화면의 수는 모두 AI의 답, 등록부, 엔진에서 옵니다.
import { Night } from "/lib/night.js";
import { City, Nation } from "/lib/city.js";
import { Lanes } from "/lib/lanes.js";
import { Dial, shareAt, placeOf } from "/lib/dial.js";
import { flight, smooth, tilt } from "/lib/camera.js";
import { world, lonlat } from "/lib/geo.js";
import { firstAct } from "/lib/act.js";
import { showMine, entry } from "/lib/mine.js";
import { bindTodo, named, ics, download } from "/lib/todo.js";
import { watchBusy, again, SEARCHING, listFailed, noShop } from "/lib/states.js";
import { dialPct, weekText, weekShort, esc, num, about, times, pct, M, C, A, josa, ro, outOf, outOfN, rangeText, lossText, fold, ownBandText, visitBand, isClinic } from "/lib/words.js";

const $ = (id) => document.getElementById(id), DATA = JSON.parse($("data").textContent), stage = $("stage"), calm = matchMedia("(prefers-reduced-motion: reduce)");
const DIST = new Map(DATA.districts.map((d) => [d[0], { id: d[0], name: d[1], sido: d[2], center: d[3], bbox: d[4], trades: d[5], no: d[6], view: d[7], full: d[8], lo: d[9], hi: d[10] }])), TRADE = new Map(DATA.trades.map((t) => [t[1], { id: t[0], key: t[1], name: t[2], ok: t[3], spot: t[4], short: t[5], pool: t[6] || [t[0]] }]));
const S = { step: 0, district: DATA.district, trade: DATA.trade, own: null, by: 0, touched: false, wide: false };
const keep = { get: () => { try { return JSON.parse(localStorage.getItem("last")) || {}; } catch { return {}; } }, set: (x) => { try { localStorage.setItem("last", JSON.stringify({ ...keep.get(), ...x })); } catch { /* 저장이 막힌 브라우저 */ } } };
const todo = {
  key: (k) => `todo:${k || `${S.district}/${S.trade}`}`,
  get: (k) => { try { return JSON.parse(localStorage.getItem(todo.key(k))) || {}; } catch { return {}; } },
  set: (k, id, on) => { const m = todo.get(k); if (on) m[id] = 1; else delete m[id]; try { localStorage.setItem(todo.key(k), JSON.stringify(m)); } catch {} },
  sync: (root, k) => { if (!root) return; const m = todo.get(k); for (const c of root.querySelectorAll('input[type="checkbox"][data-task]')) { c.checked = !!m[c.dataset.task]; c.closest("li")?.classList.toggle("done", c.checked); } },
};
const KO = ["없음", "한", "두", "세", "네", "다섯", "여섯"];
/** 첫 화면의 ‘저장해 둔 내 가게’ */
let mineBox = null;

// ---------- 엔진(다른 스레드) ----------
let worker, no = 0; const wait = new Map();
function ask(op, args) {
  worker ||= Object.assign(new Worker("/lib/city-worker.js", { type: "module" }), { onmessage: ({ data }) => { const w = wait.get(data.id); wait.delete(data.id); data.ok ? w[0](data.result) : w[1](new Error(data.error)); }, onerror: () => { worker = null; for (const w of wait.values()) w[1](new Error("worker")); wait.clear(); } });
  return new Promise((a, b) => { wait.set(++no, [a, b]); worker.postMessage({ id: no, op, args }); });
}

// ---------- 그림 ----------
let act = null, night, city, pair, lanes, nation, dial, fly = null, last = 0, idleAt = 0, need = true, ratio = 1, raw = null, meta = null;
const stats = { frames: 0, ms: 0 }; // 성능 측정에 쓴다(dev/fps.mjs)
function size() { const d = Math.min(devicePixelRatio || 1, 2) * ratio; night.resize(stage.clientWidth * d, stage.clientHeight * d); need = true; }
function frame(t) {
  requestAnimationFrame(frame); if (document.hidden || !night || night.busy) return;
  const dt = Math.min(.1, (t - last) / 1000 || .016), busy = fly || (lanes && lanes.moving) || (nation && nation.moving) || t < idleAt || need || night.dirty || night.loading || night.eyes?.moving;
  // 아무도 만지지 않으면 천천히(초당 20장), 1분이 지나면 멈춘다
  if (!busy) { if (S.step > 4 || !city || calm.matches || t > idleAt + 60e3 || (!S.step && night.cam.dist > 60)) return; if (t - last < 48) return; }
  last = t; need = false;
  if (fly) { fly.t = Math.min(1, fly.t + dt / fly.s); Object.assign(night.cam, fly.path.at(smooth(fly.t) * .8 + fly.t * (2 - fly.t) * .2)); if (fly.t >= 1) { const f = fly; fly = null; f.done(); } }
  // 처음 온 사람에게는 다이얼이 한 번 저절로 돈다. 손을 대면 멈춘다
  if (S.auto && t > S.auto && S.step === 1 && pair?.t) { const p = Math.min(1, dial.p + dt / 6.5); dial.set(p); city.setDial(p); pair.setDial(p); dialtext(); panes(); say(); wake(3000); if (p >= 1) { S.auto = 0; } }
  const a = performance.now(); night.still = calm.matches; night.render(dt); pins(); stats.frames++; stats.ms += performance.now() - a; stats.at = t;
  if (busy && dt < .1) tune(dt * 1000);
}
/** 느리면 화소를 줄인다. 줄여도 빨라지지 않으면 화면이 원래 그 속도인 것이니(절전 모드의 30 Hz) 되돌리고 그만둔다 */
const pace = { sum: 0, n: 0, last: 0, off: false };
function tune(ms) {
  if (pace.off || window.__fixed) return; pace.sum += ms; if (++pace.n < 24) return; const avg = pace.sum / pace.n; pace.sum = pace.n = 0; if (avg < 20.5) { pace.last = 0; return; }
  if (pace.last && avg > pace.last * .93) { pace.tries = (pace.tries || 0) + 1; if (pace.tries > 1) { pace.off = true; ratio = pace.from; night.quality = ratio; size(); return; } } else if (!pace.last) { pace.from = ratio; pace.tries = 0; }
  if (ratio > .45) { pace.last = avg; ratio *= .8; night.quality = ratio; size(); }
}
const wake = (ms = 9000) => { idleAt = performance.now() + ms; need = true; };
function go(to, s) {
  wake(); if (calm.matches) s = 0; const from = { ...night.cam }; night.prefetch(to.x, to.y, to.dist);
  if (!s) { Object.assign(night.cam, to); fly = null; need = true; return Promise.resolve(); }
  return new Promise((done) => { fly = { path: flight(from, { ...to, pitch: to.pitch ?? tilt(to.dist) }), t: 0, s, done }; });
}
const wide = () => stage.clientWidth / stage.clientHeight;
/** 바닥 막대 높이를 재어 범례·시트가 겹치지 않게 한다 */
function layout() {
  const sr = stage.getBoundingClientRect(), fr = $("foot").getBoundingClientRect();
  if (fr.height) stage.style.setProperty("--foot", `${Math.round(sr.bottom - fr.top)}px`);
}
/** 글 아래(또는 오른쪽), 다이얼과 범례 위의 빈자리 */
function space(W, H) {
  layout();
  const sr = stage.getBoundingClientRect(), wr = $("words").getBoundingClientRect(), fr = $("foot").getBoundingClientRect(), kr = !$("key").hidden ? $("key").getBoundingClientRect() : null;
  const footTop = fr.height ? Math.round(fr.top - sr.top) : H - (S.step === 4 ? 260 : 210);
  if (wide() > 1.1) {
    const bot = S.step === 1 && kr && kr.height ? Math.round(kr.top - sr.top) - 10 : footTop - 14;
    if (S.step === 1) return [W * .03, Math.min(H * .32, Math.round(wr.bottom - sr.top) + 12), W * .97, Math.max(H * .52, bot)];
    const left = Math.min(W * .44, Math.max(W * .36, Math.round(wr.right - sr.left) + 28));
    return [left, Math.max(H * .08, 66), W * .97, Math.max(H * .45, bot)];
  }
  const top = Math.min(H * .58, Math.round(wr.bottom - sr.top) + 6);
  const bot = Math.max(top + 80, (kr && kr.height ? Math.round(kr.top - sr.top) : footTop) - 6);
  return [W * .02, top, W * .98, bot];
}
/** 점들이 빈자리에 꼭 들어오게 카메라를 놓는다 */
function fit(P, free, W, H, { pitch, bearing, dist, max = 400 }) {
  const pad = 6, box = [free[0] + pad, free[1] + pad, Math.max(free[0] + pad + 40, free[2] - pad), Math.max(free[1] + pad + 40, free[3] - pad)];
  const X = P.map((q) => q[0]), Y = P.map((q) => q[1]), old = night.cam, cam = { x: (Math.min(...X) + Math.max(...X)) / 2, y: (Math.min(...Y) + Math.max(...Y)) / 2, dist, pitch, bearing, shift: [0, 0] }, sx = W / night.canvas.clientWidth, sy = H / night.canvas.clientHeight;
  for (let i = 0; i < 24; i++) {
    night.cam = cam; night.view(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of P) { const q = night.project(x, y); x0 = Math.min(x0, q[0] * sx); x1 = Math.max(x1, q[0] * sx); y0 = Math.min(y0, q[1] * sy); y1 = Math.max(y1, q[1] * sy); }
    const k = Math.max((x1 - x0) / (box[2] - box[0]), (y1 - y0) / (box[3] - box[1])); cam.dist = Math.min(max, Math.max(2.6, cam.dist * (1 + (k - 1) * .85))); cam.shift = [cam.shift[0] + ((box[0] + box[2]) / 2 - (x0 + x1) / 2) / W * 2, cam.shift[1] + ((y0 + y1) / 2 - (box[1] + box[3]) / 2) / H * 2];
  }
  night.cam = old; night.view(); return cam;
}
const KOREA = [[126.1, 34.3], [126.15, 33.15], [126.98, 33.15], [129.55, 35.5], [128.4, 38.6], [126.6, 37.8], [129.4, 37]].map((q) => world(...q));
function countryView() { const W = stage.clientWidth, H = stage.clientHeight; return fit(KOREA, space(W, H), W, H, { pitch: wide() > 1.1 ? .90 : .62, bearing: wide() > 1.1 ? -.06 : -.04, dist: wide() > 1.1 ? 920 : 1200, max: 2400 }); }
/** 구 전체와, AI가 부른 가게 모두 */
function districtView(d, W = stage.clientWidth, H = stage.clientHeight, box, whole = false) {
  const [vw, vs, ve, vn] = d.view || d.bbox, [bw, bs, be, bn] = d.bbox;
  const useFull = whole && (be - bw) / Math.max(1e-5, ve - vw) < 2.2 && (bn - bs) / Math.max(1e-5, vn - vs) < 2.2;
  const [w, s, e, n] = useFull ? d.bbox : (d.view || d.bbox), a = world(w, s), b = world(e, n), P = [[a[0], a[1]], [b[0], a[1]], [a[0], b[1]], [b[0], b[1]]];
  if (city?.id === d.id && city.t) {
    for (const q of city.t.rush) P.push([city.x + q.at[0], city.y + q.at[1]]);
    if (whole && !useFull) {
      const xs = [], ys = [];
      for (const s_ of city.t.shop) { const x = city.xy[s_ * 2], y = city.xy[s_ * 2 + 1]; if (!Number.isNaN(x)) { xs.push(city.x + x); ys.push(city.y + y); } }
      if (xs.length > 20) { xs.sort((u, v) => u - v); ys.sort((u, v) => u - v); const lo = Math.floor(xs.length * .02), hi = Math.floor(xs.length * .98); P.push([xs[lo], ys[lo]], [xs[hi], ys[lo]], [xs[lo], ys[hi]], [xs[hi], ys[hi]]); }
    }
  }
  if (whole && pair?.id === d.id && pair.t) for (const q of pair.t.rush) P.push([pair.x + q.at[0], pair.y + q.at[1]]);
  return fit(P, box || space(W, H), W, H, { pitch: .72, bearing: .06, dist: Math.max(4, b[0] - a[0], b[1] - a[1]), max: 400 });
}
function reframe(s = 0) { if (S.step > 4) { act?.reframe(); return; } if (S.panned || fly || S.step === 3) return; if (!S.step) { go(countryView(), s); return; } if (S.step === 1 && pair?.t) { panes(); return; } if (S.step === 4 && S.own) { const q = fit([[S.own.X - .25, S.own.Y - .25], [S.own.X + .25, S.own.Y + .25]], space(stage.clientWidth, stage.clientHeight), stage.clientWidth, stage.clientHeight, { pitch: 1.0, bearing: .06, dist: 1.4, max: 12 }); go(q, s); return; } const v = districtView(D()); if (city) city.reach = v.dist; if (Math.abs(v.dist / night.cam.dist - 1) > .03 || Math.hypot((v.shift[0] - (night.cam.shift?.[0] || 0)), (v.shift[1] - (night.cam.shift?.[1] || 0))) > .04 || !s) go(v, s); }

// ---------- 자료 ----------
let loading = null;
function want(district = S.district, trade = S.trade) {
  const wideList = S.wide ? { list: 3 } : undefined, key = `${district}/${trade}/${S.wide}`; if (loading?.key === key) return loading.p;
  const p = (async () => {
    const d = DIST.get(district); stage.classList.add("busy");
    if (!city || city.id !== district) { const c = await ask("load", { district }); if (loading.key !== key) return; drop(); meta = c.base; raw = c; city = new City(night, c, d.no); city.id = district; city.dongs = c.dongs; city.weeks = c.weeks; city.reach = districtView(d).dist; city.want = S.step ? 1 : 0; night.city = city; }
    const t = await ask("trade", { district, trade, params: wideList }); if (loading.key !== key) return; city.setTrade(t); city.setDial(dial.p, true); city.key = trade; city.wide = S.wide; if (S.step) dial.limits(null, null); wake();
    const R = (await ranges(district))?.trades?.[trade], fresh = !!(city.weeks?.[trade] && city.weeks[trade] > DATA.week), f = await ask("full", { district, trade, bands: fresh || S.wide, params: wideList }); if (loading.key !== key) return;
    city.freshBands = null;
    city.seats = R && !S.wide && !fresh ? { ...f, dial: R.full, bands: { dial: { lo: R.lo, hi: R.hi } } } : f; if (S.step) limits();
    // 미리 셈해 둔 범위는 '같은 질문, 빌드 주'의 것이다. 새 주와 '저마다 다르게'는 여기서 다시 셈한다
    if (fresh || S.wide) { const wide = S.wide; ask("lossBands", { district, trade, params: wideList }).then((B) => { if (city?.id === district && city.key === trade && city.wide === wide) { city.freshBands = B; say(); } }).catch(() => {}); }
    where(); say();
  })().finally(() => stage.classList.remove("busy"));
  p.catch((e) => { console.warn(e); if (loading?.key === key) { loading = null; const none = /marks\/.*404/.test(e.message); if (!(none && !S.step)) fail(none ? "이 구의 지도 파일(AI의 답에서 만듭니다)이 여기에는 없습니다." : "이 구의 자료를 받지 못했습니다."); } }); loading = { key, p }; return p;
}
function untwin() { if (!pair) { night.twin = null; return; } night.twin = null; pair.dispose(); pair = null; $("tags").innerHTML = ""; if (city) { city.reach = districtView(D()).dist; city.setDial(dial.p, true); } }
function drop() { untwin(); lanes?.dispose(); lanes = night.lanes = null; if (city) { night.city = null; night.unpaint(); city.dispose(); city = null; } S.own = null; }
function fail(text, action = "again") { say.m = null; $("more").innerHTML = `${esc(text)} ${again(action)}`; }

/** 가정을 바꾼 범위: 미리 셈해 둔 다이얼 눈금 사이를 잇는다(dev/results.mjs) */
const RES = new Map(); if (DATA.initResults) RES.set(DATA.initResults.id, DATA.initResults); async function ranges(id) { if (!RES.has(id) || RES.get(id) === DATA.initResults) { const r = await fetch(`/d/results/${id}.json`, { signal: AbortSignal.timeout(20000) }).then((q) => (q.ok ? q.json() : null)).catch(() => null); if (r) RES.set(id, r); } return RES.get(id) || null; }
function span(s) { const fresh = !!(city?.weeks?.[S.trade] && city.weeks[S.trade] > DATA.week), r = fresh || S.wide ? city?.freshBands : RES.get(S.district)?.trades?.[S.trade]; if (!r) return null; const X = [0, ...r.at], at = (a) => { const Y = [0, ...a]; let i = 1; while (i < X.length - 1 && s > X[i]) i++; const f = Math.min(1, (s - X[i - 1]) / (X[i] - X[i - 1])); return Y[i - 1] + (Y[i] - Y[i - 1]) * f; }; return [at(r.lossLo), at(r.lossHi)]; }

// ---------- 말 ----------
const say = () => { const w = S.step > 4 ? act.words() : WORDS[S.step](); if (!w) return; const h0 = $("words").offsetHeight; if ($("line").innerHTML !== w.line) $("line").innerHTML = w.line; const cut = w.more.indexOf('<span class="acts">'), cited = clinicShown() ? ' <a class="cited" href="/method#cited">병의원 답과 GenRank 인용</a>' : "", m = cut < 0 ? `<span class="t">${w.more}${cited}</span>` : `<span class="t">${w.more.slice(0, cut)}</span>${w.more.slice(cut).replace(/<\/span>$/, `${cited}</span>`)}`; if (say.m !== m) { say.m = m; $("more").innerHTML = m; } layout(); if (S.step < 5 && Math.abs($("words").offsetHeight - h0) > 10 && night?.meta) { if (S.step === 1 && pair?.t) panes(); else if (S.step === 3 && lanes) placeLanes(); else if (!S.panned && !fly) reframe(0); } clearTimeout(say.t); say.t = setTimeout(() => { $("say").textContent = `${$("line").textContent} ${$("more").textContent}`; }, 700); };
const SEND = $("send").innerHTML;
/** 지금 화면에 병의원 업종의 수가 보이는가 */
const clinicShown = () => (S.step > 4 ? S.step > 5 && isClinic(S.trade) : S.step === 3 ? true : S.step === 2 || S.step === 4 ? isClinic(S.trade) : isClinic(rival()));
/** 무대를 덮는 창에도 출처가 보이게 한다 */
const FROM = { toString: () => `<p class="from">출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a> · <a href="https://www.genrank.com/ko-kr/q/${encodeURIComponent(`${S.trade}--${S.district}`)}">이 질문</a> · <a href="https://www.genrank.com/ko-kr/c/${encodeURIComponent(S.trade)}">${esc(T().short)} 분야</a></p>` }; // 시트를 열 때의 구와 업종으로
const next = (text) => `<span class="acts"><button class="next" type="button" data-do="next">${text}</button></span>`;
const page = () => `/${S.district}/${S.trade}`;
const T = () => TRADE.get(S.trade), D = () => DIST.get(S.district), ready = () => city?.t && city.id === S.district && city.key === S.trade && city.wide === S.wide;
const WORDS = [
  () => { const s = dial ? shareAt(dial.p) : 0, k = rival(), acts = `<span class="acts"><button class="next" type="button" data-do="next">${esc(D().name)}에서 나란히 보기</button>${S.mine ? ` <button type="button" class="next" data-do="mine">${esc(S.mine.name)}, 지금도 불릴까</button>` : ""}</span>`, n = [...DIST.values()].filter((d) => d.full && d.full <= s).length, most = [...DIST.values()].filter((d) => d.lo != null && d.lo <= s).length, least = [...DIST.values()].filter((d) => d.hi != null && d.hi <= s).length;
    if (s && DATA.nation) return { line: !n ? `<span class="nb">${A(outOf(s))}</span> 물어도 <br>아직 어디나 자리가 있습니다.` : n >= DATA.measured ? `<span class="nb">${A(outOf(s))}</span> 물으면 <br>측정한 <span class="nb">${M(DATA.measured)}곳 모두</span> 식당이 만석입니다.` : `<span class="nb">${A(outOf(s))}</span> 물으면 <br><span class="nb">${M(DATA.measured)}곳 중 ${C(n)}곳에서</span> 식당이 만석입니다.`, more: `모두가 같은 질문을 한다면, ${contrast(s, k)}${narrowNote(s)} 만석인 곳은 ${least === most ? "어느 가정에서나 같습니다" : `가정을 바꾸면 ${C(least)}~${C(most)}곳입니다`}.${n ? " 고리로 닫힌 별은 AI가 부른 식당에 자리가 없는 곳입니다." : ""}${acts}` };
    return { line: `모두가 AI에게 물어보면, <br><span class="nb">내 가게</span> 손님은 어디로 갈까요?`, more: `모두가 같은 질문을 한다면, ${contrast(1, k)}${narrowNote(1)}${acts}` }; },
  () => { if (!ready() || !pair?.t) return loadingWords(); const s = shareAt(dial.p), k = rival(), a = TRADE.get("places-dining").short, b = TRADE.get(k).short;
    if (!dial.p) return { line: `${esc(D().name)} ${esc(josa(a, "과", "와"))} ${esc(b)}, <span class="nb">보통의 한 주.</span>`, more: `불린 곳에 자리가 없으면 손님은 돌아오고, 자리가 있으면 돌아오지 않습니다. 다이얼을 밀어 두 업종을 함께 움직여 보세요.${twinActs(k)}` };
    if (city.total_("turned") < 50) return { line: `${esc(a)}도 ${esc(b)}도 <br>아직 자리가 있습니다.`, more: `불린 곳에 자리가 없으면 손님은 돌아오고, 자리가 있으면 돌아오지 않습니다. ${A(outOf(s))} 같은 질문을 할 때입니다.${narrowNote(s)}${twinActs(k)}` };
    return { line: `<span class="nb">${esc(a)} 손님은</span> 돌아오고, <span class="nb">${esc(b)} 손님은</span> 돌아오지 않습니다.`, more: `불린 곳에 자리가 없으면 손님은 돌아오고, 자리가 있으면 돌아오지 않습니다. ${A(outOf(s))} 같은 질문을 할 때입니다.${narrowNote(s)}${twinActs(k)}` }; },
  () => { if (!ready()) return loadingWords();
    const p = dial.p, s = shareAt(p), n = city.ns, k = city.nb, f = city.seats, full = f?.dial, turned = city.total_("turned"), loss = Math.max(0, city.total_("lossUnnamed")), names = f?.named ?? k, name = T().short, nat = S.trade === "places-dining" ? DATA.nation : null, natN = nat ? Math.round(nat.median * 100) : 0, natSpan = nat ? rangeText(nat.lo, nat.hi) : "";
    const here = D(), mine = nat && here.full ? Math.max(1, Math.round(here.full * 100)) : 0;
    if (p <= 0 && nat) return { line: `모두가 같은 질문을 한다면, <br><span class="nb">100명 중 ${C(mine || natN)}명만</span> 물어도 AI가 부른 식당은 자리가 없습니다.`, more: `${mine ? `${esc(here.name)}의 셈이며 가정을 바꾸면 ${rangeText(here.lo, here.hi)}입니다. 측정한 ${M(nat.districts)}곳의 중앙값은 ${C(natN)}명(${natSpan})입니다.` : `측정한 ${M(nat.districts)}곳의 중앙값(${natSpan})입니다.`} 아래 다이얼을 밀어 ${esc(D().name)} 식당 ${M(num(n))}곳 가운데 AI가 부른 ${M(k)}곳이 언제 차는지 보세요.${names > k ? ` 다른 구에 있거나 등록부에서 확인하지 못한 이름이 ${M(names - k)}개 더 있습니다.` : ""}<span class="acts"><button type="button" class="next go" data-do="monday">월요일 할 일 하기</button> <a href="${page()}">AI가 부른 이름과 근거 보기</a></span>` };
    if (p <= 0) return { line: "몇 사람이 AI에게 물을까요?", more: `아래 다이얼을 오른쪽으로 밀어 보세요. ${esc(weekText(city.weeks?.[S.trade] || DATA.week))}에 AI가 부른 ${esc(name)} ${M(k)}곳이 흰 별로 켜집니다.${names > k ? ` 다른 구에 있거나 등록부에서 확인하지 못한 이름이 ${M(names - k)}개 더 있습니다.` : ""}<span class="acts"><button type="button" class="next go" data-do="monday">월요일 할 일 하기</button> <a href="${page()}">AI가 부른 이름과 근거 보기</a></span>` };
    if (full && s < full) return { line: `<span class="nb">${A(outOf(s))}</span> AI에게 묻습니다.`, more: `AI가 부른 ${M(k)}곳으로 갑니다. 아직 자리가 있습니다.<span class="acts"><button type="button" class="next go" data-do="monday">월요일 할 일 하기</button> <a href="${page()}">AI가 부른 이름과 근거 보기</a></span>` };
    if (full && s < full * 1.9) { const fc = city.fullAt.filter((x) => x <= p).length; return { line: `<span class="nb">${A(outOf(s))}</span> 같은 질문을 했을 뿐인데, <br>자리가 없습니다.`, more: `${fc >= k ? `AI가 부른 ${M(k)}곳이 모두 만석입니다.` : fc ? `AI가 부른 ${M(k)}곳 가운데 ${C(fc)}곳이 만석이고, 남은 자리를 다 합쳐도 모자랍니다.` : `AI가 부른 ${M(k)}곳의 자리를 다 합쳐도 모자랍니다.`} ${C(pct(full) + "%")}부터입니다.${f.bands ? ` <button type="button" class="why" data-do="why" aria-expanded="${!!S.why}">가정을 바꾸면</button> ${C(pct(f.bands.dial.lo) + "%")}에서 ${f.bands.dial.hi ? C(pct(f.bands.dial.hi) + "%") : "끝까지 차지 않는 경우"}까지입니다.${S.why ? ` ${WHY}` : ""}` : ""}${nat ? ` 전국 ${M(nat.districts)}곳 중앙값은 100명 중 ${C(natN)}명(${natSpan})입니다.` : ""}${tail()}` }; }
    if (turned < 50) return { line: `<span class="nb">${A(outOf(s))}</span> AI에게 묻습니다.`, more: `${S.wide ? "저마다 다르게 물을 때" : "모두가 같은 질문을 할 때"}, AI가 부른 ${M(k)}곳에 아직 자리가 있습니다. 그만큼 다른 곳은 ${band(loss, s)}.${tail()}` };
    if (loss < .12) return { line: `한 주에 <span class="nb">약 ${C(times(turned))},</span> <br><span class="nb">문 앞에서</span> 돌아섭니다.`, more: `불리지 않은 가게는 우리 기본 가정에서 ${band(loss, s)}. 돌아선 사람은 동네의 다른 곳으로 갑니다(${S.wide ? "저마다 다르게 물어 AI가 세 배의 가게를 부른다고 볼 때" : "모두가 같은 질문을 할 때"}, 살구빛 점 하나 = ${M(city.t.dot)}번, 셈한 것).${S.trade === "places-dining" ? narrowNote(s) : ""}${tail()}` };
    return { line: `불리지 않은 <span class="nb">${C(num(n - k))}곳은</span> <br>${band(loss, s)}.`, more: `${A(outOf(s))} ${S.wide ? "저마다 다르게 AI에게 묻고" : "같은 질문을 AI에게 하고"}, ${full && s >= full ? `AI가 부른 ${M(k)}곳은 이미 만석이지만, 그 자리를 채울 만큼은 손님이 옮겨 갔기 때문입니다` : `AI가 부른 ${M(k)}곳에 아직 자리가 남아 있어서입니다`}. ${esc(D().name)}의 결과입니다.${turned > 100 ? ` 그래도 약 ${C(times(turned))}은 돌아섭니다.` : ""}${tail()}` }; },
  () => { if (!lanes) return { line: "업종을 줄 세우는 중입니다.", more: "이 구의 가게를 업종별로 다시 셈합니다." }; const r = lanes.rows, a = r[0], b = r.at(-1); return { line: `${esc(josa(TRADE.get(a.key).short, "은", "는"))} 어두워지고, <br>${esc(josa(TRADE.get(b.key).short, "은", "는"))} 덜 어두워집니다.`, more: `${dial.p < .999 ? `${A(outOf(shareAt(dial.p)))} 같은 질문을 AI에게 할 때` : "모두가 같은 질문을 AI에게 할 때"} 불리지 않은 가게가 잃는 손님입니다(우리 기본 가정, 괄호는 가정을 바꾼 범위). 줄의 길이는 불리지 않은 가게가 잃는 손님 비율입니다. 업종을 누르면 그 업종의 지도로 갑니다.${next("내 가게를 놓아 보기")}` }; },
  () => { if (!ready()) return loadingWords(); const o = S.ownResult, W = S.own?.who, name = esc(T().short), saw = W ? `${seen(W)} ` : ""; if (!S.own) return { line: `<span class="nb">내 가게</span>는 어디인가요?`, more: "이름으로 찾거나, 지도에서 자리를 짚어 주세요. 찾는 일은 이 브라우저 안에서만 하고 남기지 않습니다." }; if (!o) return { line: W ? esc(W.name) : "셈하는 중입니다.", more: saw };
    const z = o.now, w = o.with, x = w.visits / Math.max(1e-6, z.visits), b = o.bands, foot = ` 가게 하나의 손님은 가장 불확실해 범위로만 적으며, 구 전체 평균 손실과는 따로 봅니다. 임대료와 솜씨는 셈에 없습니다.${ownTail()}`;
    if (S.by && x > 10) return { line: `<span class="nb">AI ${KO[S.by]} 곳이</span> 부르면 <br>손님이 크게 늘 수 있습니다.`, more: `${saw}평소 발길이 적은 자리라 배수는 뜻이 없습니다. ${A(outOf(shareAt(dial.p)))} 같은 질문을 AI에게 할 때 ${b?.v1 ? `가정에 따라 한 주 ${visitBand(...b.v1)} 사이로 셈해집니다` : "가정에 따라 폭이 매우 큽니다"}. 자리가 차면 그 뒤 손님은 돌아섭니다.${foot}` };
    if (S.by) return { line: `<span class="nb">AI ${KO[S.by]} 곳이</span> 부르면 <br>손님이 ${x < 1.05 ? "거의 그대로입니다" : b?.ratio ? ownBandText(...b.ratio) : "늘 수 있습니다"}.`, more: `${saw}${A(outOf(shareAt(dial.p)))} 같은 질문을 AI에게 할 때, 이 자리의 보통 ${josa(name, "은", "는")} ${b?.v0 && b?.v1 ? `불리지 않으면 한 주 ${visitBand(...b.v0)}, 부르면 ${visitBand(...b.v1)} 사이로 셈해집니다` : o.bandFail ? `범위를 불러오지 못했습니다. <button type="button" class="why" data-do="again">다시</button>` : "가정에 따라 손님 폭을 셈하는 중입니다"}. 자리가 차면 그 뒤는 돌아섭니다.${foot}` };
    return { line: W ? `${esc(W.name)}, <br>AI에 불리지 않는다면` : `<span class="nb">여기 ${name},</span> <br>AI에 불리지 않는다면`, more: `${saw}${A(outOf(shareAt(dial.p)))} 같은 질문을 AI에게 할 때 이 자리의 보통 ${name}에는 ${b?.m0 ? `${esc(D().name)} 평균의 ${C(`${fold(b.m0[0])}~${fold(b.m0[1])}배`)}, 한 주 ${visitBand(...b.v0)}이 옵니다` : o.bandFail ? `범위를 불러오지 못했습니다. <button type="button" class="why" data-do="again">다시</button>` : "이 구 평균과 견준 범위를 셈하는 중입니다"}. 아래 불을 켜서 AI가 부르면 어떻게 되는지 보세요.${foot}` }; },
];
const band = (v, s) => { const q = span(s); return q ? lossText(v, q[0], q[1]) : `손님 ${C(pct(v) + "%")}를 잃습니다(범위를 셈하는 중)`; };
const tail = () => `<span class="acts"><button type="button" class="next go" data-do="monday">월요일 할 일 하기</button> <a href="${page()}">AI가 부른 이름과 근거 보기</a> <button type="button" class="why" data-do="share">그림·영상 저장</button> <button type="button" class="why" data-do="wide" aria-pressed="${S.wide}">${S.wide ? "모두가 같은 질문을 한다면" : "저마다 다르게 묻는다면"}</button></span>`;
/** 등록된 가게가 이번 주 AI의 답에 있는지. 확실하지 않으면 확실하지 않다고 한다 */
const seen = (W) => (W.state === "wait" ? "AI의 답을 확인하는 중입니다." : W.state === "none" ? "GenRank가 이 구에서 재지 않는 업종입니다." : !W.r ? `AI의 답을 불러오지 못했습니다. <button type="button" class="why" data-do="shop-again">다시</button>` : !W.r.read ? "이 업종의 답은 아직 읽지 않았습니다." : W.r.n ? `${esc(weekText(W.r.week))}에 AI ${M(W.r.n)}곳이 <a href="https://www.genrank.com/ko-kr/e/${encodeURIComponent(W.r.slug)}">${esc(W.r.name)}</a>${josa(W.r.name, "을", "를").slice(W.r.name.length)} 불렀습니다${W.r.by?.length ? `: ${W.r.by.map(esc).join(", ")}` : ""}.${W.r.miss?.length ? ` 답은 했지만 부르지 않은 곳: ${W.r.miss.map(esc).join(", ")}.` : ""}` : W.r.similar?.length ? `이름이 비슷한 곳이 AI 답에 있습니다: ${W.r.similar.map((q) => `<a href="https://www.genrank.com/ko-kr/e/${encodeURIComponent(q.slug)}">${esc(q.name)}</a>`).join(", ")}. 같은 가게인지는 확인하지 못했습니다.` : `${esc(weekText(W.r.week))}에는 불리지 않았습니다.`) + (W.last != null && W.lastWeek !== W.r?.week ? ` 지난번에 보셨을 때는 ${M(W.last)}곳이었습니다.` : "");
const ownTail = () => `<span class="acts"><button type="button" class="next go" data-do="monday">월요일 할 일 하기</button> <button type="button" class="why" data-do="ics">달력 알림</button>${S.own?.who?.r?.read ? ` <button type="button" class="why" data-do="remember">${keep.get().own?.id === `${S.district}/${S.own.who.i}` ? "기억 지우기" : "내 가게 기억하기"}</button>` : ""}</span>`;
/** 식당과 견줄 업종: 이 구에서 불리지 않으면 가장 많이 잃는 업종. 안과가 있으면 안과, 그다음 한의원 */
function rival() { const R = RES.get(S.district)?.trades || {}, ok = (k) => R[k] && TRADE.get(k)?.ok; for (const k of ["services-health-ophthalmology", "services-health-oriental"]) if (ok(k)) return k; return Object.keys(R).filter((k) => ok(k) && k !== "places-dining" && TRADE.get(k).spot === TRADE.get(k).name).sort((a, b) => R[b].lossLo.at(-1) - R[a].lossLo.at(-1))[0] || "places-cafes"; }
const lossAt = (k, s) => { const r = RES.get(S.district)?.trades?.[k]; if (!r) return null; const X = [0, ...r.at], f = (a) => { const Y = [0, ...a]; let i = 1; while (i < X.length - 1 && s > X[i]) i++; return Y[i - 1] + (Y[i] - Y[i - 1]) * Math.min(1, (s - X[i - 1]) / (X[i] - X[i - 1])); }; return [f(r.loss), f(r.lossLo), f(r.lossHi)]; };
const lost = (q) => `<span class="nb">${C(pct(q[0]) + "%")} <span class="band">(${rangeText(q[1], q[2])})</span></span>`;
const UNREAD = "넓은 질문 기준입니다. 이 구의 좁힌 질문은 아직 읽지 않았고, 읽은 구에서는 모두 업종을 좁혀 물으면 더 잃습니다.";
const SUB_DINING = ["places-dining-chinese", "places-dining-japanese", "places-dining-western", "places-dining-korean"];
function narrowAt(s = 1) {
  const tr = RES.get(S.district)?.trades || {}, k = SUB_DINING.find((q) => tr[q]);
  const src = k ? { dName: D().name, name: TRADE.get(k)?.short || "중식당", ...tr[k] } : (S.district === "seoul-gangnam" ? DATA.narrow : null);
  if (!src) return null;
  const at = s < .1 ? 1 : s, X = [0, ...src.at], f = (a) => { const Y = [0, ...a]; let i = 1; while (i < X.length - 1 && at > X[i]) i++; return Y[i - 1] + (Y[i] - Y[i - 1]) * Math.min(1, (at - X[i - 1]) / (X[i] - X[i - 1])); };
  return { dName: src.dName, name: src.name, all: s < .1, v: f(src.loss), lo: f(src.lossLo), hi: f(src.lossHi) };
}
function narrowNote(s = 1) {
  const q = narrowAt(s);
  if (!q) return ` <span class="narrow">${UNREAD}</span>`;
  return ` <span class="narrow">좁혀 물으면 더 잃습니다(${q.all ? "모두 물을 때 " : ""}<span class="nb">${esc(q.dName)} ${esc(q.name)}</span> <span class="nb">약 ${C(pct(q.v) + "%")}, <span class="band">${rangeText(q.lo, q.hi)}</span></span>).</span>`;
}
/** 두 업종을 한 문장으로. 범위는 늘 붙는다 */
function contrast(s, k) { const a = lossAt("places-dining", s), b = lossAt(k, s); return a && b ? `${esc(D().name)}에서 AI가 부르지 않은 식당은 손님 ${lost(a)}, ${esc(josa(TRADE.get(k).short, "은", "는"))} <span class="nb">${lost(b)}를</span> 잃습니다.` : `${esc(D().name)}의 두 업종을 셈하는 중입니다.`; }
const twinActs = (k) => `<span class="acts"><button type="button" class="next" data-lane="places-dining">식당만 보기</button> <button type="button" class="next" data-lane="${k}">${esc(TRADE.get(k).short)}만 보기</button></span>`;
const WHY = `가장 크게 바꾸는 가정은 둘입니다. 가게 하나가 받을 수 있는 손님(${A("좌석 조사의 하루 4회전")}, 많으면 평균의 ${A("10배")})과 AI가 부르는 이름의 수(${A("한 주의 답")}, 많으면 ${A("다섯 배")}). <a href="/method">셈하는 법</a>`;
const loadingWords = () => ({ line: `${esc(D().name)}의 한 주를 셈하는 중입니다.`, more: "가게와 사람과 길을 받고 있습니다." });
/** 구와 업종의 고르기 목록 */
function lists(has = () => true) {
  const by = new Map(); for (const d of DIST.values()) if (d.trades.length) (by.get(d.sido) || by.set(d.sido, []).get(d.sido)).push(d);
  const ds = [...by].map(([s, l]) => `<optgroup label="${esc(s)}">${l.map((d) => `<option value="${d.id}"${d.id === S.district ? " selected" : ""}>${esc(d.name)}</option>`).join("")}</optgroup>`).join("");
  const ts = D().trades.map((i) => [...TRADE.values()].find((t) => t.id === i)).filter((t) => t?.ok && has(t)).map((t) => `<option value="${t.key}"${t.key === S.trade ? " selected" : ""}>${esc(t.short)}</option>`).join("");
  return { ds, ts };
}
function where() {
  if (S.step > 4) { act.where(); return; } const { ds, ts } = lists();
  $("where").innerHTML = `<select id="pickd" aria-label="내 동네">${ds}</select>${S.step === 1 ? "" : `<select id="pickt" aria-label="업종">${ts}</select>`}${S.step === 0 ? `<button type="button" class="pickfind" data-do="find">내 가게 찾기</button>` : ""}`;
  const wk = (k) => (city?.weeks?.[k] ? weekText(city.weeks[k]) : DATA.weekText), qLink = (k) => `https://www.genrank.com/ko-kr/q/${encodeURIComponent(`${k}--${S.district}`)}`;
  if (S.step === 0) { const k = rival(), rName = TRADE.get(k).short; $("src").innerHTML = `출처: <a href="${qLink("places-dining")}">GenRank.com</a> (<a href="${qLink("places-dining")}">식당</a>·<a href="${qLink(k)}">${esc(rName)}</a> 질문) (<a href="https://www.genrank.com/ko-kr/c/places-dining">식당</a>·<a href="https://www.genrank.com/ko-kr/c/${encodeURIComponent(k)}">${esc(rName)}</a> 분야), <span class="nb">${esc(DATA.weekText)}</span>`; }
  else if (S.step === 1) { const k = rival(), rName = TRADE.get(k).short, w1 = wk("places-dining"), w2 = wk(k); $("src").innerHTML = `출처: GenRank.com <a href="${qLink("places-dining")}">식당</a>·<a href="${qLink(k)}">${esc(rName)}</a> 질문 (<a href="https://www.genrank.com/ko-kr/c/places-dining">식당</a>·<a href="https://www.genrank.com/ko-kr/c/${encodeURIComponent(k)}">${esc(rName)}</a> 분야), <span class="nb">${esc(w1 === w2 ? w1 : `식당 ${w1} · ${rName} ${w2}`)}</span>${w1 !== DATA.weekText || w2 !== DATA.weekText ? ` <span class="nb">(글의 수는 ${esc(DATA.weekText)})</span>` : ""}`; }
  else if (S.step === 3) { const ws = [...new Set((lanes?.rows || []).map((r) => city?.weeks?.[r.key]).filter(Boolean))].sort(); $("src").innerHTML = `출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a>, ${esc(ws.length > 1 ? `${weekText(ws[0])}~${weekText(ws.at(-1))}` : ws[0] ? weekText(ws[0]) : DATA.weekText)}`; }
  else $("src").innerHTML = `출처: <a href="${qLink(S.trade)}">GenRank.com</a> (<a href="https://www.genrank.com/ko-kr/c/${encodeURIComponent(S.trade)}">${esc(T().short)} 분야</a>), ${esc(wk(S.trade))}`;
}

// ---------- 두 업종을 나란히 ----------
async function twin() {
  const id = S.district; await ranges(id); const k = rival(); if (S.trade !== "places-dining") { S.trade = "places-dining"; await want(); } if (S.step !== 1 || city?.id !== id) return;
  if (!pair || pair.key !== k) { untwin(); const q = new City(night, raw, D().no); q.id = id; q.second = true; q.reach = city.reach; pair = q; const t = await ask("trade", { district: id, trade: k }).catch(() => null); if (!t) { if (pair === q) { q.dispose(); pair = null; } return fail("두 업종을 불러오지 못했습니다."); } if (S.step !== 1 || pair !== q) { if (pair === q) { q.dispose(); pair = null; } return; } q.setTrade(t); q.key = k; q.fade = 1; }
  city.setDial(dial.p, true); pair.setDial(dial.p, true); key(); where(); say(); panes(); wake(); if (!S.touched && !calm.matches) { S.auto = performance.now() + 1500; }
}
function panes() {
  if (!pair?.t) return; const W = stage.clientWidth, H = stage.clientHeight, land = wide() > 1.1, f = space(W, H), m = (f[1] + f[3]) / 2, midX = W / 2, padX = Math.max(24, Math.round(W * .035));
  const A_ = land ? [padX, f[1] + 40, midX - padX, f[3] - 6] : [W * .02, f[1] + 18, W * .98, m - 2], B_ = land ? [midX + padX, f[1] + 40, W - padX, f[3] - 6] : [W * .02, m + 20, W * .98, f[3] - 2];
  const a = districtView(D(), W, H, A_, true), b = districtView(D(), W, H, B_, true), cut = land ? .5 : 1 - m / H, dist = Math.max(a.dist, b.dist);
  city.reach = pair.reach = Math.max(districtView(D()).dist, dist);
  night.twin = [{ city, shift: a.shift, rect: land ? [0, 0, .5, 1] : [0, cut, 1, 1 - cut] }, { city: pair, shift: b.shift, rect: land ? [.5, 0, .5, 1] : [0, 0, 1, cut] }]; if (!fly) Object.assign(night.cam, a, { dist });
  const s = shareAt(dial.p), L = [["places-dining", A_, land ? f[1] + 2 : f[1]], [rival(), B_, land ? f[1] + 2 : m + 3]], div = land ? `<i class="split v" style="left:${Math.round(midX)}px;top:${Math.round(f[1])}px;height:${Math.round(f[3] - f[1])}px"></i>` : `<i class="split h" style="top:${Math.round(m)}px"></i>`;
  $("tags").innerHTML = div + L.map(([k, q, topY]) => { const v = lossAt(k, s); return `<button type="button" class="pane" data-lane="${k}" style="left:${Math.round(land ? q[0] : 14)}px;top:${Math.round(topY)}px"><b>${esc(TRADE.get(k).short)}</b> <span>${dial.p && v ? (v[0] < .0005 ? "손님 거의 그대로" : `손님 −${pct(v[0])}% <small>(${rangeText(v[1], v[2])})</small>`) : "보통의 한 주"}</span></button>`; }).join("");
}

function sheet(kind, html) {
  S.sending = kind || false;
  const on = !!S.sending;
  $("send").hidden = !on;
  $("scrim").hidden = !on;
  stage.classList.toggle("sheet-open", on);
  if (on && html != null) $("send").innerHTML = `<button type="button" class="close" data-do="shut" aria-label="닫기">×</button>${FROM}${html}`;
}

// ---------- 다섯 걸음 ----------
async function step(i, { jump, keep: hold } = {}) {
  if (i > 4 && !act) i = 0; const from = S.step; S.step = i; if (i < 5 && from > 4) { act.leave(); act.set(false); } S.panned = false; $("more").classList.remove("open"); document.documentElement.dataset.step = String(i); for (const b of $("steps").querySelectorAll("button")) +b.dataset.step === i ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current");
  if (i > 4) { $("dialbox").hidden = $("key").hidden = $("hand").hidden = true; $("hand").innerHTML = ""; if (nation) nation.want = 0; if (city) city.want = 0; S.auto = 0; S.own = null; stage.dataset.step = i; tag(null); sheet(false); unlane(); untwin(); $("tags").innerHTML = ""; return act.enter(i, { jump, keep: hold }); }
  if (act) $("eye").hidden = true; night.loadLand().catch(() => fail("지도 자료를 받지 못했습니다.", "reload"));
  where(); $("dialbox").hidden = false; if (nation) nation.want = i ? 0 : 1; $("dongs").innerHTML = ""; tag(null); stage.dataset.step = i; $("hand").hidden = i !== 4; $("key").hidden = i !== 1 && i !== 2; sheet(false); S.auto = 0; if (i !== 3) unlane(); if (i !== 4) S.own = null;
  if (i === 4) hand(); dial.size(); say(); layout(); link(); wake();
  if (!i) { if (city) city.want = 0; home(); ranges(S.district).then(say); await go(countryView(), jump ? 0 : from > 4 ? 3 : 5); return; }
  if (i !== 1) untwin(); if (i === 1 && !S.touched) { dial.set(0); city?.setDial(0); }
  const d = D(), job = want(); night.prefetch(...world(...d.center), 9);
  if (!from || from > 4 || jump) { const r = go(districtView(d), jump ? 0 : 9); if (city) city.want = 1; await r; } else if (night.cam.dist > districtView(d).dist * 1.6 || i === 3) go(districtView(d), 1.6);
  await job; if (S.step !== i) return; if (city) city.want = 1;
  if (i === 1 || i === 2) key(); if (i === 4) { if (!dial.p) { dial.set(placeOf(.25)); city.setDial(dial.p); } hand(); }
  dial.size(); dialtext(); say(); layout(); wake();
  if (i !== 1 && i !== 3) { const v = districtView(d); city.reach = v.dist; if (S.framed !== `${S.district}/${S.trade}/${i}` || Math.abs(v.dist / night.cam.dist - 1) > .04 || jump) { S.framed = `${S.district}/${S.trade}/${i}`; go(v, jump ? 0 : 1.4); } }
  limits(); if (i === 1) await twin(); if (i === 3) await lane(); city.rest = i === 4 ? 52 : 26; city.setDial(dial.p, true); keep.set({ district: S.district, trade: S.trade, week: DATA.week });
}
const dialtext = () => { $("dialtext").innerHTML = dial.p ? `AI에게 묻는 사람 ${A(dialPct(shareAt(dial.p)))}` : "다이얼을 오른쪽으로 밀어 보세요"; };
const home = () => { dialtext(); dial.limits(null, null); if (nation) nation.setDial(dial.p); };
const limits = () => { const f = S.step === 3 || S.step === 1 ? null : city?.seats; dial.limits(f?.dial ?? null, f?.dial && f.bands ? [f.bands.dial.lo, f.bands.dial.hi] : null); };
function key() { if (!city?.t) return; $("key").innerHTML = `<span><i></i>가게·평소의 발길</span> <span><i class="ask"></i>AI에게 묻고 가는 발길</span> <span class="nb"><i class="guest"></i>자리가 없는 사람, 점 하나에 한 주 ${city.t.dot}번</span><span class="how">빛은 차이를 키운 것 · 점 크기는 업종마다 다름 · 정확한 값은 수</span>`; }
async function lane() {
  if (dial.p < .3) { dial.set(1); city?.setDial(1); dialtext(); }
  const id = S.district, got = await ask("all", { district: id }).catch(() => null); if (!got) return fail("업종마다의 셈을 받지 못했습니다."); const all = got.filter((r) => { const t = TRADE.get(r.key); return t?.ok && t.spot === t.name && r.named > 0 && r.shops > 9; }).sort((a, b) => b.loss.at(-1) - a.loss.at(-1)); if (S.step !== 3 || city?.id !== id) return;
  const land = wide() > 1.1, f = space(stage.clientWidth, stage.clientHeight), avail = Math.max(120, f[3] - f[1] - 8), max = Math.max(8, Math.min(28, Math.floor(avail / 22)));
  const rows = !land ? all : all.length <= max ? all : Array.from({ length: max }, (_, i) => all[Math.round(i * (all.length - 1) / (max - 1))]);
  if (rows.length < 2) { $("line").textContent = "이 구에서 나란히 놓을 업종이 아직 모자랍니다."; $("more").textContent = "읽은 업종이 늘면 여기 줄을 섭니다."; return; }
  unlane(); lanes = night.lanes = new Lanes(night, city, rows, { listOnly: !land }); lanes.setDial(dial.p); where(); say(); placeLanes(); wake();
}
/** 줄마다의 수에도 가정의 범위를 붙인다 */
const rowRange = (k, p) => { const q = p > 0 ? lossAt(k, shareAt(p)) : null; return q ? `<small class="rg">(${pct(q[1])}~${pct(q[2])}%)</small>` : ""; };
function placeLanes() {
  if (!lanes) return;
  const W = stage.clientWidth, H = stage.clientHeight, land = wide() > 1.1, f = space(W, H);
  const wk = (k) => city?.weeks?.[k] || DATA.week;
  lanes.listOnly = !land;
  if (!land) {
    const top = Math.round(f[1] + 2), height = Math.max(110, Math.round(f[3] - top - 4));
    $("tags").innerHTML = `<div class="lane-scroll" style="top:${top}px;height:${height}px">${lanes.rows.map((q, i) => {
      const l = lanes.loss(q, dial.p), bar = lanes.width[i], w = wk(q.key), t = TRADE.get(q.key), hi = l > .3;
      return `<div class="lane-row"><div class="lane-head"><button type="button" class="lane-name" data-lane="${q.key}">${esc(t.short)}</button><span class="lane-meta"><b>${l < .005 ? "0%" : `−${pct(l)}%`}</b>${rowRange(q.key, dial.p)}<span class="wk" title="${esc(weekText(w))}">${esc(weekShort(w))}</span><a class="gr" href="https://www.genrank.com/ko-kr/q/${encodeURIComponent(`${q.key}--${S.district}`)}" target="_blank" rel="noopener" aria-label="${esc(t.name)} GenRank 질문">질문</a><a class="gr" href="https://www.genrank.com/ko-kr/c/${encodeURIComponent(q.key)}" target="_blank" rel="noopener" aria-label="${esc(t.name)} GenRank 분야">분야</a></span></div><i class="lane-track"><b class="lane-bar${hi ? " hi" : ""}" style="width:${(bar * 100).toFixed(1)}%"></b></i></div>`;
    }).join("")}</div>`;
    return;
  }
  const metaW = 300, x = Math.max(f[0] + 132, W * .44), y = f[1] + 4, w = Math.max(160, Math.min(W * .42, f[2] - x - metaW)), h = Math.min(Math.max(120, f[3] - y - 4), lanes.rows.length * 26);
  lanes.place(x, y, w, h); const r = h / lanes.rows.length;
  $("tags").innerHTML = lanes.rows.map((q, i) => {
    const l = lanes.loss(q, dial.p), w0 = wk(q.key), t = TRADE.get(q.key), Y = y + r * (i + .5);
    return `<i class="lane-guide" style="left:${Math.round(x)}px;top:${Math.round(Y)}px;width:${Math.round(w)}px"></i><button type="button" class="l" data-lane="${q.key}" style="left:${Math.round(x - 10)}px;top:${Math.round(Y)}px">${esc(t.short)}</button><span class="r" style="left:${Math.round(x + w * lanes.width[i] + 10)}px;top:${Math.round(Y)}px">${l < .005 ? "0%" : `−${pct(l)}%`} ${rowRange(q.key, dial.p)} <small class="wk" title="${esc(weekText(w0))}">${esc(weekShort(w0))}</small> <a class="gr" href="https://www.genrank.com/ko-kr/q/${encodeURIComponent(`${q.key}--${S.district}`)}" target="_blank" rel="noopener" aria-label="${esc(t.name)} GenRank 질문">질문</a> <a class="gr" href="https://www.genrank.com/ko-kr/c/${encodeURIComponent(q.key)}" target="_blank" rel="noopener" aria-label="${esc(t.name)} GenRank 분야">분야</a></span>`;
  }).join("");
}
function unlane() { if (!lanes) return; lanes.dispose(); lanes = night.lanes = null; $("tags").innerHTML = ""; }
function hand() { $("hand").innerHTML = `<div id="look"><input id="findme" type="search" autocomplete="off" placeholder="가게 이름으로 찾기" aria-label="가게 이름으로 찾기" value="${esc(S.own?.who?.name || "")}"><ul id="found"></ul></div><p class="lampbar"><span class="lamp-say">AI 6곳 중 ${S.by ? `${S.by}곳이 부르면` : "아무도 부르지 않으면"}</span><span class="lamps" role="group" aria-label="내 가게를 부르는 AI의 수">${[1, 2, 3, 4, 5, 6].map((n) => `<button type="button" data-by="${n}" aria-pressed="${n <= S.by}" aria-label="${n}곳"></button>`).join("")}</span></p>`; }
async function place(x, y, who = null) {
  const [lon, lat] = lonlat(x, y), own = { x: (lon - meta[0]) * meta[2], y: (lat - meta[1]) * meta[3], size: 1 }, id = (place.n = (place.n || 0) + 1); S.own = { X: x, Y: y, ...own, who }; S.ownResult = null;
  if (!who && night.cam.dist > 3.2) { S.panned = false; const f = space(stage.clientWidth, stage.clientHeight), v = fit([[x - .25, y - .25], [x + .25, y + .25]], f, stage.clientWidth, stage.clientHeight, { pitch: 1.0, bearing: .06, dist: 1.6, max: 12 }); go(v, 1.8); }
  say(); pins(); await count(id);
}
async function count(id = (place.n = (place.n || 0) + 1)) { if (!S.own) return; const { x, y, size } = S.own, share = Math.max(shareAt(dial.p), 0), a = { district: S.district, trade: S.trade, share }; let r0, r1; try { [r0, r1] = await Promise.all([ask("run", { ...a, own: { x, y, size, namedBy: 0 } }), S.by ? ask("run", { ...a, own: { x, y, size, namedBy: S.by } }) : null]); } catch { return fail("셈하지 못했습니다."); } if (place.n !== id) return; S.ownResult = { now: r0.own, with: (r1 || r0).own, loss: Math.max(0, r0.totals.lossUnnamed) }; say(); wake(); const q = await ask("ownRange", { ...a, x, y, size, by: S.by }).catch(() => null); if (place.n === id) { if (q) S.ownResult.bands = q; else S.ownResult.bandFail = true; say(); } }
/** 이름으로 찾은 가게를 지도에 놓고, 이번 주 답에 있는지 서버에 가게 번호로 묻는다 */
let findT; function look(text) { clearTimeout(findT); if (text.trim().length > 1 && $("found")) $("found").innerHTML = SEARCHING; findT = setTimeout(async () => { const id = S.district, L = await ask("find", { district: id, text }).catch(() => null); if (S.district !== id || !$("found")) return; if (!L) { $("found").innerHTML = listFailed(); return; } look.list = L; $("found").innerHTML = L.length ? L.map((q, i) => { const t = [...TRADE.values()].find((x) => x.id === q.trade); return `<li><button type="button" data-found="${i}">${esc(q.name)} <span>${t ? esc(t.short) : "그 밖의 업종"}</span></button></li>`; }).join("") : text.trim().length > 1 ? noShop("등록부", " 지도에서 자리를 짚어도 됩니다.") : ""; }, 220); }
async function fetchShop(who, t) {
  who.state = "wait"; say();
  who.r = await fetch(`/shop/${S.district}/${t.key}/${who.i}?name=${encodeURIComponent(who.name)}`, { signal: AbortSignal.timeout(20000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  who.state = "ok"; link(); if (who.r?.n) { S.by = Math.min(6, who.r.n); hand(); count(); } say();
}
async function pick(q) {
  const t = [...TRADE.values()].find((x) => x.id === q.trade), old = keep.get().own, who = { name: q.name, i: q.i, trade: t, state: "wait", ...(old?.id === `${S.district}/${q.i}` ? { last: old.n, lastWeek: old.week } : {}) }; if ($("found")) $("found").innerHTML = "";
  if (t?.ok && D().trades.includes(t.id) && t.key !== S.trade) { S.trade = t.key; where(); await want().catch(() => {}); if (S.step !== 4) return; hand(); } S.panned = false; place(...q.at, who);
  const f = space(stage.clientWidth, stage.clientHeight), v = fit([[q.at[0] - .25, q.at[1] - .25], [q.at[0] + .25, q.at[1] + .25]], f, stage.clientWidth, stage.clientHeight, { pitch: 1.0, bearing: .06, dist: Math.min(night.cam.dist, 1.5), max: 12 }); go(v, 2.4);
  if (!t) { who.state = "none"; say(); } else await fetchShop(who, t);
}
/** 흰 별을 누르면 그 가게의 이름과 GenRank 페이지 */
async function showStar(best) {
  S.lastStar = best; const X = city.x + best.at[0], Y = city.y + best.at[1]; tag({ X, Y, html: "읽는 중" });
  const r = await fetch(`/shop/${S.district}/${S.trade}/${best.shop}`, { signal: AbortSignal.timeout(20000) }).then((q) => (q.ok ? q.json() : null)).catch(() => null);
  tag({ X, Y, html: r?.n ? `<a href="https://www.genrank.com/ko-kr/e/${encodeURIComponent(r.slug)}">${esc(r.name)}</a> <span>AI ${r.n}곳이 부름</span>` : `이름을 불러오지 못했습니다 <button type="button" class="why" data-do="star-again">다시</button>` });
}
async function star(px, py) {
  if (!ready()) return; let best = null, bd = 26; for (const q of city.t.rush) { const [x, y, ok] = night.project(city.x + q.at[0], city.y + q.at[1]), d = Math.hypot(x - px, y - py); if (ok && d < bd) { bd = d; best = q; } } if (!best) return tag(null);
  await showStar(best);
}
function tag(t) { S.tag = t; let e = $("star"); if (!t) { e?.remove(); return; } if (!e) { e = document.createElement("p"); e.id = "star"; stage.append(e); } e.innerHTML = t.html; pins(); }
/** 큰 동의 이름. 겹치거나 범례·글과 부딪히는 이름은 빼고 사람이 많은 동만 */
function dongs() {
  const E = $("dongs");
  if (!city?.dongs || !S.step || S.step === 1 || S.step === 3 || !night.M || night.cam.dist > city.reach * 1.7) { if (E.innerHTML) E.innerHTML = ""; return; }
  const put = [], sr = stage.getBoundingClientRect(), W = stage.clientWidth, H = stage.clientHeight, f = space(W, H);
  const block = [];
  for (const el of [$("key"), $("words"), $("foot"), $("top"), $("star")]) {
    if (!el || el.hidden) continue;
    const r = el.getBoundingClientRect(), px = el.id === "key" ? 24 : 14, py = el.id === "key" ? 20 : 10;
    if (r.width > 0 && r.height > 0) block.push([r.left - sr.left - px, r.top - sr.top - py, r.right - sr.left + px, r.bottom - sr.top + py]);
  }
  const hit = (x0, y0, x1, y1) => block.some((b) => x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1]);
  let h = "";
  for (const [n, x, y] of [...city.dongs].sort((a, b) => b[3] - a[3])) {
    const [a, b, ok] = night.project(x, y);
    if (!ok) continue;
    const hw = Math.max(30, n.length * 8.5 + 10), hh = 15;
    if (a - hw < f[0] + 6 || a + hw > f[2] - 6 || b - hh < f[1] + 4 || b + hh > f[3] - 4) continue;
    if (hit(a - hw, b - hh, a + hw, b + hh)) continue;
    if (put.some((q) => Math.abs(q[0] - a) < q[2] + hw + 10 && Math.abs(q[1] - b) < 32) || put.length >= (W < 700 ? 7 : 16)) continue;
    put.push([a, b, hw]);
    h += `<span style="left:${a | 0}px;top:${b | 0}px">${esc(n)}</span>`;
  }
  if (E.innerHTML !== h) E.innerHTML = h;
}
/** 월요일에 할 일: 이 구, 이 업종 페이지의 그 부분을 그대로 가져와 이 자리에서 보여 준다 */
async function monday() { if (S.sending === "monday") { sheet(false); return; } sheet("monday", "<p>읽는 중입니다.</p>"); try { const res = await fetch(page(), { signal: AbortSignal.timeout(20000) }); if (!res.ok) throw new Error(res.status); const h = new DOMParser().parseFromString(await res.text(), "text/html").querySelector("#do"); if (!h) throw new Error("empty"); const qName = S.own?.who ? `${D().name} ${S.own.who.name}` : null; if (qName) { for (const a of h.querySelectorAll("[data-q]")) a.href = a.dataset.q + encodeURIComponent(qName); for (const a of h.querySelectorAll("[data-site]")) a.href = `https://www.google.com/search?q=${encodeURIComponent(`site:${a.dataset.site} ${qName}`)}`; } const k = `${S.district}/${S.trade}`; sheet("monday", `<h2>월요일에 할 일</h2><p class="note">열어 보고, 문장을 복사하고, 알림을 받고, 마치면 표시하세요. 표시는 이 브라우저에만 저장됩니다.</p><ol class="do" data-key="${esc(k)}" data-name="${esc(S.own?.who?.name || "")}">${h.innerHTML}</ol><p><a href="${page()}">AI가 부른 이름과 근거 모두 보기</a></p>`); todo.sync($("send"), k); named($("send")); } catch { sheet("monday", `<p>불러오지 못했습니다. <button type="button" class="why" data-do="monday-again">다시</button> <a href="${page()}">이 업종의 페이지</a>에서 보실 수 있습니다.</p>`); } }
/** 월요일 알림 달력 파일. 매주 다시 읽는 업종만 매주 반복, 나머지는 한 번 점검 알림 */
function remind(own = S.own?.who, link_ = null) { const url = link_ ? link_ : S.own?.who ? `${location.origin}${page()}?shop=${S.own.who.i}` : `${location.origin}${page()}?step=5`, weekly = (DATA.weekly || []).includes(S.trade), label = own?.name || `${D().name} ${T().short}`; download(ics({ uid: `${S.district}-${S.trade}-${own?.i ?? "x"}`, title: weekly ? `${label}, 새 주에도 AI가 불렀을까` : `${label}, 지도·소개 정보 점검하기`, url, weekly })); }
/** 기억해 둔 내 가게로 */
async function mine(o = keep.get().own) { if (!o) return; const [d, i] = o.id.split("/"); S.district = d; if (TRADE.get(o.trade)) S.trade = o.trade; await step(4); if (S.step !== 4 || !ready()) return; const q = await ask("at", { district: d, i: +i }).catch(() => null); if (q) pick(q); else fail("기억해 둔 가게를 불러오지 못했습니다.", "mine-again"); }
function pins() { if (S.tag && night.M && S.step > 4) { const [x, y] = night.project(S.tag.X, S.tag.Y), e = $("star"); if (e) { e.style.left = `${x}px`; e.style.top = `${y}px`; } } if (S.step > 4) { act.pins(); return; } dongs(); if (S.tag && night.M) { const [x, y] = night.project(S.tag.X, S.tag.Y), e = $("star"); if (e) { e.style.left = `${x}px`; e.style.top = `${y}px`; } } if (S.step !== 4 || !S.own || !night.M) { if (S.step === 4 && $("tags").innerHTML) $("tags").innerHTML = ""; return; } const [x, y, ok] = night.project(S.own.X, S.own.Y), f = space(stage.clientWidth, stage.clientHeight); if (!ok || y < f[1] + 24 || y > f[3] - 4 || x < f[0] || x > f[2]) { if ($("tags").innerHTML) $("tags").innerHTML = ""; return; } $("tags").innerHTML = `<span class="pin" style="left:${Math.round(x)}px;top:${Math.round(y)}px">${esc(S.own.who?.name || "내 가게")}</span>`; }

// ---------- 보내기 ----------
async function send(kind) {
  const m = await import("/lib/share.js"), p = .5 ** (1 / 2.6), turned = city.total_("turned", p), loss = Math.max(0, city.total_("lossUnnamed", p)), q = span(.5), url = `${location.origin}/${S.district}${S.trade === "places-dining" ? "" : `/${S.trade}`}?ask=50`, f = city.seats?.dial;
  const nr = S.trade === "places-dining" ? narrowAt(.5) : null, nrLine = S.trade === "places-dining" ? (nr ? ` 좁혀 물으면 더 잃습니다(${nr.dName} ${nr.name} 약 ${pct(nr.v)}%, ${pct(nr.lo)}~${pct(nr.hi)}%).` : ` ${UNREAD}`) : "";
  const X = { night, city, id: `${S.district}-${S.trade}`, fit: (w, h, free) => districtView(D(), w, h, free), words: () => ({ name: D().name, trade: T().short, head: loss < .12 ? `절반이 같은 질문을 하면 한 주에 약 ${times(turned)},\n문 앞에서 돌아섭니다.` : `절반이 같은 질문을 하면 불리지 않은 곳은\n손님 ${q ? `${pct(q[0])}~${pct(q[1])}` : pct(loss)}%를 잃습니다.`, week: weekText(city.weeks?.[S.trade] || DATA.week), small: `모두가 같은 질문을 한다면. 셈한 것.${f ? ` 자리가 차는 때 ${pct(f)}%${city.seats.bands ? ` (${pct(city.seats.bands.dial.lo ?? 0)}~${city.seats.bands.dial.hi ? pct(city.seats.bands.dial.hi) : 100}%)` : ""}.` : ""}${nrLine}` }) }, note = (t) => { $("note").textContent = t; };
  try {
    if (kind === "link") { await navigator.clipboard.writeText(link.state()); note("이 다이얼 그대로 열리는 주소를 복사했습니다."); return; }
    note(kind === "film" ? "6초 동안 찍는 중입니다." : "그리는 중입니다."); await new Promise((r) => setTimeout(r, 60)); const file = kind === "film" ? await m.film(X) : await m.picture(X); note(await m.give(file, `${D().name}, 모두가 AI에게 물어본다면`, url)); window.__file = file;
  } catch (e) { console.warn(e); $("note").innerHTML = `만들지 못했습니다. <button type="button" class="why" data-send="${esc(kind)}">다시</button> 주소 복사는 됩니다.`; } finally { need = true; size(); wake(); }
}

// ---------- 주소: 지금 이 상태를 그대로 여는 링크 ----------
link.state = () => { const u = new URL(`/${S.district}${S.trade === "places-dining" ? "" : `/${S.trade}`}`, location.origin); if (dial.p) u.search = `?ask=${+(shareAt(dial.p) * 100).toPrecision(3)}`; return u.href; };
function link() { if (S.step > 4) { history.replaceState(null, "", act.address()); return; } const u = new URL(location.href); u.pathname = S.step ? `/${S.district}` : "/"; // 식당의 글 페이지에서 연 사람은 주소가 그대로 남아야 다시 열어도 할 일과 이름이 있다
  if (S.step && (S.trade !== "places-dining" || location.pathname.endsWith("/places-dining"))) u.pathname += `/${S.trade}`; u.search = S.step === 4 ? (S.own?.who ? `?shop=${S.own.who.i}` : "?step=5") : !S.step && act ? `?ask=${+(shareAt(dial?.p || 0) * 100).toPrecision(3)}` : S.step === 2 && dial?.p ? `?ask=${+(shareAt(dial.p) * 100).toPrecision(3)}` : ""; if (DATA.page !== "home" && !S.step) return; history.replaceState(null, "", u.pathname + u.search + (S.step ? "" : location.hash)); }

// ---------- 손 ----------
function hands() {
  const c = $("sky"), P = new Map(); let moved = 0, start = null;
  const ground = (px, py) => { const K = night.M; let lo = night.cam; const w = c.clientWidth, h = c.clientHeight; let x = lo.x, y = lo.y; for (let i = 0; i < 12; i++) { const a = night.project(x, y), e = night.cam.dist * 1e-3, b = night.project(x + e, y), d = night.project(x, y + e), A = (b[0] - a[0]) / e, B = (d[0] - a[0]) / e, C_ = (b[1] - a[1]) / e, D_ = (d[1] - a[1]) / e, q = A * D_ - B * C_, u = px - a[0], v = py - a[1]; if (!q) break; x += (u * D_ - v * B) / q; y += (A * v - C_ * u) / q; } return [x, y]; };
  c.addEventListener("pointerdown", (e) => { c.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; fly = null; start = [...P.values()].map((v) => [...v]); wake(); });
  c.addEventListener("pointermove", (e) => {
    const p = P.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1], cam = night.cam; moved += Math.abs(dx) + Math.abs(dy); if (moved > 8) S.panned = true;
    if (P.size === 1 && !e.shiftKey && e.buttons !== 2) { const k = cam.dist / night.px * (night.H / c.clientHeight), s = Math.sin(cam.bearing), q = Math.cos(cam.bearing), f = dy / Math.max(.3, Math.cos(cam.pitch)); cam.x -= (dx * q - f * s) * k; cam.y -= (-dx * s - f * q) * k; }
    else if (P.size === 1) { cam.bearing += dx * .005; cam.pitch = Math.min(1.35, Math.max(0, cam.pitch - dy * .004)); }
    else { const o = [...P.entries()].find(([i]) => i !== e.pointerId)[1], a = Math.hypot(p[0] - o[0], p[1] - o[1]), b = Math.hypot(e.clientX - o[0], e.clientY - o[1]); zoom(a / Math.max(1, b)); cam.bearing -= Math.atan2(e.clientY - o[1], e.clientX - o[0]) - Math.atan2(p[1] - o[1], p[0] - o[0]); }
    p[0] = e.clientX; p[1] = e.clientY; wake();
  });
  const up = (e) => { if (S.step > 4 && P.size === 1 && moved < 8 && e.type === "pointerup") { const r = c.getBoundingClientRect(); act.tap(e.clientX - r.left, e.clientY - r.top, ground); } else if (P.size === 1 && moved < 8 && e.type === "pointerup" && ready()) { const r = c.getBoundingClientRect(), a = e.clientX - r.left, b = e.clientY - r.top; if (S.step === 4) place(...ground(a, b)); else if (S.step === 2) star(a, b); } P.delete(e.pointerId); }; c.addEventListener("pointerup", up); c.addEventListener("pointercancel", up); c.addEventListener("contextmenu", (e) => e.preventDefault());
  const zoom = (k) => { const cam = night.cam, d = Math.min(1500, Math.max(.35, cam.dist * k)); cam.pitch += (tilt(d) - tilt(cam.dist)) * .8; cam.dist = d; };
  c.addEventListener("wheel", (e) => { if (!e.ctrlKey && (!S.step || S.step === 5)) return; e.preventDefault(); fly = null; S.panned = true; zoom(Math.exp(e.deltaY * .0012)); wake(); }, { passive: false });
  addEventListener("keydown", (e) => { if (e.key === "Escape") { if (S.sending) { sheet(false); return; } if ($("found")?.innerHTML) { $("found").innerHTML = ""; return; } if ($("more").classList.contains("open")) { $("more").classList.remove("open"); return; } } if (/INPUT|SELECT|BUTTON|A/.test(e.target.tagName) || e.metaKey || e.ctrlKey) return; if (e.key === "ArrowRight" || e.key === "ArrowLeft") { const L = act ? [5, 6, 7, 0, 1, 2, 3, 4] : [0, 1, 2, 3, 4], n = L[L.indexOf(S.step) + (e.key === "ArrowRight" ? 1 : -1)]; if (n !== undefined) step(n); } });
}
function clicks() {
  stage.addEventListener("click", (e) => { if (e.target.id === "scrim") { sheet(false); return; } if (e.target.closest("#findshop")) { if (act && !e.ctrlKey && !e.metaKey && !e.shiftKey) { e.preventDefault(); act.does.search(); } return; } if ($("found")?.innerHTML && !e.target.closest("#look")) $("found").innerHTML = ""; const b = e.target.closest("button"); if (!b) { if (e.target.closest("#more") && !e.target.closest("a")) $("more").classList.toggle("open"); return; } if (b.dataset.step) step(+b.dataset.step); else if (act && act.does[b.dataset.do]) act.does[b.dataset.do](); else if (b.dataset.seen) act.pick(+b.dataset.seen); else if (b.dataset.do === "next") step(S.step + 1); else if (b.dataset.lane) { S.trade = b.dataset.lane; S.touched = true; step(2); } else if (b.dataset.do === "monday") monday(); else if (b.dataset.do === "monday-again") { S.sending = false; monday(); } else if (b.dataset.do === "find-again") { if ($("findme")) (S.step > 4 ? act.look : look)($("findme").value); } else if (b.dataset.do === "shop-again") { if (S.own?.who?.trade) fetchShop(S.own.who, S.own.who.trade); } else if (b.dataset.do === "star-again") { if (S.lastStar) showStar(S.lastStar); } else if (b.dataset.do === "mine-again") mine(); else if (b.dataset.do === "shut") sheet(false); else if (b.dataset.do === "ics") remind(); else if (b.dataset.do === "find") { S.trade = "places-dining"; step(4); } else if (b.dataset.do === "remember") { const o = keep.get().own, id = `${S.district}/${S.own.who.i}`; keep.set({ own: o?.id === id ? null : entry(S.district, S.own.who.i, S.own.who.name, S.trade, S.own.who.r) }); S.mine = keep.get().own; say(); mineBox?.draw(); } else if (b.dataset.do === "mine") mine(); else if (b.dataset.do === "open") $("more").classList.toggle("open"); else if (b.dataset.found) pick(look.list[+b.dataset.found]); else if (b.dataset.do === "wide") { S.wide = !S.wide; S.framed = `${S.district}/${S.trade}`; dial.limits(null, null); say(); step(2); } else if (b.dataset.do === "why") { S.why = !S.why; say(); } else if (b.dataset.do === "share") { if (S.sending === "send") sheet(false); else { sheet("send", SEND); $("send").querySelector("button")?.focus(); } } else if (b.dataset.send) send(b.dataset.send); else if (b.dataset.do === "reload") location.reload(); else if (b.dataset.do === "again") { loading = null; if (S.step === 4 && S.own) count(); else step(S.step || 1); } else if (b.dataset.by) { const n = +b.dataset.by; S.by = S.by === n ? 0 : n; hand(); if (S.own) count(); } });
  stage.addEventListener("input", (e) => { if (e.target.id === "findme") (S.step > 4 ? act.look : look)(e.target.value); });
  stage.addEventListener("change", (e) => { if (S.step > 4) { act.change(e); return; } if (e.target.id === "pickd") { S.district = e.target.value; if (!D().trades.includes(T().id)) S.trade = "places-dining"; S.touched = true; const i = S.step || 1; drop(); loading = null; if (S.step) go(districtView(D()), 5); step(i); } else if (e.target.id === "pickt") { S.trade = e.target.value; S.own = null; S.touched = true; step(S.step === 4 ? 4 : 2); } });
  document.addEventListener("change", (e) => { const c = e.target; if (c?.matches?.('input[type="checkbox"][data-task]')) { const k = c.closest("[data-key]")?.dataset.key || `${S.district}/${S.trade}`; todo.set(k, c.dataset.task, c.checked); todo.sync($("send"), k); const rd = document.querySelector(`#read #do[data-key="${CSS.escape(k)}"]`); if (rd) todo.sync(rd, k); } });
}

/** 첫 막에서 찾은 가게를 둘째 막의 셈으로 데려간다 */
async function flow(w) { if (!w) return; const q = { i: w.i, name: w.name, trade: w.trade, at: w.at }; await step(4); if (S.step === 4 && ready()) pick(q); }
/** 켠 그림과 끈 그림(dev/eyes-stills.mjs)을 바꾼다 */
function swap(on) { for (const e of $("still").parentNode.querySelectorAll("source, img")) { const m = e.tagName !== "IMG"; e[m ? "srcset" : "src"] = `/e/home${on ? "-ai" : ""}${m ? "-m" : ""}.webp`; } }
/** 움직이는 지도를 그릴 수 없을 때도 누르면 그림이 바뀐다 */
function plain() {
  const b = $("eye"), W = DATA.eyes?.seoul; if (!b || !W || DATA.page !== "home") return; const f = $("findshop"); if (f) { f.href = "/seoul-gangnam/places-dining#names"; f.textContent = "AI가 부른 이름 보기"; } /* 지도 없이는 검색 대신 글 페이지로 */ const N = (x) => M(num(x)), line = $("line").innerHTML, set = (on) => { b.setAttribute("aria-pressed", String(on)); b.textContent = on ? "모두 다시 켜기" : "AI의 눈으로 보기"; swap(on); $("line").innerHTML = on ? `식당 ${N(W.shops)}곳 가운데 <br>AI가 추천한 이름은 <span class="nb">${N(W.names)}개.</span>` : line; };
  b.addEventListener("click", () => set(b.getAttribute("aria-pressed") !== "true"));
}

// ---------- 시작 ----------
async function begin() {
  bindTodo(); watchBusy(stage, $("busy"));
  const rd = document.querySelector("#read #do"); if (rd) todo.sync(rd, rd.dataset.key);
  if ($("mine")) mineBox = showMine($("mine"), (o) => ({ district: DIST.get(o.id.split("/")[0])?.name, trade: TRADE.get(o.trade)?.short }));
  const q = new URLSearchParams(location.search), at = Number(q.get("ask"));
  try { night = new Night($("sky"), {}); } catch (e) { console.warn(e.message); stage.classList.add("off"); $("steps").hidden = true; plain(); if (DATA.page === "home") $("more").innerHTML += "이 브라우저에서는 움직이는 지도를 그릴 수 없어 그림으로 보여 드립니다. 아래에 구마다의 결과가 있습니다."; return; }
  window.__night = night; window.__stats = stats; window.__S = S; night.look.haze = 1;
  dial = new Dial($("wheel"), $("dial"), (p) => { S.touched = true; S.auto = 0; dialtext(); if (pair) { pair.setDial(p); panes(); } if (!S.step) nation?.setDial(p); city?.setDial(p); if (S.step === 4 && S.own) { clearTimeout(count.t); count.t = setTimeout(() => count(), 160); } if (lanes) lanes.setDial(p); $("dial").setAttribute("aria-valuetext", `${outOf(shareAt(p))} AI에게 묻는다`); say(); if (lanes) placeLanes(); clearTimeout(begin.l); begin.l = setTimeout(link, 300); wake(); });
  $("dial").setAttribute("aria-valuetext", "아무도 묻지 않는다"); hands(); clicks(); size(); new ResizeObserver(() => { size(); dial.size(); layout(); placeLanes(); if (pair) panes(); if (!fly && !S.panned && night.meta) reframe(0); }).observe(stage);
  $("sky").addEventListener("webglcontextlost", (e) => { e.preventDefault(); stage.classList.remove("live"); }); $("sky").addEventListener("webglcontextrestored", () => location.reload());
  if (DATA.eyes) act = firstAct({ $, S, DATA, DIST, TRADE, night, calm, stage, keep, todo, wide, layout, fit, KOREA, go, wake, say, where, link, step, sheet, tag, fail, lists, remind, kept: () => mineBox?.draw(), flying: () => !!fly, flow, swap, live: () => setTimeout(() => stage.classList.add("live"), 60) });
  Object.assign(night.cam, DATA.page === "home" ? countryView() : districtView(D()));
  stage.classList.add("busy"); try { await night.loadCountry(); if (!(DATA.page === "home" && act && !q.has("ask"))) await night.loadLand(); stage.classList.remove("busy"); } catch (e) { stage.classList.remove("busy"); console.warn(e.message); stage.classList.add("off"); $("more").innerHTML = `지도 자료를 받지 못했습니다. 아래 글은 그대로 읽을 수 있습니다. <button class="next" type="button" data-do="reload">다시</button>`; return; }
  if (DATA.nation) { nation = night.nation = new Nation(night, DATA.districts.map((d) => { const [x, y] = world(...d[3]); return { x, y, full: d[8] ? placeOf(d[8]) : null }; })); nation.want = DATA.page === "home" ? 1 : 0; } requestAnimationFrame(frame); wake(4000); const live = () => stage.classList.add("live"); if (!(DATA.page === "home" && act && !q.has("ask"))) setTimeout(live, DATA.page === "home" ? 60 : 900);
  const last = keep.get(); if (last.own) S.mine = last.own; window.__act = act;
  if (DATA.page === "home" && act && !q.has("ask")) { if (DIST.get(last.district)?.trades.length) S.district = last.district; S.trade = "places-dining"; if (nation) nation.want = 0; if (S.step !== 7) await act.start(q); wake(); return; } // 받는 동안 ‘내 가게 찾기’를 눌렀으면 첫 화면으로 되돌리지 않는다
  if (DATA.page === "home") { if (at > 0) { dial.set(placeOf(Math.min(100, at) / 100)); nation?.setDial(dial.p); S.touched = true; } if (DIST.get(last.district)?.trades.length) { S.district = last.district; const t = TRADE.get(last.trade); if (t?.ok && D().trades.includes(t.id)) S.trade = last.trade; } step(0, { jump: true }); ranges(S.district).then(say); setTimeout(() => want().catch(() => {}), 1200); }
  else { if (at > 0) { dial.set(placeOf(Math.min(100, at) / 100)); S.touched = true; } else if (DATA.page === "trade") { dial.set(1); S.touched = true; } const shop = q.get("shop"); await step(q.get("step") === "5" || shop ? 4 : 2, { jump: true }); if (/^\d+$/.test(shop || "")) { const w = await ask("at", { district: S.district, i: +shop }).catch(() => null); if (w) pick(w); else fail("이 가게의 자리를 불러오지 못했습니다.", "reload"); } }
}
begin();
