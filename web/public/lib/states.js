// 받는 중, 느림, 실패, 빈 답: 화면이 하는 말이 여기 모여 있다. 무대와 가게 검색(app.js, act.js)이 가져다 쓴다.
// 서버가 그리는 쪽(읽지 않은 답, 이름이나 근거가 없는 답, 404와 500)은 src/pages.js와 src/worker.js.
export const SLOW = 8000;
/** 받는 중, 느림: 무대에 busy 표시가 붙어 있는 동안 글로 알리고, 오래 걸리면 다시 열기를 준다 */
export function watchBusy(stage, box, slow = SLOW) {
  if (!box) return; let on = false, soon, late;
  const see = () => {
    const now = stage.classList.contains("busy"); if (now === on) return; on = now; clearTimeout(soon); clearTimeout(late); box.hidden = true; if (!on) return;
    soon = setTimeout(() => { box.textContent = "자료를 받는 중입니다."; box.hidden = false; }, 400);
    late = setTimeout(() => { box.innerHTML = `받는 데 오래 걸리고 있습니다. 기다리거나 ${again("reload", "why", "다시 열기")}`; box.hidden = false; }, slow);
  };
  new MutationObserver(see).observe(stage, { attributes: true, attributeFilter: ["class"] }); see();
}
/** 실패한 자리에 붙는 단추. action은 app.js(act.js)가 다시 할 일의 이름 */
export const again = (action, cls = "next", label = "다시") => `<button type="button" class="${cls}" data-do="${action}">${label}</button>`;
// ---------- 가게 검색의 목록 ----------
export const SEARCHING = `<li role="status">찾는 중입니다.</li>`;
export const listFailed = () => `<li>가게 목록을 불러오지 못했습니다. ${again("find-again", "why")}</li>`;
/** 빈 답. hint: 이 화면에서 대신 할 수 있는 일 */
export const noShop = (where = "등록부", hint = "") => `<li>${where}에 그 이름이 없습니다.${hint}</li>`;
