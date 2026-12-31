// 시연 영상(90초 안팎, 1920x1080). 첫 막(AI의 눈: 켜진 서울, 끄기, 전국, 동네, 내 가게)을 먼저 보이고, 둘째 막(손님은 어디로)으로 잇는다: 진짜 화면을 한 장씩 찍는다. 시계를 우리가 돌리므로 느린 컴퓨터에서도 매끄럽다.
// 장면은 모두 마디(90bpm, 2.667초) 단위라 음악과 맞는다. 화면에서 일어난 일은 <out>.json 에 적고, dev/sound.mjs 가 그것으로 소리를 만든다.
// 실행: node dev/video.mjs [video/demo.mp4] [fps] [찍을 장면 번호들, 예: 0,3,8]
import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { start } from "./server.mjs";
import { launch } from "./browser.mjs";
import { creditVisible } from "./credit.mjs";
import { weekText } from "../public/lib/words.js";

const [out = "video/demo.mp4", fpsArg = "30", only = ""] = process.argv.slice(2);
// 내보내는 크기. 화면은 1.5배율로 찍어 이 크기가 된다
const OUT = { width: 1920, height: 1080 };
const fps = Number(fpsArg) || 30, BAR = 8 / 3, want = only ? new Set(only.split(",").map(Number)) : null;
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
const silent = out.replace(/\.mp4$/, ".silent.mp4"), log = { fps, bar: BAR, scenes: [], cues: [], dial: [] };

const s = await start(0), u = `http://127.0.0.1:${s.address().port}`, b = await launch();
const clock = () => {
  const q = []; let now = 0;
  window.requestAnimationFrame = (f) => q.push(f);
  performance.now = () => now;
  window.__fixed = true;
  window.__tick = (ms) => { now += ms; window.__cap?.(ms); for (const f of q.splice(0)) f(now); };
};
const newPage = async (opt) => {
  const c = await b.newContext({ locale: "ko-KR", bypassCSP: true, ...opt }), p = await c.newPage();
  p.on("pageerror", (e) => console.error("ERR", e.message));
  await p.addInitScript(clock);
  return p;
};
const p = await newPage({ viewport: { width: OUT.width / 1.5, height: OUT.height / 1.5 }, deviceScaleFactor: 1.5 });

const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-r", String(fps), "-i", "-", "-an", "-c:v", "libx264", "-crf", "18", "-preset", "slow", "-pix_fmt", "yuv420p", "-movflags", "+faststart", silent], { stdio: ["pipe", "inherit", "inherit"] });
let frames = 0, looked = 0; const bare = [], now = () => frames / fps;
const cue = (type, more = {}) => log.cues.push({ t: +now().toFixed(3), type, ...more });
const shot = async () => {
  if (frames % 6 === 0) { looked++; if (!(await p.evaluate(creditVisible))) bare.push(frames); }
  const d = await p.evaluate(() => (document.getElementById("dial") ? +document.getElementById("dial").value / 1000 : 0));
  log.dial.push(+d.toFixed(3));
  const j = await p.screenshot({ type: "jpeg", quality: 95 });
  frames++;
  if (!ff.stdin.write(j)) await new Promise((r) => ff.stdin.once("drain", r));
};
const tick = (ms) => p.evaluate((ms) => window.__tick(ms), ms);
const run = async (bars, each, timeScale = 1) => {
  const n = Math.round(bars * BAR * fps);
  for (let i = 0; i < n; i++) {
    if (each) await p.evaluate(each[0], { t: (i + 1) / n, ...each[1] });
    await tick((1000 / fps) * timeScale);
    await shot();
  }
};
const idle = async (n = 24, q = p) => { for (let i = 0; i < n; i++) { await q.evaluate(() => window.__tick(33)); await q.waitForTimeout(15); } };
const waitUntil = async (fn, limit = 1200, q = p) => {
  for (let i = 0; i < limit; i++) { await q.evaluate(() => window.__tick(33)); if (await q.evaluate(fn)) return; await q.waitForTimeout(20); }
  throw new Error(`timeout: ${fn}`);
};
const cityReady = () => !!(window.__night?.city?.t && window.__night.city.seats?.bands && !window.__night.loading);
const twinReady = () => !!(window.__night?.twin?.length === 2 && window.__night.city?.t && window.__night.twin[1].city?.t && !window.__night.loading);

