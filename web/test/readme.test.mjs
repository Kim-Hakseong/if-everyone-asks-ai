// README의 두 표(GenRank.com API 경로, 주소 셋의 제목과 그림)가 코드와 서버의 답에서 벗어나지 않게
import test from "node:test"; import assert from "node:assert/strict"; import { existsSync, readFileSync } from "node:fs"; import { handle } from "../src/worker.js"; import { deps } from "../dev/server.mjs";
const at = (p) => new URL(`../${p}`, import.meta.url), read = (p) => readFileSync(at(p), "utf8"), md = read("README.md");
const table = md.slice(md.indexOf("## GenRank.com API를 쓰는 곳"), md.indexOf("## 코드만")), rows = [...table.matchAll(/^\| `GET ([^`]+)` \|[^|]+\|(.+)\|$/gm)].map((m) => ({ path: m[1].split("?")[0], files: [...m[2].matchAll(/\]\(([^)]+)\)/g)].map((x) => x[1]) }));
/** 코드 속의 경로를 표의 모양으로 */
const called = (src) => [...src.matchAll(/(?:get\(|call\(deps, |gr\.get\(f?)['"](\/[^'"]*)['"]/g)].map((m) => m[1].replace("{k}--{s}", "{업종}--{구}"));
const FILES = ["data/scripts/newweek.py", "data/scripts/harvest.py", "src/refresh.js"], path = (f) => (f.startsWith("data/") ? `../${f}` : f);
test("GenRank 경로 표는 README의 맨 앞에 있고 코드와 같다", { skip: !existsSync(at("../data/scripts/newweek.py")) && "data/ 가 없습니다" }, () => {
  assert.ok(md.indexOf("## GenRank.com API를 쓰는 곳") < 300, "맨 앞"); assert.equal(rows.length, 6);
  for (const f of FILES) { const here = called(read(path(f))); assert.ok(here.length, f); for (const p of here) assert.ok(rows.some((r) => r.path === p && r.files.includes(path(f))), `${f}의 ${p}가 표에 없음`); }
  for (const r of rows) for (const f of r.files) assert.ok(called(read(f)).includes(r.path), `표의 ${r.path}를 ${f}가 부르지 않음`);
});
test("주소 셋의 제목과 og:image는 서버의 답과 같다", async () => {
  const rows = [...md.matchAll(/^\s*\| `https:\/\/night\.testbench\.tools(\/[^`]+)` \| (.+?) \| `([^`]+)` \|$/gm)]; assert.equal(rows.length, 3);
  for (const [, p, title, image] of rows) { const r = await handle(new Request(`https://night.testbench.tools${p}`), deps), h = await r.text(); assert.equal(r.status, 200, p); assert.equal(h.match(/<title>([^<]+)/)[1], title); assert.equal(h.match(/og:title" content="([^"]+)/)[1], title); assert.equal(h.match(/og:image" content="([^"]+)/)[1], `https://night.testbench.tools${image}`); assert.ok(existsSync(at(`public${image}`)), image); }
});
