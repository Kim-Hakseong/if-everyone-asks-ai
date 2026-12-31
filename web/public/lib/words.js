// 숫자와 문장. 글자의 굵기로 수의 종류를 나눕니다: 굵게 = 잰 것, 가늘게 = 셈한 것, 점선 = 우리가 정한 것.
export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
export const num = (n) => Math.round(n).toLocaleString("ko-KR");
/** 셈한 수는 두 자리까지만: 1,284,652 → 약 130만 */
export function about(n) {
  if (n < 1) return "0"; const d = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1), v = Math.round(n / d) * d;
  if (v >= 1e8) return `${+(v / 1e8).toFixed(1)}억`; if (v >= 1e4) return `${+(v / 1e4).toFixed(1)}만`; return num(v);
}
export const pct = (x) => (x < .0005 ? "0" : x < .1 ? (x * 100).toFixed(1).replace(/\.0$/, "") : Math.round(x * 100).toString());
export const times = (n) => { const s = about(n); return /[만억]$/.test(s) ? `${s} 번` : `${s}번`; };
export const M = (s) => `<b class="m">${s}</b>`, C = (s) => `<b class="c">${s}</b>`, A = (s) => `<b class="a">${s}</b>`;
/** 100명 중 몇 명 */
export function outOf(x) { if (x <= 0) return "아무도"; if (x >= .995) return "모두가"; if (x < .0095) return `1,000명 중 ${Math.max(1, Math.round(x * 1000))}명이`; return `100명 중 ${Math.round(x * 100)}명이`; }
/** 다이얼 아래에 적는 비율. outOf와 같은 자리에서 반올림한다 */
export const dialPct = (x) => (x <= 0 ? "0%" : x < .0095 ? `${Math.max(.1, x * 100).toFixed(1)}%` : `${Math.round(x * 100)}%`);
export const outOfN = (x) => outOf(x).replace(/이$/, "");
const last = (s) => { const c = s.replace(/<[^>]*>|[^가-힣0-9a-zA-Z]+$/g, "").slice(-1), k = c.charCodeAt(0) - 0xAC00; if (k >= 0 && k < 11172) return k % 28; return { 0: 21, 1: 8, 3: 16, 6: 1, 7: 8, 8: 8, L: 8, M: 16, N: 4, R: 8, l: 8, m: 16, n: 4, r: 8 }[c] || 0; };
export const josa = (s, a, b) => s + (last(s) ? a : b);           // 은/는, 이/가, 을/를
export const ro = (s) => s + (last(s) && last(s) !== 8 ? "으로" : "로");
export const weekText = (w) => { const a = new Date(`${w}T00:00:00Z`), b = new Date(+a + 6 * 864e5), f = (d) => `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`; return `${a.getUTCFullYear()}년 ${f(a)}~${a.getUTCMonth() === b.getUTCMonth() ? `${b.getUTCDate()}일` : f(b)}`; };
export const weekShort = (w) => { const a = new Date(`${w}T00:00:00Z`); return `${a.getUTCMonth() + 1}월 ${a.getUTCDate()}일 주`; };
/** 병원·의원·동물병원: 이 업종을 보여 주는 곳에는 ‘셈하는 법’의 인용 항목으로 가는 링크를 둔다 */
export const isClinic = (k) => /^services-(health-|pets-vets$)/.test(k || "");
/** 가게를 부르는 말. pool이 여럿이면 그 업종만 하는 가게가 아니다 */
export const spot = (t) => (t.pool && (t.pool.length > 1 || t.pool[0] !== t.id) && !/^places-dining|beauty|fitness|pets|education/.test(t.key) ? `${josa(t.name, "을", "를")} 볼 수 있는 곳` : t.name);
export const short = (t) => t.name.replace(/ (및|전문) .*/, "").replace(" 업체", "").replace(" 스튜디오", "");

/** 가정을 바꾼 범위(열에 여덟이 드는 폭) */
export const rangeText = (lo, hi) => (hi != null && pct(lo) === pct(hi) ? `어느 가정에서나` : `${C(pct(lo ?? 0) + (hi == null ? "%" : ""))}${hi == null ? "에서 끝까지 차지 않는 경우까지" : `~${C(pct(hi) + "%")}`}`);
/** 손님을 얼마나 잃는지. 어느 구, 어느 업종이든 범위를 붙인다 */
export const lossText = (v, lo, hi) => `손님 ${lo >= .6 ? "대부분을" : `${C(pct(v) + "%")}를`} 잃습니다 <span class="r">(${rangeText(lo, hi)})</span>`;
/** 배수와 한 주 손님 범위(가게 하나는 가장 불확실하므로 늘 범위로 적는다) */
export const fold = (x) => (x >= 10 ? String(Math.round(x)) : x.toFixed(1).replace(/\.0$/, ""));
export const ownBandText = (lo, hi) => (hi < 1.05 ? "거의 그대로입니다" : fold(lo) === fold(hi) ? `약 ${C(fold(lo) + "배")}까지 <span class="nb">늘 수 있습니다</span>` : `${C(`${fold(lo)}~${fold(hi)}배`)}까지 <span class="nb">늘 수 있습니다</span>`);
export const visitBand = (lo, hi) => { const a = about(lo), b = about(hi); return a === b ? `약 ${C(a)}명` : `약 ${C(a)}~${C(b)}명`; };
