// 내 가게 기억하기: 저장은 이 브라우저(localStorage)에만 합니다. 다음에 열면 첫 화면에서 가장 새 측정 주의 답과 저장할 때의 답을 견줍니다.
// 서버에는 이미 있는 /shop/ 주소로 가게 번호만 물어보고, 이름과 저장한 값은 보내지 않습니다.
import { esc, M, weekText } from "./words.js";

const KEY = "last", GR = "https://www.genrank.com/ko-kr";
const all = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
export const saved = () => all().own || null;
export const save = (own) => { try { localStorage.setItem(KEY, JSON.stringify({ ...all(), own })); return true; } catch { return false; } };
/** 저장할 한 줄: 번호, 이름, 업종, 그때 부른 AI의 수, 답한 AI의 수, 측정 주. from: 이웃 구를 물었을 때 불린 가게의 그 구 */
export const entry = (district, i, name, trade, r, from = null) => ({ id: `${district}/${i}`, name, trade, n: r.n, a: r.a, week: r.week, ...(from ? { from } : {}) });

/** 저장한 답과 새로 받은 답(r)을 견준 글. r이 undefined면 확인하는 중, null이면 못 받은 것. names: { district, trade } */
export function compare(own, r, names) {
  const [d, i] = own.id.split("/"), then = own.week ? `저장할 때(${weekText(own.week)})는 AI ${M(own.n)}곳이 불렀습니다.` : "";
  const head = `<span class="who">저장해 둔 내 가게 <b>${esc(own.name)}</b> <small>${esc([names.district, names.trade].filter(Boolean).join(" "))}</small></span>`;
  const act = (k, t) => `<button type="button" class="why" data-mine="${k}">${t}</button>`;
  const from = `출처: <a href="${GR}/q/${encodeURIComponent(`${own.trade}--${own.from || d}`)}">GenRank.com 질문</a> · <a href="${GR}/c/${encodeURIComponent(own.trade)}">분야</a>`;
  const foot = (...x) => `<span class="doit">${[`<a href="/?in=${d}&amp;trade=${encodeURIComponent(own.trade)}&amp;shop=${i}">자세히 보기</a>`, ...x, act("forget", "지우기")].join(" ")}</span><small class="from">${from}</small>`;
  if (r === undefined) return `${head}<span class="now" role="status">가장 새 측정 주의 답을 확인하는 중입니다. ${then}</span>${foot()}`;
  if (!r) return `${head}<span class="now" role="alert">새 답을 불러오지 못했습니다. ${then}</span>${foot(act("again", "다시"))}`;
  if (!r.read) return `${head}<span class="now" role="status">이 업종의 답이 지금은 비어 있습니다. ${then}</span>${foot(act("again", "다시"))}`;
  const now = `${weekText(r.week)}에 AI ${M(r.a)}곳 가운데 ${r.n ? `${M(r.n)}곳이 불렀습니다.` : "부른 곳이 없습니다."}`;
  if (!(r.week > own.week)) return `${head}<span class="now">${now} 저장한 주와 같은 주입니다. 새 측정 주를 읽으면 여기서 견줍니다.</span>${foot()}`;
  const change = r.n && !own.n ? "새로 이름이 나왔습니다." : !r.n && own.n ? "새 주에는 이름이 나오지 않았습니다." : r.n > own.n ? "부른 AI가 늘었습니다." : r.n < own.n ? "부른 AI가 줄었습니다." : "부른 AI의 수는 같습니다.";
  return `${head}<span class="now"><b>새 측정 주.</b> ${now} ${then} ${change}${r.n !== own.n ? " 같은 질문도 한 주 뒤에는 이름이 바뀝니다." : ""}</span>${foot(act("save", "새 주로 저장"))}`;
}

/** 첫 화면의 자리(box)에 그린다. 저장한 가게가 없으면 아무것도 보이지 않는다 */
export function showMine(box, names) {
  let r;
  const draw = () => { const own = saved(); box.hidden = !own; box.innerHTML = own ? compare(own, r, names(own)) : ""; };
  async function load() {
    const own = saved(); r = undefined; draw(); if (!own) return;
    const [d, i] = own.id.split("/");
    r = await fetch(`/shop/${own.from || d}/${own.trade}/${i}${own.from ? `?of=${d}` : ""}`, { signal: AbortSignal.timeout(15000) }).then((q) => (q.ok ? q.json() : null)).catch(() => null);
    draw();
  }
  box.addEventListener("click", (e) => {
    const k = e.target.closest("[data-mine]")?.dataset.mine; if (!k) return; e.stopPropagation();
    if (k === "forget") { save(null); draw(); } else if (k === "save" && r?.read) { const own = saved(); save({ ...own, n: r.n, a: r.a, week: r.week }); draw(); } else if (k === "again") load();
  });
  load();
  return { draw: load };
}
