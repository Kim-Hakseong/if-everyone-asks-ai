// 화면에 ‘출처: GenRank.com’이 글로 보이는가: 화면 안에 있고, 숨겨지거나 다른 것에 덮이지 않았는가. 브라우저 안에서 부른다
export const creditVisible = () => {
  const found = [];
  for (const el of document.querySelectorAll("#src, #send .from, [data-credit]")) {
    if (!/출처:\s*GenRank\.com/.test(el.innerText || "")) continue;
    const r = el.getClientRects()[0]; if (!r || r.width < 1) continue;
    let e = el, shown = true; while (e) { const s = getComputedStyle(e); if (s.display === "none" || s.visibility === "hidden" || +s.opacity < .05) shown = false; e = e.parentElement; }
    const x = r.left + Math.min(12, r.width / 2), y = r.top + r.height / 2, top = shown && x >= 0 && y >= 0 && x <= innerWidth && y <= innerHeight && document.elementFromPoint(x, y);
    if (top && (el === top || el.contains(top))) found.push(el.id || el.className || "card");
  }
  return found.length > 0;
};
