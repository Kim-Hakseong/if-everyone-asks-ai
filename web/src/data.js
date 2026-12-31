// 화면에 쓰는 자료를 읽는 곳. 공개 파일(public/d)은 정적 자산에서, GenRank에서 온 이름과 출처는 서버 저장소(KV)에서만 읽습니다.
import { short } from "../public/lib/words.js";
export const SITE = "https://www.genrank.com/ko-kr";
export const link = { category: (k) => `${SITE}/c/${encodeURIComponent(k)}`, brand: (s) => `${SITE}/e/${encodeURIComponent(s)}`, question: (s) => `${SITE}/q/${encodeURIComponent(s)}` };
/** 한 페이지에 보이는 이름과 출처의 수. 색인을 다시 만드는 일이 되지 않게 묶어 둔다 */
export const LIMIT = { names: 24, domains: 8 };

/** 이름의 60% 이상을 등록부에서 찾은 업종만 셈한다 */
export const usable = (t) => /^(yes|care)/.test(t.join?.use || "") && !/^(none|poor)/.test(t.coverage || "");

// 같은 서버 안에서는 10분 동안 다시 읽지 않는다
const memo = new Map(), once = (k, f) => { const m = memo.get(k); if (m && Date.now() - m.at < 6e5) return m.p; const p = f().catch((e) => { memo.delete(k); throw e; }); memo.set(k, { at: Date.now(), p }); return p; };
export async function base(deps) {
  return once("base", async () => {
    const [D, T, F, V, U, O, G, facts, eyes] = await Promise.all([deps.asset("/d/districts.json"), deps.asset("/d/trade.json"), deps.asset("/d/full.json").catch(() => null), deps.asset("/d/views.json").catch(() => ({})), deps.asset("/d/summary.json").catch(() => ({})), deps.asset("/og/t/list.json").catch(() => []), deps.asset("/d/results/seoul-gangnam.json").catch(() => null), deps.asset("/d/facts.json").catch(() => null), deps.asset("/e/ai/eyes.json").catch(() => null)]);
    // 전국 문장에 쓰는 범위: 구마다의 아래 끝, 위 끝의 가운데 값
    if (F) for (const [k, t] of Object.entries(F.trades)) { const v = Object.values(F.districts).map((d) => d[k]).filter(Boolean), mid = (i) => { const a = v.map((x) => x[i] ?? Infinity).sort((x, y) => x - y)[v.length >> 1]; return a === Infinity ? null : a; }; t.lo = mid(3); t.hi = mid(4); }
    const trades = T.filter((t) => t.genrank), byKey = new Map(trades.map((t) => [t.key, t])), byId = new Map(T.map((t) => [t.id, t]));
    // 이름이 같은 구(대전 서구, 광주 서구)는 시도를 붙여 부른다
    const same = new Map(); for (const d of D.districts) if (d.measured) same.set(d.name, (same.get(d.name) || 0) + 1); for (const d of D.districts) if (same.get(d.name) > 1) d.name = `${d.sido.slice(0, 2)} ${d.name}`;
    const order = ["서울", "부산", "대구", "인천", "광주", "대전", "울산", "세종", "경기", "강원", "충청북", "충청남", "전북", "전라", "전남", "경상북", "경상남", "제주"], rank = (d) => { const i = order.findIndex((o) => d.sido.startsWith(o)); return i < 0 ? 99 : i; };
    const measured = D.districts.filter((d) => d.measured).sort((a, c) => rank(a) - rank(c) || a.name.localeCompare(c.name, "ko")), byDistrict = new Map(D.districts.map((d) => [d.id, d]));
    const nc = G?.trades?.["places-dining-chinese"], gd = byDistrict.get("seoul-gangnam"), nt = byKey.get("places-dining-chinese");
    const narrow = nc && gd && nt ? { district: gd.id, dName: gd.name, key: nt.key, name: short(nt), at: nc.at, loss: nc.loss, lossLo: nc.lossLo, lossHi: nc.lossHi } : null;
    return { week: D.week, register: D.register, population: D.population, models: D.models, all: D.districts, measured, byDistrict, trades, byKey, byId, full: F, views: V, sum: U, og: new Set(O), narrow, facts, eyes: eyes?.week === D.week ? eyes : null, shops: D.districts.reduce((a, d) => a + (d.shops || 0), 0) };
  });
}
/** 우리가 셈한 결과(dev/results.mjs가 만든 파일). 없으면 null */
export const results = (deps, id) => once(`r:${id}`, () => deps.asset(`/d/results/${id}.json`).catch(() => null));
export async function answers(deps, id, trade) {
  const [n, s] = await Promise.all([deps.secret("named", id), deps.secret("sources", id)]), t = n?.trades?.[trade.id]; if (!t) return null;
  return { week: t.week || n.week, q: t.q, text: t.text, surfaces: Object.keys(t.models || {}).length, answered: Object.keys(t.models || {}).map(Number), ent: t.ent.filter((e) => e.why !== "not_a_shop"), before: t.before || null, sources: s?.trades?.[trade.id] || null };
}
const bare = (s) => String(s).toLowerCase().replace(/\([^)]*\)/g, "").replace(/[^0-9a-z가-힣]/g, ""), pairs = (s) => { const o = new Set(); for (let i = 0; i < s.length - 1; i++) o.add(s.slice(i, i + 2)); return o; };
/** 이름이 비슷한가: 한쪽이 다른 쪽을 품거나, 두 글자씩 끊어 절반 넘게 같으면 */
export function alike(a, b) { a = bare(a); b = bare(b); if (a.length < 2 || b.length < 2) return a === b; if (a.includes(b) || b.includes(a)) return true; const x = pairs(a), y = pairs(b); let n = 0; for (const p of x) if (y.has(p)) n++; return (2 * n) / (x.size + y.size) >= .5; }
/** 가게 하나에 대한 그 주의 답. 순위도 평가도 하지 않는다. of: 이 구를 물었을 때 불린 다른 구의 가게를 찾을 때, 그 가게가 있는 구 */
export function oneShop(a, i, name, models = [], of = null) { if (!a) return { read: false }; const hit = a.ent.filter((e) => (of ? e.i == null && e.at?.[0] === of && e.at[1] === i : e.i === i)), sur = (set) => models.filter((m) => set.has(m.i)).map((m) => m.name); return { read: true, week: a.week, q: a.q, a: a.surfaces, all: sur(new Set(a.answered || [])), cites: (a.sources?.domains || []).map((x) => x.d).filter((d) => !/(^|\.)genrank\.com$|map\.naver|place\.naver|map\.kakao/.test(d)).slice(0, 2), n: new Set(hit.flatMap((e) => e.m.map((m) => m[0]))).size, name: hit[0]?.name, slug: hit[0]?.slug, by: hit.length ? sur(new Set(hit.flatMap((e) => e.m.map((m) => m[0])))) : [], miss: hit.length ? sur(new Set((a.answered || []).filter((m) => !hit.some((e) => e.m.some((x) => x[0] === m))))) : [], similar: hit.length || !name ? [] : a.ent.filter((e) => e.i == null && alike(e.name, name)).slice(0, 3).map((e) => ({ name: e.name, slug: e.slug })) }; }
