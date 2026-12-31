// 서버가 그리는 글. 무대(지도)는 app.js가 그 위에 올라갑니다. 자바스크립트나 WebGL이 없어도 그림 한 장과 글이 남습니다.
import { link, LIMIT, usable } from "./data.js";
import { esc, num, about, pct, M, C, A, josa, ro, weekText, spot, short, rangeText, lossText, isClinic } from "../public/lib/words.js";

import { PARAMS, VERSION } from "../public/lib/sim.js";
import { FIRST } from "./refresh.js";
import { CHECKED as K } from "./checked.js";

export const TITLE = "모두가 AI에게 물어본다면";
export const STEPS = ["모든 가게", "두 업종", "다이얼", "업종마다", "내 가게"];
/** 첫 막은 잰 것만 보인다. 번호는 무대의 걸음 번호(5부터) */
export const EYES = ["AI의 눈", "우리 동네", "내 가게"];
const credit = `<p class="credit">출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a>, 소상공인시장진흥공단, 건강보험심사평가원, 행정안전부, 국민연금공단, 국가데이터처, 서울 열린데이터광장, 국세청, 농림축산식품부·한국농촌경제연구원(외식업체 경영실태조사), admdongkor(SGIS), WorldPop. 길과 건물 <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap 기여자</a>. 북한과 이웃 나라의 해안선은 Natural Earth.</p>`;

function shell(ctx, { title, desc, path, image = "/og/home.jpg", body, stage = "", data = null, cls = "", eyes = false }) {
  const url = ctx.origin + path;
  return `<!doctype html><html lang="ko" class="${cls}"${eyes ? ' data-step="5"' : ""}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}"><link rel="canonical" href="${esc(url)}"><meta name="theme-color" content="#04070d">
<meta property="og:type" content="website"><meta property="og:site_name" content="${TITLE}"><meta property="og:locale" content="ko_KR"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${esc(url)}"><meta property="og:image" content="${esc(ctx.origin + image)}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/icon.svg"><link rel="stylesheet" href="/style.css">${stage ? '<link rel="modulepreload" href="/app.js"><link rel="modulepreload" href="/lib/night.js">' : ""}</head><body>
<header id="top"><a class="mark" href="/">${TITLE}</a>${cls === "home" ? `<p id="what">${eyes ? "가게 주인이 AI의 답에 내 동네와 내 가게가 있는지 보는 밤 지도" : "다이얼을 밀면 손님이 AI의 추천을 따라 움직이는 밤 지도"}</p>` : ""}<nav aria-label="바로 가기"><a href="/#districts">구별로 읽기</a><a href="/method">셈하는 법</a></nav></header>
${stage}<main id="read">${body}${ctx.notice ? `<p class="note">${esc(ctx.notice)}</p>` : ""}${credit}</main>
${data ? `<script type="application/json" id="data">${JSON.stringify(data).replace(/</g, "\\u003c")}</script><script type="module" src="/app.js"></script>` : ""}<link rel="stylesheet" href="/fonts.css"></body></html>`;
}

/** 무대. 스크립트가 없을 때는 still 그림과 첫 문장이 그대로 남는다 */
const stageHtml = ({ where, line, more, still, alt, src, notice = "", eyes = false, first = false }) => `<section id="stage" aria-label="밤의 가게 지도">
<picture><source media="(max-aspect-ratio: 4/5)" srcset="${still}-m.webp"><img id="still" src="${still}.webp" alt="${esc(alt)}" fetchpriority="high"></picture><canvas id="sky" aria-hidden="true"></canvas><div id="tags" aria-hidden="true"></div>
<div id="words"><p id="where">${where}</p><h1 id="line">${line}</h1>${eyes ? `<div id="doors"><button type="button" id="eye" data-do="eye" aria-pressed="false"${first ? "" : " hidden"}>AI의 눈으로 보기</button>${first ? `<a id="findshop" href="/?in=seoul-gangnam&amp;find=1">내 가게 찾기</a>` : ""}</div>` : ""}<p id="more">${more}</p>${eyes ? `<p id="mine" hidden></p>` : ""}</div>
<div id="foot"><div id="dialbox"><canvas id="wheel" aria-hidden="true"></canvas><input id="dial" type="range" min="0" max="1000" step="1" value="0" aria-label="AI에게 묻는 사람의 몫"><p id="dialtext" aria-hidden="true"></p></div>
<div id="hand" hidden></div>
<ol id="steps">${eyes ? `${EYES.map((s, i) => `<li class="one"><button type="button" data-step="${i + 5}"${first && !i ? ' aria-current="step"' : ""}>${s}</button></li>`).join("")}<li class="one"><button type="button" data-do="second">손님은 어디로</button></li><li class="two"><button type="button" data-do="first">AI의 눈</button></li>` : ""}${STEPS.map((s, i) => `<li class="two"><button type="button" data-step="${i}">${s}</button></li>`).join("")}</ol><p id="src">${src}</p>${notice ? `<p id="freshnote" role="status">${esc(notice)}</p>` : ""}</div>
<p id="busy" role="status" hidden></p><p id="key" hidden></p><div id="dongs" aria-hidden="true"></div><div id="scrim" hidden></div><div id="send" role="dialog" aria-modal="true" aria-label="안내" hidden><p>아무도 묻지 않을 때와 절반이 물을 때, 이 동네를 나란히.</p><button type="button" class="next" data-send="picture">그림 저장</button> <button type="button" class="next" data-send="film">6초 영상 저장</button> <button type="button" class="next" data-send="link">주소 복사</button><p id="note" role="status"></p></div><p id="say" class="sr" aria-live="polite"></p></section>`;

/** 설명 글(HTML 없이)의 범위. null = 끝까지 차지 않는다 */
const spanPlain = (lo, hi) => (hi == null ? `${pct(lo ?? 0)}%에서 끝까지 차지 않는 경우까지` : `${pct(lo)}~${pct(hi)}%`);
/** 같은 질문을 되풀이하면 이름이 몇 배가 되는지: sim/seoul/names.py가 full.json에 적는다 */
const repeats = (b) => { const r = b.full?.repeat; return r ? { four: `${r.four.toFixed(1)}배`, chao: `${r.chao.toFixed(1)}배`, pairs: r.pairs } : { four: "2배 안팎", chao: "2배", pairs: 0 }; };
/** 구·업종의 글에는 늘 붙는다 */
const BASIS = `<p class="note basis">AI의 답은 GenRank가 구와 업종마다 <b>질문 하나</b>로 잰 것입니다. 다르게 물으면 다른 가게도 불립니다. 수는 서로 다른 이름의 수, 등록부의 가게 수, 공식 통계의 자리 수로 셈한 것이며 <a href="/method">셈하는 법</a>에 틀린 만큼을 적었습니다.</p>`;
/** 병의원 업종이 보이는 곳에 두는 링크 */
const citedNote = (b) => (b.full?.cited ? `<p class="note cited"><a href="/method#cited">병의원 답과 GenRank 인용</a>: AI 답의 근거에 GenRank.com의 페이지가 있는 일을 우리가 세어 적었습니다.</p>` : "");
/** AI의 답에서 온 것을 보이는 자리에 붙는 말. 링크만으로는 출처 표시가 아니다 */
const FROM = `출처: <a href="https://www.genrank.com/ko-kr">GenRank.com</a>`;
/** 그 주에 우리가 센 것(sim/seoul/cited.py) */
const citedSection = (b) => {
  const c = b.full?.cited; if (!c) return ""; const B = c.briefing, few = Math.max(c.tab, c.others) < .05 * c.questions;
  const by = (x, name) => (x ? `${josa(name, "은", "는")} 답 ${M(num(x.answers))}건 중 ${M(num(x.cited))}건` : "");
  return `<h2 id="cited">GenRank.com의 페이지를 근거로 든 답</h2>
<p>GenRank.com은 이 작품이 쓰는 AI의 답을 모으는 곳입니다. ${weekText(c.week)}에 읽은 질문 ${M(num(c.questions))}개의 답을 우리가 세어 보니, 네이버 AI 브리핑이 근거를 단 답 ${M(num(B.answers))}건 가운데 ${M(num(B.cited))}건의 근거에 genrank.com의 페이지가 있었습니다. ${few ? "다른 다섯 AI에서는 이만한 일이 없습니다" : "다른 AI에도 있습니다"}(네이버 AI 탭 ${M(num(c.tab))}건, 나머지 넷은 ${c.others ? "많아야 " : ""}${M(num(c.others))}건).${c.dining && c.orthopedics ? ` 업종에 따라 크게 다릅니다. ${by(c.dining, "식당")}, ${by(c.orthopedics, "정형외과")}입니다.` : ""}${c.ophthalmology && c.oriental ? ` 이 작품이 반대 장면으로 보여 주는 ${by(c.ophthalmology, "안과")}, ${by(c.oriental, "한의원")}입니다.` : ""}</p>
<p>근거에 올랐다는 것은 그 페이지를 읽었다는 데까지만 말해 줍니다. 그 때문에 답에 나오는 가게 이름이 달라지는지는 우리는 알지 못합니다. 병의원 업종의 수는 이 점을 함께 놓고 보세요.</p>
${from(b, { t: ["services-health-orthopedics", "services-health-ophthalmology", "services-health-oriental", "places-dining"].map((x) => b.byKey.get(x)), week: c.week })}`;
};
const source = (b, q, week = b.week, t = null) => `출처: <a href="${q ? link.question(q) : "https://www.genrank.com/ko-kr"}">GenRank.com</a>, ${weekText(week)}${q || t ? ` · ${[q ? `<a href="${link.question(q)}">질문</a>` : "", t ? `<a href="${link.category(t.key)}">분야</a>` : ""].filter(Boolean).join(" · ")}` : ""}`;
/** 자료 덩어리마다 바로 아래에 붙는 출처: 보이는 글 "출처: GenRank.com"과 그 자료의 GenRank 질문, 분야 페이지, 측정 주 */
const from = (b, { q = [], t = [], week = b.week } = {}) => `<p class="source">${FROM}${q.filter(Boolean).map(([slug, label]) => ` · <a href="${link.question(slug)}">${esc(label)} 질문</a>`).join("")}${t.filter(Boolean).map((x) => ` · <a href="${link.category(x.key)}">${esc(x.name)} 분야</a>`).join("")}, 측정 주 ${weekText(week)}</p>`;
const tWeek = (N, t, b) => (t && N?.trades?.[t.id]?.week) || b.week;
const districtLinks = (b) => {
  const by = new Map(); for (const d of b.measured) (by.get(d.sido) || by.set(d.sido, []).get(d.sido)).push(d);
  return [...by].map(([s, l]) => `<li><span>${esc(s)}</span> ${l.map((d) => `<a href="/${d.id}">${esc(d.name)}</a>`).join(" ")}</li>`).join("");
};
const tax = (b) => { const t = b.byKey.get("places-cafes"); return t?.tax ? `카페의 수는 등록부 기준이라 실제보다 많을 수 있습니다. 국세청 집계보다 ${M(pct(t.shops / t.tax - 1) + "%")} 많습니다.` : ""; };
const ready = (b, d) => (d.named_trades || []).map((i) => b.byId.get(i)).filter((t) => t && t.genrank);

