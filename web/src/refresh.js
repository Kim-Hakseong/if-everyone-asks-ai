// 새 측정 주가 끝나면 AI의 답을 다시 읽습니다. 저장해 둔 답은 다시 묻지 않습니다.
// 기본 한도(하루 100번, 한 달 1,000번) 안에서 돌도록 첫 화면의 식당·안과·한의원을 먼저 읽고, 남는 몫으로 나머지 업종을 돌아가며 읽습니다.
// 업종마다 자기 측정 주를 적으므로, 아직 옛 주인 업종은 옛 주로 보입니다.
export const BASE = "https://www.genrank.com/api/v2", FIRST = ["places-dining", "services-health-ophthalmology", "services-health-oriental"];
const DAY = 90, MONTH = 930, BATCH = 15;
const norm = (s) => String(s).toLowerCase().replace(/[^0-9a-z가-힣]/g, "");
/** 이름을 32비트 값으로(FNV-1a). 찾기 표에는 이 값과 가게 번호만 있다 */
export function hash(s) { let h = 2166136261; for (const c of norm(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
/** 찾기 표에서 이 구, 이 업종의 가게 하나로 정해지는 이름만 잇는다 */
export function finder(buf, trade) { const a = new Uint32Array(buf); for (let o = 0; o < a.length; o += 2 + a[o + 1] * 2) if (a[o] === trade) { const n = a[o + 1], at = o + 2; return (name) => { const h = hash(name); let l = 0, r = n - 1; while (l <= r) { const m = (l + r) >> 1, v = a[at + m * 2]; if (v === h) return a[at + m * 2 + 1]; if (v < h) l = m + 1; else r = m - 1; } return null; }; } return () => null; }

async function call(deps, path, params) {
  if (!deps.key) throw new Error("NO_KEY");
  const u = new URL(BASE + path); for (const [k, v] of Object.entries({ language: "ko", ...params })) u.searchParams.set(k, v);
  const r = await deps.fetch(u.toString(), { headers: { authorization: `Bearer ${deps.key.trim()}`, accept: "application/json" }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) { const b = await r.json().catch(() => ({})); throw new Error(b.code || `HTTP_${r.status}`); } return r.json();
}
/** API의 답 하나를 저장할 모양으로. 가게는 지난번에 맞춘 자리를 이어 쓰고, 새 이름은 이 구의 등록 이름과 똑같을 때만 잇는다 */
export function shape(res, { surfaces, prev, find = () => null }) {
  if (!res?.question?.slug || !Array.isArray(res.responses) || !/^\d{4}-\d\d-\d\d$/.test(res.week_start || "")) throw new Error("BAD_SHAPE");
  const at = new Map(surfaces.map((m) => [m.id, m.i])), known = new Map((prev?.ent || []).map((e) => [e.slug, e])), ent = new Map(), models = {}, dom = new Map(); let answers = 0;
  for (const a of res.responses) {
    const m = at.get(a.model_id); if (m === undefined || a.status !== "ok") continue; const seen = new Set();
    for (const e of a.entities || []) { if (!e?.slug || !e.name || seen.has(e.slug)) continue; seen.add(e.slug); const o = known.get(e.slug), i = o ? o.i : find(e.name); if (!ent.has(e.slug)) ent.set(e.slug, { i, name: String(e.name).slice(0, 80), slug: e.slug, m: [], why: i == null ? o?.why || "not_found" : null, ...(o?.at ? { at: o.at } : {}) }); ent.get(e.slug).m.push([m, Number(e.rank) || seen.size]); }
    models[m] = seen.size; const here = new Set(); for (const c of a.citations || []) if (c?.domain) { const d = dom.get(c.domain) || { d: c.domain, type: c.type, m: [], pages: [] }; if (!here.has(c.domain)) { here.add(c.domain); d.m.push(m); } if (typeof c.url === "string" && /^https?:\/\//.test(c.url) && d.pages.length < 3 && !d.pages.some((p) => p[0] === c.url)) d.pages.push([c.url, String(c.title || c.domain).slice(0, 120)]); dom.set(c.domain, d); } if (here.size) answers++;
  }
  return { named: { q: res.question.slug, text: String(res.question.text).slice(0, 200), week: res.week_start, models, ent: [...ent.values()].sort((a, b) => b.m.length - a.m.length) }, sources: { answers, domains: [...dom.values()].sort((a, b) => b.m.length - a.m.length) } };
}
/** 한 번 깨어날 때 할 일. b: data.js의 base() */
export async function refresh(deps, b) {
  const now = new Date(deps.now()), day = now.toISOString().slice(0, 10), month = day.slice(0, 7), st = (await deps.get("refresh")) || {}; if (st.day !== day) { st.day = day; st.today = 0; } if (st.month !== month) { st.month = month; st.used = 0; }
  const save = (x) => deps.put("refresh", { ...st, ...x, at: +now });
  try {
    if (st.today >= DAY || st.used >= MONTH) return { ok: true, read: 0, why: "budget" };
    st.today++; st.used++; const runs = (await call(deps, "/runs", { scope: "regional", weeks: 2 })).runs || [], week = runs.filter((r) => r.status === "completed").map((r) => r.week_start).sort().at(-1); if (!week) { await save(); return { ok: true, read: 0, why: "no-week" }; }
    if (week <= (st.week || b.week) && !st.todo?.length) { await save({ ok: true }); return { ok: true, read: 0, why: "current" }; }
    if (week > (st.week || b.week)) { // 새 주: 할 일을 다시 적는다
      const pairs = b.measured.flatMap((d) => (d.named_trades || []).map((i) => b.byId.get(i)?.key).filter(Boolean).map((k) => [d.id, k])), rest = pairs.filter(([, k]) => !FIRST.includes(k)), turn = (st.turn || 0) % Math.max(1, rest.length); st.week = week; st.todo = [...FIRST.flatMap((k) => pairs.filter((p) => p[1] === k)), ...rest.slice(turn), ...rest.slice(0, turn)].map((p) => p.join("|")); st.first = st.todo.filter((p) => FIRST.includes(p.split("|")[1])).length; }
    const n = Math.min(BATCH, DAY - st.today, MONTH - st.used, st.todo.length); if (n <= 0) { await save(); return { ok: true, read: 0, why: "budget" }; }
    const take = st.todo.slice(0, n).map((p) => p.split("|")), out = await call(deps, "/questions/results", { slugs: take.map(([d, k]) => `${k}--${d}`).join(",") }); st.today += n; st.used += n;
    const by = new Map((out.results || []).map((r) => [r.question?.slug, r])), groups = new Map(); for (const [d, k] of take) (groups.get(d) || groups.set(d, []).get(d)).push(k); let read = 0;
    for (const [id, keys] of groups) { const [N, S, F] = await Promise.all([deps.get(`named:${id}`), deps.get(`sources:${id}`), deps.bytes(`/d/find/${id}.bin`).catch(() => null)]), named = N || { id, week, trades: {} }, sources = S || { id, trades: {} }; let changed = false;
      for (const k of keys) { const r = by.get(`${k}--${id}`), t = b.byKey.get(k); if (!r) continue; try { const x = shape(r, { surfaces: b.models, prev: named.trades[t.id], find: F ? finder(F, t.id) : undefined }); const old = named.trades[t.id]; if (x.named.week <= (old?.week || "")) continue; if (old) x.named.before = { week: old.week, names: old.ent.map((e) => [e.slug, e.name]) }; // 지난주와 견주는 데 쓴다
        named.trades[t.id] = x.named; sources.trades[t.id] = x.sources; changed = true; read++; (st.tradeWeeks ||= {})[k] = x.named.week; } catch (e) { console.warn("shape", k, id, e.message); } }
      if (changed) { await deps.put(`named:${id}`, named); await deps.put(`sources:${id}`, sources); } }
    st.todo = st.todo.slice(n); if (st.todo.length && st.first && st.todo.length < st.first) st.first = 0; st.turn = (st.turn || 0) + take.filter(([, k]) => !FIRST.includes(k)).length; await save({ ok: true, code: null }); return { ok: true, read, left: st.todo.length };
  } catch (e) { await save({ ok: false, code: String(e.message).slice(0, 60) }).catch(() => {}); return { ok: false, code: e.message }; }
}