// 화면 차림: 이야기 장면(film)에서는 제품의 글을 숨기고 큰 자막만, 쓰는 장면에서는 제품 화면을 그대로 보인다
const CSS = `
#top nav,#what,.close,#freshnote{display:none!important}
html:not(.act1) .acts{display:none!important}
.act1 #capbox{display:none}
.act1 #where{font-size:.95rem}
.film #words,.film #steps,.film #key,.film #hand,.film #top{visibility:hidden!important}
#dialtext{font-size:1.15rem!important}
html:not(.film):not(.act1) #foot::before{content:"";position:absolute;inset:-30px -300px -40px;z-index:-1;background:linear-gradient(rgba(3,5,11,0),rgba(3,5,11,.82) 30%)}
#capbox{position:fixed;left:56px;top:46px;z-index:30;pointer-events:none;color:#f6f2e9;opacity:0;max-width:1168px}
#capbox::before{content:"";position:absolute;inset:-70px -160px -60px -90px;z-index:-1;background:radial-gradient(closest-side,rgba(3,5,11,.95),rgba(3,5,11,.84) 60%,rgba(3,5,11,0))}
#capbox b{display:block;font:500 50px/1.28 Hahmlet,serif;letter-spacing:-.01em;word-break:keep-all}
#capbox i{display:block;font:400 21px/1.55 Plex,sans-serif;color:#cfd5df;margin-top:12px;word-break:keep-all}
#capbox em{font-style:normal;color:#ffc65c}#capbox u{text-decoration:none;color:#7fdcf2}
.film.stage3 #dialbox{visibility:hidden}#words{background:radial-gradient(closest-side,rgba(3,5,11,.92),rgba(3,5,11,.8) 65%,rgba(3,5,11,0));padding:40px 60px 50px 40px!important;margin:-40px 0 0 -40px!important}
#tags .wk,#tags .gr{display:none!important}
#capbox.right{left:auto;right:56px;text-align:right}
#capbox.low{top:auto;bottom:190px}
#capbox.mid{inset:0;max-width:none;display:grid;place-content:center;text-align:center}#capbox.mid b{font-size:68px}`;
const dress = async (film = true) => {
  await p.addStyleTag({ content: CSS });
  await p.evaluate((film) => {
    document.documentElement.classList.toggle("film", film);
    const e = document.body.appendChild(Object.assign(document.createElement("div"), { id: "capbox" }));
    let o = 0, goal = 0, next = null;
    window.__say = (html, sub, cls, instant) => { next = { html, sub, cls }; goal = 0; if (instant || !e.innerHTML) o = 0; };
    window.__cap = (ms) => {
      const k = Math.min(ms, 40);
      if (next && o <= .02) { e.className = next.cls || ""; e.innerHTML = next.html ? `<b>${next.html}</b>${next.sub ? `<i>${next.sub}</i>` : ""}` : ""; goal = next.html ? 1 : 0; next = null; }
      o += Math.sign(goal - o) * Math.min(Math.abs(goal - o), k / (goal ? 420 : 200));
      e.style.opacity = o; e.style.translate = `0 ${(1 - o) * (goal ? 10 : 0)}px`;
    };
  }, film);
};
const say = async (html, sub = "", cls = "") => { await p.evaluate((a) => window.__say(...a), [html, sub, cls]); if (html) cue("say"); };
const film = (on) => p.evaluate((on) => document.documentElement.classList.toggle("film", on), on);
const click = (sel) => p.evaluate((q) => document.querySelector(q).click(), sel);
const setDial = (v) => p.evaluate((v) => { const d = document.getElementById("dial"); d.value = Math.round(v * 1000); d.dispatchEvent(new Event("input")); }, v);
const dialTo = (a, b) => [({ t, a, b }) => { const d = document.getElementById("dial"), e = t * t * (3 - 2 * t); d.value = Math.round((a + (b - a) * e) * 1000); d.dispatchEvent(new Event("input")); }, { a, b }];
const at = (share) => (share <= 0 ? 0 : share ** (1 / 2.6));
const open = async (route, isFilm = true) => {
  await p.goto(u + route);
  await dress(isFilm);
  await waitUntil(() => !!window.__night?.meta);
  await p.evaluate(() => document.fonts.ready);
};
const scene = async (i, name, f) => {
  if (want && !want.has(i)) return;
  log.scenes.push({ i, name, t: +now().toFixed(3) });
  console.error(`장면 ${i} ${name} ${now().toFixed(1)}s`);
  await f();
};

