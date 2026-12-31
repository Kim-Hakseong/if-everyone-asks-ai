// 첫 막 ‘AI의 눈’: 화면의 수를 원자료에서 따로 다시 세고, AI가 부른 곳이 담긴 파일이 파일 주소로 나가지 않는지 본다.
import test from "node:test"; import assert from "node:assert/strict"; import { existsSync, readFileSync } from "node:fs";
import { handle } from "../src/worker.js"; import { deps, start } from "../dev/server.mjs"; import { oneShop } from "../src/data.js"; import { readLights, inside, Eyes } from "../public/lib/eyes.js"; import { world } from "../public/lib/geo.js";
const at = (p) => new URL(`../${p}`, import.meta.url), read = (p) => readFileSync(at(p), "utf8"), J = (p) => JSON.parse(read(p)), buf = (p) => { const b = readFileSync(at(p)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const HAVE = existsSync(at("public/e/ai/eyes.json")) && existsSync(at("../server-data/named/yeosu.json")) && existsSync(at("public/d/points/yeosu.bin")), full = { skip: !HAVE && "전체 자료와 AI의 답(server-data)이 있어야 합니다" };
const text = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " "), N = (x) => x.toLocaleString("ko-KR"), ask = async (p, h, d = deps) => handle(new Request("https://a.test" + p, { headers: h }), d);
const D = J("public/d/districts.json"), M = D.districts.filter((d) => d.measured), T = new Map(J("public/d/trade.json").map((t) => [t.id, t])), S = J("public/d/summary.json");
const R = HAVE ? J("public/e/ai/eyes.json") : null, pad = (k) => k + (-k & 3), sum = (f) => M.reduce((a, d) => a + f(d), 0), P = new Map();
const points = (id) => { if (P.has(id)) return P.get(id); const b = buf(`public/d/points/${id}.bin`), v = new DataView(b), n = v.getUint32(4, true), o = 48 + 2 * pad(2 * n); const r = { n, reg: v.getUint32(44, true), trade: new Uint8Array(b, o, n), flag: new Uint8Array(b, o + 2 * pad(n), n), X: new Int16Array(b, 48, n), Y: new Int16Array(b, 48 + pad(2 * n), n), lon0: v.getFloat64(8, true), lat0: v.getFloat64(16, true), mx: v.getFloat32(24, true), my: v.getFloat32(28, true), u: v.getFloat32(32, true) }; P.set(id, r); return r; }, spot = (q, i) => world(q.lon0 + q.X[i] * q.u / q.mx, q.lat0 + q.Y[i] * q.u / q.my);
const answers = (id) => J(`../server-data/named/${id}.json`).trades["1"].ent.filter((e) => e.why !== "not_a_shop");

test("식당과 이름의 수는 원자료에서 다시 세어도 같고, 이 작품의 다른 글과 같은 수다", full, () => {
  const pool = new Set(T.get(1).pool); let shops = 0, licence = 0, astray = 0, register = 0;
  for (const d of M) { const q = points(d.id); let n = 0; for (let i = 0; i < q.n; i++) if (pool.has(q.trade[i])) { if (i < q.reg) register++; else licence++; if (q.flag[i] & 8) astray++; else n++; } const names = new Set(answers(d.id).map((e) => e.slug)).size; assert.equal(n, R.d[d.id].shops, d.id); assert.equal(names, R.d[d.id].names, d.id); assert.deepEqual([n, names], S[d.id]["places-dining"].slice(0, 2), d.id); shops += n; }
  assert.deepEqual([shops, licence, astray], [R.nation.shops, R.nation.licence, R.nation.astray]); assert.equal(register + licence - astray, shops); assert.equal(sum((d) => R.d[d.id].names), R.nation.names); assert.equal(M.length, R.nation.places);
});
test("켜진 불은 자리를 찾은 가게이고, 이웃 구를 물었을 때 불린 가게도 센다", full, () => {
  const on = new Map(M.map((d) => [d.id, new Set()])), own = new Map(M.map((d) => [d.id, new Set()]));
  for (const d of M) for (const e of answers(d.id)) { if (e.i != null) { on.get(d.id).add(e.i); own.get(d.id).add(e.i); } else if (e.at && on.has(e.at[0])) on.get(e.at[0]).add(e.at[1]); }
  let via = 0; for (const [id, s] of on) { const q = points(id), L = [...s].filter((i) => !(q.flag[i] & 8)); assert.equal(L.length, R.d[id].lights, id); via += L.filter((i) => !own.get(id).has(i)).length; const t = J(`public/e/ai/${id}.json`).trades["places-dining"]; assert.deepEqual(t.s.map((x) => x[0]), L.sort((a, b) => a - b), id); }
  assert.equal(via, R.nation.via); assert.equal(sum((d) => R.d[d.id].lights), R.nation.lights);
});
test("동네: 한 동을 두 번 세지 않고, 인구의 합은 공식 수와 같고, ‘없다’는 동에는 정말 없다", full, () => {
  const seen = new Set(); let dark = 0, pop = 0, darkPop = 0, off = 0, all = 0;
  for (const d of M) { const { d: L } = J(`public/e/dong/${d.id}.json`), t = J(`public/e/ai/${d.id}.json`).trades["places-dining"], q = points(d.id); let p = 0; assert.equal(t.n.reduce((a, b) => a + b, 0), t.shops, d.id);
    L.forEach(([code, , n], i) => { assert.ok(!seen.has(code), code); seen.add(code); p += n; if (!t.s.some((x) => x[2] === i)) { dark++; darkPop += n; } }); assert.equal(p, d.population, d.id); pop += p;
    // 그리는 경계(단순하게 한 것)로 다시 보아도 같은 동인가. 경계선 가까이의 몇 곳만 다르다
    for (const [i, , g] of t.s) { all++; if (!inside(L[g][3], ...spot(q, i))) off++; } }
  assert.deepEqual([seen.size, dark, pop, darkPop], [R.nation.dongs, R.nation.dark, R.nation.pop, R.nation.popDark]); assert.ok(off / all < .02, `${off} / ${all}`);
});
test("지도에 그리는 점의 수는 글의 수와 같다", full, () => {
  const lit = J("public/e/ai/lit.json").d, count = (f, ids) => { const q = readLights(buf(`public/e/${f}.bin`)); assert.deepEqual([...q.at.keys()].sort(), ids.map((d) => d.id).sort()); return q.n + ids.reduce((a, d) => a + lit[d.id].filter((x) => x[0] < 0).length, 0); }, seoul = M.filter((d) => /^seoul-/.test(d.id));
  const a = count("seoul", seoul), b = count("rest", M.filter((d) => !/^seoul-/.test(d.id))); assert.equal(a, R.seoul.shops + R.seoul.other); assert.equal(a + b, R.nation.shops + R.nation.other); assert.equal(sum((d) => lit[d.id].filter((x) => x[1]).length), R.nation.lights);
  // 나라 그림의 자리는 등록부의 자리에서 한 칸(15 m) 안
  const q = readLights(buf("public/e/seoul.bin")), g = points("seoul-gangnam"), L = lit["seoul-gangnam"].filter((x) => x[0] >= 0), from = q.at.get("seoul-gangnam"); for (const [k, , x, y] of L) assert.ok(Math.hypot(q.xy[(from + k) * 2] - x, q.xy[(from + k) * 2 + 1] - y) < .025, `${k}`); assert.ok(g.n > 0);
});
test("끄기 전과 끈 뒤의 점은 같은 크기, 같은 밝기의 식을 쓴다", () => {
  const src = read("public/lib/eyes.js"), draw = src.slice(src.indexOf("  draw(cam)")); assert.equal((draw.match(/this\.eye\b/g) || []).length, 1); assert.match(draw, /uEye, this\.eye\)/); assert.match(src, /on = k > \.5 \? 1\. : 1\. - smoothstep/); assert.match(src, /static size\(dist\) \{ return [^}]*dist[^}]*\}/); assert.doesNotMatch(src.match(/static size[^}]*\}/)[0], /eye|want/); assert.equal(Eyes.size(60), Eyes.size(60)); assert.doesNotMatch(read("public/lib/night.js"), /eyes\.(eye|want)\b/);
});
test("첫 화면의 글: 물음, 단추 하나, 수의 옆에 조건과 출처", full, async () => {
  const h = await (await ask("/")).text(), t = text(h), s = R.seoul, n = R.nation, l = R.length; assert.match(h, /<html[^>]*data-step="5"/); assert.match(t, new RegExp(`서울의 식당 ${N(s.shops)} ?곳\\. AI는 몇 곳을 추천할까요\\?`)); assert.equal(h.match(/id="eye"/g).length, 1); assert.doesNotMatch(h.match(/<button[^>]*id="eye"[^>]*>/)[0], /hidden/);
  for (const x of [s.names, s.lights, n.shops, n.names, n.dongs, n.dark, n.pop, n.popDark, l.small.first, l.small.last, l.big.first, l.big.last]) assert.ok(t.includes(N(x)), String(x));
  assert.match(t, /구마다 질문 하나, 한 주의 답입니다\. 다르게 물으면 다른 가게도 불립니다/); assert.match(t, /못한 가게라는 뜻이 아닙니다/); assert.match(t, /이름은 이름의 수에는 넣고 불은 켜지 못했습니다/); assert.match(text(h.match(/<p id="src">[\s\S]*?<\/p>/)[0]), /출처: GenRank\.com .*2026년|출처: GenRank\.com .*년/); assert.match(h, /og:image" content="[^"]*\/e\/og\.jpg"/);
  const m = text(await (await ask("/method")).text()); for (const x of [n.licence, n.astray, n.via, n.other]) assert.ok(m.includes(N(x)), String(x));
});
test("목록의 길이는 식당 수를 따르지 않는다: 적은 4분의 1과 많은 4분의 1의 가운데 값", full, () => {
  const L = M.map((d) => S[d.id]["places-dining"]).sort((a, b) => a[0] - b[0]), k = L.length >> 2, mid = (a) => [...a].sort((x, y) => x - y)[a.length >> 1]; for (const [a, r] of [[L.slice(0, k), R.length.small], [L.slice(-k), R.length.big]]) assert.deepEqual([a.length, a[0][0], a.at(-1)[0], mid(a.map((x) => x[1]))], [r.n, r.first, r.last, r.names]);
  assert.ok(Math.abs(R.length.small.names - R.length.big.names) <= 6, "이 말이 더는 맞지 않는 주다: 글을 고칠 것");
});
test("화면의 말: 따라 하면 불린다고 약속하지 않고, 불리지 않은 것을 못하다고 하지 않는다", () => { const a = read("public/lib/act.js"); assert.match(a, /이대로 하면 AI가 부른다는 증거는 없습니다/); assert.match(a, /못한 가게라는 뜻이 아닙니다/); assert.match(a, /못한 곳이 아니라 답에 나오지 않은 곳/); assert.match(a, /빛이 없는 땅은 GenRank가 재지 않는 곳/); assert.doesNotMatch(a, /이번 주|한눈에|인사이트|—/); });
test("AI가 부른 곳이 담긴 파일은 화면에만 준다: 파일 주소, 주소창, 다른 사이트는 404", full, async () => {
  for (const f of ["lit.json", "eyes.json", "seoul-gangnam.json"]) { for (const p of [`/e/ai/${f}`, `/e/%61i/${f}`, `/e//ai/${f}`]) assert.equal((await ask(p)).status, 404, p); assert.equal((await ask(`/m/e/${f}`)).status, 200); assert.equal((await ask(`/m/e/${f}`, { "sec-fetch-dest": "document" })).status, 404); assert.equal((await ask(`/m/e/${f}`, { "sec-fetch-site": "cross-site" })).status, 404); }
  for (const p of ["/m/e/..%2Flit.json", "/m/e/..%2F..%2Fd%2Fmarks%2Fasan.json", "/m/e/%2e%2e", "/m/e/none.json"]) assert.equal((await ask(p)).status, 404, p);
  assert.match(read("wrangler.jsonc"), /"run_worker_first": \[[^\]]*"\/e\/ai\/\*"/); assert.match(read(".gitignore"), /^public\/e\/$/m);
  const s = await start(0), u = `http://127.0.0.1:${s.address().port}`; try { for (const p of ["/e/ai/lit.json", "/e/%61i/lit.json", "/d/marks/asan.json", "/d/m%61rks/asan.json"]) assert.equal((await fetch(u + p)).status, 404, p); assert.equal((await fetch(u + "/e/seoul.bin")).status, 200); } finally { s.close(); }
});
test("그냥 받을 수 있는 파일에는 AI가 부른 곳이 드러나지 않는다", full, () => {
  const pool = new Set(T.get(1).pool), reg = sum((d) => { const q = points(d.id); let n = 0; for (let i = 0; i < q.reg; i++) if (pool.has(q.trade[i]) && !(q.flag[i] & 8)) n++; return n; }); assert.equal(readLights(buf("public/e/seoul.bin")).n + readLights(buf("public/e/rest.bin")).n, reg);
  for (const d of M.slice(0, 5)) { const x = J(`public/e/dong/${d.id}.json`); assert.deepEqual(Object.keys(x), ["d"]); assert.ok(x.d.every((q) => q.length === 4)); }
});
test("이웃 구를 물었을 때 불린 가게는 그 물음의 답에서 찾는다", full, () => { const id = M.find((d) => answers(d.id).some((e) => e.i == null && e.at && R.d[e.at[0]])).id, L = answers(id), e = L.find((x) => x.i == null && x.at && R.d[x.at[0]]), a = { week: D.week, q: "q", surfaces: 6, answered: [0, 1, 2, 3, 4, 5], ent: L }; const r = oneShop(a, e.at[1], "", D.models, e.at[0]); assert.ok(r.n >= 1 && r.by.length === r.n && r.a === 6); });
test("첫 막의 자료가 없으면 예전 첫 화면으로 열린다", async () => { const { spawnSync } = await import("node:child_process"), r = spawnSync(process.execPath, ["--input-type=module", "-e", `import { handle } from "./src/worker.js"; import { deps } from "./dev/server.mjs"; const r = await handle(new Request("https://a.test/"), { ...deps, asset: async (p) => { if (p.startsWith("/e/")) throw new Error("404"); return deps.asset(p); } }); console.log(r.status, await r.text());`], { cwd: at(".").pathname, encoding: "utf8", maxBuffer: 1e8 }); assert.match(r.stdout, /^200/); assert.match(text(r.stdout), /모두가 AI에게 물어보면, 내 가게 손님은 어디로 갈까요\?/); assert.doesNotMatch(r.stdout, /id="eye"|undefined|NaN/); });