/** 두 업종의 대비. 범위는 늘 붙는다 */
const lost = (r) => `<span class="nb">${C(pct(last(r)) + "%")} <span class="band">(${rangeText(r.lossLo.at(-1), r.lossHi.at(-1))})</span></span>`;
/** 좁힌 질문을 읽지 못한 구에서 하는 말. ‘읽은 구에서는 모두’는 시험이 지킨다 */
const UNREAD = "넓은 질문 기준입니다. 이 구의 좁힌 질문은 아직 읽지 않았고, 읽은 구에서는 모두 업종을 좁혀 물으면 더 잃습니다.";
const SUB_DINING = ["places-dining-chinese", "places-dining-japanese", "places-dining-western", "places-dining-korean"];
const narrowNote = (b, R, d) => {
  const k = SUB_DINING.find((q) => R?.trades?.[q]), r = k ? R.trades[k] : null, t = k ? b.byKey.get(k) : null;
  if (r && d && t) return ` <span class="narrow">좁혀 물으면 더 잃습니다(<span class="nb">${esc(d.name)} ${esc(short(t))}</span> <span class="nb">약 ${C(pct(r.loss.at(-1)) + "%")}, <span class="band">${rangeText(r.lossLo.at(-1), r.lossHi.at(-1))}</span></span>).</span>`;
  return ` <span class="narrow">${UNREAD}</span>`;
};
/** 100곳에 몇 곳꼴 */
const rate = (n, all) => `${(n / all * 100).toFixed(1).replace(/\.0$/, "")}%`;
/** 첫 막의 글: 잰 것만. 수는 모두 dev/eyes.py가 센 e/ai/eyes.json에서 온다 */
function eyesArticle(b) {
  const { seoul: s, nation: n, length: L, week } = b.eyes, src = from(b, { q: [["places-dining--seoul-gangnam", "강남 식당"]], t: [b.byKey.get("places-dining")], week });
  return `
<h2>AI의 눈으로 본 서울</h2>
<p>GenRank가 AI 여섯 곳에 서울 ${M(s.places)}개 구를 하나씩, “강남 맛집 추천해 줘”처럼 물었습니다. 나온 이름은 ${M(num(s.names))}개, 등록부에 있는 식당은 ${M(num(s.shops))}곳입니다. 식당 수의 ${M(rate(s.names, s.shops))}입니다. 등록부에서 자리를 찾은 곳은 ${M(num(s.lights))}곳이고, 지도에는 이 불만 남습니다.</p>
<p class="big">전국 ${M(n.places)}개 도시·구에서는 식당 ${M(num(n.shops))}곳 가운데 ${M(num(n.names))}개입니다.</p>
${src}
<h2>식당이 많은 도시라고 목록이 길지는 않습니다</h2>
<p>식당이 ${M(num(L.small.first))}~${M(num(L.small.last))}곳인 도시·구 ${M(L.small.n)}곳에서 AI가 부른 이름은 가운데 값이 ${M(L.small.names)}개입니다. ${M(num(L.big.first))}~${M(num(L.big.last))}곳인 ${M(L.big.n)}곳에서도 ${M(L.big.names)}개입니다. ${M(n.places)}곳 어디에서나 ${M(L.min)}개에서 ${M(L.max)}개 사이였습니다. 그래서 식당이 많은 도시일수록 불리지 않는 식당이 많습니다.</p>
${src}
<h2>행정동 ${M(num(n.dongs))}곳 가운데 ${M(num(n.dark))}곳에는 불린 식당이 없습니다</h2>
<p>거기 ${M(num(n.popDark))}명이 삽니다. ${M(n.places)}개 도시·구에 사는 ${M(num(n.pop))}명의 ${M(rate(n.popDark, n.pop))}입니다. 자리를 찾은 이름만으로 센 것이라, 찾지 못한 이름이 그 동에 있다면 이 수는 줄어듭니다. 인구는 행정안전부 주민등록 ${esc(b.population)}.</p>
${src}
<p class="note">구마다 질문 하나, 한 주의 답입니다. 다르게 물으면 다른 가게도 불립니다. 등록부에서 자리를 찾지 못한 이름은 이름의 수에는 넣고 불은 켜지 못했습니다. 불리지 않았다는 것은 못한 가게라는 뜻이 아닙니다. <a href="/method#eyes">세는 법</a></p>`;
}
export const RIVALS = ["services-health-ophthalmology", "services-health-oriental"];
export function home(ctx, b, R, N) {
  const F = b.full?.trades?.["places-dining"], cafe = b.full?.trades?.["places-cafes"], hair = b.full?.trades?.["services-beauty-hair"], o = b.full?.trades?.["services-health-oriental"], G = b.byDistrict.get("seoul-gangnam"), td = b.byKey.get("places-dining"), x = R?.trades?.["places-dining"], k = RIVALS.find((q) => R?.trades?.[q]), y = R?.trades?.[k], z = R?.trades?.["places-dining-chinese"], t = b.byKey.get(k), two = x && y ? `${esc(G.name)}에서 AI가 부르지 않은 식당은 손님 ${lost(x)}, ${esc(josa(short(t), "은", "는"))} <span class="nb">${lost(y)}를</span> 잃습니다.` : "", nr = narrowNote(b, R, G);
  const wD = tWeek(N, td, b), wR = tWeek(N, t, b), freshNote = wD > b.week || wR > b.week ? ` (새 AI 답은 ${wD === wR ? weekText(wD) : `식당 ${weekText(wD)}, ${esc(short(t))} ${weekText(wR)}`}까지 읽었으며, 아래 수와 범위는 ${weekText(b.week)}의 구 엔진 셈 기준)` : "";
  const line = `모두가 AI에게 물어보면, <br><span class="nb">내 가게</span> 손님은 어디로 갈까요?`, more = two ? `모두가 같은 질문을 한다면, ${two}${nr}` : "";
  const list = (F ? Object.entries(b.sum).map(([id, v]) => [b.byDistrict.get(id), v["places-dining"]]).filter(([d, v]) => d && v && v[2]).sort((p, q) => p[1][2] - q[1][2]) : []);
  const see = b.eyes;
  const body = `<article>${see ? eyesArticle(b) : ""}
<h2>${see ? "모두가 AI에게 물어보면, 내 가게 손님은 어디로 갈까요?" : "같은 다이얼, 다른 운명"}</h2>
<p>AI의 답을 잰 주: ${weekText(b.week)}${freshNote}. GenRank.com은 매주 네이버 AI 브리핑, ChatGPT, Claude, 구글 AI 개요, Gemini, 네이버 AI 탭에 “강남 맛집 추천해 줘” 같은 질문을 구마다 던지고 답을 남깁니다. 그 답에 나온 가게와, 등록부에 있는 모든 가게(대한민국 상가 ${M(num(b.shops))}곳)와, 그 동네 사람들을 한 지도에 놓았습니다. 몇 사람이 AI의 말대로 가는지는 아무도 모릅니다. 그래서 다이얼입니다.</p>
${two ? `<p class="big">모두가 같은 질문을 한다면, ${two}</p><p>식당의 낮은 손실은 “맛집” 같은 넓은 질문 기준입니다.${nr} 까닭은 자리입니다. 불린 곳에 자리가 없으면 손님은 돌아오고, 자리가 있으면 돌아오지 않습니다. 나머지 가게가 함께 잃을 수 있는 손님은, AI가 부른 가게에 남은 자리만큼입니다.${b.full?.cited ? ` <a href="/method#cited">병의원 답과 GenRank 인용</a>.` : ""}${o && b.facts?.oriental ? ` 전국으로 보면 <a href="${link.category("services-health-oriental")}">한의원</a>은 측정한 ${M(b.facts.oriental[1])}곳 가운데 ${C(b.facts.oriental[0])}곳에서, 100명 중 25명이 같은 질문을 해도 AI가 부른 곳에 자리가 남고 나머지가 손님을 20% 넘게 잃습니다(우리 기본 가정).` : ""}</p>${from(b, { q: [["places-dining--seoul-gangnam", "강남 식당"], [`${k}--seoul-gangnam`, `강남 ${short(t)}`]], t: [td, t, o && b.byKey.get("services-health-oriental")] })}<p>그러니 가게마다 답이 다릅니다. 내 업종에서 AI에 불리는 것이 중요한지, <a href="/seoul-gangnam?step=5">내 가게를 놓고</a> 보세요. 찾은 가게에서 ‘내 가게 기억하기’를 누르면 이 브라우저에만 남고, 다음에 열 때 첫 화면에서 가장 새 측정 주의 답과 견줍니다.</p>` : ""}
${F ? `<h2>식당은 100명 중 ${C(Math.round(F.median * 100))}명이면 만석입니다</h2><p>모두가 같은 질문을 한다면, 100명 중 ${C(Math.round(F.median * 100))}명만 AI에게 물어도 AI가 부른 식당은 자리가 없습니다. 측정한 ${M(F.districts)}개 도시·구의 중앙값이고, 가정을 바꾸면 ${rangeText(F.lo, F.hi)}입니다. 가게마다 자리가 열 배, 부르는 이름이 세 배여도 ${C(F.districts)}곳 가운데 ${C(F.hardestFullBeforeAll)}곳에서 모두가 묻기 전에 만석이 됩니다.</p>${from(b, { t: [td] })}` : ""}
${cafe ? `<p>모두가 같은 질문을 한다면, <a href="${link.category("places-cafes")}">카페</a>는 ${C(pct(cafe.median) + "%")}(${rangeText(cafe.lo, cafe.hi)}), <a href="${link.category("services-beauty-hair")}">미용실</a>은 ${C(pct(hair.median) + "%")}(${rangeText(hair.lo, hair.hi)})에서 만석이 됩니다. 이 둘은 식당만큼 단단하지 않습니다. 자리와 이름을 크게 늘리면 대부분의 구에서 끝까지 차지 않습니다. ${tax(b)}</p>${from(b, { t: [b.byKey.get("places-cafes"), b.byKey.get("services-beauty-hair")] })}` : ""}
${list.length ? `<h2>식당이 가장 먼저 만석이 되는 곳</h2><p>모두가 같은 질문을 할 때, 이만큼이 AI에게 물으면 AI가 부른 식당이 모두 만석이 됩니다. 괄호는 가정을 바꾼 범위입니다.</p>${from(b, { t: [td] })}<ol class="rows">${list.slice(0, 10).map(([d, v]) => `<li><a href="/${d.id}/places-dining">${esc(d.name)}</a> <span>식당 ${M(num(v[0]))}곳 가운데 AI가 부른 이름 ${M(v[1])}개, GenRank의 <a class="nb" href="${link.question(`places-dining--${d.id}`)}">답</a>과 <a class="nb" href="${link.category("places-dining")}">분야</a></span> <span class="v">${C(pct(v[2]) + "%")} (${rangeText(v[3], v[4])})</span></li>`).join("")}</ol>` : ""}
<h2>업종별로 읽기</h2><ul class="places"><li>${b.trades.filter((t) => b.measured.some((d) => (d.named_trades || []).includes(t.id))).map((t) => `<a href="/trade/${t.key}">${esc(t.name)}</a>`).join(" ")}</li></ul><h2 id="districts">구별로 읽기</h2><ul class="places">${districtLinks(b)}</ul>
<p class="note">글의 굵은 수는 잰 것, 가는 수는 셈한 것, 점선 친 수는 정한 것입니다. AI의 답을 잰 주: ${weekText(b.week)}. GenRank는 구와 업종마다 질문 하나로 잽니다. 다르게 물으면 다른 가게도 불립니다.</p></article>`;
  return shell(ctx, { title: TITLE, desc: `${see ? `서울의 식당 ${num(see.seoul.shops)}곳 가운데 AI가 부른 이름은 ${num(see.seoul.names)}개. 내 동네와 내 가게에 불이 남는지 봅니다. ` : ""}내 업종에서 AI에 불리는 것이 중요할까. 다이얼을 밀면 내 동네 손님이 AI의 추천을 따라 어디로 가는지 보이는 밤 지도. 강남구에서 모두가 같은 질문을 한다면 식당과 안과는 정반대입니다. 가게 ${num(b.shops)}곳, 도시·구 ${b.measured.length}곳.`, path: "/", eyes: !!see, ...(see ? { image: "/e/og.jpg" } : {}), body, stage: see ? stageHtml({ eyes: true, first: true, where: "", line: `서울의 식당 <span class="nb">${M(num(see.seoul.shops))}곳.</span> <br>AI는 몇 곳을 추천할까요?`, more: "", src: `출처: <a href="${link.category("places-dining")}">GenRank.com</a> (구마다 질문 하나, ${weekText(see.week)}), 소상공인시장진흥공단 상가(상권)정보`, still: "/e/home", alt: "밤의 서울. 불빛 하나하나가 등록된 식당이다.", notice: ctx.notice }) : stageHtml({ where: `${esc(G.name)} · 식당 · <a href="/seoul-gangnam?step=5">내 가게 찾기</a>`, line, more, src: `불빛은 대한민국 상가 ${num(b.shops)}곳. 출처: <a href="${link.question("places-dining--seoul-gangnam")}">GenRank.com</a> (<a href="${link.question("places-dining--seoul-gangnam")}">식당</a>${k ? `·<a href="${link.question(`${k}--seoul-gangnam`)}">${esc(short(t))}</a>` : ""} 질문), ${weekText(wD)}`, still: "/still/home", alt: "우주에서 본 밤의 한국. 불빛 하나하나가 등록된 가게이고, 서울이 가장 밝다.", notice: ctx.notice }), data: { page: "home", district: "seoul-gangnam", trade: "places-dining", initResults: R ? { id: "seoul-gangnam", trades: Object.fromEntries([["places-dining", x], [k, y], ["places-dining-chinese", z]].filter(([, v]) => v)) } : null, ...clientData(b, ctx) }, cls: "home" });
}
const clientData = (b, ctx) => { const F = b.full?.trades?.["places-dining"]; return { week: b.week, weekText: weekText(b.week), weekly: ctx.weekly === "pc" ? b.trades.map((t) => t.key) : ctx.weekly ? FIRST : [], shops: b.shops, narrow: b.narrow, nation: F ? { median: F.median, lo: F.lo, hi: F.hi, districts: F.districts, hardest: F.hardestFullBeforeAll } : null, median: F?.median ?? null, measured: b.measured.length, cafe: tax(b), districts: b.measured.map((d) => [d.id, d.name, d.sido, d.center, d.bbox, ready(b, d).map((t) => t.id), b.all.indexOf(d), b.views[d.id] || null, ...[2, 3, 4].map((i) => b.sum[d.id]?.["places-dining"]?.[i] ?? null)]), trades: b.trades.map((t) => [t.id, t.key, t.name, usable(t) ? 1 : 0, spot(t), short(t), t.pool || [t.id]]), eyes: b.eyes ? { nation: b.eyes.nation, seoul: b.eyes.seoul, length: b.eyes.length } : null }; };