// 화면에 나올 수는 모두 자료에서 읽는다
const J = (f) => JSON.parse(fs.readFileSync(new URL(`../public/d/${f}`, import.meta.url)));
const gn = J("results/seoul-gangnam.json").trades, eat = gn["places-dining"], eye = gn["services-health-ophthalmology"], chinese = gn["places-dining-chinese"], N = (x) => x.toLocaleString("ko-KR");
await open("/?ask=0");
await p.evaluate(() => localStorage.clear());
const F = await p.evaluate(() => JSON.parse(document.getElementById("data").textContent));
const pc = (x) => (x < .1 ? (x * 100).toFixed(1).replace(/\.0$/, "") : String(Math.round(x * 100)));
const man = Math.floor(F.shops / 10000), med = Math.round(F.nation.median * 100), span = `${pc(F.nation.lo)}~${pc(F.nation.hi)}%`;
log.eat = eat; log.eye = eye;

// 첫 막: 진짜 화면 그대로. 덧붙인 자막 없이 화면의 글이 말한다. 수는 화면이 자료에서 읽는다
const E = J("../e/ai/eyes.json"), names = J("names/seoul-gangnam.json");
const act1 = async () => {
  await open("/", false);
  await p.evaluate(() => document.documentElement.classList.add("act1"));
  await waitUntil(() => !!window.__act?.state.edges && document.getElementById("stage").classList.contains("live"));
  await idle(40);
};
/** 고른 장면만 찍을 때: 앞 장면이 만든 화면을 다시 만든다 */
const need = async (i, make) => { if (want && !want.has(i)) await make(); };
const eyesOff = async () => { await act1(); await click("#eye"); await waitUntil(() => window.__night.eyes.eye === 1); };
const gangnam = async () => { await eyesOff(); await click("[data-do='hood']"); await waitUntil(() => !!window.__act.state.one && window.__night.eyes.near === 1 && !window.__night.loading); await idle(70); };

