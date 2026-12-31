// 첫 그림(스크립트가 돌기 전, WebGL이 없을 때)과 공유 그림(구별·업종별)을 진짜 화면에서 찍는다. node dev/stills.mjs [home|trades|extra|구 ...]
import fs from "node:fs"; import { execFileSync } from "node:child_process"; import { start } from "./server.mjs"; import { launch } from "./browser.mjs";
import { weekText, pct, short, josa } from "../public/lib/words.js";
import { madeFrom } from "./made.mjs";
const P = new URL("../public/", import.meta.url).pathname, T = new URL("../.tmp/", import.meta.url).pathname, s = await start(0), u = `http://127.0.0.1:${s.address().port}`, b = await launch();
const DD = JSON.parse(fs.readFileSync(P + "d/districts.json")), TR = JSON.parse(fs.readFileSync(P + "d/trade.json")), byKey = new Map(TR.map((t) => [t.key, t]));
const D = DD.districts.filter((d) => d.measured).map((d) => d.id), want = process.argv.slice(2), list = (want.length ? want : ["home", ...D]).filter((d) => d === "home" || fs.existsSync(`${P}g/w/${d}.bin`));
fs.mkdirSync(P + "still", { recursive: true }); fs.mkdirSync(P + "og/t", { recursive: true });
const wk = weekText(DD.week);
const BARE = "#words,#foot,#top,#key,#tags,#dongs{visibility:hidden!important}", POSTER = `#foot,#key,#top nav,#what,#still,#dongs,.acts{display:none!important}#words{top:auto!important;bottom:40px;left:52px!important;right:auto;width:620px!important}#more{font-size:21px!important}#line{font-size:42px!important;line-height:1.34!important}#where{font-size:22px!important}#where select{border:0;max-width:none}#top{padding:36px 52px!important;font-size:22px!important}#words::after{content:'출처: GenRank.com, 상가(상권)정보, 심평원 · ${wk}';display:block;margin-top:16px;font-size:17px;color:#aab6c8}`;
const page = async (w, h, dpr) => { const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, bypassCSP: true, locale: "ko-KR", reducedMotion: "reduce" }); return c.newPage(); };
const settle = async (p, id) => { await p.waitForFunction(() => window.__night?.meta); if (id !== "home") await p.waitForFunction(() => window.__night?.city?.t && window.__night.city.fade > .97 && !window.__night.loading, null, { timeout: 90000 }); else await p.waitForTimeout(700); await p.evaluate(() => { window.__night.look.grain = 0; window.__night.dirty = true; }); await p.waitForTimeout(450); };
const C = await page(1200, 630, 1);
if (list.length) {
  const A = await page(1600, 900, 1), B = await page(390, 844, 2);
  for (const id of list) {
    const url = id === "home" ? "/?ask=0" : `/${id}?ask=0.001`;
    for (const [p, end] of [[A, ""], [B, "-m"]]) { await p.goto(u + url); await settle(p, id); await p.addStyleTag({ content: BARE }); await p.waitForTimeout(80); const f = `${T}still.png`; await p.screenshot({ path: f }); execFileSync("ffmpeg", ["-v", "error", "-y", "-i", f, "-c:v", "libwebp", "-quality", "66", `${P}still/${id}${end}.webp`]); }
    await C.goto(u + (id === "home" ? "/?ask=0" : `/${id}?ask=30`)); await settle(C, id); await C.addStyleTag({ content: POSTER });
    await C.evaluate((id) => { const d = JSON.parse(document.getElementById("data").textContent), n = d.districts.find((x) => x[0] === id)?.[1], q = window.__night.city?.seats, f = q?.dial, pc = (x) => (x < .1 ? +(x * 100).toFixed(1) : Math.round(x * 100)), E = (i) => document.getElementById(i);
      if (id === "home") { const D = E("dial"); D.value = 390; D.dispatchEvent(new Event("input")); E("where").textContent = `가게 ${d.shops.toLocaleString("ko-KR")}곳 · 도시·구 ${d.measured}곳`; E("line").innerHTML = '모두가 AI에게 물어보면, <br><span class="nb">내 가게</span> 손님은 어디로 갈까요?'; const r = d.initResults?.trades, a = r?.["places-dining"], e = r?.["services-health-ophthalmology"], ch = r?.["places-dining-chinese"] || d.narrow; E("more").textContent = a && e ? `모두가 같은 질문을 한다면, 강남구에서 불리지 않은 식당은 손님 ${pc(a.loss.at(-1))}%(${pc(a.lossLo.at(-1))}~${pc(a.lossHi.at(-1))}%), 안과는 ${pc(e.loss.at(-1))}%(${pc(e.lossLo.at(-1))}~${pc(e.lossHi.at(-1))}%)를 잃습니다.${ch ? ` 좁혀 물으면 더 잃습니다(강남구 중식당 약 ${pc(ch.loss.at(-1))}%, ${pc(ch.lossLo.at(-1))}~${pc(ch.lossHi.at(-1))}%).` : ""}` : ""; return; }
      E("where").textContent = `${n} · 식당`; const x = { median: f, lo: q?.bands?.dial.lo, hi: q?.bands?.dial.hi }, ch = id === "seoul-gangnam" ? d.narrow : null;
      E("line").textContent = x.median ? `모두가 같은 질문을 한다면, 100명 중 ${Math.max(1, Math.round(x.median * 100))}명만 AI에게 물어도 AI가 부른 식당은 만석입니다.` : "모두가 AI에게 물어본다면"; E("more").textContent = x.median ? `가정을 바꾸면 ${x.hi ? `${pc(x.lo)}~${pc(x.hi)}%` : `${pc(x.lo)}%에서 끝까지 차지 않는 경우까지`}.${ch ? ` 좁혀 물으면 더 잃습니다(${ch.dName} ${ch.name} 약 ${pc(ch.loss.at(-1))}%, ${pc(ch.lossLo.at(-1))}~${pc(ch.lossHi.at(-1))}%).` : " 넓은 질문 기준입니다."} 셈한 것입니다.` : ""; }, id);
    await C.waitForTimeout(450); await C.screenshot({ path: `${P}og/${id}.jpg`, type: "jpeg", quality: 84 }); console.log(id);
  }
}
// 업종별 공유 그림(public/og/t/{key}.jpg + list.json)
if (!want.length || want.includes("trades") || want.includes("dining")) {
  const G = JSON.parse(fs.readFileSync(`${P}d/results/seoul-gangnam.json`)).trades, keys = want.includes("dining") && !want.includes("trades") ? ["places-dining"] : Object.keys(G).filter((k) => byKey.has(k));
  const done = [];
  for (const k of keys) {
    const r = G[k], t = byKey.get(k), ask = r.full && r.full < .3 ? 40 : 100;
    await C.goto(u + `/seoul-gangnam/${k}?ask=${ask}`); await settle(C, k); await C.addStyleTag({ content: POSTER });
    const name = short(t), lo = r.lossLo.at(-1), hi = r.lossHi.at(-1), v = r.loss.at(-1), ch = k === "places-dining" ? G["places-dining-chinese"] : null;
    const head = r.full && r.full < .3 ? `모두가 같은 질문을 한다면, ${pct(r.full)}%만 물어도 AI가 부른 ${josa(name, "은", "는")} 만석입니다.` : `모두가 같은 질문을 한다면, 불리지 않은 ${josa(name, "은", "는")} 손님 ${pct(v)}%를 잃습니다.`;
    const sub = r.full && r.full < .3 ? `가정을 바꾸면 ${r.hi ? `${pct(r.lo)}~${pct(r.hi)}%` : `${pct(r.lo)}%에서 끝까지 차지 않는 경우까지`}. 불리지 않은 곳 손님 ${pct(v)}% (${pct(lo)}~${pct(hi)}%).${ch ? ` 좁혀 물으면 더 잃습니다(중식당 약 ${pct(ch.loss.at(-1))}%, ${pct(ch.lossLo.at(-1))}~${pct(ch.lossHi.at(-1))}%).` : ""}` : `가정을 바꾸면 ${pct(lo)}~${pct(hi)}%. 강남구 ${r.shops.toLocaleString("ko-KR")}곳 기준, 셈한 것입니다.`;
    await C.evaluate(([w, h, m]) => { document.getElementById("where").textContent = w; document.getElementById("line").textContent = h; document.getElementById("more").textContent = m; }, [`강남구 · ${t.name}`, head, sub]);
    await C.waitForTimeout(300); await C.screenshot({ path: `${P}og/t/${k}.jpg`, type: "jpeg", quality: 82 }); done.push(k); console.log("trade", k);
  }
  if (!want.length || want.includes("trades")) {
    fs.writeFileSync(`${P}og/t/list.json`, JSON.stringify(done.sort()));
    for (const f of fs.readdirSync(`${P}og/t`)) if (f.endsWith(".jpg") && !done.includes(f.slice(0, -4))) fs.rmSync(`${P}og/t/${f}`); // 더 셈하지 않는 업종의 옛 그림
  }
  console.log("trades total:", done.length);
}
// 업종 페이지와 셈하는 법의 공유 그림
if (list.includes("home") && list.includes("seoul-gangnam") || want.includes("extra")) for (const [n, act, head, small] of [["trade", () => document.querySelector('[data-step="3"]').click(), "업종마다 다릅니다.", "모두가 같은 질문을 할 때 불리지 않은 가게가 잃는 손님, 강남구. 셈한 것입니다."], ["method", () => { const n = window.__night, q = n.city.t.rush.map((r) => r.at); Object.assign(n.cam, { x: n.city.x + q.map((a) => a[0]).sort((a, b) => a - b)[12], y: n.city.y + q.map((a) => a[1]).sort((a, b) => a - b)[18], dist: 2.3, pitch: 1, bearing: .35, shift: [.3, .1] }); n.dirty = true; }, "무엇을 재고, 무엇을 셈하고, 무엇을 정했는지.", "틀린 만큼과 세 가지 반론."]]) {
  await C.goto(u + "/seoul-gangnam?ask=" + (n === "trade" ? 100 : 40)); await settle(C, "x"); await C.evaluate(act); await C.waitForTimeout(n === "trade" ? 6000 : 4000); await C.addStyleTag({ content: POSTER + (n === "trade" ? "#words{width:420px!important}" : "") }); await C.evaluate(([h, m]) => { for (const [i, t] of [["where", "강남구"], ["line", h], ["more", m]]) document.getElementById(i).textContent = t; }, [head, small]); await C.waitForTimeout(400); await C.screenshot({ path: `${P}og/${n}.jpg`, type: "jpeg", quality: 84 }); console.log(n);
}
// 그림에 찍힌 수가 지금 자료의 수와 같은지 시험이 볼 수 있게 적어 둔다
if (!want.length) fs.writeFileSync(`${P}og/made.json`, JSON.stringify(madeFrom(P)));
await b.close(); s.close();
