// README의 화면 사진(docs/). 가게 이름이 나오는 화면(AI가 부른 이름, 내 가게)과 불을 끈 지도는 찍지 않는다. node dev/docs-shots.mjs
import fs from "node:fs"; import path from "node:path"; import { start } from "./server.mjs"; import { launch } from "./browser.mjs";
const OUT = path.resolve(import.meta.dirname, "../docs"), s = await start(0), u = `http://127.0.0.1:${s.address().port}`, b = await launch(); fs.mkdirSync(OUT, { recursive: true });
const sizes = { desktop: { viewport: { width: 1440, height: 900 } }, phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } };
const stage = (p) => p.waitForFunction(() => document.querySelector("#stage").classList.contains("live")), city = (p) => p.waitForFunction(() => window.__night?.city?.t && !document.querySelector("#stage").classList.contains("busy"), null, { timeout: 60000 });
const SHOTS = [
  ["first-desktop", "desktop", "/", stage],
  ["first-phone", "phone", "/", stage],
  ["dial-phone", "phone", "/seoul-gangnam", city],
  ["trades-desktop", "desktop", "/seoul-gangnam", async (p) => { await city(p); await p.click("[data-step='3']"); await p.waitForFunction(() => document.querySelector("#tags [data-lane]")); }],
  ["district-text-phone", "phone", "/seoul-gangnam", async (p) => { await city(p); await p.locator("#read h2", { hasText: "업종으로 읽기" }).evaluate((e) => e.scrollIntoView()); }],
  ["todo-phone", "phone", "/seoul-gangnam/places-dining", city],
];
for (const [name, size, url, ready] of SHOTS) {
  const c = await b.newContext({ ...sizes[size], locale: "ko-KR", reducedMotion: "reduce", bypassCSP: true }), p = await c.newPage(); await p.goto(u + url); await ready(p); await p.waitForTimeout(2500);
  // 할 일은 앞의 세 가지까지만 담는다: 뒤의 근거 글 제목에는 가게 이름이 들어 있을 수 있다
  let clip; if (name.startsWith("todo")) clip = await p.evaluate(() => { const a = document.querySelector("#todo").getBoundingClientRect(), z = document.querySelectorAll("#read #do li")[2].getBoundingClientRect(); return { x: 0, y: a.top + scrollY - 16, width: innerWidth, height: z.bottom - a.top + 30 }; });
  await p.screenshot({ path: `${OUT}/${name}.jpg`, type: "jpeg", quality: 82, ...(clip ? { fullPage: true, clip } : {}) }); await c.close();
}
await b.close(); s.close(); console.log(fs.readdirSync(OUT).map((f) => `${f} ${Math.round(fs.statSync(path.join(OUT, f)).size / 1024)} KB`).join("\n"));