await scene(21, "켜진 서울", async () => {
  await act1();
  cue("title");
  await run(1.75);
});
await scene(22, "불 끄기", async () => {
  await need(21, act1);
  cue("off");
  await click("#eye");
  await run(3);
});
await scene(23, "전국", async () => {
  await need(22, eyesOff);
  await waitUntil(() => window.__night.eyes.all.length > 1);
  cue("city");
  await click("[data-do='nation']");
  await run(2);
});
await scene(24, "우리 동네", async () => {
  await need(23, eyesOff);
  cue("fly");
  await click("[data-do='hood']");
  await waitUntil(() => !!window.__act.state.one);
  await run(1.25);
  cue("swoop");
  await p.evaluate(() => { const o = window.__act.state.one, e = document.getElementById("pickn"); e.value = String(o.dongs.findIndex((d) => d.name === "역삼2동")); e.dispatchEvent(new Event("change", { bubbles: true })); });
  await run(1.5);
});
// 내 가게의 보기: AI의 답에 이름이 나온 가게 가운데 고른다(불리지 않은 가게를 이름으로 내보이지 않는다)
const example = J("../e/ai/seoul-gangnam.json").trades["places-dining"].s.filter((x) => x.length === 3 && x[1] <= 3 && names[x[0]].length > 3 && names[x[0]].length <= 10 && names.filter((n) => n.includes(names[x[0]])).length === 1).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
log.example = names[example[0]];
await scene(25, "내 가게", async () => {
  await need(24, gangnam);
  await click("[data-do='myshop']");
  await waitUntil(() => !!document.getElementById("findme"));
  await run(.5);
  const text = names[example[0]], t0 = now();
  for (let i = 0; i < text.length; i++) log.cues.push({ t: +(t0 + .7 * BAR * i / text.length).toFixed(3), type: "key" });
  await run(.75, [({ t, text }) => { const e = document.getElementById("findme"), v = text.slice(0, Math.ceil(t * text.length)); if (e && e.value !== v) { e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); } }, { text }]);
  await p.waitForSelector("[data-seen='0']", { timeout: 15000 });
  cue("pin");
  await click("[data-seen='0']");
  await waitUntil(() => !!window.__act.state.shop?.r);
  await run(2.25);
});
await scene(26, "볼 곳", async () => {
  await need(25, async () => { await gangnam(); await p.goto(`${u}/?in=seoul-gangnam&shop=${example[0]}`); await dress(false); await p.evaluate(() => document.documentElement.classList.add("act1")); await waitUntil(() => !!window.__act?.state.shop?.r); await idle(60); });
  cue("sheet");
  await click("[data-do='light']");
  await p.waitForSelector("#send h3", { timeout: 15000 });
  await run(.5);
  await run(.75, [({ t }) => { const e = document.getElementById("send"), k = t * t * (3 - 2 * t); e.scrollTop = k * (e.scrollHeight - e.clientHeight); }, {}]);
  await run(.5);
});

// 둘째 막의 물음: 밤의 한국
await scene(1, "제목", async () => {
  await open("/?ask=0");
  await waitUntil(() => document.getElementById("stage").classList.contains("live") && !!window.__night?.city?.t);
  await idle(24);
  cue("title");
  await say("그러면 내 가게 손님은<br>어디로 갈까요?", `사람들이 AI의 추천을 따라갈 때를 셈합니다.<br>여기부터의 수는 셈한 것입니다`);
  await run(1.5);
});

// 2~4. 한 번에 이어지는 식당 장면: 내려가고, 밀고, 거리까지 들어간다
await scene(2, "강남으로", async () => {
  await p.evaluate(() => { window.__S.touched = true; });
  await setDial(0);
  await click("[data-step='2']");
  cue("fly");
  await say("불빛 하나가 가게 하나.<br><u>AI에게 묻는 사람</u>을 늘려 봅니다", `전국 가게 ${man}만 곳 가운데 강남구.<br>하늘빛은 AI를 따라가는 발길, 황금빛은 평소의 발길`);
  await run(2, null, 9.6 / (2 * BAR));
});
await scene(3, "만석", async () => {
  if (want && !want.has(2)) await open("/seoul-gangnam/places-dining?ask=0.01");
  await waitUntil(cityReady);
  await setDial(0);
  await idle(4);
  log.fullAt = await p.evaluate(() => { const c = window.__night.city; for (const o of [c, c.t, c.seats, window.__night]) if (o?.fullAt) return [...o.fullAt]; return null; });
  cue("dial");
  await say(`100명 중 ${med}명만 물어도<br><em>AI가 부른 식당은 자리가 없습니다</em>`, `모두가 같은 질문을 할 때, ${F.measured}개 도시·구의 가운데 값<br>(가정에 따라 ${span})`);
  await run(2, dialTo(0, at(.06)));
  await run(1, dialTo(at(.06), at(.5)));
});
await scene(4, "거리", async () => {
  if (want && !want.has(3)) { await open("/seoul-gangnam/places-dining?ask=50"); await waitUntil(cityReady); }
  await p.evaluate(() => {
    const n = window.__night, q = n.city.t.rush.map((r) => r.at), mid = (k, f) => q.map((a) => a[k]).sort((a, b) => a - b)[Math.floor(q.length * f)];
    window.__from = { ...n.cam };
    window.__to = { x: n.city.x + mid(0, .32), y: n.city.y + mid(1, .46), dist: 2.1, pitch: 1.0, bearing: .32, shift: [.12, .1] };
    n.prefetch(window.__to.x, window.__to.y, 1.2);
  });
  await waitUntil(() => !window.__night.loading);
  cue("swoop");
  await say("자리가 없으니<br>손님은 <em>옆 가게로 돌아옵니다</em>", `불리지 않은 식당이 잃는 손님 ${pc(eat.loss.at(-1))}% (${pc(eat.lossLo.at(-1))}~${pc(eat.lossHi.at(-1))}%)<br>강남구에서 모두가 같은 질문을 할 때`);
  await run(1.25, [async ({ t }) => {
    window.__fl ||= (await import("/lib/camera.js")).flight(window.__from, window.__to);
    Object.assign(window.__night.cam, window.__fl.at(t * t * (3 - 2 * t))); window.__night.dirty = true;
  }, {}]);
  await run(1, [({ t }) => { const c = window.__night.cam; c.bearing = window.__to.bearing + .16 * t * t * (3 - 2 * t); window.__night.dirty = true; }, {}]);
});

