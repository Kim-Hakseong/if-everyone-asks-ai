// 월요일 할 일을 그 자리에서: 문장 복사와 달력 알림 파일. 열기는 보통의 링크, 마친 표시는 app.js가 브라우저에 둡니다.
// 복사와 알림은 모두 브라우저 안에서 끝나고 서버에 아무것도 보내지 않습니다.
import { saved } from "./mine.js";

/** 다음 월요일 오전 9시의 알림(.ics). weekly면 매주 되풀이한다 */
export function ics({ uid, title, url, weekly = false, now = new Date() }) {
  const d = new Date(now); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
  const p = (n) => String(n).padStart(2, "0"), day = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`, t = (s) => String(s).replace(/[\;,]/g, "\\$&").replace(/\r?\n/g, " ");
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//if everyone asks AI//KO", "BEGIN:VEVENT", `UID:${uid}@if-everyone-asks-ai`, `DTSTAMP:${day}T000000Z`, `DTSTART;TZID=Asia/Seoul:${day}T090000`, "DURATION:PT10M", ...(weekly ? ["RRULE:FREQ=WEEKLY;BYDAY=MO"] : []), `SUMMARY:${t(title)}`, `DESCRIPTION:${url}`, `URL:${url}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
}
export function download(text, name = "monday.ics") { const f = new File([text], name, { type: "text/calendar" }), a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(f), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
/** 복사할 문장의 {가게}를 아는 이름으로, 모르면 빈칸 표시로 */
export const fill = (s, name) => s.replaceAll("{가게}", name || "[가게 이름]");

/** 목록의 가게 이름: 열려 있는 시트가 아는 이름, 아니면 같은 구와 업종으로 기억해 둔 내 가게 */
function nameFor(list) {
  if (list?.dataset.name) return list.dataset.name;
  const own = saved(), [d, t] = (list?.dataset.key || "").split("/");
  return own && own.trade === t && own.id.split("/")[0] === d ? own.name : "";
}
/** 열려 있는 목록의 문장에 이름을 넣는다 */
export function named(root) { for (const q of root.querySelectorAll("q[data-say]")) q.textContent = fill(q.dataset.say, nameFor(q.closest("[data-key]"))); }

export function bindTodo() {
  document.documentElement.classList.add("js"); named(document);
  document.addEventListener("click", async (e) => {
    const b = e.target.closest?.("button[data-copy], button[data-remind]"); if (!b) return;
    const li = b.closest("li"), list = b.closest("[data-key]"), note = li.querySelector(".said"), say = (s) => { if (note) note.textContent = s; };
    if (b.dataset.remind) { const key = list?.dataset.key || "", n = li.querySelector("input[data-task]")?.dataset.task || "0"; download(ics({ uid: `${key.replace("/", "-")}-task${n}`, title: b.dataset.remind, url: `${location.origin}/${key}#do` }), "todo.ics"); say("다음 월요일 오전 9시 알림 파일을 받았습니다. 열면 달력에 들어갑니다."); return; }
    try { await navigator.clipboard.writeText(fill(b.dataset.copy, nameFor(list))); say("복사했습니다. [ ] 안은 내 가게에 맞게 고쳐 쓰세요."); }
    catch { const q = li.querySelector("q[data-say]"); if (q) getSelection().selectAllChildren(q); say("복사하지 못했습니다. 위의 글을 길게 눌러 복사하세요."); }
  });
}
