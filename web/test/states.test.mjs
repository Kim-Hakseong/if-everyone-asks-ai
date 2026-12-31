// 받는 중, 느림, 실패, 빈 답의 말(public/lib/states.js)
import test from "node:test"; import assert from "node:assert/strict"; import { watchBusy, again, listFailed, noShop, SEARCHING, SLOW } from "../public/lib/states.js";
test("받는 중을 알리고, 오래 걸리면 다시 열기를 주고, 다 받으면 감춘다", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] }); let see; globalThis.MutationObserver = class { constructor(f) { see = f; } observe() {} };
  const cls = new Set(), stage = { classList: { contains: (c) => cls.has(c) } }, box = { hidden: true, textContent: "", innerHTML: "" }; watchBusy(stage, box);
  cls.add("busy"); see(); assert.ok(box.hidden, "금방 오면 아무 말도 없다"); t.mock.timers.tick(400); assert.ok(!box.hidden); assert.match(box.textContent, /받는 중/);
  t.mock.timers.tick(SLOW); assert.match(box.innerHTML, /오래 걸리고.*data-do="reload">다시 열기/); cls.delete("busy"); see(); assert.ok(box.hidden);
  delete globalThis.MutationObserver;
});
test("실패에는 다시, 빈 답에는 없다는 말", () => {
  assert.match(again("eyes-again"), /data-do="eyes-again">다시</); assert.match(SEARCHING, /role="status">찾는 중/); assert.match(listFailed(), /불러오지 못했습니다.*data-do="find-again">다시/); assert.match(noShop("이 구의 등록부"), /이 구의 등록부에 그 이름이 없습니다/);
});