// 5. 반대 장면: 안과
await scene(5, "안과", async () => {
  await open("/seoul-gangnam/services-health-ophthalmology?ask=0.01");
  await waitUntil(cityReady);
  await setDial(0);
  await idle(8);
  cue("turn");
  await say("그런데 안과는 다릅니다", "불린 곳에 자리가 남습니다");
  await run(1, dialTo(0, at(.06)));
  await run(.75, dialTo(at(.06), at(.4)));
  await say(`손님이 돌아오지 않습니다<br><u>불리지 않은 안과, 손님 ${pc(eye.loss.at(-1))}% 감소</u>`, `강남구에서 모두가 같은 질문을 하면<br>(가정에 따라 ${pc(eye.lossLo.at(-1))}~${pc(eye.lossHi.at(-1))}%)`);
  cue("drain");
  await run(1.25, dialTo(at(.4), 1));
  await run(.5);
});

// 6. 업종마다
await scene(6, "업종마다", async () => {
  if (want && !want.has(5)) { await open("/seoul-gangnam/services-health-ophthalmology?ask=100"); await waitUntil(cityReady); }
  await say("", "");
  await idle(10);
  await click("[data-step='3']");
  await waitUntil(() => !!window.__night?.lanes);
  cue("lanes");
  log.lanes = await p.evaluate(() => { const n = document.querySelector("#tags"); return n ? n.innerHTML.slice(0, 900) : ""; });
  await say("내 업종은<br>어느 쪽일까요?", `모두가 같은 질문을 할 때,<br>줄이 길수록 불리지 않은<br>가게가 손님을 많이 잃습니다.<br>좁혀 물으면 더 잃습니다<br>(강남구 중식당 약 ${pc(chinese.loss.at(-1))}%, ${pc(chinese.lossLo.at(-1))}~${pc(chinese.lossHi.at(-1))}%)`);
  await run(2.25);
});

