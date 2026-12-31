// results/ 를 모아 한 파일로: 구마다 업종마다 [가게 수, 부른 이름 수, 자리가 차는 때, 아래 끝, 위 끝]. 화면 어디서나 이 수를 쓴다.
// 부른 이름 수는 full.json(서로 다른 이름을 센 값)의 것: 같은 가게를 다르게 부른 이름도 이름 하나다.
// 그리고 구마다 이름 찾기 표(find/{구}.bin): 새 주에 처음 나온 이름을 등록 이름과 맞출 때 쓴다. 이름은 들어 있지 않고 32비트 값만 있다.
// 여러 구를 세어야 하는 문장의 수(facts.json)와 내려받기 표(public/data/*.csv)도 여기서 만든다. 서버가 요청마다 만들지 않는다.
import fs from "node:fs"; import { decodePoints, decodeDistrict } from "../public/lib/decode.js"; import { createEngine } from "../public/lib/sim.js"; import { hash } from "../src/refresh.js";
const P = new URL("../public/", import.meta.url).pathname, D = P + "d/", J = (p) => JSON.parse(fs.readFileSync(D + p)), T = J("trade.json").filter((t) => t.genrank && /^(yes|care)/.test(t.join?.use || "")), out = {}; fs.mkdirSync(D + "find", { recursive: true }); let bytes = 0;
const M = J("districts.json"), F = J("full.json"), byKey = new Map(J("trade.json").map((t) => [t.key, t])), oriental = [0, 0];
const full = [["시도", "구", "업종", "가게 수", "자리가 차는 때(AI에게 묻는 비율)", "아래 끝", "위 끝", "주", "조건", "종류", "AI의 답"]], loss = [["시도", "구", "업종", "AI에게 묻는 비율", "불리지 않은 가게가 잃는 손님의 비율", "아래 끝", "위 끝", "한 주에 돌아서는 발길", "주", "조건", "종류", "AI의 답"]], SAME = "모두가 같은 질문을 한다면", FROM = "출처: GenRank.com";
const SECRET = process.env.SERVER_DATA || new URL("../../server-data/", import.meta.url).pathname, answers = (id) => { try { return JSON.parse(fs.readFileSync(`${SECRET}/named/${id}.json`)).trades; } catch { return null; } };
const raw = async (p, k) => { const b = fs.readFileSync(D + p); return k === "json" ? JSON.parse(b) : b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
for (const d of M.districts) {
  if (!d.measured || !fs.existsSync(`${D}results/${d.id}.json`)) continue; const file = J(`results/${d.id}.json`), R = file.trades; if (file.week !== M.week) throw new Error(`results/${d.id}.json is of ${file.week}: run dev/results.mjs`);
  // 이름 수는 업종 페이지가 세는 것과 같게: 답에 나온 가게 이름(가게가 아닌 것은 뺌). 답이 없으면 full.json의 수
  const named = answers(d.id), count = (k) => named?.[byKey.get(k).id]?.ent.filter((e) => e.why !== "not_a_shop").length ?? F.districts[d.id]?.[k]?.[1] ?? r_(k).named + r_(k).unmatched, r_ = (k) => R[k];
  out[d.id] = Object.fromEntries(Object.entries(R).map(([k, r]) => [k, [r.shops, count(k), r.full, r.lo, r.hi]]));
  // 한의원: 100명 중 25명이 물어도 AI가 부른 곳에 자리가 남고(돌아선 몫 10% 아래), 나머지가 손님을 20% 넘게 잃는 구
  if (R["services-health-oriental"]) { const e = createEngine(); e.load(d.id, await decodeDistrict(d.id, { trades: J("trade.json"), ...M }, raw)); const t = e.run({ district: d.id, trade: "services-health-oriental", share: .25 }).totals; oriental[1]++; if (t.lossUnnamed >= .2 && t.turnedAI < .1) oriental[0]++; }
  for (const [k, r] of Object.entries(R)) { const name = byKey.get(k).name, x = out[d.id][k]; full.push([d.sido, d.name, name, x[0], x[2] ?? "차지 않음", x[3], x[4] ?? "차지 않음", M.week, SAME, "셈한 것", FROM]); r.at.forEach((s, i) => loss.push([d.sido, d.name, name, s, r.loss[i], r.lossLo[i], r.lossHi[i], r.turned[i], M.week, SAME, "셈한 것", FROM])); }
  const names = J(`names/${d.id}.json`), b = fs.readFileSync(`${D}points/${d.id}.bin`), p = decodePoints(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), H = names.map(hash), parts = [];
  for (const t of T) { if (!(d.trades || []).includes(t.id)) continue; const m = new Map(), pool = new Set(t.pool || [t.id]); for (let i = 0; i < names.length; i++) if (pool.has(p.trade[i])) m.set(H[i], m.has(H[i]) ? -1 : i); const L = [...m].filter(([, i]) => i >= 0).sort((a, c) => a[0] - c[0]); parts.push(Uint32Array.of(t.id, L.length), Uint32Array.from(L.flat())); }
  const buf = Buffer.concat(parts.map((x) => Buffer.from(x.buffer))); bytes += buf.length; fs.writeFileSync(`${D}find/${d.id}.bin`, buf);
}
fs.writeFileSync(D + "summary.json", JSON.stringify(out));
// 셈하는 법에 적는, 주마다 달라지는 두 수: 강남구 식당이 모두 앉으려면 목록이 몇 배여야 하는지, 자리가 열 배일 때 식당이 차는 때(가운데 구)
const g = createEngine(), has = fs.existsSync(`${D}marks/seoul-gangnam.json`); if (has) g.load("g", await decodeDistrict("seoul-gangnam", { trades: J("trade.json"), ...M }, raw));
const listGangnam = has ? Math.round(g.full({ district: "g", trade: "places-dining" }).listToHold[1]) : null;
const ten = Object.values(F.districts).map((d) => d["places-dining"]).filter(Boolean).map(([shops, n]) => g.fullFromCounts({ trade: "places-dining", names: n, shops, params: { cap: 10 } }).dial ?? 9).sort((a, b) => a - b), mid = ten[ten.length >> 1];
fs.writeFileSync(D + "facts.json", JSON.stringify({ week: M.week, oriental, listGangnam, room10: mid === 9 ? null : +mid.toFixed(3) }));
fs.mkdirSync(P + "data", { recursive: true }); for (const [n, rows] of [["full", full], ["loss", loss]]) fs.writeFileSync(`${P}data/${n}.csv`, "﻿" + rows.map((r) => r.map((v) => (v == null ? "" : /[",\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : v)).join(",")).join("\n") + "\n");
console.log(Object.keys(out).length, "구", (bytes / 1e6).toFixed(1), "MB 찾기 표, 한의원", oriental.join("/"));
