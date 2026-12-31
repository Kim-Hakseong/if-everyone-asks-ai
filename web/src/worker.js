// Cloudflare Worker: 주소를 나누고 글을 그립니다. 그림 자료는 정적 파일, GenRank에서 온 이름과 출처는 KV에 있습니다.
import { base, results, answers, oneShop } from "./data.js";
import * as pages from "./pages.js";
import { josa } from "../public/lib/words.js";
import { refresh } from "./refresh.js";
import { toMarks } from "../public/lib/decode.js";

export const HEADERS = {
  "content-security-policy": "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; connect-src 'self'; worker-src 'self' blob:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin",
};
const send = (body, type, status = 200, cache = "public, max-age=600") => new Response(body, { status, headers: { "content-type": `${type}; charset=utf-8`, "cache-control": status === 200 ? cache : "no-store", ...HEADERS } });
const html = (s, code) => send(s, "text/html", code);

export async function handle(request, deps) {
  const url = new URL(request.url), ctx = { origin: url.origin, path: url.pathname, weekly: deps.weekly || false };
  if (request.method !== "GET" && request.method !== "HEAD") return new Response("GET만 받습니다.", { status: 405, headers: { allow: "GET, HEAD" } });
  let parts; try { parts = url.pathname.split("/").filter(Boolean).map(decodeURIComponent); } catch { parts = ["?"]; }
  try {
    const [a, c] = parts;
    if (a === "robots.txt") return send(`User-agent: *\nAllow: /\nSitemap: ${url.origin}/sitemap.xml\n`, "text/plain");
    const [b, st] = await Promise.all([base(deps), deps.get?.("refresh").catch(() => null)]); if (st?.ok === false) ctx.notice = "GenRank의 새 답을 읽는 데 문제가 있어 저장해 둔 주의 답을 보여 드리고 있습니다. 측정 주를 확인해 주세요.";
    if (!parts.length) { const [R, N] = await Promise.all([results(deps, "seoul-gangnam"), deps.secret("named", "seoul-gangnam").catch(() => null)]); return html(pages.home(ctx, b, R, N)); }
    if (parts.length === 1 && a === "method") return html(pages.method(ctx, b));
    if (parts.length === 1 && a === "sitemap.xml") return send(sitemap(b, url.origin), "application/xml");
    // 지도 파일은 이 작품의 화면이 그리는 데만 쓴다. 파일 주소로 내주지 않고, 주소창이나 다른 사이트에서 부르면 주지 않는다
    const page = request.headers.get("sec-fetch-dest") === "document" || request.headers.get("sec-fetch-site") === "cross-site";
    if ((a === "d" && c === "marks") || (a === "e" && c === "ai") || (a === "m" && page)) return html(pages.error(ctx, 404, "없는 주소입니다", "주소를 다시 확인해 주세요."), 404);
    // 첫 막이 그리는 것(public/e/ai): 읽지 않고 그대로 넘겨 CPU를 쓰지 않는다
    if (parts.length === 3 && a === "m" && c === "e") { const f = /^[a-z0-9-]+\.json$/.test(parts[2]) ? await deps.bytes(`/e/ai/${parts[2]}`).catch(() => null) : null; return f ? send(f, "application/json") : send("{}", "application/json", 404); }
    if (parts.length === 2 && a === "m") return await marks(b, deps, c.replace(/\.json$/, ""));
    if (parts.length === 2 && a === "trade") { const t = b.byKey.get(c); return t ? html(pages.tradeAll(ctx, b, t, st)) : html(pages.error(ctx, 404, "없는 업종입니다", "주소를 다시 확인해 주세요."), 404); }
    if (parts.length === 4 && a === "shop") { const D = b.byDistrict.get(c), t = b.byKey.get(parts[2]); if (!D || !t || !/^\d+$/.test(parts[3])) return send("{}", "application/json", 404); return send(JSON.stringify(oneShop(await answers(deps, D.id, t), +parts[3], (url.searchParams.get("name") || "").slice(0, 60), b.models, url.searchParams.get("of"))), "application/json", 200, "no-store"); }
    const d = b.byDistrict.get(a);
    if (d?.measured && parts.length === 1) { const [R, N] = await Promise.all([results(deps, d.id), deps.secret("named", d.id).catch((e) => { console.error("answers", e.message); return { failed: true }; })]); return html(pages.district(ctx, b, d, R, N)); }
    const t = d?.measured && parts.length === 2 ? b.byKey.get(c) : null;
    if (t && (d.trades || []).includes(t.id)) { const [n, R] = await Promise.all([answers(deps, d.id, t).catch((e) => { console.error("answers", e.message); return { failed: true, ent: [] }; }), results(deps, d.id)]); return html(pages.trade(ctx, b, d, t, n, R?.trades?.[t.key], R)); }
    if (d && !d.measured) return html(pages.error(ctx, 404, `${josa(d.name, "은", "는")} GenRank가 재지 않는 곳입니다`, "AI의 답이 없어 셈하지 않았습니다. 지도에서 불빛은 볼 수 있습니다."), 404);
    return html(pages.error(ctx, 404, "없는 주소입니다", "주소를 다시 확인해 주세요."), 404);
  } catch (e) { console.error("unexpected", e?.stack || e); return html(pages.error(ctx, 500, "화면을 만들지 못했습니다", "잠시 뒤 다시 열어 주세요."), 500); }
}
/** 지도가 읽는 것: 가게 번호와 그 가게를 부른 AI의 수. 새 주를 읽은 업종은 새 주의 것으로 바꾼다 */
async function marks(b, deps, id) {
  if (!b.byDistrict.get(id)?.measured) return send('{"trades":{}}', "application/json", 404); const [S, N] = await Promise.all([deps.asset(`/d/marks/${id}.json`).catch(() => null), deps.secret("named", id)]); if (!S) return send('{"trades":{}}', "application/json", 404);
  for (const [k, t] of Object.entries(N?.trades || {})) { const key = b.byId.get(+k)?.key; if (key && t.week > b.week && S.trades[key]) S.trades[key] = { ...toMarks(t), week: t.week }; } return send(JSON.stringify(S), "application/json");
}
const sitemap = (b, o) => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${["/", "/method", ...b.trades.filter((t) => b.measured.some((d) => (d.named_trades || []).includes(t.id))).map((t) => `/trade/${t.key}`), ...b.measured.flatMap((d) => [`/${d.id}`, ...(d.named_trades || []).map((i) => b.byId.get(i)).filter((t) => t?.genrank).map((t) => `/${d.id}/${t.key}`)])].map((p) => `<url><loc>${o}${p}</loc><lastmod>${b.week}</lastmod></url>`).join("\n")}\n</urlset>\n`;

const setup = (env) => {
  const get = (k) => env.STORE.get(k, { type: "json", cacheTtl: 600 });
  return { asset: async (p) => { const r = await env.ASSETS.fetch(new URL(p, "https://assets.local")); if (!r.ok) throw new Error(`${p} ${r.status}`); return r.json(); }, bytes: async (p) => { const r = await env.ASSETS.fetch(new URL(p, "https://assets.local")); if (!r.ok) throw new Error(`${p} ${r.status}`); return r.arrayBuffer(); }, secret: (kind, id) => get(`${kind}:${id}`), get: (k) => env.STORE.get(k, "json"), put: (k, v) => env.STORE.put(k, JSON.stringify(v)), fetch: (...a) => fetch(...a), now: () => Date.now(), key: env.GENRANK_API_KEY, weekly: env.GENRANK_API_KEY ? true : env.REFRESH === "pc" ? "pc" : false };
};
export default {
  fetch: (request, env) => handle(request, setup(env)),
  // 한 시간마다 깨어나 새 측정 주가 끝났는지 봅니다. 새 주가 없으면 하루에 네 번만 묻습니다.
  scheduled: async (event, env) => { if (!env.GENRANK_API_KEY) return; const d = setup(env), st = (await d.get("refresh")) || {}, h = new Date(event.scheduledTime).getUTCHours(); if (!st.todo?.length && h % 6) return; console.log(JSON.stringify(await refresh(d, await base(d)))); },
};