// 10. 휴대폰 세 대, 세 도시
await scene(10, "휴대폰", async () => {
  const phones = [];
  for (const [id, name] of [["jeonju", "전주시"], ["gangneung", "강릉시"]]) {
    const q = await newPage({ viewport: { width: 390, height: 790 }, deviceScaleFactor: 1.3, isMobile: true, hasTouch: true });
    await q.goto(`${u}/${id}?ask=0.01`);
    await q.addStyleTag({ content: "#more,#key{display:none!important}#line{min-height:3.9em;font-size:1.75rem!important}#top nav{display:none!important}" });
    await waitUntil(cityReady, 1200, q);
    await q.evaluate(() => { const d = document.getElementById("dial"); d.value = 0; d.dispatchEvent(new Event("input")); });
    await idle(16, q);
    phones.push({ q, name });
  }
  await open("/?ask=0");
  await waitUntil(() => document.getElementById("stage").classList.contains("live"));
  await p.evaluate((n) => {
    const e = document.body.appendChild(Object.assign(document.createElement("div"), { id: "ph" }));
    e.innerHTML = `<style>#ph{position:fixed;inset:0;z-index:25;background:#04060c}#ph figure{position:absolute;margin:0;top:30px;width:322px}#ph img{width:322px;display:block;border-radius:26px;outline:3px solid #48536a}#ph p{position:absolute;left:56px;bottom:28px;font:400 16px Plex,sans-serif;color:#a5aebd;margin:0}</style>${n.map((_, i) => `<figure style="left:${520 + i * 362}px"><img></figure>`).join("")}<p data-credit>출처: GenRank.com</p>`;
  }, phones.map((x) => x.name));
  cue("phones");
  await say("휴대폰에서 바로,<br>우리 동네로", `전국 ${F.measured}개 도시·구.<br>그림과 6초 영상으로 저장해<br>보낼 수 있습니다.<br>화면의 수는 모두가 같은<br>질문을 할 때 셈한 것입니다`);
  const n = Math.round(2 * BAR * fps);
  for (let i = 0; i < n; i++) {
    const pics = await Promise.all(phones.map(async ({ q }, k) => {
      await q.evaluate(([t, ms]) => { const e = t * t * (3 - 2 * t), d = document.getElementById("dial"); d.value = Math.round(e * 1000); d.dispatchEvent(new Event("input")); window.__tick(ms); }, [Math.min(1, Math.max(0, (i / n - k * .08) / .7)), 1000 / fps]);
      return "data:image/jpeg;base64," + (await q.screenshot({ type: "jpeg", quality: 90 })).toString("base64");
    }));
    await p.evaluate(async (pics) => { const im = [...document.querySelectorAll("#ph img")]; im.forEach((e, k) => { e.src = pics[k]; }); await Promise.all(im.map((e) => e.decode())); }, pics);
    await tick(1000 / fps);
    await shot();
  }
  for (const { q } of phones) await q.context().close();
});

// 11. 끝
await scene(11, "끝", async () => {
  await open("/?ask=0");
  await waitUntil(() => document.getElementById("stage").classList.contains("live") && !!window.__night?.city?.t);
  await idle(24);
  await p.addStyleTag({ content: "#dialbox,#src{visibility:hidden!important}#capbox{pointer-events:auto}#capbox b{font-size:62px}#capbox i{font-size:19px}#capbox i strong{display:block;font:500 34px/1.5 Plex,sans-serif;color:#ffc65c;margin:6px 0 150px}" });
  await p.evaluate(() => { document.getElementById("capbox").dataset.credit = ""; });
  cue("end");
  await say("모두가<br>AI에게 물어본다면", `<strong>night.testbench.tools</strong>출처: GenRank.com (구마다 질문 하나, ${weekText(E.week)}), 소상공인시장진흥공단 상가(상권)정보,<br>건강보험심사평가원, 행정안전부, 서울 열린데이터광장, 행정동 경계 admdongkor(SGIS), © OpenStreetMap 기여자`);
  await run(2.25);
});

ff.stdin.end();
await new Promise((r) => ff.on("close", r));
await b.close();
s.close();
log.length = now();
fs.writeFileSync(`${out}.json`, JSON.stringify(log));
console.log(out, frames, `${log.length.toFixed(1)}s`, `출처가 안 보인 장면 ${bare.length}/${looked}`, bare.slice(0, 20).join(" "));
if (!want) { const r = spawnSync("node", [new URL("./sound.mjs", import.meta.url).pathname, out], { stdio: "inherit" }); if (r.status) process.exitCode = 1; }
if (bare.length) process.exitCode = 1;
