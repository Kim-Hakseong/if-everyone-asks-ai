// 마지막 점검에서 찾은 흠마다 하나씩: 자료끼리 어긋남, 조건·범위가 빠진 수, 쓰지 않은 자료를 썼다고 적은 것.
import test from "node:test"; import assert from "node:assert/strict"; import { existsSync, readFileSync } from "node:fs";
import { handle } from "../src/worker.js"; import { deps } from "../dev/server.mjs"; import { createEngine } from "../public/lib/sim.js"; import { decodeDistrict } from "../public/lib/decode.js"; import { CHECKED as K } from "../src/checked.js"; import { madeFrom } from "../dev/made.mjs";
const at = (p) => new URL(`../${p}`, import.meta.url), read = (p) => readFileSync(at(p), "utf8"), J = (p) => JSON.parse(read(p));
const D = J("public/d/districts.json"), T = J("public/d/trade.json"), F = J("public/d/full.json"), S = J("public/d/summary.json"), byId = new Map(T.map((t) => [t.id, t]));
const HERE = D.districts.filter((d) => d.measured && existsSync(at(`public/d/results/${d.id}.json`)) && existsSync(at(`public/d/marks/${d.id}.json`))), ALL = HERE.length === D.districts.filter((d) => d.measured).length;
const full = { skip: !ALL && "전체 자료가 있어야 합니다" }, names = { skip: !existsSync(at("../server-data/named/seoul-gangnam.json")) && "AI의 답(server-data)이 있어야 합니다" };
const get = async (p, d = deps) => { const r = await handle(new Request("https://a.test" + p), d); return [r.status, await r.text()]; };
const text = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

