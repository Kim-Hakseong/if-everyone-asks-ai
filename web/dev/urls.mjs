// 사이트맵의 주소를 모두 열어 세는 것: 주소마다의 제목, 설명, og:image, 서버가 보낸 글. 자료를 모두 만든 사본에서 돌립니다. node dev/urls.mjs
import fs from "node:fs"; import { handle } from "../src/worker.js"; import { deps } from "./server.mjs";
const O = "https://a.test", get = async (p) => { const r = await handle(new Request(O + p), deps); return [r.status, await r.text()]; }, paths = [...(await get("/sitemap.xml"))[1].matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].slice(O.length) || "/");
const titles = new Set(), descs = new Set(), images = new Set(), own = { district: 0, trade: 0 }, n = { district: 0, trade: 0, pair: 0 }; let bad = 0;
for (const p of paths) {
  const [code, h] = await get(p), t = h.match(/<title>([^<]+)/)?.[1], d = h.match(/name="description" content="([^"]+)/)?.[1], i = h.match(/og:image" content="([^"]+)/)?.[1]?.slice(O.length), s = p.split("/").filter(Boolean);
  if (code !== 200 || !t || !d || !i || !/<article>[\s\S]*<h[12]/.test(h) || !fs.existsSync(new URL(`../public${i}`, import.meta.url))) { bad++; console.log("FAIL", p, code, i); }
  titles.add(t); descs.add(d); images.add(i);
  const k = s[0] === "trade" ? "trade" : s.length === 2 ? "pair" : s.length === 1 && s[0] !== "method" ? "district" : null; if (!k) continue; n[k]++;
  if (k === "district" && i === `/og/${s[0]}.jpg`) own.district++; if (k === "trade" && i === `/og/t/${s[1]}.jpg`) own.trade++;
}
console.log(`주소 ${paths.length}: 첫 화면, 셈하는 법, 구 ${n.district}, 업종 ${n.trade}, 구×업종 ${n.pair}`);
console.log(`서로 다른 제목 ${titles.size}, 설명 ${descs.size}, og:image ${images.size}. 제 그림을 가진 구 페이지 ${own.district}, 업종 페이지 ${own.trade}. 흠 ${bad}`);
process.exit(bad || titles.size !== paths.length || descs.size !== paths.length ? 1 : 0);
