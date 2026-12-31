// 다시 오는 이유(내 가게 기억)와 그 자리에서 하는 할 일
import test from "node:test"; import assert from "node:assert/strict"; import { existsSync } from "node:fs";
import { compare, entry } from "../public/lib/mine.js"; import { ics, fill } from "../public/lib/todo.js";
import { handle } from "../src/worker.js"; import { deps } from "../dev/server.mjs";
const text = (h) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
const NAMES = { skip: !existsSync(new URL("../../server-data/named/seoul-gangnam.json", import.meta.url)) && "AI의 답(server-data)이 있어야 합니다" };

test("기억한 내 가게: 저장할 때의 답과 가장 새 측정 주의 답을 견준다", () => {
  const own = entry("seoul-gangnam", 7, "<가게>", "places-dining", { n: 2, a: 6, week: "2026-12-13" }), names = { district: "강남구", trade: "식당" }, say = (r) => compare(own, r, names);
  assert.deepEqual(own, { id: "seoul-gangnam/7", name: "<가게>", trade: "places-dining", n: 2, a: 6, week: "2026-12-13" });
  assert.match(say(undefined), /role="status">가장 새 측정 주의 답을 확인하는 중/); assert.match(say(null), /role="alert">새 답을 불러오지 못했습니다[\s\S]*data-mine="again"/); assert.match(say({ read: false }), /비어 있습니다[\s\S]*data-mine="again"/);
  assert.match(text(say({ read: true, week: "2026-12-13", n: 2, a: 6 })), /저장한 주와 같은 주입니다/);
  const later = text(say({ read: true, week: "2026-12-20", n: 0, a: 6 })); assert.match(later, /새 측정 주\. 2026년 12월 20일~26일에 AI 6 곳 가운데 부른 곳이 없습니다\./); assert.match(later, /저장할 때\(2026년 12월 13일~19일\)는 AI 2 곳이 불렀습니다\. 새 주에는 이름이 나오지 않았습니다\./);
  assert.match(text(say({ read: true, week: "2026-12-20", n: 3, a: 6 })), /부른 AI가 늘었습니다/);
  assert.doesNotMatch(say(undefined), /<가게>/); assert.match(say(undefined), /genrank\.com\/ko-kr\/q\/places-dining--seoul-gangnam[\s\S]*genrank\.com\/ko-kr\/c\/places-dining/);
});
test("달력 알림: 다음 월요일 아침, 되풀이는 다시 읽는 업종만", () => {
  const once = ics({ uid: "x", title: "지도, 확인; 하기", url: "https://a.test/d#do", now: new Date(2026, 11, 30) });
  assert.match(once, /DTSTART;TZID=Asia\/Seoul:20270104T090000/); assert.ok(once.includes("SUMMARY:지도\\, 확인\\; 하기")); assert.doesNotMatch(once, /RRULE/);
  assert.match(ics({ uid: "x", title: "t", url: "u", weekly: true }), /RRULE:FREQ=WEEKLY;BYDAY=MO/);
  assert.equal(fill("{가게}입니다", ""), "[가게 이름]입니다"); assert.equal(fill("{가게}, {가게}", "A"), "A, A");
});
test("할 일마다 그 자리에서 할 것이 있다: 열기, 문장, 알림, 마침 표시", NAMES, async () => {
  const h = await (await handle(new Request("https://a.test/seoul-gangnam/places-dining"), deps)).text(), list = h.match(/<ol class="do" id="do"[\s\S]*?<\/ol>/)[0], items = list.split('<li class="task">').slice(1);
  assert.ok(items.length >= 3);
  for (const x of items) { assert.match(x, /type="checkbox" data-task=/); assert.match(x, /class="open"|data-copy=/); }
  assert.ok(items.filter((x) => /data-copy="[^"]*\{가게\}/.test(x)).length >= 2); assert.ok(items.filter((x) => /data-remind=/.test(x)).length >= 3);
  assert.match(list, /href="https:\/\/www\.siksinhot\.com\/[^"]+"[^>]*>근거 페이지 열기/);
  assert.doesNotMatch(text(list), /불립니다|불리게 됩니다|올라갑니다/); assert.match(text(h), /이대로 하면 AI가 부른다는 증거는 없습니다/);
  assert.match(h, /href="#do">다음에 할 일/);
});
/** 다른 곳으로 가는 목록과, GenRank의 답을 쓰지 않는 설명 */
const NOT_GENRANK = /^(업종별로 읽기|구별로 읽기|다른 구|같은 업종, 다른 구|한 문단으로|지도에서 보이는 것|얼마나 맞나|등록부와 이름 맞추기|정한 것과 범위|내려받기|자료)$/;
test("GenRank의 자료가 있는 덩어리마다 '출처: GenRank.com'과 질문이나 분야 링크가 있다", NAMES, async () => {
  for (const p of ["/", "/method", "/seoul-gangnam", "/seoul-gangnam/places-dining", "/seoul-gangnam/services-health-ophthalmology", "/trade/places-dining", "/trade/places-cafes"]) {
    const h = await (await handle(new Request("https://a.test" + p), deps)).text(), article = h.match(/<article>[\s\S]*<\/article>/)[0];
    const parts = article.split(/(?=<h2)/).map((x) => [text(x.match(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/)?.[1] || "").trim(), x]).filter(([name, x]) => !NOT_GENRANK.test(name) && x !== "<article>" && x !== "<article>\n");
    assert.ok(parts.length, p);
    for (const [name, x] of parts) { assert.match(text(x), /출처: GenRank\.com/, `${p} ${name}`); assert.match(x, /genrank\.com\/ko-kr\/(c|q)\//, `${p} ${name}`); }
    assert.match(h.match(/<p id="src">[\s\S]*?<\/p>/)?.[0] || "genrank.com/ko-kr/c/", /genrank\.com\/ko-kr\/(c|q)\//, p);
  }
});
test("빈 답, 못 받은 답, 서버 오류는 화면에 글로 알리고 다시 할 길을 준다", NAMES, async () => {
  const get = async (p, d = deps) => (await handle(new Request("https://a.test" + p), d)).text(), P = "/seoul-gangnam/places-dining";
  const down = await get(P, { ...deps, secret: async () => { throw new Error("down"); } });
  assert.match(down, /role="alert">AI의 답을 지금 불러오지 못했습니다[\s\S]*?<a href="\/seoul-gangnam\/places-dining">다시 불러오기/);
  assert.match(await get("/seoul-gangnam", { ...deps, secret: async () => { throw new Error("down"); } }), /role="alert">AI의 새 답을 지금 불러오지 못했습니다[\s\S]*?다시 불러오기/);
  const none = await get(P, { ...deps, secret: async () => null }); assert.match(text(none), /아직 읽지 않았습니다\. 없는 것이 아닙니다\. GenRank의 질문 페이지/);
  const empty = await get(P, { ...deps, secret: async (k) => (k === "named" ? { week: "2026-12-20", trades: { 1: { q: "places-dining--seoul-gangnam", text: "강남 맛집 추천해 줘", models: { 0: 0 }, ent: [] } } } : { trades: { 1: { answers: 0, domains: [] } } }) });
  assert.match(text(empty), /가게 이름이 나오지 않았습니다/); assert.match(text(empty), /근거로 든 곳이 없었습니다/); assert.doesNotMatch(empty, /undefined|NaN/);
  const pages = await import("../src/pages.js"), e = pages.error({ origin: "https://a.test", path: "/x" }, 500, "화면을 만들지 못했습니다", "잠시 뒤 다시 열어 주세요.");
  assert.match(e, /role="alert"[\s\S]*<a href="\/x">다시 불러오기/);
});