test("결과, 요약, 전국 표는 같은 답을 읽은 것이다", { skip: !HERE.length && "지도 파일이 있어야 합니다" }, () => {
  assert.equal(F.week, D.week); const use = (t) => /^(yes|care)/.test(t.join?.use || "");
  for (const d of HERE) {
    const R = J(`public/d/results/${d.id}.json`), marks = J(`public/d/marks/${d.id}.json`).trades; assert.equal(R.week, D.week, d.id);
    // 새 답을 읽고 결과를 다시 셈하지 않으면 여기서 걸린다(모든 가게가 불린 업종은 빠진다)
    for (const [k, t] of Object.entries(marks)) { const tr = T.find((x) => x.key === k); if (!tr || !use(tr) || R.trades[k]) continue; assert.ok(F.districts[d.id]?.[k]?.[1] >= F.districts[d.id]?.[k]?.[0] * .9 || !t.s.length, `${d.id} ${k} 결과가 없다`); }
    for (const [k, r] of Object.entries(R.trades)) { const x = S[d.id]?.[k]; assert.ok(x, `${d.id} ${k}`); assert.deepEqual([x[0], x[2], x[3], x[4]], [r.shops, r.full, r.lo, r.hi], `${d.id} ${k}`); if (F.districts[d.id]?.[k]) assert.ok(x[1] <= F.districts[d.id][k][1] + 3 && x[1] >= F.districts[d.id][k][1] * .7, `${d.id} ${k} 이름 수 ${x[1]} ${F.districts[d.id][k][1]}`); } // full.json은 가게가 아닌 이름까지 센다
  }
});
test("구 페이지의 이름 수는 업종 페이지의 이름 수와 같다", names, async () => {
  for (const d of HERE.slice(0, 20)) { const n = S[d.id]?.["places-dining"]?.[1]; if (!n) continue; const [, a] = await get(`/${d.id}`), [, b] = await get(`/${d.id}/places-dining`); assert.match(text(a), new RegExp(`식당으로 부른 이름 은? ?${n} ?개`), d.id); assert.match(text(b), new RegExp(`이름 ${n} ?개가 나왔습니다`), d.id); }
});
test("전국의 식당 수와 구의 셈은 셈하는 법에 적은 만큼만 다르다", full, () => {
  const gap = HERE.map((d) => Math.abs(S[d.id]["places-dining"][2] - F.districts[d.id]["places-dining"][2])).sort((a, b) => a - b);
  assert.ok(gap[gap.length >> 1] <= .002, String(gap[gap.length >> 1])); assert.ok(gap.at(-1) <= .006, String(gap.at(-1)));
});
test("내려받는 표에는 조건과 범위가 있고 요약과 줄 수가 같다", () => {
  for (const [n, rows] of [["full", Object.values(S).reduce((a, x) => a + Object.keys(x).length, 0)], ["loss", null]]) { const L = read(`public/data/${n}.csv`).trim().split("\n"); assert.match(L[0], /아래 끝,위 끝,.*주,조건,종류/); assert.match(L[1], /모두가 같은 질문을 한다면/); if (rows) assert.equal(L.length - 1, rows); }
});
test("‘이번 주’라고 쓰지 않는다: 읽은 주의 날짜를 적는다", async () => {
  for (const p of ["public/app.js", "public/lib/share.js"]) assert.doesNotMatch(read(p).replace(/^\s*\/\/.*$|\/\*\*.*?\*\//gm, ""), /이번 주/, p);
  for (const p of ["/", "/seoul-gangnam", "/seoul-gangnam/places-dining", "/method", "/trade/places-dining"]) { const [, h] = await get(p); assert.doesNotMatch(h, /이번 주/, p); }
});
test("쓰지 않은 자료를 썼다고 적지 않는다", async () => {
  for (const p of ["/", "/method"]) { const [, h] = await get(p); assert.doesNotMatch(h, /국민건강보험공단/, p); assert.match(h, /외식업체 경영실태조사/, p); assert.match(h, /국세청/, p); }
  assert.match(read("public/.assetsignore"), /d\/needs\.json[\s\S]*d\/needs_sources\.json/);
});
test("구·업종 글에는 질문 하나로 쟀다는 말이 있다", async () => { for (const p of ["/seoul-gangnam", "/seoul-gangnam/places-dining", "/trade/places-cafes"]) { const [, h] = await get(p); assert.match(text(h), /질문 하나 로 잰 것/, p); } });
test("카페와 미용실의 수에도 조건이 붙는다", async () => { const [, h] = await get("/"); assert.match(text(h), /모두가 같은 질문을 한다면, 카페 는/); });
test("강남구가 아닌 업종 글에 강남구의 그림을 붙이지 않는다", full, async () => { for (const d of HERE.filter((d) => d.id !== "seoul-gangnam").slice(0, 6)) for (const k of ["places-cafes", "services-health-dental"]) { if (!(d.named_trades || []).some((i) => byId.get(i)?.key === k)) continue; const [, h] = await get(`/${d.id}/${k}`); assert.doesNotMatch(h, /og:image" content="[^"]*\/og\/t\//, `${d.id} ${k}`); } });
test("만석 뒤에는 자리가 남아 있다고 말하지 않는다", () => { assert.match(read("public/app.js"), /full && s >= full \? `AI가 부른 [^`]*이미 만석/); });
test("무대의 ‘몇 곳에서 만석’에는 가정의 범위가 붙는다", () => { const a = read("public/app.js"); assert.match(a, /가정을 바꾸면 \$\{C\(least\)\}~\$\{C\(most\)\}곳/); assert.match(a, /rowRange\(q\.key, dial\.p\)/); });
test("이름의 수가 몇 배가 되는지는 읽어 둔 답에서 나온다", full, async () => { assert.ok(F.repeat.pairs > 500 && F.repeat.four > 1.3 && F.repeat.chao > F.repeat.four); const [, h] = await get("/method"); assert.match(text(h), new RegExp(`이름이 ${F.repeat.four.toFixed(1)}배 , 끝없이 되풀이하면 적어도 ${F.repeat.chao.toFixed(1)}배`)); });
test("주마다 달라지는 두 수는 자료에서 읽어 적는다(목록이 몇 배, 자리 열 배)", full, async () => {
  const f = J("public/d/facts.json"), [, h] = await get("/method"); assert.ok(f.listGangnam > 3 && f.room10 > F.trades["places-dining"].median);
  assert.match(text(h), new RegExp(`목록이 ${f.listGangnam}배 길어야`)); assert.match(text(h), new RegExp(`에서 찹니다`)); assert.ok(text(h).includes(`${Math.round(f.room10 * 100)}%`));
});
test("좁혀 묻는 말은 잰 구에서 정말 더 잃을 때만 ‘더’라고 한다", full, () => { const SUB = ["places-dining-chinese", "places-dining-japanese", "places-dining-western", "places-dining-korean"]; for (const d of HERE) { const R = J(`public/d/results/${d.id}.json`).trades, k = SUB.find((q) => R[q]); if (k) assert.ok(R[k].loss.at(-1) > R["places-dining"].loss.at(-1), `${d.id} ${k}`); } });
test("공유 그림에 찍힌 수는 지금 자료의 수다", full, () => assert.deepEqual(J("public/og/made.json"), madeFrom(at("public/").pathname)));
test("첫 화면에 나오는 만석의 수와 검색 설명에는 범위가 붙는다", names, async () => {
  for (const p of ["/seoul-gangnam", "/seoul-gangnam/places-dining"]) { const [, h] = await get(p); assert.match(text(h.match(/<p id="more">[\s\S]*?<\/p>/)[0]), /가정을 바꾸면 [\d.]+ ?~ ?[\d.]+%/, p); }
  const [, t] = await get("/seoul-gangnam/places-dining"); assert.match(t.match(/name="description" content="([^"]+)"/)[1], /자리가 없습니다\([\d.]+/);
  const [, h] = await get("/"); assert.match(h.match(/name="description" content="([^"]+)"/)[1], /강남구에서 모두가 같은 질문을 한다면/);
  assert.match(read("public/app.js"), /const here = D\(\), mine =/); // 구의 무대는 그 구의 수를 말한다
});
test("근거가 없는 글의 설명은 근거를 약속하지 않는다", names, async () => { const d = { ...deps, secret: async (k, id) => (k === "sources" ? null : deps.secret(k, id)) }; const [, h] = await get("/seoul-gangnam/places-dining", d); assert.doesNotMatch(h.match(/name="description" content="([^"]+)"/)[1], /근거/); });
test("자리 파일이 없는 구를 물으면 404로 답하고 서버는 살아 있다", async () => { const d = { ...deps, asset: async (p) => { if (p.includes("/marks/")) throw new Error("404"); return deps.asset(p); } }; assert.equal((await get("/m/yeosu.json", d))[0], 404); });
test("‘앞쪽은 자리가 남고 뒤쪽은 먼저 찬다’가 모든 구에서 맞다", full, () => { for (const d of HERE) { const R = J(`public/d/results/${d.id}.json`).trades, L = Object.entries(R).filter(([k]) => { const t = T.find((x) => x.key === k); return t.pool.length === 1 && t.pool[0] === t.id; }).map(([, r]) => r).sort((a, b) => b.loss.at(-1) - a.loss.at(-1)); if (L.length > 2) assert.ok(L.at(-1).full != null && (L[0].full ?? 9) > L.at(-1).full, d.id); } });
test("두 업종 장면의 ‘돌아오지 않습니다’가 모든 구에서 맞다(100명 중 25명부터)", full, () => {
  const use = (t) => /^(yes|care)/.test(t.join?.use || "") && !/^(none|poor)/.test(t.coverage || ""), own = (t) => !(t.pool && (t.pool.length > 1 || t.pool[0] !== t.id) && !/^places-dining|beauty|fitness|pets|education/.test(t.key));
  for (const d of HERE) {
    const R = J(`public/d/results/${d.id}.json`).trades, ok = (k) => R[k] && T.some((t) => t.key === k && use(t)); // app.js의 rival()과 같은 고르기
    const k = ["services-health-ophthalmology", "services-health-oriental"].find(ok) || Object.keys(R).filter((k) => ok(k) && k !== "places-dining" && own(T.find((t) => t.key === k))).sort((a, b) => R[b].lossLo.at(-1) - R[a].lossLo.at(-1))[0];
    R["places-dining"].at.forEach((s, i) => { if (s >= .25) assert.ok(R[k].loss[i] >= Math.max(.1, 1.5 * R["places-dining"].loss[i]), `${d.id} ${k} ${s}`); });
  }
});

// ---- 29일 GenRank의 답 뒤에 ----
test("셈하는 법의 인용 항목은 그 주에 센 수이고, 모르는 것을 말한다", full, async () => {
  const c = F.cited; assert.ok(c && c.week === F.week && c.questions >= 2000 && c.briefing.cited > 0 && c.briefing.cited <= c.briefing.answers);
  const [, h] = await get("/method"), t = text(h.match(/<h2 id="cited">[\s\S]*?<h2>/)[0]), n = (x) => x.toLocaleString("ko-KR");
  assert.match(t, new RegExp(`질문 ${n(c.questions)} ?개`)); assert.match(t, new RegExp(`${n(c.briefing.answers)} ?건 가운데 ${n(c.briefing.cited)} ?건`));
  assert.match(t, new RegExp(`식당은 답 ${c.dining.answers} ?건 중 ${c.dining.cited} ?건, 정형외과는 답 ${c.orthopedics.answers} ?건 중 ${c.orthopedics.cited} ?건`));
  assert.match(t, /달라지는지는 우리는 알지 못합니다/); assert.match(t, new RegExp(`안과는 답 ${c.ophthalmology.answers} ?건 중 ${c.ophthalmology.cited} ?건, 한의원은 답 ${c.oriental.answers} ?건 중 ${c.oriental.cited} ?건`)); assert.match(t, /출처: GenRank\.com/);
});
test("병의원 업종이 보이는 곳에는 그 항목으로 가는 링크가 있다", full, async () => {
  for (const p of ["/", "/seoul-gangnam", "/seoul-gangnam/services-health-ophthalmology", "/trade/services-health-dental"]) assert.match((await get(p))[1], /href="\/method#cited"/, p);
  assert.doesNotMatch((await get("/seoul-gangnam/places-dining"))[1], /method#cited/);
  assert.match(read("public/app.js"), /const clinicShown = [\s\S]*isClinic\(rival\(\)\)/);
});
test("화면마다 ‘출처: GenRank.com’이 글로 있다", async () => {
  for (const p of ["/", "/method", "/seoul-gangnam", "/seoul-gangnam/places-dining", "/trade/places-cafes", "/nope"]) assert.match(text((await get(p))[1]).replace(/ +/g, " "), /출처: GenRank\.com/, p);
  for (const f of ["public/app.js", "public/lib/share.js", "dev/stills.mjs", "dev/video.mjs"]) { assert.match(read(f), /출처: (<a [^>]*>)?GenRank\.com|출처: <a href="\$\{[^}]*\}">GenRank\.com/, f); assert.doesNotMatch(read(f), /출처: GenRank(?!\.com)/, f); }
  assert.match(read("public/app.js"), /×<\/button>\$\{FROM\}\$\{html\}/);
});
test("지도 파일은 화면에만 준다: 파일 주소, 주소창, 다른 사이트는 404", async () => {
  const ask = async (p, h) => (await handle(new Request("https://a.test" + p, { headers: h }), deps)).status;
  assert.equal(await ask("/d/marks/seoul-gangnam.json"), 404); assert.equal(await ask("/m/seoul-gangnam.json", { "sec-fetch-dest": "document" }), 404); assert.equal(await ask("/m/seoul-gangnam.json", { "sec-fetch-site": "cross-site" }), 404);
  assert.match(read("wrangler.jsonc"), /"run_worker_first": \["\/d\/marks\/\*"[,\]]/);
});
test("내려받는 표에는 AI의 답에서 센 이름 수가 없고 출처가 적혀 있다", () => { for (const n of ["full", "loss"]) { const L = read(`public/data/${n}.csv`).split("\n"); assert.doesNotMatch(L[0], /이름/, n); assert.match(L[1], /출처: GenRank\.com/, n); } });
test("월요일 할 일은 GenRank.com을 고칠 곳으로 내지 않고, 근거 목록에는 그대로 둔다", names, async () => {
  const S = { trades: { 1: { answers: 1, domains: [{ d: "genrank.com", type: "other", m: [0], pages: [["https://www.genrank.com/x", "x"]] }] } } }, [, h] = await get("/seoul-gangnam/places-dining", { ...deps, secret: async (k, id) => (k === "sources" ? S : deps.secret(k, id)) });
  assert.doesNotMatch(h.match(/id="do"[\s\S]*?<\/ol>/)[0], /genrank\.com/); assert.match(h, /AI가 근거로 든 곳[\s\S]*genrank\.com/);
});

test("점 파일에는 'AI가 부름' 표시가 없다(어디서 다시 만들어도)", async () => {
  const { execFileSync } = await import("node:child_process");
  execFileSync(process.execPath, [new URL("../dev/strip-named.mjs", import.meta.url).pathname, "--check"], { stdio: "pipe" });
});
