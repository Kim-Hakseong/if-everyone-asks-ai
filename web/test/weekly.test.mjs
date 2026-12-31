// 새 주의 일(dev/weekly.sh): 언제 그냥 끝나고, 언제 다시 만들고, 언제 멈추는지. 빈 폴더에 모의 단계를 놓고 돌립니다(키와 API 없이).
import test from "node:test"; import assert from "node:assert/strict"; import { spawnSync } from "node:child_process"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";
/** week: newweek.py가 답할 주, left: 읽고 남은 수, broken: 다시 만든 뒤의 시험이 실패 */
function run({ week, left = 0, broken = false, arg }) {
  const R = fs.mkdtempSync(path.join(os.tmpdir(), "weekly-")), put = (f, text) => { fs.mkdirSync(path.dirname(path.join(R, f)), { recursive: true }); fs.writeFileSync(path.join(R, f), text, { mode: 0o755 }); }, step = (name) => `#!/bin/sh\necho ${name} >> "${R}/steps"\n`;
  put("web/dev/weekly.sh", fs.readFileSync(new URL("../dev/weekly.sh", import.meta.url))); put("web/public/d/districts.json", '{"week":"2026-12-20"}');
  put("py", `#!/bin/sh\ncase "$1" in\n*newweek.py) echo ${week} ;;\n*harvest.py) echo harvest >> "${R}/steps"; echo "read 9 errors 0 left to do ${left}" ;;\nesac\n`);
  put("data/scripts/chain.sh", `${step("chain")}echo DONE > "${R}/data/tmp/all.done"\n`); put("sim/refresh.sh", step("refresh")); put("web/dev/rebuild.sh", step("rebuild"));
  put("web/test/x.test.mjs", `import test from "node:test"; test("x", () => { ${broken ? 'throw new Error("x");' : ""} });`);
  const env = { ...process.env, PY: path.join(R, "py"), PATH: `${path.dirname(process.execPath)}:${process.env.PATH}` }; delete env.NODE_TEST_CONTEXT;
  const r = spawnSync("bash", [path.join(R, "web/dev/weekly.sh"), ...(arg ? [arg] : [])], { env, encoding: "utf8", timeout: 60000 });
  const read = (f) => (fs.existsSync(path.join(R, f)) ? fs.readFileSync(path.join(R, f), "utf8").trim() : ""), got = { code: r.status, out: r.stdout, steps: read("steps").split("\n").filter(Boolean).join(" "), built: read("cache/built.week") };
  fs.rmSync(R, { recursive: true, force: true }); return got;
}
const skip = { skip: process.platform === "win32" && "bash가 필요합니다" };
test("새 주가 없으면 아무것도 읽지 않고 3으로 끝난다", skip, () => { const r = run({ week: "2026-12-20" }); assert.deepEqual([r.code, r.steps, r.built], [3, "", "2026-12-20"]); });
test("새 주를 다 읽지 못했으면 읽기만 하고 다음에 이어 간다", skip, () => { const r = run({ week: "2026-12-27", left: 500 }); assert.deepEqual([r.code, r.steps, r.built], [3, "harvest", "2026-12-20"]); });
test("다 읽었으면 다시 만들고 시험을 통과한 주를 적는다", skip, () => { const r = run({ week: "2026-12-27" }); assert.deepEqual([r.code, r.steps, r.built], [0, "harvest chain refresh rebuild", "2026-12-27"], r.out); assert.match(r.out, /ready 2026-12-27/); });
test("시험이 실패하면 1로 끝나고 주를 바꾸지 않는다", skip, () => { const r = run({ week: "2026-12-27", broken: true }); assert.deepEqual([r.code, r.built], [1, "2026-12-20"], r.out); });
test("올린 주를 주면 그 주와 견준다", skip, () => assert.equal(run({ week: "2026-12-27", arg: "2026-12-27" }).code, 3));
