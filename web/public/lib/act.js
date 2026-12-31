// 첫 막 ‘AI의 눈’: 불을 끄고(5), 우리 동네를 보고(6), 내 가게를 찾는다(7). 여기 나오는 수는 모두 센 것이고 엔진을 쓰지 않는다.
import { Eyes, inside } from "./eyes.js";
import { world } from "./geo.js";
import { M, esc, num, josa, weekText, isClinic } from "./words.js";
import { entry } from "./mine.js";
import { named } from "./todo.js";
import { again, SEARCHING, listFailed, noShop } from "./states.js";

const GR = "https://www.genrank.com/ko-kr", SEOUL = /^seoul-/;
const bare = (s) => String(s).toLowerCase().replace(/[^0-9a-z가-힣]/g, "");
// 끊기지도 오지도 않는 요청은 끊고 ‘다시’를 준다
const get = async (u, k = "json") => { const r = await fetch(u, { signal: AbortSignal.timeout(k === "arrayBuffer" ? 60000 : 20000) }); if (!r.ok) throw new Error(`${u} ${r.status}`); return r[k](); };

/** app: app.js가 넘겨주는 것(무대, 상태, 카메라, 글) */
export function firstAct(app) {
  const { $, S, DATA, DIST, TRADE, night, calm, stage } = app, W = DATA.eyes, A = { on: false, place: "seoul", dong: -1, shop: null, one: null, key: null, edges: null }, cache = new Map();
  const T = () => TRADE.get(S.trade), D = () => DIST.get(S.district), first = () => S.step === 5, week = weekText(DATA.week);
  const eyes = night.eyes = new Eyes(night); eyes.go = eyes.goal = 0;

  // ---------- 자료 ----------
  let core = null, rest = null;
  const load = () => core ||= Promise.all([get("/e/seoul.bin", "arrayBuffer"), get("/m/e/lit.json"), get("/e/edges.json")]).then(([a, l, e]) => { eyes.add(a); eyes.setLit(l.d); A.edges = e; const pick = (f) => Object.entries(e).filter(([id]) => f(id)).flatMap(([, r]) => r); eyes.outline("seoul", pick((id) => SEOUL.test(id))); eyes.outline("edge", pick((id) => !SEOUL.test(id))); }).catch((e) => { core = null; throw e; });
  const loadRest = () => rest ||= get("/e/rest.bin", "arrayBuffer").then((b) => eyes.add(b, true)).catch((e) => { rest = null; throw e; });
  /** 한 구: 등록부의 자리(d/points), 행정동, 불린 곳 */
  function open(id) {
    if (cache.has(id)) return cache.get(id);
    const p = Promise.all([get(`/d/points/${id}.bin`, "arrayBuffer"), get(`/e/dong/${id}.json`), get(`/m/e/${id}.json`)]).then(([b, d, ai]) => {
      const v = new DataView(b), n = v.getUint32(4, true), pad = (k) => k + (-k & 3), lon0 = v.getFloat64(8, true), lat0 = v.getFloat64(16, true), mx = v.getFloat32(24, true), my = v.getFloat32(28, true), u = v.getFloat32(32, true), o = 48 + 2 * pad(2 * n);
      const X = new Int16Array(b, 48, n), Y = new Int16Array(b, 48 + pad(2 * n), n), trade = new Uint8Array(b, o, n), flag = new Uint8Array(b, o + 2 * pad(n), n), xy = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) { const q = world(lon0 + X[i] * u / mx, lat0 + Y[i] * u / my); xy[i * 2] = q[0]; xy[i * 2 + 1] = q[1]; }
      const dongs = d.d.map(([code, name, pop, rings]) => { const r = rings[0]; let a = 0, x = 0, y = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const c = r[j] * r[i + 1] - r[i] * r[j + 1]; a += c; x += (r[j] + r[i]) * c; y += (r[j + 1] + r[i + 1]) * c; } return { code, name, pop, rings, x: x / (3 * a), y: y / (3 * a) }; });
      return { id, n, xy, trade, flag, dongs, ids: ai.ids, trades: ai.trades };
    });
    p.catch(() => cache.delete(id)); cache.set(id, p); if (cache.size > 3) cache.delete(cache.keys().next().value); return p;
  }
  const now = () => A.one?.trades[S.trade], ready = () => A.key === `${S.district}/${S.trade}`;
  async function show() {
    const id = S.district, key = `${id}/${S.trade}`; stage.classList.add("busy");
    try {
      const o = await open(id); if (S.district !== id || S.step < 6) return false; if (!o.trades[S.trade]) { S.trade = o.trades["places-dining"] ? "places-dining" : Object.keys(o.trades)[0]; app.where(); }
      const t = o.trades[S.trade], pool = new Set(T().pool), lit = new Map(t.s.map((q) => [q[0], q])), L = []; for (let i = 0; i < o.n; i++) if ((pool.has(o.trade[i]) && !(o.flag[i] & 8)) || lit.has(i)) L.push(i);
      const xy = new Float32Array(L.length * 2), k = new Uint8Array(L.length); L.forEach((i, j) => { xy[j * 2] = o.xy[i * 2]; xy[j * 2 + 1] = o.xy[i * 2 + 1]; k[j] = lit.has(i) ? 1 : 0; });
      if (A.one !== o) A.dong = -1; A.one = o; A.lit = lit; A.key = `${id}/${S.trade}`; eyes.setOne(xy, k); eyes.outline("dong", o.dongs.flatMap((d) => d.rings)); eyes.outline("own", A.edges?.[id]); outline(); return true;
    } finally { if (`${S.district}/${S.trade}` === key || S.step < 6) stage.classList.remove("busy"); }
  }
  const outline = () => eyes.outline("pick", A.one?.dongs[A.dong]?.rings);

  // ---------- 카메라 ----------
  const corners = (rings) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const r of rings) for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); c = Math.max(c, r[i]); b = Math.min(b, r[i + 1]); d = Math.max(d, r[i + 1]); } return [[a, b], [c, b], [a, d], [c, d]]; };
  /** 끄기 전과 끈 뒤에 지도가 움직이지 않도록, 빈자리는 글의 길이와 상관없이 잡는다 */
  function free() {
    app.layout(); const w = stage.clientWidth, h = stage.clientHeight, sr = stage.getBoundingClientRect(), foot = $("foot").getBoundingClientRect().top - sr.top;
    if (app.wide() > 1.1) return [Math.max(w * .37, Math.min(w * .45, 40 + 27 * 16 + w * .03)), 64, w * .975, foot - 10];
    const eye = $("eye").getBoundingClientRect(), top = (eye.height ? eye.bottom : $("line").getBoundingClientRect().bottom) - sr.top + 8, more = parseFloat(getComputedStyle($("more")).getPropertyValue("--room")) || 150; return [w * .015, top, w * .985, Math.max(top + 120, foot - more - 6)];
  }
  function view() {
    const w = stage.clientWidth, h = stage.clientHeight, f = free(), look = { pitch: .22, bearing: 0, max: 2600 };
    if (first()) return A.place === "nation" ? app.fit(app.KOREA, f, w, h, { ...look, pitch: .3, dist: 1100 }) : app.fit(corners(Object.entries(A.edges || {}).filter(([id]) => SEOUL.test(id)).flatMap(([, r]) => r)), f, w, h, { ...look, dist: 70 });
    if (A.shop) return app.fit([[A.shop.at[0] - .55, A.shop.at[1] - .55], [A.shop.at[0] + .55, A.shop.at[1] + .55]], f, w, h, { ...look, pitch: .35, dist: 3 });
    const o = A.one; return app.fit(corners(o.dongs[A.dong]?.rings || body(o)), f, w, h, { ...look, pitch: .3, dist: 14 });
  }
  /** 구 전체를 볼 때: 가게가 거의 없는 먼 섬과 산까지 담지 않는다(가게의 98%가 드는 폭) */
  function body(o) { const l = eyes.one?.xy; if (!l?.length) return o.dongs.flatMap((d) => d.rings); const X = [], Y = []; for (let i = 0; i < l.length; i += 2) { X.push(l[i]); Y.push(l[i + 1]); } X.sort((a, b) => a - b); Y.sort((a, b) => a - b); const q = (v, p) => v[Math.min(v.length - 1, Math.floor(v.length * p))]; return [[q(X, .01), q(Y, .01), q(X, .99), q(Y, .99)]]; }
  const fly = (s) => { S.panned = false; return app.go(view(), calm.matches ? 0 : s); };

  // ---------- 걸음 ----------
  async function enter(i, { jump, keep } = {}) {
    if (i !== 7) A.shop = null; if (i === 5) A.dong = -1; if (i > 5 && !A.seen) set(true); // 동네와 가게는 ‘불이 남았나’를 묻는 자리이므로 끈 채로 연다
    eyes.goal = 1; eyes.wideGoal = first() && A.place === "nation" ? 1 : 0; app.where(); app.say(); app.link(); mark(); app.wake();
    try {
      if (i === 5) { eyes.nearGoal = 0; stage.classList.add("busy"); try { await Promise.all([load(), A.place === "nation" ? loadRest() : 0]); } finally { stage.classList.remove("busy"); } if (jump) { eyes.go = 1; eyes.wide = eyes.wideGoal; } app.live(); if (S.step !== 5) return; await fly(jump ? 0 : 2.2); setTimeout(() => loadRest().catch(() => {}), 2500); return; }
      load().then(() => { if (A.one) eyes.outline("own", A.edges[A.one.id]); }).catch(() => {}); if (i === 6 && !keep) A.dong = -1; if (!await show() || S.step !== i) return; app.live(); eyes.nearGoal = 1; if (jump) { eyes.go = eyes.near = 1; } app.where(); app.say(); await fly(jump ? 0 : 2);
    } catch (e) { console.warn(e); app.fail(i === 5 ? "식당의 자리를 받지 못했습니다." : "이 구의 자료를 받지 못했습니다.", "eyes-again"); }
  }
  function leave() { eyes.goal = 0; $("tags").innerHTML = ""; $("dongs").innerHTML = ""; }
  function set(on) { A.on = on; A.seen = A.seen || on; document.documentElement.classList.toggle("seen", !!A.seen); eyes.want = on ? 1 : 0; mark(); app.wake(4000); }
  const mark = () => { const b = $("eye"); if (!b) return; b.hidden = S.step < 5; b.setAttribute("aria-pressed", String(A.on)); b.textContent = A.on ? "모두 다시 켜기" : "AI의 눈으로 보기"; stage.classList.toggle("lit", S.step > 5 && !A.on); stage.classList.toggle("nation", S.step === 5 && A.place === "nation"); };
  function toggle() { set(!A.on); if (!stage.classList.contains("live")) app.swap(A.on); if (!A.on) app.tag(null); if (first()) where(); app.say(); app.link(); }

  // ---------- 말 ----------
  const btn = (d, t, k = "next") => `<button type="button" class="${k}" data-do="${d}">${t}</button>`, main = (d, t) => btn(d, t, A.on ? "next go" : "next"), acts = (...x) => `<span class="acts">${x.filter(Boolean).join(" ")}</span>`, quote = (t) => `<a href="${GR}/q/${encodeURIComponent(`${S.trade}--${S.district}`)}">“${esc(t.q)}”</a>`;
  const BEFORE = "AI의 답을 모으는 GenRank.com이 AI 여섯 곳에 구마다 “강남 맛집 추천해 줘”처럼 물었습니다. 누르면 그 답에 나온 식당만 남습니다.";
  const ONE = `질문 하나, 한 주의 답입니다. 다르게 물으면 다른 이름이 나옵니다.`;
  const mineBtn = () => (S.mine ? btn("eyes-mine", `${esc(S.mine.name)}, 지금도 불릴까`) : "");
  /** 센 법은 눌러야 펼친다. 조건(질문 하나, 한 주)은 늘 밖에 둔다 */
  const how = (t) => `<details class="how"><summary>어떻게 센 것인가</summary><span>${BEFORE} ${t}</span></details>`;
  function words5() {
    const n = A.place === "nation", q = n ? W.nation : W.seoul, off = q.shops - (q.lights - q.other);
    // 첫 화면은 물음 한 줄과 단추 하나. 설명은 누른 뒤에 있다
    if (!A.on) return { line: `${n ? `전국 ${M(q.places)}개 도시·구의` : "서울의"} 식당 <span class="nb">${M(num(q.shops))}곳.</span> <br>AI는 몇 곳을 추천할까요?`, more: n ? `<small class="how">빛이 없는 땅은 GenRank가 재지 않는 곳이라 비워 두었습니다.</small>${acts(btn("seoul", "서울로"))}` : "" };
    const line = `식당 ${M(num(q.shops))}곳 가운데 <br>AI가 추천한 이름은 <span class="nb">${M(num(q.names))}개.</span>`;
    if (n) return { line, more: `행정동 ${M(num(q.dongs))}곳 가운데 ${M(num(q.dark))}곳에는 불린 식당이 없습니다. ${ONE}${how(`자리를 찾은 ${num(q.lights)}곳만 켜져 있습니다. 식당이 ${M(num(W.length.small.first))}~${M(num(W.length.small.last))}곳인 도시에서도, ${M(num(W.length.big.first))}~${M(num(W.length.big.last))}곳인 도시에서도 이름은 ${M(W.length.small.names)}개입니다(중앙값). 빛이 없는 땅은 GenRank가 재지 않는 곳입니다.`)}${acts(main("hood", "우리 동네는?"), btn("seoul", "서울로", "why"))}` };
    // 켜진 불에는 식당 말고 다른 업종으로 등록된 곳(q.other)도 있다. 빼기가 맞도록 나누어 적는다
    return { line, more: `꺼진 곳은 못한 곳이 아니라 답에 나오지 않은 곳입니다. ${ONE}${how(`등록부의 식당 가운데 ${M(num(q.lights - q.other))}곳에 불이 남고 ${M(num(off))}곳이 꺼졌습니다. 카페처럼 다른 업종으로 올라 있지만 AI가 맛집으로 부른 ${M(num(q.other))}곳도 켜서, 켜진 불은 ${M(num(q.lights))}곳입니다. 한 구의 답에 나온 이름은 ${M(W.length.min)}~${M(W.length.max)}개뿐이라, 많이 꺼지는 데에는 질문이 하나인 탓도 있습니다. 자리를 찾지 못한 이름은 불을 켜지 못했습니다.`)}${acts(main("hood", "우리 동네는?"), mineBtn(), btn("nation", "전국 보기", "why"))}` };
  }
  const only = () => `지도에는 ${esc(D().name)}의 불만 그렸습니다.`;
  const unit = () => (T().spot === T().name ? T().short : T().spot);
  const lost = (t) => (t.un ? `${esc(D().name)}의 답에 나온 이름 ${M(t.names)}개 가운데 ${M(t.un)}개는 등록부에서 자리를 찾지 못해 어느 동네인지 모릅니다.` : "");
  function words6() {
    if (!ready()) return { line: `${esc(D().name)}의 불을 켜는 중입니다.`, more: "가게의 자리를 받고 있습니다." };
    const t = now(), o = A.one, q = o.dongs[A.dong], u = esc(unit()), go = acts(main("myshop", "내 가게는?"), q ? btn("whole", `${esc(D().name)} 전체`, "why") : "");
    if (q) {
      const n = t.n[A.dong], k = t.s.filter((x) => x[2] === A.dong).length, name = `<span class="nb">${esc(q.name)}</span>`;
      if (!n && !k) return { line: `${name}에는 등록된 <br>${esc(josa(unit(), "이", "가"))} 없습니다.`, more: `등록부에 없다는 뜻입니다.${go}` };
      if (!A.on) return { line: `${name}의 <br>${u} <span class="nb">${M(num(n))}곳.</span>`, more: `“AI의 눈으로 보기”를 누르면 AI가 부른 곳만 남습니다.${go}` };
      if (!k) return { line: `${name} ${u} ${M(num(n))}곳 가운데 <br>AI가 부른 곳은 <span class="nb">없습니다.</span>`, more: `이 동에는 ${M(num(q.pop))}명이 삽니다. ${lost(t)}<small class="how">${quote(t)}라고 물은 한 주의 답입니다. 다르게 물으면 다른 이름이 나옵니다. ${only()}</small>${go}` };
      return { line: `${name} ${u} ${M(num(n))}곳 가운데 <br>AI가 부른 곳은 <span class="nb">${M(k)}곳입니다.</span>`, more: `남은 불을 누르면 이름이 나옵니다. ${lost(t)}<small class="how">${quote(t)}라고 물은 한 주의 답입니다. 다르게 물으면 다른 이름이 나옵니다.</small>${go}` };
    }
    if (!A.on) return { line: `${esc(D().name)}의 <br>${u} <span class="nb">${M(num(t.shops))}곳.</span>`, more: `지도에서 우리 동네를 눌러 보세요.${go}` };
    const dark = o.dongs.map((_, i) => i).filter((i) => !t.s.some((x) => x[2] === i)).length, near = t.s.filter((x) => x[3] !== undefined).length;
    return { line: `${esc(D().name)} ${u} ${M(num(t.shops))}곳 가운데 <br>AI가 부른 이름은 <span class="nb">${M(t.names)}개입니다.</span>`, more: `${dark ? `행정동 ${M(o.dongs.length)}곳 가운데 ${M(dark)}곳에는 불린 곳이 없습니다.` : `행정동 ${M(o.dongs.length)}곳 모두에 불린 곳이 있습니다.`} 지도에서 우리 동네를 눌러 보세요.<small class="how">${quote(t)}라고 물어 AI ${t.a}곳이 답했습니다. 자리를 찾은 ${t.s.length}곳이 켜져 있습니다${near ? `(이웃 구를 물었을 때 불린 ${near}곳 포함)` : ""}. ${ONE} ${only()}</small>${go}` };
  }
  /** 답한 AI마다 이 가게를 불렀는지. 한 가게의 것만 보인다 */
  const six = (r) => (r.all?.length ? `<span class="six">${r.all.map((m) => `<span${r.by.includes(m) ? ' class="y"' : ""}>${esc(m)} <b>${r.by.includes(m) ? "불렀음" : "안 부름"}</b></span>`).join("")}</span>` : "");
  const isKept = (w) => app.keep.get().own?.id === `${S.district}/${w.i}`;
  function words7() {
    if (!A.shop) return { line: `내 가게에 <br>불이 남아 있을까요?`, more: `이름으로 찾아보세요. 찾는 일은 이 브라우저 안에서만 하고 남기지 않습니다.` };
    const w = A.shop, name = `<span class="nb">${esc(w.name)}</span>`, t = now(), r = w.r, more = acts(btn("light", "지금 할 일 하기", "next go"), btn("eyes-flow", "손님은 어떻게 될까", "why"), r?.read ? btn("eyes-keep", isKept(w) ? "기억 지우기" : "내 가게 기억하기", "why") : "", r?.read && isKept(w) ? `<small class="kept" role="status">이 브라우저에 저장했습니다. 다음에 열면 첫 화면에서 새 측정 주와 견줍니다.</small>` : "");
    if (w.state === "none") return { line: `${name}, <br>재지 않는 업종입니다.`, more: `GenRank가 ${esc(D().name)}에서 이 업종을 묻지 않아 불렸는지 알 수 없습니다.` };
    if (w.state === "wait") return { line: name, more: "AI의 답을 확인하는 중입니다." };
    if (!r) return { line: name, more: `AI의 답을 불러오지 못했습니다. ${again("eyes-shop-again", "why")}` };
    if (!r.read) return { line: name, more: "이 업종의 답은 아직 읽지 않았습니다." };
    const q = A.one.dongs[w.dong], here = q ? t.s.filter((x) => x[2] === w.dong).length : 0, all = q ? `${esc(q.name)}에서 불린 ${esc(josa(unit(), "은", "는"))} ${here ? `${M(here)}곳입니다` : "없습니다"}. ` : "", last = w.last != null && w.lastWeek !== r.week ? ` 지난번에 보셨을 때는 ${M(w.last)}곳이었습니다.` : "";
    if (r.n) return { line: `${name}, <br>불이 켜져 있습니다.`, more: `${esc(weekText(r.week))}에 ${w.from ? `${esc(josa(DIST.get(w.from)?.name || "이웃 구", "을", "를"))} 물었을 때 ` : ""}AI ${M(r.a)}곳 가운데 ${M(r.n)}곳이 <a href="${GR}/e/${encodeURIComponent(r.slug)}">${esc(r.name)}</a>${josa(r.name, "을", "를").slice(r.name.length)} 불렀습니다.${six(r)}${last} ${all}<small class="how">순위도 평가도 아닙니다. 다음 주에는 달라질 수 있습니다.</small>${more}` };
    return { line: `${name}, <br>불이 꺼져 있습니다.`, more: `${esc(weekText(r.week))}에 AI ${M(r.a)}곳 어디도 부르지 않았습니다.${six(r)}${last} ${all}${r.similar?.length ? `이름이 비슷한 곳은 답에 있습니다: ${r.similar.map((x) => `<a href="${GR}/e/${encodeURIComponent(x.slug)}">${esc(x.name)}</a>`).join(", ")}. 같은 가게인지는 확인하지 못했습니다. ` : ""}<small class="how">${quote(t)}라는 질문 하나의 답입니다. 다르게 물으면 불릴 수도 있습니다. 못한 가게라는 뜻이 아닙니다.</small>${more}` };
  }
  const words = () => [words5, words6, words7][S.step - 5]();
  function where() {
    if (first()) { $("where").textContent = ""; // 누르기 전에는 짧게, 누른 뒤(AI의 답이 보일 때)에는 분야와 질문 링크까지
      $("src").innerHTML = `출처: <a href="${GR}/c/places-dining">GenRank.com</a> (${A.on ? `<a href="${GR}/c/places-dining">식당 분야</a>, <a href="${GR}/q/places-dining--seoul-gangnam">강남 질문</a>, ` : ""}구마다 질문 하나, <span class="nb">${esc(week)}</span>), 소상공인시장진흥공단 상가(상권)정보`; return; }
    const { ds, ts } = app.lists((t) => !A.one || A.one.id !== S.district || !!A.one.trades[t.key]), o = ready() ? A.one : null;
    const old = $("findme"), typed = old?.dataset.in === S.district ? old.value : ""; // 받는 동안 치던 글은 남긴다
    $("where").innerHTML = `<select id="pickd" aria-label="내 구">${ds}</select>${S.step === 6 ? `<select id="pickn" aria-label="우리 동네"><option value="-1">동네 고르기</option>${o ? o.dongs.map((d, i) => [d.name, i]).sort((a, b) => a[0].localeCompare(b[0], "ko")).map(([n, i]) => `<option value="${i}"${i === A.dong ? " selected" : ""}>${esc(n)}</option>`).join("") : ""}</select>` : ""}<select id="pickt" aria-label="업종">${ts}</select>${S.step === 7 ? `<span id="look"><input id="findme" type="search" autocomplete="off" placeholder="가게 이름으로 찾기" aria-label="가게 이름으로 찾기" data-in="${esc(S.district)}" value="${esc(A.shop?.name || typed)}"><ul id="found"></ul></span>` : ""}`;
    $("src").innerHTML = `출처: <a href="${GR}/q/${encodeURIComponent(`${S.trade}--${S.district}`)}">GenRank.com</a> (<a href="${GR}/c/${encodeURIComponent(S.trade)}">${esc(T().short)} 분야</a>, <span class="nb">${esc(week)}</span>), 소상공인시장진흥공단${isClinic(S.trade) ? ", 건강보험심사평가원" : ""}`;
  }

  // ---------- 손 ----------
  const at = (id, x, y) => inside(A.edges?.[id] || [], x, y);
  function district(id) { S.district = id; S.touched = true; if (!D().trades.includes(T().id)) S.trade = "places-dining"; }
  /** 서울이나 전국에서 누르면 그 구로, 구에서 누르면 그 동네로. 남은 불을 누르면 이름을 보인다 */
  async function tap(px, py, ground) {
    const [x, y] = ground(px, py);
    if (first()) { const id = Object.keys(A.edges || {}).find((i) => (A.place === "nation" || SEOUL.test(i)) && at(i, x, y)); if (id) { district(id); app.step(6); } return; }
    if (!ready()) return;
    if (A.on) { let best = null, bd = 20; for (const q of A.lit.values()) { const [a, b, ok] = night.project(A.one.xy[q[0] * 2], A.one.xy[q[0] * 2 + 1]), d = Math.hypot(a - px, b - py); if (ok && d < bd) { bd = d; best = q; } } if (best && (A.dong >= 0 || A.shop)) return name(best); }
    if (S.step === 7) return; const i = A.one.dongs.findIndex((d) => inside(d.rings, x, y)); if (i >= 0) dong(i);
  }
  function dong(i) { A.dong = i; app.tag(null); outline(); where(); app.say(); app.link(); fly(1.3); }
  const askShop = (i, q, nm = "") => { const from = q?.[3] !== undefined ? A.one.ids[q[3]] : null; return get(`/shop/${from || S.district}/${S.trade}/${i}?name=${encodeURIComponent(nm)}${from ? `&of=${S.district}` : ""}`).then((r) => [r, from]); };
  async function name(q) {
    const X = A.one.xy[q[0] * 2], Y = A.one.xy[q[0] * 2 + 1]; A.star = q; app.tag({ X, Y, html: "읽는 중" }); const [r] = await askShop(q[0], q).catch(() => [null]); if (S.step < 5) return;
    app.tag({ X, Y, html: r?.n ? `<a href="${GR}/e/${encodeURIComponent(r.slug)}">${esc(r.name)}</a> <span>AI ${r.n}곳이 부름</span>` : `이름을 불러오지 못했습니다 ${again("eyes-star-again", "why")}` });
  }
  let timer; const names = new Map();
  function look(text) {
    clearTimeout(timer); timer = setTimeout(async () => {
      const id = S.district, q = bare(text), box = $("found"); if (!box) return; if (q.length < 2) { box.innerHTML = ""; return; } box.innerHTML = SEARCHING;
      let L; try { const [o, n] = await Promise.all([open(id), names.get(id) || names.set(id, get(`/d/names/${id}.json`).then((a) => ({ n: a, b: a.map(bare) })).catch((e) => { names.delete(id); throw e; })).get(id)]); if (S.district !== id || S.step !== 7) return; const a = [], b = []; for (let i = 0; i < n.b.length; i++) { if (o.flag[i] & 8) continue; if (n.b[i].startsWith(q)) a.push(i); else if (n.b[i].includes(q)) b.push(i); if (a.length > 400) break; } L = [...a, ...b].sort((u, v) => n.b[u].length - n.b[v].length).slice(0, 7).map((i) => ({ i, name: n.n[i], trade: o.trade[i], at: [o.xy[i * 2], o.xy[i * 2 + 1]] })); }
      catch { box.innerHTML = listFailed(); return; }
      A.list = L; $("found").innerHTML = L.length ? L.map((s, i) => { const d = A.one?.id === id ? A.one.dongs.find((x) => inside(x.rings, ...s.at)) : null, t = [...TRADE.values()].find((x) => x.id === s.trade); return `<li><button type="button" data-seen="${i}">${esc(s.name)} <span>${[d?.name, t?.short].filter(Boolean).map(esc).join(", ")}</span></button></li>`; }).join("") : noShop("이 구의 등록부");
    }, 200);
  }
  /** 내 가게. 지금 고른 업종의 가게면 그대로, 아니면 그 가게의 업종으로 바꾼다 */
  async function pick(s) {
    if (!s) return; if ($("found")) $("found").innerHTML = ""; const old = app.keep.get().own, o = await open(S.district).catch(() => null); if (!o) return app.fail("이 구의 자료를 받지 못했습니다.", "eyes-again");
    const fits = (k) => o.trades[k] && (TRADE.get(k).pool.includes(s.trade) || o.trades[k].s.some((q) => q[0] === s.i)), own = [...TRADE.values()].find((t) => t.id === s.trade), key = own && fits(own.key) && own.key !== "places-dining" && !/^places-dining-/.test(own.key) ? own.key : fits(S.trade) ? S.trade : fits("places-dining") ? "places-dining" : Object.keys(o.trades).find(fits);
    A.shop = { ...s, state: key ? "wait" : "none", dong: o.dongs.findIndex((d) => inside(d.rings, ...s.at)), ...(old?.id === `${S.district}/${s.i}` ? { last: old.n, lastWeek: old.week } : {}) }; const w = A.shop; if (key && key !== S.trade) S.trade = key; if (S.step !== 7) return; app.tag(null);
    try { await show(); } catch { return app.fail("이 구의 자료를 받지 못했습니다.", "eyes-again"); } if (A.shop !== w) return; A.dong = w.dong; outline(); where(); app.say(); app.link(); fly(2); if (key) await ask(w);
  }
  async function ask(w = A.shop) { w.state = "wait"; app.say(); [w.r, w.from] = await askShop(w.i, A.lit.get(w.i), w.name).catch(() => [null, null]); w.state = "ok"; if (A.shop === w) { app.say(); app.link(); } }
  async function byNumber(d, i, trade) { S.district = d; if (TRADE.get(trade)) S.trade = trade; await app.step(7, { jump: true }); const [o, n] = await Promise.all([open(d), get(`/d/names/${d}.json`)]).catch(() => []); if (!o || n[i] === undefined || (o.flag[i] & 8)) return app.fail("이 가게의 자리를 불러오지 못했습니다.", "reload"); await pick({ i, name: n[i], trade: o.trade[i], at: [o.xy[i * 2], o.xy[i * 2 + 1]] }); }
  function change(e) {
    const v = e.target.value; if (e.target.id === "pickn") { dong(+v); return true; }
    if (e.target.id === "pickd") { district(v); A.shop = null; A.dong = -1; app.tag(null); eyes.nearGoal = 0; app.step(S.step); return true; }
    if (e.target.id === "pickt") { S.trade = v; A.shop = null; app.tag(null); if (S.step === 7) A.dong = -1; app.step(S.step, { keep: true }); return true; } return false;
  }
  /** 불을 켜려면 볼 곳: 이 구, 이 업종 페이지의 근거 목록과 월요일 할 일을 그대로 가져온다 */
  async function light() {
    const url = `/${S.district}/${S.trade}`, k = `${S.district}/${S.trade}`; app.sheet("light", "<p>읽는 중입니다.</p>");
    try {
      const h = new DOMParser().parseFromString(await get(url, "text"), "text/html"), c = h.querySelector("#cites"), d = h.querySelector("#do"); if (!d) throw new Error("empty"); c?.querySelector("h2")?.remove();
      if (A.shop) { const q = `${D().name} ${A.shop.name}`; for (const a of d.querySelectorAll("[data-q]")) a.href = a.dataset.q + encodeURIComponent(q); for (const a of d.querySelectorAll("[data-site]")) a.href = `https://www.google.com/search?q=${encodeURIComponent(`site:${a.dataset.site} ${q}`)}`; }
      app.sheet("light", `<h2>지금 할 일: 불을 켜려면 볼 곳</h2><p class="note">이대로 하면 AI가 부른다는 증거는 없습니다. AI가 답할 때 근거로 든 곳에 내 가게가 제대로 적혀 있는지부터 봅니다.</p><h3>월요일에 할 일</h3><ol class="do" data-key="${esc(k)}" data-name="${esc(A.shop?.name || "")}">${d.innerHTML}</ol>${c ? `<h3>${esc(D().name)} ${esc(T().short)}의 답이 근거로 든 곳</h3>${c.innerHTML}` : ""}<p><a href="${url}">AI가 부른 이름과 근거 모두 보기</a> <button type="button" class="why" data-do="eyes-ics">달력 알림</button></p>`); app.todo.sync($("send"), k); named($("send"));
    } catch { app.sheet("light", `<p>불러오지 못했습니다. <button type="button" class="why" data-do="light">다시</button> <a href="${url}">이 업종의 페이지</a>에서 보실 수 있습니다.</p>`); }
  }
  function remember() { const w = A.shop, own = isKept(w) ? null : entry(S.district, w.i, w.name, S.trade, w.r, w.from); app.keep.set({ own }); S.mine = own; app.say(); app.kept(); }
  const does = {
    eye: toggle, hood: () => app.step(6), myshop: () => app.step(7), search: async () => { await app.step(7); $("findme")?.focus({ preventScroll: true }); }, whole: () => dong(-1), light, first: () => app.step(5), second: () => app.step(0),
    nation: () => { A.place = "nation"; app.step(5); }, seoul: () => { A.place = "seoul"; app.step(5); },
    "eyes-again": () => app.step(S.step), "eyes-shop-again": () => ask(), "eyes-star-again": () => name(A.star), "eyes-keep": remember, "eyes-ics": () => app.remind(A.shop, address()),
    "eyes-mine": () => { const [d, i] = S.mine.id.split("/"); byNumber(d, +i, S.mine.trade); },
    "eyes-flow": () => app.flow({ ...A.shop, trade: T().id }), // 같은 질문(업종)을 그대로 가져간다
  };

  // ---------- 이름표 ----------
  /** 동과 구의 이름. 불을 끈 뒤에만 적는다. 켜져 있을 때는 불빛을 가린다 */
  function pins() {
    const E = $("dongs"), f = free.box ||= [0, 0]; let h = "", me = "";
    if (night.M && (A.on ? eyes.eye > .8 : S.step > 5 && eyes.eye < .05) && !(first() && A.place === "nation") && eyes.go > .5) {
      const small = stage.clientWidth < 700, L = first() ? names5() : A.one && ready() ? A.one.dongs.map((d, i) => [d.name, d.x, d.y, i === A.dong ? 1e12 : d.pop, i === A.dong]) : [], put = [], box = free(), sr = stage.getBoundingClientRect(), st = $("star")?.getBoundingClientRect(), max = first() ? 25 : small ? 14 : 25;
      if (st) put.push([st.left - sr.left + st.width / 2, st.top - sr.top + st.height / 2, st.width / 2]);
      for (const [n, x, y, , on] of [...L].sort((a, b) => b[3] - a[3])) { const [a, b, ok] = night.project(x, y), w = n.length * (small ? 5.5 : 7) + (small ? 1 : 6); if (!ok || a - w < box[0] || a + w > box[2] || b < box[1] + 8 || b > box[3] - 8 || put.length >= max || put.some((q) => Math.abs(q[0] - a) < q[2] + w + 6 && Math.abs(q[1] - b) < (small ? 15 : 22))) continue; if (on && A.shop) continue; put.push([a, b, w]); h += `<span${on ? ' class="on"' : ""} style="left:${a | 0}px;top:${b | 0}px">${esc(n)}</span>`; }
    }
    if (A.shop && S.step === 7 && night.M) { const [x, y, ok] = night.project(...A.shop.at); if (ok) me = `<span class="me" style="left:${Math.round(x)}px;top:${Math.round(y)}px">${esc(A.shop.name)}</span>`; }
    if (E.innerHTML !== h) E.innerHTML = h; if ($("tags").innerHTML !== me) $("tags").innerHTML = me;
  }
  // 이름이 겹치면 앞의 것이 남는다: 널리 아는 구를 먼저 적는다
  const KNOWN = ["gangnam", "mapo", "jung", "jongno", "songpa", "yongsan", "seocho", "yeongdeungpo", "seongdong", "nowon", "gwanak", "eunpyeong"].map((k) => `seoul-${k}`), rank = (id) => (KNOWN.includes(id) ? KNOWN.length - KNOWN.indexOf(id) + 100 : DIST.get(id).full || 0);
  const names5 = () => { if (!A.gu && A.edges) A.gu = Object.entries(A.edges).filter(([id]) => SEOUL.test(id)).map(([id, r]) => { const c = corners([r[0]]); return [DIST.get(id).name, (c[0][0] + c[1][0]) / 2, (c[0][1] + c[2][1]) / 2, rank(id)]; }); return A.gu || []; };

  // ---------- 주소 ----------
  function address() { const u = new URL("/", location.origin), p = u.searchParams; if (S.step > 5) { p.set("in", S.district); if (S.trade !== "places-dining") p.set("trade", S.trade); if (A.shop) p.set("shop", A.shop.i); else if (S.step === 7) p.set("find", 1); else if (A.one?.dongs[A.dong]) p.set("dong", A.one.dongs[A.dong].code); if (!A.on) p.set("all", 1); } else { if (A.place === "nation") p.set("in", "all"); if (A.on) p.set("ai", 1); } return u.href; }
  /** 주소에 적힌 그대로 연다 */
  async function start(p) {
    const d = p.get("in"); if (DIST.get(d)?.trades.length) { S.district = d; if (TRADE.get(p.get("trade"))) S.trade = p.get("trade"); else S.trade = "places-dining"; if (!D().trades.includes(T().id)) S.trade = "places-dining"; if (p.get("all")) { A.seen = true; } if (/^\d+$/.test(p.get("shop") || "")) return byNumber(d, +p.get("shop"), S.trade); if (p.get("find")) return app.step(7, { jump: true }); await app.step(6, { jump: true }); const i = A.one?.dongs.findIndex((x) => x.code === p.get("dong")); if (i >= 0) { dong(i); } return; }
    if (d === "all") A.place = "nation"; if (p.get("ai")) { set(true); eyes.eye = 1; } await app.step(5, { jump: true });
  }
  return { words, where, enter, leave, tap, change, look, pick: (i) => pick(A.list?.[i]), does, pins, address, start, set, view, reframe: () => { if (!S.panned && !app.flying() && (first() ? A.edges : ready())) { const v = view(); Object.assign(night.cam, v); night.dirty = true; } }, state: A };
}
