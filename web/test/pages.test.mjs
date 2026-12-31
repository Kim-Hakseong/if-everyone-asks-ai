// 서버가 그리는 글: 조건, 범위, 링크, 출처, 숨길 것이 숨는지. 자료 파일이 있으면 있는 구 모두를 본다.
import test from "node:test"; import assert from "node:assert/strict"; import { existsSync, readFileSync } from "node:fs"; import { handle } from "../src/worker.js"; import { deps } from "../dev/server.mjs"; import { VERSION, createEngine } from "../public/lib/sim.js"; import { decodeDistrict } from "../public/lib/decode.js"; import { ENGINE } from "../src/checked.js"; import { rangeText, lossText, about, times, outOf, josa, pct, fold, ownBandText, visitBand, weekText } from "../public/lib/words.js"; import { City, SCALE } from "../public/lib/city.js";
// AI의 답은 저장소에 올리지 않는다. 그 답이 있어야 하는 시험은 없으면 건너뛴다
const NAMES = { skip: !existsSync(new URL("../../server-data/named/seoul-gangnam.json", import.meta.url)) && !process.env.SERVER_DATA && "AI의 답(server-data)과 전체 자료가 있어야 합니다" };
const O = "https://a.test", get = async (p, d = deps) => { const r = await handle(new Request(O + p), d); return [r.status, await r.text(), r.headers]; }, D = JSON.parse(readFileSync(new URL("../public/d/districts.json", import.meta.url))), T = JSON.parse(readFileSync(new URL("../public/d/trade.json", import.meta.url))), M = D.districts.filter((d) => d.measured && d.named_trades?.length);
// 주마다 자료가 바뀌어도 도는 시험이어야 매주 올릴 수 있다
const NEXT = new Date(Date.parse(`${D.week}T00:00:00Z`) + 7 * 864e5).toISOString().slice(0, 10), WK = weekText(D.week), NX = weekText(NEXT);
const text = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
test("엔진 판과 옮겨 적은 검증 수의 판이 같다", () => assert.equal(VERSION, ENGINE));
/** 강남구 중식당의 수는 주마다 다르다: 지금 자료에서 읽는다 */
const chinese = JSON.parse(readFileSync(new URL("../public/d/results/seoul-gangnam.json", import.meta.url))).trades["places-dining-chinese"];
const NARROW = new RegExp(`좁혀 물으면 더 잃습니다\\( ?강남구 중식당 약 ${pct(chinese.loss.at(-1))}% ?, ${pct(chinese.lossLo.at(-1))} ~ ${pct(chinese.lossHi.at(-1))}% ?\\)`);
test("첫 화면: 물음, 내 가게 찾기, 두 업종의 대비, 조건과 범위", NAMES, async () => {
  const [c, h] = await get("/"); assert.equal(c, 200); const t = text(h);
  assert.match(t, /모두가 AI에게 물어보면, 내 가게 손님은 어디로 갈까요\?/);
  // 첫 막(test/eyes.test.mjs)이 앞에 왔다. 이 물음은 둘째 막의 첫 장면(/?ask=0)과 글에 있다
  const stageSrc = readFileSync(new URL("../public/app.js", import.meta.url), "utf8"); assert.match(stageSrc, /물어보면, <br><span class="nb">내 가게<\/span>/); assert.match(stageSrc, /class="pickfind" data-do="find">내 가게 찾기/); assert.match(h, /data-step="7">내 가게</);
  assert.match(t, /모두가 같은 질문을 한다면/);
  assert.match(t, /식당은 손님 [\d.]+% \( ?[\d.]+ ?~ ?[\d.]+% ?\) ?, 안과는/);
  assert.match(t, NARROW);
  assert.match(t, /불린 곳에 자리가 없으면 손님은 돌아오고, 자리가 있으면 돌아오지 않습니다/);
  assert.match(t, /가정을 바꾸면\s*[\d.]+\s*~\s*[\d.]+%/);
  assert.match(t, /출처: GenRank\.com/); assert.match(h, /OpenStreetMap 기여자/); assert.match(t, /대한민국 상가/);
  assert.doesNotMatch(t, /AI의 답을 잰 주:\s*측정 주:/);
  assert.match(h, /id="src">[\s\S]*?genrank\.com\/ko-kr\/c\/places-dining[\s\S]*?<\/p>/); assert.match(stageSrc, /"places-dining"\)\}">GenRank\.com/);
  assert.match(h, /genrank\.com\/ko-kr\/c\/places-cafes/);
  assert.match(h, /genrank\.com\/ko-kr\/c\/services-beauty-hair/);
  assert.match(h, /genrank\.com\/ko-kr\/c\/services-health-oriental/);
  const data = JSON.parse(h.match(/id="data">([\s\S]*?)<\/script>/)[1]);
  assert.ok(data.nation?.median > 0 && data.nation?.districts === 67);
  assert.ok(data.narrow && data.narrow.key === "places-dining-chinese" && data.narrow.loss.at(-1) === chinese.loss.at(-1));
  assert.ok(data.initResults?.trades?.["places-dining"] && data.initResults?.trades?.["services-health-ophthalmology"] && data.initResults?.trades?.["places-dining-chinese"]);
  assert.match(h, /data-step="1">두 업종/);
  const [, dPage] = await get("/seoul-gangnam/places-dining");
  assert.match(text(dPage), NARROW);
  // 강남 밖(여수시 등 좁은 업종 자료가 없는 구)에서는 '강남 중식당'을 끌어다 쓰지 않고 수 없이 말한다
  const narrowless = M.find((d) => !Object.keys(JSON.parse(readFileSync(new URL(`../public/d/results/${d.id}.json`, import.meta.url))).trades).some((k) => /^places-dining-/.test(k)));
  const [, yeosuPage] = await get(`/${narrowless.id}/places-dining`);
  assert.doesNotMatch(text(yeosuPage), /강남구 중식당|강남 중식당/);
  assert.match(text(yeosuPage), /업종을 좁혀 물으면 더 잃습니다/);
  // 셈하는 법 표: 빠진 단위 보강과 영문 인용의 한국어 풀이
  const [, mPage] = await get("/method"), mt = text(mPage);
  assert.match(mt, /3,000 m~제한 없음/);
  assert.match(mt, /× 거리 지수/);
  assert.match(mt, /1~2\.5 × 평균 가게/);
  assert.match(mt, /1~5배/);
  assert.match(mt, /0~0\.5 \/년/);
  assert.match(mt, /0\.1~0\.5 \/4주/);
  assert.match(mt, /0~0\.3 \(0~30%\)/);
  assert.match(mt, /경쟁 목적지 모형, competing destinations/);
  assert.match(mt, /허프 상권 모형/);
  const appSrc = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
  const stillsSrc = readFileSync(new URL("../dev/stills.mjs", import.meta.url), "utf8");
  assert.match(appSrc, /좁혀 물으면 더 잃습니다/);
  assert.match(stillsSrc, /좁혀 물으면 더 잃습니다/);
});
test("시연 영상도 좁혀 물은 경우를 말한다", () => assert.match(readFileSync(new URL("../dev/video.mjs", import.meta.url), "utf8"), /좁혀 물으면 더 잃습니다/));
test("구 페이지는 구마다 다르고 저마다 제목, 설명, 그림, 업종별 측정 주와 분야 링크가 있다", async () => {
  const seen = new Set();
  for (const d of M) {
    const [c, h] = await get(`/${d.id}`); assert.equal(c, 200, d.id);
    const desc = h.match(/name="description" content="([^"]+)"/)[1], og = h.match(/og:image" content="([^"]+)"/)[1];
    assert.ok(!seen.has(desc), d.id); seen.add(desc); assert.equal(og, `${O}/og/${d.id}.jpg`);
    assert.doesNotMatch(h, /undefined|NaN|\[object/);
  }
  const [, gn] = await get("/seoul-gangnam");
  assert.match(gn, /genrank\.com\/ko-kr\/c\/places-dining/);
  assert.match(text(gn), new RegExp(`측정 주 ${WK}`));
});
test("업종마다 자기 측정 주를 KV 값 그대로 보여 준다", NAMES, async () => {
  const mk = {
    ...deps,
    secret: async (k, id) => {
      const x = structuredClone(await deps.secret(k, id));
      if (k === "named" && id === "seoul-gangnam" && x?.trades?.[1]) x.trades[1].week = NEXT;
      return x;
    },
    get: async (k) => (k === "refresh" ? { ok: true, tradeWeeks: { "places-dining": NEXT } } : null),
  };
  const [, dHtml] = await get("/seoul-gangnam", mk);
  assert.match(text(dHtml), new RegExp(`${NX}`));
  assert.match(text(dHtml), new RegExp(`${WK}`));
  const [, tHtml] = await get("/seoul-gangnam/places-dining", mk);
  assert.match(tHtml, new RegExp(`id="src">[^<]*<a[^>]*>GenRank\\.com<\\/a>, ${NX}`));
  const [, aHtml] = await get("/trade/places-dining", mk);
  assert.match(text(aHtml), new RegExp(`측정 주: ${NX}`));
  assert.match(text(aHtml), new RegExp(`${WK}의 구 엔진 셈 기준`));
});
test("주간 갱신에서 같은 답은 같은 수를 내고, 서버 표는 빌드 주의 셈법과 주를 유지한 채 새 이름만 갱신한다", NAMES, async () => {
  const mkSame = {
    ...deps,
    secret: async (k, id) => {
      const x = structuredClone(await deps.secret(k, id));
      if (k === "named" && id === "seoul-gangnam" && x?.trades) {
        if (x.trades[1]) x.trades[1].week = NEXT;
        if (x.trades[57]) x.trades[57].week = NEXT;
      }
      return x;
    },
    get: async (k) => (k === "refresh" ? { ok: true, tradeWeeks: { "places-dining": NEXT, "services-health-ophthalmology": NEXT } } : null),
  };
  const tableOf = (h) => h.match(/<table>[\s\S]*?<\/table>/)[0];
  const verdictOf = (h) => h.match(/<p class="big">[\s\S]*?<\/p>/)[0];
  // 1) 식당·안과 모두 같은 답을 새 주로 갱신해도 표와 범위가 한 글자도 달라지지 않는다(안과가 90% -> 100%로 뛰지 않음)
  for (const path of ["/seoul-gangnam/places-dining", "/seoul-gangnam/services-health-ophthalmology"]) {
    const [, before] = await get(path);
    const [, after] = await get(path, mkSame);
    assert.equal(tableOf(after), tableOf(before), path);
    assert.equal(verdictOf(after), verdictOf(before), path);
    assert.match(text(after), new RegExp(`측정 주 ${WK}의 답을 구 엔진으로 셈한 값`));
    assert.match(text(after), new RegExp(`${WK}의 구 엔진 결과를 그대로 두었고.*${NX}의 새 답`));
  }
  const [, ophAfter] = await get("/seoul-gangnam/services-health-ophthalmology", mkSame);
  assert.match(text(tableOf(ophAfter)), /100% 90% \( ?85 ~ 100% ?\)/);
  // 2) 홈·구·업종·CSV도 빌드 주의 수와 주를 그대로 지킨다
  for (const path of ["/data/full.csv", "/data/loss.csv"]) {
    assert.equal((await get(path, mkSame))[1], (await get(path))[1], path);
  }
  const [, distBefore] = await get("/seoul-gangnam"), [, distAfter] = await get("/seoul-gangnam", mkSame);
  assert.equal(distAfter.match(/<span class="v">[\s\S]*?<\/span>/g).join("|"), distBefore.match(/<span class="v">[\s\S]*?<\/span>/g).join("|"));
  assert.match(text(distAfter), new RegExp(`측정 주 ${WK}\\(새 답 ${NX}\\)`));
  // 3) 새 이름만 바뀐 모의 답에서도 새 이름과 새 주가 표시되고 표는 빌드 주와 함께 유지된다
  const mkNewName = {
    ...deps,
    secret: async (k, id) => {
      const x = structuredClone(await deps.secret(k, id));
      if (k === "named" && id === "seoul-gangnam" && x?.trades?.[57]) {
        x.trades[57].week = NEXT;
        x.trades[57].ent = [{ i: null, name: "새안과모의", slug: "mock-new-eye", m: [[0, 1], [1, 1]], why: "not_found" }, ...x.trades[57].ent];
      }
      return x;
    },
  };
  const [, ophNew] = await get("/seoul-gangnam/services-health-ophthalmology", mkNewName);
  assert.match(text(ophNew), /새안과모의/);
  assert.match(text(tableOf(ophNew)), /100% 90% \( ?85 ~ 100% ?\)/);
  // 4) 브라우저 무대(/m/ + 구 엔진)에서도 같은 답의 새 주가 빌드 주와 정확히 같은 수·범위를 낸다
  const marksBefore = JSON.parse((await get("/m/seoul-gangnam.json"))[1]);
  const marksAfter = JSON.parse((await get("/m/seoul-gangnam.json", mkSame))[1]);
  assert.equal(marksAfter.trades["services-health-ophthalmology"].week, NEXT);
  const dir = new URL("../public/d/", import.meta.url);
  const runSpatial = async (marksObj) => {
    const rd = async (p, k) => { if (p.startsWith("marks/")) return marksObj; const b = readFileSync(new URL(p, dir)); return k === "json" ? JSON.parse(b) : b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
    const e = createEngine();
    e.load("seoul-gangnam", await decodeDistrict("seoul-gangnam", { trades: T, models: D.models, districts: D.districts }, rd));
    const o = { district: "seoul-gangnam", trade: "services-health-ophthalmology" };
    return { loss: e.run({ ...o, share: 1 }).totals.lossUnnamed, bands: e.bands({ ...o, share: 1 }).lossUnnamed, full: e.full({ ...o, bands: true }).dial };
  };
  const sBefore = await runSpatial(marksBefore), sAfter = await runSpatial(marksAfter);
  assert.equal(sAfter.loss, sBefore.loss);
  assert.equal(sAfter.bands.lo, sBefore.bands.lo);
  assert.equal(sAfter.bands.hi, sBefore.bands.hi);
  assert.equal(sAfter.full, sBefore.full);
  assert.ok(sAfter.loss > .88 && sAfter.loss < .93);
});
test("다시 읽지 않는 업종에는 다음 주 약속을 하지 않는다", async () => {
  const [, dining] = await get("/seoul-gangnam/places-dining", { ...deps, weekly: true });
  assert.match(text(dining), /매주 다시 읽습니다/);
  const [, off] = await get("/seoul-gangnam/places-dining"); // 키를 넣지 않고 올리면 약속하지 않는다
  assert.doesNotMatch(text(off), /매주 다시 읽습니다/);
  const [, cafe] = await get("/seoul-gangnam/places-cafes");
  assert.match(text(cafe), /정해진 날짜에 다시 읽지 않습니다/);
  assert.doesNotMatch(text(cafe), /일요일마다|다음 답은 일요일/);
});
test("업종마다 고유한 공유 그림이 연결되고 파일이 있다", async () => {
  const list = JSON.parse(readFileSync(new URL("../public/og/t/list.json", import.meta.url)));
  assert.ok(list.length >= 30 && list.includes("places-dining") && list.includes("services-health-ophthalmology"));
  for (const k of ["places-dining", "places-cafes", "services-health-ophthalmology"]) {
    assert.ok(existsSync(new URL(`../public/og/t/${k}.jpg`, import.meta.url)), k);
    const [, h] = await get(`/trade/${k}`);
    assert.equal(h.match(/og:image" content="([^"]+)"/)[1], `${O}/og/t/${k}.jpg`);
    const [, h2] = await get(`/seoul-gangnam/${k}`);
    assert.equal(h2.match(/og:image" content="([^"]+)"/)[1], `${O}/og/t/${k}.jpg`);
  }
});
test("구와 업종 페이지: 질문, 이름, 분야로 가는 링크와 측정 주", NAMES, async () => { for (const d of M.slice(0, 12)) for (const i of d.named_trades) { const t = T.find((x) => x.id === i); if (!t?.genrank) continue; const [c, h] = await get(`/${d.id}/${t.key}`); assert.equal(c, 200, `${d.id}/${t.key}`); assert.match(h, /genrank\.com\/ko-kr\/q\//); assert.match(h, new RegExp(`genrank\\.com/ko-kr/c/${t.key}`)); assert.match(h, /genrank\.com\/ko-kr\/e\/|이름 <b class="m">0<\/b>개/); assert.match(text(h), /측정 주 \d{4}년/); assert.doesNotMatch(h, /undefined|NaN|\[object/, `${d.id}/${t.key}`); const L = h.match(/<h2>AI가 부른 이름<\/h2>[\s\S]*?<\/ul>/)?.[0] || ""; assert.ok((L.match(/<li>/g) || []).length <= 24, `${d.id}/${t.key}`); } });
test("근거로 든 곳은 여덟까지 싣고 남은 수를 적는다. 어느 도메인이든 빼지 않는다", NAMES, async () => { const S = { trades: { 1: { answers: 2, domains: Array.from({ length: 11 }, (_, i) => ({ d: i ? `d${i}.example` : "genrank.com", type: "other", m: [0] })) } } }, [, h] = await get("/seoul-gangnam/places-dining", { ...deps, secret: async (k, id) => (k === "sources" ? S : deps.secret(k, id)) }); assert.match(h, /AI가 근거로 든 곳[\s\S]*genrank\.com/); for (let i = 1; i < 8; i++) assert.match(h, new RegExp(`d${i}\\.example`)); assert.doesNotMatch(h, /d9\.example<\/b>|d10\.example<\/b>/); assert.match(text(h), /그 밖에 3곳이 더 있습니다/); });
test("가게 하나: 불렸는지, 비슷한 이름, 아직 읽지 않음", NAMES, async () => { const J = async (p, d) => JSON.parse((await get(p, d))[1]), N = await deps.secret("named", "seoul-gangnam"), e = N.trades[1].ent.find((x) => x.i != null), u = N.trades[1].ent.find((x) => x.i == null), y = await J(`/shop/seoul-gangnam/places-dining/${e.i}`); assert.ok(y.n >= 1 && y.name && !("rank" in y)); const z = await J(`/shop/seoul-gangnam/places-dining/3?name=${encodeURIComponent(u.name + " 역삼점")}`); assert.equal(z.n, 0); assert.equal(z.similar[0].name, u.name); assert.deepEqual((await J("/shop/seoul-gangnam/places-dining/3?name=" + encodeURIComponent("쀍뛣"))).similar, []); assert.equal((await J(`/shop/${D.districts.find((d) => !d.measured).id}/places-dining/3`)).read, false); });
test("내 가게 배수와 손님 수는 엔진 표본 범위로 계산된다", async () => {
  const dir = new URL("../public/d/", import.meta.url);
  const rd = async (p, k) => { const b = readFileSync(new URL(p, dir)); return k === "json" ? JSON.parse(b) : b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
  const e = createEngine(); e.load("seoul-gangnam", await decodeDistrict("seoul-gangnam", { trades: T, models: D.models, districts: D.districts }, rd));
  const rat = [], v0 = [], v1 = [];
  for (const params of e.draws("places-dining", 32)) {
    const a = e.run({ district: "seoul-gangnam", trade: "places-dining", share: .25, params, own: { x: 0, y: 0, size: 1, namedBy: 0 } }).own.visits;
    const b = e.run({ district: "seoul-gangnam", trade: "places-dining", share: .25, params, own: { x: 0, y: 0, size: 1, namedBy: 1 } }).own.visits;
    v0.push(a); v1.push(b); rat.push(b / Math.max(1e-6, a));
  }
  const q = (a) => { a.sort((u, v) => u - v); return [a[3], a[28]]; };
  const [lo, hi] = q(rat);
  assert.ok(lo > 1 && hi >= lo && Number.isFinite(hi));
  assert.match(text(ownBandText(lo, hi)), /~.*배\s*까지 늘 수 있습니다/);
  assert.equal(ownBandText(1, 1.02), "거의 그대로입니다");
  assert.match(text(visitBand(...q(v0))), /약 .*명/);
});
test("내 가게 문장과 월요일 할 일이 모순되지 않고, 체크·인용 페이지·검색 링크를 제공한다", NAMES, async () => {
  const appSrc = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
  assert.doesNotMatch(appSrc, /자리가 찰 때까지 손님이 옵니다/);
  assert.match(appSrc, /const tail = \(\) => .*data-do="monday">월요일 할 일/);
  const [, dining] = await get("/seoul-gangnam/places-dining");
  assert.doesNotMatch(text(dining), /그보다 오래 붙잡을 일은 아닙니다/);
  assert.match(text(dining), /구 전체 평균은 작아도 내 가게가 불리면 체감은 클 수 있고/);
  assert.match(dining, /<input type="checkbox" data-task="0"/);
  // 실제 강남 식당 출처에는 인용 페이지 URL이 있으므로 직접 링크가 걸린다
  assert.match(dining, /id="do"[\s\S]*https:\/\/www\.siksinhot\.com\/theme\/magazine\//);
  // 페이지 URL이 없는 출처 도메인은 그 사이트에서 검색하는 링크로 이어진다
  const noPages = { trades: { 1: { answers: 2, domains: [{ d: "one.example", type: "other", m: [0], pages: [] }, { d: "two.blog.example", type: "blog", m: [1], pages: [] }] } } };
  const mk = { ...deps, secret: async (k, id) => (k === "sources" ? noPages : deps.secret(k, id)) };
  const [, g] = await get("/seoul-gangnam/places-dining", mk);
  assert.match(g, /data-site="one\.example"[^>]*google\.com\/search\?q=site%3Aone\.example/);
  assert.match(g, /data-site="two\.blog\.example"[^>]*google\.com\/search\?q=site%3Atwo\.blog\.example/);
});
test("업종마다 막대 길이는 손실 비율이고, 측정 주와 질문 링크, 폰 스크롤 목록을 쓴다", () => {
  const lanesSrc = readFileSync(new URL("../public/lib/lanes.js", import.meta.url), "utf8");
  const appSrc = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
  assert.match(lanesSrc, /bar = max\(\.025, loss\)/);
  assert.doesNotMatch(lanesSrc, /Math\.sqrt\(r\.shops \/ most\)/);
  assert.match(appSrc, /줄의 길이는 불리지 않은 가게가 잃는 손님 비율입니다/);
  assert.doesNotMatch(appSrc, /줄의 길이는 가게 수입니다/);
  assert.match(appSrc, /lane-scroll/);
  assert.match(appSrc, /genrank\.com\/ko-kr\/q\/\$\{encodeURIComponent\(`\$\{q\.key\}--\$\{S\.district\}`\)\}/);
  assert.match(appSrc, /weekShort\(w0?\)/);
});
test("업종 페이지는 모든 구를 잇고 GenRank 분야로 간다", async () => { const seen = new Set(); for (const t of T.filter((t) => M.some((d) => d.named_trades.includes(t.id)))) { const [c, h] = await get(`/trade/${t.key}`); assert.equal(c, 200); assert.doesNotMatch(h, /undefined|NaN|\[object/, t.key); assert.match(h, new RegExp(`genrank\\.com/ko-kr/c/${t.key}`)); const ti = h.match(/<title>([^<]+)/)[1]; assert.ok(!seen.has(ti)); seen.add(ti); } assert.equal((await get("/trade/nope"))[0], 404); });
test("지난주와 견주는 글은 두 주를 읽었을 때만", NAMES, async () => { const [, h] = await get("/seoul-gangnam/places-dining"); assert.doesNotMatch(h, /지난주와 달라진/); const d = { ...deps, secret: async (k, id) => { const x = await deps.secret(k, id); if (k === "named") x.trades[1].before = { week: "2026-12-13", names: [["gone", "사라진 집"]] }; return x; } }, [, g] = await get("/seoul-gangnam/places-dining", d); assert.match(g, /지난주와 달라진/); assert.match(g, /사라진 집/); assert.match(g, /60%/); });
test("없는 주소, 재지 않는 구, 다른 방법, 갱신 실패 안내", async () => {
  assert.equal((await get("/nope"))[0], 404); const k = D.districts.find((d) => !d.measured); assert.equal((await get(`/${k.id}`))[0], 404); assert.equal((await handle(new Request(O + "/", { method: "POST" }), deps)).status, 405); assert.equal((await get("/%E0%A4%A"))[0], 404);
  const [, h] = await get("/", { ...deps, get: async () => ({ ok: false, code: "RATE_LIMITED" }) });
  assert.match(text(h), /저장해 둔 주의 답을 보여 드리고 있습니다/);
  assert.match(h, /<section id="stage"[\s\S]*id="freshnote"[^>]*>[^<]*저장해 둔 주의 답을 보여 드리고 있습니다[\s\S]*<\/section>/);
  const [, dFail] = await get("/seoul-gangnam", { ...deps, get: async () => ({ ok: false, code: "RATE_LIMITED" }) });
  assert.match(dFail, /<section id="stage"[\s\S]*id="freshnote"[\s\S]*<\/section>/);
  const appSrc = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
  assert.match(appSrc, /if \(S\.step === 0\)[\s\S]*qLink\("places-dining"\)[\s\S]*qLink\(k\)/);
  assert.match(appSrc, /else if \(S\.step === 1\)[\s\S]*qLink\("places-dining"\)[\s\S]*qLink\(k\)/);
});
test("이름 저장소가 비면 읽지 않았다고, 죽으면 못 불러왔다고 한다", async () => { for (const [secret, says] of [[async () => null, /아직 읽지 않았습니다/], [async () => { throw new Error("down"); }, /불러오지 못했습니다/]]) { const [c, h] = await get("/seoul-gangnam/places-dining", { ...deps, secret }); assert.equal(c, 200); assert.match(h, says); assert.doesNotMatch(h, /undefined|NaN/); } });
test("용어 통일, 시트 구조, 색 구분, 67개 구 경계", async () => {
  const srcFiles = ["../src/pages.js", "../public/app.js", "../public/lib/dial.js", "../public/lib/city.js", "../public/style.css"].map((f) => readFileSync(new URL(f, import.meta.url), "utf8"));
  for (const s of srcFiles) { assert.doesNotMatch(s, /다 참/); assert.doesNotMatch(s, /AI \d+개/); }
  assert.doesNotMatch(srcFiles[4], /line-clamp/);
  assert.doesNotMatch(srcFiles[4], /#what[^}]*ellipsis/);
  assert.match(srcFiles[1], /AI 6곳 중 \$\{S\.by \? `\$\{S\.by\}곳이 부르면`/);
  assert.match(srcFiles[1], /<span class="nb"><i class="guest"><\/i>자리가 없는 사람, 점 하나에 한 주 \$\{city\.t\.dot\}번<\/span>/);
  const [, homeHtml] = await get("/");
  assert.match(homeHtml, /id="scrim"/);
  assert.match(homeHtml, /id="send"[^>]*role="dialog"/);
  assert.match(srcFiles[4], /#stage \.a\s*\{\s*text-decoration:\s*none/);
  // 평소 발길(황금빛)과 자리가 없는 사람(살구빛) 색이 뚜렷이 다르다
  const d = srcFiles[3].match(/DAILY = "vec3\(([^)]+)\)"/)[1].split(",").map(Number), g = srcFiles[3].match(/GUEST = "vec3\(([^)]+)\)"/)[1].split(",").map(Number);
  assert.ok(Math.hypot(d[0] - g[0], d[1] - g[1], d[2] - g[2]) > .4 && Math.abs(d[2] - g[2]) > .3);
  assert.match(readFileSync(new URL("../public/lib/city-worker.js", import.meta.url), "utf8"), /DOT = 500/);
  assert.doesNotMatch(readFileSync(new URL("../dev/check-browser.mjs", import.meta.url), "utf8"), /봉피양/);
  const vid = readFileSync(new URL("../dev/video.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(vid, /주소는 제출 때|봉피양/);
  assert.match(vid, /width:\s*1920,\s*height:\s*1080/);
  assert.equal(M.length, 67);
  for (const x of M) assert.ok(Array.isArray(x.bbox) && x.bbox.length === 4, x.id);
});
test("두 업종 칸은 같은 식과 상수를 쓰고, 글과 범례도 비선형 밝기와 점 크기를 정직하게 적는다", async () => {
  const [, methodHtml] = await get("/method"), mt = text(methodHtml), rd = readFileSync(new URL("../README.md", import.meta.url), "utf8"), appSrc = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
  for (const s of [mt, rd]) {
    assert.doesNotMatch(s, /세 가지 빛이 같은 눈금을 씁니다|눈금은 모든 업종에서 같습니다|같은 밝기 눈금/);
    assert.match(s, /실제보다 크게/); assert.match(s, /점.*크기.*업종마다/); assert.match(s, /정확한 값은.*옆의 수/);
  }
  assert.match(appSrc, /빛은 차이를 키운 것.*점 크기는 업종마다 다름.*정확한 값은 수/);
  // 모의 WebGL2로 두 칸(city, pair)이 같은 셰이더 프로그램과 같은 밝기 상수를 쓰는지 직접 증명
  const calls = [];
  const gl = {
    FLOAT: 1, UNSIGNED_BYTE: 2, ELEMENT_ARRAY_BUFFER: 3, ARRAY_BUFFER: 4, TEXTURE_2D: 5, RGBA32F: 6, RGBA: 7,
    TEXTURE_MIN_FILTER: 8, TEXTURE_MAG_FILTER: 9, NEAREST: 10, BLEND: 11, ONE: 12, TEXTURE0: 13, TRIANGLES: 14,
    UNSIGNED_INT: 15, TRIANGLE_STRIP: 16, POINTS: 17, MAX: 18, FUNC_ADD: 19,
    createTexture: () => ({}), bindTexture() {}, texStorage2D() {}, texParameteri() {}, texSubImage2D() {},
    bindBuffer() {}, bufferSubData() {}, deleteBuffer() {}, deleteVertexArray() {}, deleteTexture() {},
    enable() {}, blendFunc() {}, blendEquation() {}, activeTexture() {}, bindVertexArray() {},
    drawElements() {}, drawArrays() {}, drawArraysInstanced() {},
    useProgram(p) { calls.push({ prog: p, u: {} }); },
    uniformMatrix4fv() {}, uniform3f() {}, uniform2f() {}, uniform1i() {},
    uniform1f(loc, val) { calls.at(-1).u[loc] = val; },
  };
  const night = {
    gl, W: 1440, H: 900, M: new Float32Array(16), px: 900, time: 1, still: false, quad: {}, canvas: { clientWidth: 1440, clientHeight: 900 },
    program(vs, fs, name) { return { p: { name, vs, fs }, u: Object.fromEntries(["uM", "uO", "uPx", "uH", "uView", "uTime", "uDial", "uFade", "uFlow", "uGain", "uDash", "uFar", "uTop", "uSize", "uSoft", "uTall"].map((k) => [k, k])) }; },
    buffer: () => ({}), vao: () => ({}), paint() {},
  };
  const raw = { shops: 100, trade: new Uint8Array(100), xy: new Float32Array(200), origin: [0, 0], lines: { at: [0, 2], gx: [0, 1], gy: [0, 1], sc: 1 } };
  const mkTrade = (ns, total) => ({
    n: 2, shop: Array.from({ length: ns }, (_, i) => i), named: new Uint8Array(ns), visits0: Array.from({ length: ns }, () => total / ns),
    ratio: new Float32Array(ns * 2).fill(1), rush: [{ shop: 0, flow: new Float32Array(1), back: new Float32Array(1), at: [0, 0] }],
    turned: new Float32Array([0, 1000]), via: new Float32Array([0, 500]), everyday: new Float32Array([total, total * .5]),
    dots: [new Float32Array([0, 0])], near: new Float32Array([1]), totals: [{}, {}], dot: 500,
  });
  const left = new City(night, raw, 0), right = new City(night, raw, 0); right.second = true;
  left.setTrade(mkTrade(95, 10000)); right.setTrade(mkTrade(20, 2000));
  left.fade = right.fade = 1; left.setDial(.5, true); right.setDial(.5, true);
  const cam = { x: 0, y: 0, dist: 9 };
  left.draw(cam, 1); const L = calls.splice(0);
  right.draw(cam, 1); const R = calls.splice(0);
  assert.equal(L.length, R.length);
  for (let i = 0; i < L.length; i++) {
    assert.strictEqual(L[i].prog, R[i].prog); // 완전히 같은 컴파일된 셰이더 프로그램 객체
    assert.equal(L[i].u.uFade, R[i].u.uFade);
    assert.equal(L[i].u.uDial, R[i].u.uDial);
  }
  const ls = L.find((x) => x.prog.name === "shop"), rs = R.find((x) => x.prog.name === "shop");
  assert.equal(ls.u.uTop, SCALE.shopTop); assert.equal(rs.u.uTop, SCALE.shopTop);
  assert.ok(rs.u.uSize > ls.u.uSize); // 가게 수가 적은 업종이 점 크기가 크다
  const lf = L.find((x) => x.prog.name === "flow"), rf = R.find((x) => x.prog.name === "flow");
  assert.equal(Math.round(lf.u.uGain * left.total), Math.round(rf.u.uGain * right.total));
});
test("손실이나 만석을 말하는 모든 곳(무대, 글 페이지, 공유 그림, 영상)에 '같은 질문' 조건이 빠지지 않는다", NAMES, async () => {
  const app = readFileSync(new URL("../public/app.js", import.meta.url), "utf8");
  const stills = readFileSync(new URL("../dev/stills.mjs", import.meta.url), "utf8");
  const video = readFileSync(new URL("../dev/video.mjs", import.meta.url), "utf8");
  // 무대(Step 1, 2, 3)와 브라우저 공유 그림(send)
  assert.match(app, /\$\{A\(outOf\(s\)\)\} 같은 질문을 할 때입니다\./);
  assert.doesNotMatch(app, /\$\{A\(outOf\(s\)\)\} 물을 때입니다\./);
  assert.match(app, /모두가 같은 질문을 할 때.*그만큼 다른 곳은 \$\{band\(loss, s\)\}/);
  assert.match(app, /같은 질문을 AI에게 하고.*아직 자리가 남아/);
  assert.match(app, /같은 질문을 AI에게 할 때.*불리지 않은 가게가 잃는 손님/);
  assert.match(app, /절반이 같은 질문을 하면.*손님 .*잃습니다/);
  // 서버 렌더 페이지(첫 화면, 구, 식당, 안과)
  for (const p of ["/", "/seoul-gangnam", "/seoul-gangnam/places-dining", "/seoul-gangnam/services-health-ophthalmology"]) {
    const [, h] = await get(p), t = text(h);
    assert.match(t, /같은 질문/, p);
    assert.doesNotMatch(h, /모두가 (AI에게 )?물어보면[^<]*잃습니다/, p);
  }
  const [, oph] = await get("/seoul-gangnam/services-health-ophthalmology");
  assert.match(text(oph.match(/<h1 id="line">[\s\S]*?<\/h1>/)[0]), /같은 질문을 하면/);
  assert.match(oph.match(/name="description" content="([^"]+)"/)[1], /같은 질문을 한다면/);
  assert.match(text(oph.match(/id="do"[^>]*>[\s\S]*?<\/ol>/)[0]), /같은 질문을 AI에게 한다면/);
  // 정적 공유 그림(OG)과 시연 영상
  assert.doesNotMatch(stills, /모두가 물어보면 불리지 않은/);
  assert.doesNotMatch(stills, /모두가 AI에게 물어볼 때 불리지 않은/);
  assert.match(stills, /모두가 같은 질문을 한다면, 불리지 않은/);
  assert.match(stills, /모두가 같은 질문을 할 때 불리지 않은/);
  assert.match(app, /아직 어디나 자리가 있습니다\./);
  assert.match(app, /곳 모두.*식당이 만석입니다\./);
  assert.match(app, /곳이 모두 만석입니다\./);
  assert.doesNotMatch(app, /질문을 AI에게 묻고/);
  assert.match(video, /같은 질문을 하면/);
});
test("내려받기에는 우리가 셈한 것만 있다", async () => { const [a, b] = ["full", "loss"].map((n) => readFileSync(new URL(`../public/data/${n}.csv`, import.meta.url), "utf8")); assert.ok(a.split("\n").length > 100); for (const x of [a, b]) { assert.match(x, /셈한 것/); assert.doesNotMatch(x, /genrank\.com\/ko-kr\/e|naver/i); } });
test("사이트맵과 robots", async () => { const [, x] = await get("/sitemap.xml"), [, r] = await get("/robots.txt"); assert.ok(x.match(/<loc>/g).length > M.length * 5); assert.match(r, /Allow: \//); });
test("키는 어디에도 나오지 않는다", async () => { for (const p of ["/", "/method", "/seoul-gangnam", "/m/seoul-gangnam.json"]) assert.doesNotMatch((await get(p, { ...deps, key: "grk_secret" }))[1], /grk_/); });
test("범위와 말", () => { assert.match(text(rangeText(.02, .27)), /2 ~ 27%/); assert.match(text(rangeText(.04, null)), /끝까지 차지 않는 경우까지/); assert.match(lossText(.9, .85, .97), /대부분/); assert.match(lossText(.02, .01, .19), /2%/); assert.equal(about(1284652), "130만"); assert.equal(times(300), "300번"); assert.equal(times(1284652), "130만 번"); assert.equal(outOf(.02), "100명 중 2명이"); assert.equal(outOf(.005), "1,000명 중 5명이"); assert.equal(josa("식당", "은", "는"), "식당은"); assert.equal(josa("치과", "은", "는"), "치과는"); assert.equal(pct(.0004), "0"); assert.equal(pct(.0009), "0.1"); assert.equal(fold(12.4), "12"); assert.equal(fold(2.34), "2.3"); assert.equal(fold(2.0), "2"); });