const last = (r) => r.loss.at(-1), span = (lo, hi) => rangeText(lo, hi);
/** 업종 하나의 결과를 한 문장으로. 조건과 범위는 늘 수와 함께 적는다 */
export function verdict(r, t) {
  if (!r) return "";
  const L = lossText(last(r), r.lossLo.at(-1), r.lossHi.at(-1));
  if (r.full && r.full < .3) return `모두가 같은 질문을 한다면, ${C(pct(r.full) + "%")}만 AI에게 물어도 AI가 부른 곳에 자리가 없습니다(${span(r.lo, r.hi)}). 불리지 않은 곳은 우리 기본 가정에서 ${L}.`;
  return `모두가 같은 질문을 AI에게 한다면, 불리지 않은 곳은 ${L}.`;
}

export function district(ctx, b, d, R, N) {
  const list = ready(b, d), F = b.sum[d.id]?.["places-dining"], title = `${d.name}, 모두가 AI에게 물어본다면`, td = b.byKey.get("places-dining"), wD = tWeek(N, td, b);
  const rows = R ? list.map((t) => [t, R.trades[t.key]]).filter(([, r]) => r).sort((x, y) => last(y[1]) - last(x[1])) : [];
  const top = rows.filter(([t]) => t.pool.length === 1 && t.pool[0] === t.id);
  const line = F && F[2] != null ? `<span class="nb">100명 중 ${C(Math.max(1, Math.round(F[2] * 100)))}명만</span> 같은 질문을 AI에게 해도, <br>AI가 부른 식당은 자리가 없습니다.` : `${esc(d.name)}의 가게 ${M(num(d.shops))}곳.`;
  const body = `<article><h2>${esc(d.sido)} ${esc(d.name)}</h2>
${N?.failed ? `<p class="state" role="alert">AI의 새 답을 지금 불러오지 못했습니다. 아래는 저장해 둔 셈입니다. <a href="/${d.id}">다시 불러오기</a></p>` : ""}${R ? "" : `<p class="state" role="status">이 구의 셈 결과가 지금은 비어 있습니다. 업종을 고르면 AI의 답은 볼 수 있습니다. <a href="/${d.id}">다시 불러오기</a></p>`}
<p>가게 ${M(num(d.shops))}곳, 사는 사람 ${M(num(d.population))}명. ${F ? `AI들이 <a href="${link.question(`places-dining--${d.id}`)}">이곳의 식당으로 부른 이름</a>은 ${M(F[1])}개(측정 주 ${weekText(b.week)}${wD > b.week ? `, 새 답 ${weekText(wD)}` : ""}), 식당은 ${M(num(F[0]))}곳입니다. ${F[2] != null ? `모두가 같은 질문을 한다면, 식당을 고르는 사람 가운데 ${C(pct(F[2]) + "%")}만 AI에게 물어도 AI가 부른 곳에 자리가 없습니다. 가정을 바꾸면 ${rangeText(F[3], F[4])}입니다.` : "모두가 같은 질문을 해도 AI가 부른 곳은 다 차지 않습니다."}` : "이곳의 답은 아직 다 읽지 않았습니다."}</p>
${F ? from(b, { q: [[`places-dining--${d.id}`, `${d.name} 식당`]], t: [td], week: b.week }) : ""}
${top.length > 2 ? `<p>업종마다 다릅니다. 모두가 같은 질문을 AI에게 한다면 불리지 않은 ${josa(esc(short(top[0][0])), "은", "는")} ${lossText(last(top[0][1]), top[0][1].lossLo.at(-1), top[0][1].lossHi.at(-1))}. 불리지 않은 ${josa(esc(short(top.at(-1)[0])), "은", "는")} 우리 기본 가정에서 ${lossText(last(top.at(-1)[1]), top.at(-1)[1].lossLo.at(-1), top.at(-1)[1].lossHi.at(-1))}. 앞쪽은 AI가 부른 곳에 자리가 많이 남고, 뒤쪽은 먼저 만석이 되기 때문입니다.</p>${from(b, { q: [top[0], top.at(-1)].map(([t]) => [`${t.key}--${d.id}`, short(t)]), t: [top[0][0], top.at(-1)[0]] })}` : ""}
${top.length ? `<p class="go"><a href="/${d.id}/${(list.find((t) => t.key === "places-dining") || top[0][0]).key}#do">${esc(short(list.find((t) => t.key === "places-dining") || top[0][0]))}: 월요일에 할 일 바로 하기</a></p>` : ""}
<h2>업종으로 읽기</h2>${from(b, { t: [td] })}${citedNote(b)}${rows.length ? `<ol class="rows">${rows.map(([t, r]) => { const w = tWeek(N, t, b); return `<li><a href="/${d.id}/${t.key}">${esc(t.name)}</a> <span>${M(num(r.shops))}곳 가운데 AI가 부른 곳 ${M(r.named)}, 측정 주 ${weekText(b.week)}${w > b.week ? `(새 답 ${weekText(w)})` : ""}, GenRank의 <a class="nb" href="${link.question(`${t.key}--${d.id}`)}">답</a>과 <a class="nb" href="${link.category(t.key)}">분야</a></span> <span class="v">${C(pct(last(r)) + "%")} (${rangeText(r.lossLo.at(-1), r.lossHi.at(-1))})</span></li>`; }).join("")}</ol><p class="note">오른쪽 수: 모두가 같은 질문을 AI에게 할 때 불리지 않은 가게가 잃는 손님의 비율(${weekText(b.week)} 구 엔진 셈). 괄호는 가정을 바꾼 범위입니다. 굵은 수는 잰 것, 가는 수는 셈한 것입니다.</p>` : `<ul class="places"><li>${list.map((t) => `<a href="/${d.id}/${t.key}">${esc(t.name)}</a>`).join(" ")}</li></ul>`}
${(d.trades || []).length > list.length ? `<p class="note">GenRank가 재는 업종 ${d.trades.length}개 가운데 ${list.length}개를 읽었습니다. 나머지는 아직 읽지 않은 것이지, 없는 것이 아닙니다.</p>` : ""}
${BASIS}<h2 id="districts">다른 구</h2><ul class="places">${districtLinks(b)}</ul></article>`;
  return shell(ctx, { title, desc: F ? `${d.name} 식당 ${num(F[0])}곳 가운데 ${weekText(b.week)}에 AI가 부른 이름 ${F[1]}개. ${F[2] != null ? `모두가 같은 질문을 한다면 손님의 ${pct(F[2])}%만 AI에게 물어도 자리가 없습니다(${spanPlain(F[3], F[4])}).` : "모두가 같은 질문을 해도 AI가 부른 곳은 차지 않습니다."} 업종 ${list.length}개의 답과 셈, 지도.` : `${d.name}의 가게 ${num(d.shops)}곳과 AI의 추천이 만나면 사람들은 어디로 갈까.`, path: `/${d.id}`, image: `/og/${d.id}.jpg`, body, stage: stageHtml({ where: `${esc(d.name)} · 식당`, line, more: F && F[2] != null ? `가정을 바꾸면 ${rangeText(F[3], F[4])}입니다.` : "", src: source(b, `places-dining--${d.id}`, wD, td), eyes: !!b.eyes, still: `/still/${d.id}`, alt: `밤의 ${d.name}. 등록된 가게 ${num(d.shops)}곳이 불빛으로 보인다.`, notice: ctx.notice }), data: { page: "district", district: d.id, trade: list.some((t) => t.key === "places-dining") ? "places-dining" : list[0]?.key, ...clientData(b, ctx) } });
}

const TYPE = { blog: "블로그", directory: "지도·장소 정보", community: "카페·커뮤니티", news: "기사", official: "공식 홈페이지", portal: "포털", video: "영상", social: "사회관계망", other: "그 밖의 페이지" };
const clip = (s, n = 34) => { s = String(s || "").trim().replace(/[\s.…]+$/g, ""); return s.length > n ? s.slice(0, n).replace(/[\s,·—-]+$/, "") : s; };
const citedPages = (x, max = 1) => (x?.pages || []).filter((p) => Array.isArray(p) && /^https?:\/\//.test(p[0])).slice(0, max);
const searchSite = (dom, d, t) => `<a class="open" data-site="${esc(dom)}" href="https://www.google.com/search?q=${encodeURIComponent(`site:${dom} ${d.name} ${short(t)}`)}" rel="nofollow noopener" target="_blank">${esc(dom)}에서 내 가게 검색</a>`;
/** 월요일에 할 일: 이 구, 이 업종에서 AI가 실제로 읽은 곳에서 나온다. 항목마다 그 자리에서 할 것이 붙는다:
 *  open = 열어 볼 곳, copy = 붙여 쓸 문장({가게}는 내 가게 이름), remind = 달력 알림의 제목 */
export function monday(t, d, a, r, weekly = false) {
  // 할 일은 가게를 올리거나 고칠 수 있는 곳에서만 낸다. GenRank.com은 AI의 답을 모은 곳이라 할 일이 없다(근거 목록에는 그대로 있다)
  const doms = (a?.sources?.domains || []).filter((x) => !/(^|\.)genrank\.com$/.test(x.d)), place = doms.find((x) => /map\.naver|place\.naver|place\.map\.kakao|google\.[a-z.]*\/maps/.test(x.d)), first = doms.find((x) => x !== place), blog = doms.find((x) => x !== first && (/blog/.test(x.d) || x.type === "blog")), L = [];
  const who = `${d.name} ${short(t)}`, open = (u, n) => `<a class="open" href="${esc(u)}" rel="nofollow noopener" target="_blank">${n}</a>`, q = (u, n) => `<a class="open" data-q="${u}" href="${u}${encodeURIComponent(who)}" rel="nofollow noopener" target="_blank">${n}</a>`;
  if (r) {
    const high = r.lossLo.at(-1) > .15, small = r.loss.at(-1) < .15, dining = t.key === "places-dining";
    L.push({ html: `이 업종에서 얼마나 중요한지부터: 모두가 같은 질문을 AI에게 한다면 ${esc(d.name)} ${esc(short(t))} 가운데 불리지 않은 곳은 ${lossText(last(r), r.lossLo.at(-1), r.lossHi.at(-1))}. ${high ? "불리지 않으면 손님이 크게 줄 수 있는 업종이니 이번에 기본 정보와 근거 페이지를 점검할 만합니다." : small ? `구 전체 평균은 작아도 내 가게가 불리면 체감은 클 수 있고(가게 하나의 셈은 폭이 매우 넓음), ${dining ? "좁힌 질문에서는 달라집니다" : "다르게 물으면 결과가 달라질 수 있습니다"}. 무리할 일은 아니되 아래 기본 점검은 30분쯤 들여 해 둘 만합니다.` : "우리 기본 가정에서는 손실이 작지 않고 가정에 따라 폭이 넓으니, 아래 기본 점검은 해 둘 만합니다."}`,
      open: [a?.ent?.length ? `<a class="open" href="/${d.id}/${t.key}#names">AI가 부른 이름 보기</a>` : `<a class="open" href="/method">셈하는 법 보기</a>`] });
  }
  L.push({ html: `지도에서 내 가게를 찾아 이름, 업종, 영업시간, 하는 일이 지금과 같은지 고치세요.${place ? ` ${a.week ? `${weekText(a.week)}에 ` : ""}이 질문에서 AI ${M(place.m.length)}곳이 ${esc(place.d)}을 근거로 들었습니다.` : ""}`,
    open: [q("https://map.naver.com/p/search/", "네이버 지도 열기"), q("https://map.kakao.com/?q=", "카카오맵 열기")],
    copy: `${d.name}의 ${short(t)} {가게}입니다. 영업시간 [00:00~00:00], 쉬는 날 [요일], 주로 하는 것 [대표 메뉴나 서비스].`, remind: "지도의 내 가게 정보 확인하기" });
  if (first) {
    const p = citedPages(first, 1)[0], title = p ? clip(p[1] || first.d, 34) : "";
    L.push({ html: p ? `AI ${M(first.m.length)}곳이 근거로 든 ${esc(first.d)} 페이지(${esc(title)})를 열어 내 가게가 실려 있는지, 내용이 맞는지 확인하세요.` : `${esc(first.d)}에 내 가게가 있는지, 내용이 맞는지 확인하세요. AI ${M(first.m.length)}곳이 근거로 든 곳입니다.`,
      open: [p ? open(p[0], "근거 페이지 열기") : searchSite(first.d, d, t)],
      copy: `안녕하세요, ${d.name}의 ${short(t)} {가게}입니다. ${p ? `올려 두신 글 「${title}」` : `${first.d}`}에 저희 가게 정보가 맞게 실려 있는지 확인하다 연락드립니다. 지금 정보는 주소 [주소], 영업시간 [시간], 주로 하는 것 [설명]입니다. 다르거나 빠져 있으면 고쳐 주실 수 있을까요?`, remind: `${first.d}의 내 가게 정보 확인하기` });
  }
  if (blog) {
    const p = citedPages(blog, 1)[0];
    L.push({ html: p ? `AI가 근거로 든 ${esc(blog.d)} 글(${esc(clip(p[1] || blog.d, 34))})을 참고해, 가게가 무엇을 하는 곳인지 한 편 적어 두세요.` : `${esc(blog.d)}의 글을 살펴보고, 가게가 무엇을 하는 곳인지 한 편 적어 두세요.`,
      open: [p ? open(p[0], "근거가 된 글 열기") : searchSite(blog.d, d, t)],
      copy: `${d.name}의 ${short(t)} {가게}입니다. 저희는 [무엇]을 합니다. 영업시간은 [시간]이고, 찾아오는 길은 [가까운 역이나 건물]입니다.`, remind: "가게를 소개하는 글 한 편 쓰기" });
  }
  L.push({ html: `${weekly === "pc" ? "새 측정 주의 답이 나오면 며칠에 걸쳐 읽어 이 페이지를 다시 만듭니다. 위의 측정 주를 확인하세요." : weekly && FIRST.includes(t.key) ? "이 업종은 새 측정 주가 끝나면 매주 다시 읽습니다." : "이 업종은 정해진 날짜에 다시 읽지 않습니다. 새 주를 읽었을 때만 이 페이지의 측정 주가 바뀝니다."} 내 가게가 불렸는지 확인하고, 기억해 두면 첫 화면에서 새 주와 견줍니다.`,
    open: [`<a class="open" href="/${d.id}${t.key === "places-dining" ? "" : `/${t.key}`}?step=5">내 가게 이름으로 찾기</a>`], remind: `${who}: 새 주의 AI 답에 내 가게가 있는지 보기` });
  return L;
}
const act = (x) => `${x.copy ? `<q class="say-this" data-say="${esc(x.copy)}">${esc(x.copy.replaceAll("{가게}", "[가게 이름]"))}</q>` : ""}<span class="doit">${x.open.join("")}${x.copy ? `<button type="button" class="why jsonly" data-copy="${esc(x.copy)}">문장 복사</button>` : ""}${x.remind ? `<button type="button" class="why jsonly" data-remind="${esc(x.remind)}">알림 파일</button>` : ""}</span><small class="said" role="status"></small>`;
const todoList = (items, key) => `<ol class="do" id="do" data-key="${esc(key)}">${items.map((x, i) => `<li class="task"><input type="checkbox" data-task="${i}" aria-label="할 일 ${i + 1} 마침"><div class="task-body"><span class="what">${x.html}</span>${act(x)}</div></li>`).join("")}</ol>`;
/** 지난주와 견준다: 실제로 두 주를 읽은 업종만 */
function changed(a, b, t) {
  if (!a?.before?.names) return ""; const was = new Map(a.before.names), now = new Map(a.ent.map((e) => [e.slug, e.name])), add = [...now].filter(([s]) => !was.has(s)), gone = [...was].filter(([s]) => !now.has(s)), L = (x) => x.slice(0, 8).map(([, n]) => esc(n)).join(", ") + (x.length > 8 ? ` 그 밖에 ${x.length - 8}개` : "");
  return `<h2>지난주와 달라진 이름</h2><p>${weekText(a.before.week)}에는 없던 이름 ${M(add.length)}개${add.length ? `: ${L(add)}` : ""}. ${weekText(a.week)}에는 빠진 이름 ${M(gone.length)}개${gone.length ? `: ${L(gone)}` : ""}.</p><p class="note">같은 질문을 해도 한 주 뒤에 그대로 나오는 이름은 ${M(K.same)}쯤입니다. 빠졌다고 가게에 무슨 일이 있는 것은 아닙니다.</p>${from(b, { q: [[a.q, "이"]], t: [t], week: a.week })}`;
}

export function trade(ctx, b, d, t, A0, r, R = null) {
  const failed = A0?.failed, a = failed ? null : A0, names = a ? a.ent : [], here = names.filter((e) => e.i != null), other = names.filter((e) => e.i == null), away = other.filter((e) => e.why === "outside" || e.why === "far"), title = `${d.name} ${t.name}, AI가 부른 곳과 나머지`;
  const clinic = d.clinics?.[t.id];
  const line = r ? (r.full && r.full < .3 ? `<span class="nb">100명 중 ${C(Math.max(1, Math.round(r.full * 100)))}명만</span> 같은 질문을 AI에게 해도, <br>AI가 부른 곳은 자리가 없습니다.` : `모두가 같은 질문을 하면 <br>불리지 않은 곳은 ${lossText(last(r), r.lossLo.at(-1), r.lossHi.at(-1))}.`) : `${esc(d.name)} ${esc(t.name)}`;
  const pooled = t.pool?.length > 1 && t.pool.includes(t.id), count = clinic ? `전문의가 있는 곳 ${M(num(clinic[0]))}곳, 이 과목을 내건 곳 ${M(num(clinic[1]))}곳` : r ? `${esc(spot(t))} ${M(num(r.shops))}곳` : "";
  const li = (e) => `<li><a href="${link.brand(e.slug)}">${esc(e.name)}</a> <span>AI ${M(e.m.length)}곳이 부름${e.i == null ? (e.why === "outside" || e.why === "far" ? ", 다른 구에 있음" : ", 등록부에서 확인 못 함") : ""}</span></li>`;
  const body = `<article><h2><a href="/${d.id}">${esc(d.name)}</a>, ${esc(t.name)}</h2>
${a ? `<p>GenRank가 여섯 AI에 던진 질문은 <a href="${link.question(a.q)}">“${esc(a.text)}”</a>. AI ${M(a.surfaces)}곳이 답했고, 이름 ${M(names.length)}개가 나왔습니다. 등록부에서 찾은 곳 ${M(new Set(here.map((e) => e.i)).size)}, 다른 구에 있는 곳 ${M(away.length)}, 등록부에서 확인하지 못한 곳 ${M(other.length - away.length)}. 확인하지 못했다는 것은 없다는 뜻이 아닙니다. 등록부에도 빠진 가게가 있습니다.${here.length > new Set(here.map((e) => e.i)).size ? ` 찾은 이름 가운데 ${M(here.length - new Set(here.map((e) => e.i)).size)}개는 같은 가게를 다르게 부른 것이어서 한 곳으로 칩니다.` : ""}${/^care/.test(t.join?.use || "") ? ` 이 업종은 전국에서 부른 이름 가운데 ${M(pct(1 - t.join.share_names) + "%")}를 그 구의 가게로 확인하지 못했습니다(다른 구에 있는 곳 포함).` : ""}${t.key === "places-cafes" ? " " + tax(b) : ""} </p>${from(b, { q: [[a.q, "이"]], t: [t], week: a.week })}` : failed ? `<p class="state" role="alert">AI의 답을 지금 불러오지 못했습니다. 아래의 셈은 저장해 둔 것입니다. <a href="/${d.id}/${t.key}">다시 불러오기</a></p>` : `<p class="state" role="status">이 구의 이 업종 답은 아직 읽지 않았습니다. 없는 것이 아닙니다. <a href="${link.question(`${t.key}--${d.id}`)}">GenRank의 질문 페이지</a>에서 보거나 <a href="/trade/${t.key}">다른 구</a>를 고르세요.</p>`}
${count ? `<p>${esc(d.name)}에는 ${count}이 있습니다.${clinic && r && pooled ? ` 셈은 ${esc(short(t))} 답이 될 수 있는 곳(일반의원 포함) ${M(num(r.shops))}곳으로 했습니다.` : ""}</p>` : ""}
<p class="go"><a href="#do">다음에 할 일: 여기서 바로 하기</a></p>
${r ? `<h2>다이얼을 돌리면</h2><p class="big">${verdict(r, t)}</p>${t.key === "places-dining" ? `<p>식당 전체는 넓은 질문 기준입니다.${narrowNote(b, R, d)}</p>` : ""}<p class="note">측정 주 ${weekText(b.week)}의 답을 구 엔진으로 셈한 값입니다. 굵은 수는 잰 것, 가는 수는 셈한 것, 점선 친 수는 정한 것입니다.</p><table><thead><tr><th scope="col">AI에게 묻는 사람</th><th scope="col">불리지 않은 곳이 잃는 손님</th><th scope="col">한 주에 돌아서는 발길</th></tr></thead><tbody>${r.at.map((s, i) => [s, i]).filter(([s]) => [.01, .1, .25, .5, 1].includes(s)).map(([s, i]) => `<tr><th scope="row">${A(pct(s) + "%")}</th><td>${C(pct(r.loss[i]) + "%")} <small>(${rangeText(r.lossLo[i], r.lossHi[i])})</small></td><td>${C(about(r.turned[i]))}번</td></tr>`).join("")}</tbody></table>
<p>AI가 부른 곳이 만석이 되는 때: ${r.full ? `${C(pct(r.full) + "%")} (${rangeText(r.lo, r.hi)})` : "모두가 물어도 차지 않습니다"}. 한 주가 아니라 서너 주의 답을 모으면 이름이 ${C(repeats(b).four)}로 늘어나므로, 이름의 수로 보면 여기 있는 것은 가장 몰리는 경우입니다. 자리 수는 세어 본 것이 아니라 공식 통계의 평균으로 셈했습니다.${a && a.week > b.week ? ` 이 표와 범위는 같은 셈법을 지키기 위해 ${weekText(b.week)}의 구 엔진 결과를 그대로 두었고, 아래 AI가 부른 이름과 근거만 ${weekText(a.week)}의 새 답으로 보여 드립니다.` : ""}</p>${from(b, { q: [a && [a.q, "이"]], t: [t] })}` : !usable(t) ? `<p>AI가 부른 이름을 등록부에서 충분히 찾지 못하는 업종이라(60% 아래) 셈하지 않았습니다. 답과 근거만 보여 드립니다.</p>` : ""}
<h2 id="todo">월요일에 할 일</h2><p class="note">여기서 바로 합니다: 열어 보고, 문장을 복사하고, 알림을 받고, 마치면 표시하세요. 표시는 이 브라우저에만 저장됩니다. 이대로 하면 AI가 부른다는 증거는 없습니다.</p>${a ? from(b, { q: [[a.q, "이"]], t: [t], week: a.week }) : ""}${todoList(monday(t, d, a, r, ctx.weekly), `${d.id}/${t.key}`)}
${changed(a, b, t)}${names.length ? `<h2>AI가 부른 이름</h2>${from(b, { q: [[a.q, "이"]], t: [t], week: a.week })}<p class="note" id="names">순서는 우리가 매긴 것입니다: 부른 AI가 많은 이름부터. 품질이나 매출의 순위가 아닙니다.</p><ul class="names">${[...names].sort((x, y) => y.m.length - x.m.length).slice(0, LIMIT.names).map(li).join("")}</ul>${names.length > LIMIT.names ? `<p>이름 ${M(names.length)}개 가운데 ${LIMIT.names}개만 싣습니다. 전부는 <a href="${link.question(a.q)}">GenRank의 질문 페이지</a>에 있습니다.</p>` : ""}` : a ? `<h2>AI가 부른 이름</h2>${from(b, { q: [[a.q, "이"]], t: [t], week: a.week })}<p class="state" role="status" id="names">이 질문의 답에는 가게 이름이 나오지 않았습니다. <a href="/trade/${t.key}">다른 구의 답</a>을 볼 수 있습니다.</p>` : ""}
${a?.sources?.domains?.length ? `<section id="cites"><h2>AI가 근거로 든 곳</h2>${from(b, { q: [[a.q, "이"]], t: [t], week: a.week })}<ul class="names">${a.sources.domains.slice(0, LIMIT.domains).map((s) => { const ps = citedPages(s); return `<li><b>${ps.length ? `<a href="${esc(ps[0][0])}" rel="nofollow noopener">${esc(s.d)}</a>` : esc(s.d)}</b> <span>${/blog|tistory|brunch/.test(s.d) ? "블로그" : TYPE[s.type] || TYPE.other}, AI ${M(s.m.length)}곳이 인용</span></li>`; }).join("")}</ul>${a.sources.domains.length > LIMIT.domains ? `<p class="note">그 밖에 ${a.sources.domains.length - LIMIT.domains}곳이 더 있습니다.</p>` : ""}</section>` : a ? `<section id="cites"><h2>AI가 근거로 든 곳</h2>${from(b, { q: [[a.q, "이"]], t: [t], week: a.week })}<p class="state" role="status">${a.sources ? "이 질문의 답에는 근거로 든 곳이 없었습니다." : `근거 목록이 여기에는 없습니다. <a href="/${d.id}/${t.key}">다시 불러오기</a>`}</p></section>` : ""}
${isClinic(t.key) ? citedNote(b) : ""}${BASIS}<p>더 읽기: GenRank의 <a href="${link.category(t.key)}">${esc(t.name)} 분야</a>, <a href="/trade/${t.key}">${esc(t.name)}, 모든 구</a>${a ? `, <a href="${link.question(a.q)}">이 질문</a>` : ""}.</p>
<h2>같은 업종, 다른 구</h2><ul class="places"><li>${b.measured.filter((x) => x.id !== d.id && (x.named_trades || []).includes(t.id)).slice(0, 24).map((x) => `<a href="/${x.id}/${t.key}">${esc(x.name)}</a>`).join(" ") || "다른 구는 아직 읽는 중입니다."}</li></ul></article>`;
  return shell(ctx, { title, desc: a ? `“${a.text}”라고 여섯 AI에게 물어 나온 이름 ${names.length}개${r ? `, ${josa(spot(t), "은", "는")} ${num(r.shops)}곳${clinic && pooled ? "(일반의원 포함)" : ""}. ${r.full && r.full < .3 ? `모두가 같은 질문을 한다면 손님의 ${pct(r.full)}%만 AI에게 물어도 자리가 없습니다(${spanPlain(r.lo, r.hi)}).` : `모두가 같은 질문을 한다면 나머지는 손님 ${pct(last(r))}%를 잃습니다(${pct(r.lossLo.at(-1))}~${pct(r.lossHi.at(-1))}%).`}` : "."} ${a.sources?.domains?.length ? "근거로 든 페이지와 " : ""}월요일에 할 일.` : `${d.name} ${t.name}`, path: `/${d.id}/${t.key}`, image: d.id === "seoul-gangnam" && b.og.has(t.key) ? `/og/t/${t.key}.jpg` : `/og/${d.id}.jpg`, body, stage: stageHtml({ where: `${esc(d.name)} · ${esc(short(t))}`, line, more: r && r.full && r.full < .3 ? `가정을 바꾸면 ${rangeText(r.lo, r.hi)}입니다.` : "", src: source(b, a?.q, a?.week || b.week, t), eyes: !!b.eyes, still: `/still/${d.id}`, alt: `밤의 ${d.name}. 등록된 가게가 불빛으로 보인다.`, notice: ctx.notice }), data: { page: "trade", district: d.id, trade: t.key, ...clientData(b, ctx) } });
}

/** 업종 하나를 모든 구에서 */
export function tradeAll(ctx, b, t, st) {
  const F = b.full?.trades?.[t.key], L = b.measured.filter((d) => (d.named_trades || []).includes(t.id)), v = (d) => b.sum[d.id]?.[t.key], ok = usable(t) && F && !F.rough && F.median != null, rows = L.map((d) => [d, v(d)]).sort((x, y) => (x[1]?.[2] ?? 9) - (y[1]?.[2] ?? 9)), tw = st?.tradeWeeks?.[t.key] || b.week;
  return shell(ctx, { title: `${t.name}, 구마다 AI가 부른 이름과 자리`, desc: ok ? `${t.name}: 모두가 같은 질문을 한다면 손님의 ${pct(F.median)}%만 AI에게 물어도 AI가 부른 곳에 자리가 없습니다(${spanPlain(F.lo, F.hi)}). ${L.length}개 도시·구의 결과.` : `${t.name}: AI가 부른 이름의 수를 ${L.length}개 도시·구에서 나란히.`, path: `/trade/${t.key}`, image: b.og.has(t.key) ? `/og/t/${t.key}.jpg` : "/og/trade.jpg", body: `<article><h1>${esc(t.name)}</h1>
${ok ? `<p class="big">모두가 같은 질문을 한다면, ${C(pct(F.median) + "%")}만 AI에게 물어도 AI가 부른 곳에 자리가 없습니다.</p><p>${M(F.districts)}개 도시·구의 중앙값이고, 가정을 바꾸면 ${rangeText(F.lo, F.hi)}입니다. ${t.key === "places-cafes" ? tax(b) : ""}</p>${from(b, { t: [t] })}` : usable(t) ? `<p>이 업종은 구마다 크게 달라 전국의 한 숫자로 말하지 않습니다. 구를 골라 보세요.</p>` : `<p>AI가 부른 이름을 등록부에서 충분히 확인하지 못하는 업종이라 셈하지 않았습니다. 구마다의 답은 볼 수 있습니다.</p>`}
<p>측정 주: ${weekText(tw)}${tw > b.week ? ` (아래 수와 범위는 ${weekText(b.week)}의 구 엔진 셈 기준)` : ""}. GenRank의 <a href="${link.category(t.key)}">${esc(t.name)} 분야</a>.</p>
${from(b, { t: [t], week: tw })}
<ol class="rows">${rows.map(([d, x]) => `<li><a href="/${d.id}/${t.key}">${esc(d.name)}</a> <span>${x ? `${esc(spot(t))} ${M(num(x[0]))}곳, AI가 부른 이름 ${M(x[1])}개, ` : ""}GenRank의 <a class="nb" href="${link.question(`${t.key}--${d.id}`)}">답</a>과 <a class="nb" href="${link.category(t.key)}">분야</a></span> <span class="v">${ok && x ? (x[2] ? `${C(pct(x[2]) + "%")} (${rangeText(x[3], x[4])})` : "차지 않음") : ""}</span></li>`).join("")}</ol>${L.length < b.measured.length ? `<p class="note">나머지 ${b.measured.length - L.length}곳은 아직 읽지 않았거나 GenRank가 재지 않습니다.</p>` : ""}${isClinic(t.key) ? citedNote(b) : ""}${BASIS}</article>` });
}

/** 첫 막의 수를 어떻게 셌는지. 비슷해 보이는 수가 왜 다른지까지 */
const eyesMethod = (b) => { const { nation: n, seoul: s } = b.eyes; return `<h2 id="eyes">AI의 눈: 세는 법</h2>
<p>첫 화면은 셈한 것이 없고 센 것만 있습니다. 불을 끌 때 남는 점을 키우거나 밝히지 않습니다. 크기와 밝기의 식은 끄기 전과 같습니다.</p>
<ul><li><b>식당 ${M(num(n.shops))}곳.</b> 상가(상권)정보의 식당에, 서울 인허가 등록부에서만 확인한 ${M(num(n.licence))}곳을 더하고, 좌표가 자기 구 밖으로 적힌 ${M(num(n.astray))}곳을 뺐습니다. 카페, 빵집, 구내식당은 넣지 않았습니다.</li>
<li><b>이름 ${M(num(n.names))}개.</b> AI의 답에 나온 서로 다른 이름입니다. 예약 서비스처럼 가게가 아닌 것은 뺐습니다.</li>
<li><b>남은 불 ${M(num(n.lights))}곳(서울 ${M(num(s.lights))}곳).</b> 등록부에서 자리를 찾은 가게입니다. 이웃 구나 다른 도시를 물었을 때 불린 ${M(num(n.via))}곳도 불린 것이므로 켰습니다. AI가 맛집으로 불렀지만 등록부에는 카페 등으로 올라 있는 ${M(num(n.other))}곳도 켰습니다.</li>
<li><b>행정동 ${M(num(n.dongs))}곳.</b> 가게는 좌표가 들어 있는 동에 셉니다. 불린 가게가 하나도 없는 동은 ${M(num(n.dark))}곳입니다.</li>
<li>점의 자리는 전국을 볼 때 15 m 안에서 흩어 놓았고, 동네를 볼 때는 등록부의 좌표 그대로입니다.</li></ul>
<p class="note">소상공인시장진흥공단, 서울특별시 인허가 정보, 행정안전부, 행정동 경계 admdongkor(SGIS).</p>${from(b, { q: [["places-dining--seoul-gangnam", "강남 식당"]], t: [b.byKey.get("places-dining")], week: b.eyes.week })}`; };

export function method(ctx, b) {
  const F = b.full?.trades || {}, D = F["places-dining"], P = Object.entries(PARAMS).filter(([k]) => !["close", "cause", "invest", "ramp", "red", "margin", "vc"].includes(k));
  const U = { decay: " (거리 지수)", work: " (주민 1명 = 1)", crowd: " (집적 지수)", aiDecay: " × 거리 지수", reach: " m", ageGap: "배", cap: " × 평균 손님", room: " × 평균 가게", list: "배", grow: " /년", letdown: "", learn: " /4주" };
  const fmtNum = (x) => (x == null ? "업종마다" : x === Infinity ? "제한 없음" : x >= 1e3 ? num(x) : String(x));
  const fmtVal = (k, p) => {
    const raw = fmtNum(p.v), val = p.kind === "us" ? A(raw) : raw;
    if (k === "letdown") return `${val} (${pct(p.v)}%)`;
    if (p.v === Infinity) return val;
    if (p.v == null) return `${val}${U[k] ? ` (${U[k].trim()})` : ""}`;
    return `${val}${U[k] || ""}`;
  };
  const fmtSpan = (k, p) => {
    if (p.lo == null) return `업종마다${U[k] ? ` (${U[k].trim()})` : ""}`;
    if (k === "letdown") return `${fmtNum(p.lo)}~${fmtNum(p.hi)} (${pct(p.lo)}~${pct(p.hi)}%)`;
    if (p.hi === Infinity) return `${fmtNum(p.lo)}${U[k] || ""}~제한 없음`;
    return `${fmtNum(p.lo)}~${fmtNum(p.hi)}${U[k] || ""}`;
  };
  const gloss = (s) => String(s || "")
    .replace("competing destinations", "경쟁 목적지 모형, competing destinations")
    .replace("ArcGIS Huff 문서", "ArcGIS Huff(허프 상권 모형) 문서");
  return shell(ctx, { title: `셈하는 법 | ${TITLE}`, desc: "무엇을 재고, 무엇을 셈하고, 무엇을 정했는지. 틀린 만큼과 세 가지 반론, 결과 내려받기.", path: "/method", image: "/og/method.jpg", body: `<article><h1>셈하는 법</h1>
<p>글자 굵기가 수의 종류입니다. ${M("굵은 수")}는 잰 것, ${C("가는 수")}는 우리가 셈한 것, ${A("점선 친 수")}는 다이얼처럼 정한 것입니다. 셈은 엔진 ${VERSION}판으로 했고, AI의 답은 ${weekText(b.week)}, 가게는 ${esc(b.register)}, 인구는 ${esc(b.population)} 자료입니다.</p>
${from(b, { t: [b.byKey.get("places-dining")] })}
<h2>한 문단으로</h2>
<p>GenRank는 구와 업종마다 질문 하나를 여섯 AI에 던지고, 답에 나온 가게 이름을 남깁니다. 우리는 그 이름을 등록부에서 찾아 지도에 놓았습니다. 다이얼이 가리키는 만큼의 사람이 그 이름 가운데 하나를 골라 갑니다. 나머지는 평소처럼 가까운 곳, 가게가 모인 곳으로 갑니다. 가게마다 받을 수 있는 손님에는 끝이 있어서, 넘친 사람은 문 앞에서 돌아서 동네의 다른 가게로 갑니다.</p>
<h2>지도에서 보이는 것</h2>
<ul><li>불빛 하나는 등록부에 있는 가게 하나입니다. 가까이 가면 등록된 층에 간판을 답니다. 층이 적히지 않은 가게는 길 높이에 그립니다. 가게가 아닌 창은 켜지 않습니다.</li><li>길 위의 빛과 가게의 밝기는 발길·손님 수를 따라가지만, 눈으로 변화를 읽을 수 있게 차이를 실제보다 크게 그립니다(흐름은 발길 수의 0.66제곱, 가게 밝기는 손님 비의 1.85제곱에 지수 눈금). 두 업종을 나란히 볼 때도 양쪽에 똑같은 식과 상수를 씁니다. 돌아선 사람은 두 번 걷기 때문에 다이얼을 올리면 빛이 늘어납니다.</li><li>길은 집에서 가게까지 가장 짧은 길로 셈한 것입니다. 사람을 따라가며 잰 것이 아닙니다. 그림에서는 동네를 최대 240칸으로 묶었고, 수는 모두 나눈 칸으로 셈합니다.</li><li>서 있는 점 하나는 한 주에 돌아선 발길 500번입니다. 어느 구, 어느 업종이든 같습니다. 본 것이 아니라 셈한 것입니다.</li><li>가게 점의 크기는 업종마다 다릅니다. 가게 수가 적은 업종은 크게, 많은 업종은 작게 그립니다. 정확한 값은 늘 옆의 수입니다.</li><li>불빛은 대한민국 상가만 있습니다. 북한, 일본, 중국은 자료가 없어 비워 두었습니다. 어두운 곳이라는 뜻이 아닙니다.</li><li>건물 모양은 OpenStreetMap에 있는 만큼입니다. 없는 곳은 네모로, 높이를 모르는 건물은 낮게 그립니다.</li></ul>
<h2>세 가지 반론</h2>
<p><b>“누가 그냥 ‘강남 맛집’이라고 묻나.”</b> 가장 센 반론입니다. 지역과 업종마다 질문 하나로 잰 결과입니다. 다르게 물으면 다른 가게도 불립니다. 같은 질문을 서너 주 되풀이하면 이름이 ${C(repeats(b).four)}, 끝없이 되풀이하면 적어도 ${C(repeats(b).chao)}로 늘어날 것으로 어림합니다(구와 업종 ${M(num(repeats(b).pairs))}개의 가운데 값). 강남구 식당은 목록이 ${C(`${b.facts?.listGangnam}배`)} 길어야 모두 앉을 수 있습니다.</p>
${from(b, { q: [["places-dining--seoul-gangnam", "강남 식당"]], t: [b.byKey.get("places-dining")] })}
<p><b>“자리는 늘어난다.”</b> 맞습니다. 자리 수는 세어 본 것이 아니라 공식 통계의 평균으로 셈했습니다. 한식당은 좌석 ${M(K.seats)}개, 하루 손님 ${M(K.guests)}명이고, 우리는 하루 ${A(K.turns)}까지 받는다고 정했습니다. 자리가 열 배라면 식당은 ${C(pct(D?.median ?? 0) + "%")}가 아니라 ${C(b.facts?.room10 != null ? pct(b.facts.room10) + "%" : "끝까지 차지 않음")}에서 찹니다. 가격, 배달, 예약은 셈에 없습니다.</p>
<p><b>“사람들이 AI의 말을 따른다는 증거가 없다.”</b> 맞습니다. 그래서 예측이 아니라 다이얼입니다. 지금 몇 명인지는 아무도 모릅니다.</p>
${b.eyes ? eyesMethod(b) : ""}${citedSection(b)}
<h2>얼마나 맞나</h2>
<p>AI를 뺀 부분은 서울의 업종별 추정매출과 견주었습니다. 서울을 다섯으로 나눠 한 곳씩 숨기고 맞혀 보니 매출의 오차가 ${C(K.salesError[0])}, 가게마다 똑같이 번다고 볼 때가 ${C(K.salesError[1])}입니다. 조금 나은 정도입니다. 손님 수로는 나아지지 않았습니다(${C(K.visitError[0])} 대 ${C(K.visitError[1])}). 전국의 수(구마다 셈한 값의 가운데)는 이름, 가게, 자리의 수만으로 셈해 이 오차에 기대지 않습니다. 구 페이지의 수는 집과 가게의 거리까지 넣은 셈이라 조금 다릅니다.</p>
<p>가게가 문을 닫는지도 셈해 보았지만, 서울의 폐업 자료가 뒷받침하지 않아 싣지 않습니다. 매출이 30~50% 줄어든 동네의 폐업은 평소의 ${C(K.closings)}였습니다.</p>
<h2>등록부와 이름 맞추기</h2>
<p>AI가 이름을 부른 횟수 가운데 그 구의 가게로 찾은 몫이 60%가 안 되는 업종은 셈하지 않습니다. 60~80%인 업종은 찾지 못한 몫을 그 업종의 페이지에 적습니다. 찾지 못했다는 것은 없다는 뜻이 아닙니다. ${tax(b)} 피부과처럼 다른 과의 의원도 답이 될 수 있는 업종은 ‘볼 수 있는 곳’으로 적고, 전문의가 있는 곳의 수를 따로 적습니다.</p>
<h2>정한 것과 범위</h2><p>범위는 아래 값을 함께 32번(전국의 수는 64번) 바꿔 셈한 결과에서 열에 여덟이 드는 폭입니다.</p>
<table class="wide"><thead><tr><th scope="col">무엇</th><th scope="col">값</th><th scope="col">범위</th><th scope="col">근거</th></tr></thead><tbody>${P.map(([k, p]) => `<tr><th scope="row">${esc(p.ko)}</th><td>${fmtVal(k, p)}</td><td>${fmtSpan(k, p)}</td><td class="src">${esc(gloss(p.src))}</td></tr>`).join("")}</tbody></table>
<h2>내려받기</h2><p>우리가 셈한 결과만 드립니다. 자유롭게 쓰시되 출처를 적어 주세요. AI가 부른 이름과 순위는 <a href="https://www.genrank.com/ko-kr">GenRank.com</a>에서 보실 수 있습니다.</p>
<ul><li><a href="/data/full.csv">${D ? `${D.districts}개 도시·구` : "구"}마다 자리가 차는 때(CSV)</a></li><li><a href="/data/loss.csv">구와 업종마다 다이얼에 따른 결과(CSV)</a></li></ul>
<h2>자료</h2><ul class="plain"><li>AI의 답: GenRank.com API, 매주. 어느 AI가 어느 가게를 불렀는지.</li><li>가게: 소상공인시장진흥공단 상가(상권)정보, 건강보험심사평가원 전국 병의원 및 약국 현황(공공누리 제1유형), 서울특별시 인허가 정보.</li><li>사람: 행정안전부 주민등록 인구(행정동별). 동 안에서는 WorldPop 2026(CC BY 4.0)의 비율로 나눴습니다(셈). 일하는 사람은 서울시 직장인구와 국민연금 가입 사업장 자료.</li><li>행정동 경계: 국가데이터처 SGIS(공공누리 제1유형), 편집 admdongkor(CC BY 4.0).</li><li>자리 수와 비용: 농림축산식품부·한국농촌경제연구원 외식업체 경영실태조사, 국세청 단순경비율. 매출과 폐업의 검증: 서울 열린데이터광장 상권분석서비스.</li><li>길, 건물, 남한의 해안선: © OpenStreetMap 기여자(ODbL). 그 밖의 해안선: Natural Earth.</li></ul>
<p>지도에 이름 없는 가게가 어두워지는 것은 그 가게에 대한 말이 아닙니다. AI에 불리지 않은 가게는 ‘불리지 않음’일 뿐, 나쁜 가게가 아닙니다. AI가 부른 순서는 품질이나 매출의 순위가 아닙니다.</p></article>` });
}
export const error = (ctx, code, head, text) => shell(ctx, { title: head, desc: text, path: ctx.path, body: `<article><h1>${esc(head)}</h1><p${code >= 500 ? ' role="alert"' : ""}>${esc(text)}</p>${code >= 500 ? `<p><a href="${esc(ctx.path)}">다시 불러오기</a></p>` : ""}<p><a href="/">밤의 한국으로</a></p></article>` });
