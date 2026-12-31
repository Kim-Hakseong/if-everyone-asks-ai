// 보내기: '아무도 묻지 않을 때'와 '절반이 물을 때'의 우리 동네. 그림 한 장이나 6초 영상. 서버를 거치지 않고 브라우저에서 만듭니다.
const HALF = .5 ** (1 / 2.6), SOURCE = "출처: GenRank.com, 상가(상권)정보, 심평원, © OpenStreetMap";
const font = (w, s, f = "Hahmlet") => `${w} ${s}px ${f}, serif`;
function wrap(g, text, x, y, w, lh) { for (const part of text.split("\n")) { let line = ""; for (const word of part.split(" ")) { const t = line ? `${line} ${word}` : word; if (g.measureText(t).width > w && line) { g.fillText(line, x, y); y += lh; line = word; } else line = t; } g.fillText(line, x, y); y += lh; } return y; }
function text(g, W, H, { name, trade, head, small, week }) {
  g.shadowColor = "#04070d"; g.shadowBlur = 18; g.fillStyle = "#f3efe6"; g.textBaseline = "alphabetic"; const u = W / 1080;
  g.font = font(500, 30 * u); g.fillText("모두가 AI에게 물어본다면", 56 * u, 78 * u); g.fillStyle = "#c3cad6"; g.font = font(400, 30 * u, "Plex"); g.fillText(`${name} · ${trade}`, 56 * u, 124 * u);
  g.fillStyle = "#f3efe6"; g.font = font(430, 50 * u); let y = H - 258 * u; y = wrap(g, head, 56 * u, y, W - 112 * u, 66 * u); g.font = font(400, 25 * u, "Plex"); g.fillStyle = "#c3cad6"; y = wrap(g, small, 56 * u, y - 14 * u, W - 112 * u, 35 * u); g.fillStyle = "#93a0b3"; g.font = font(400, 21 * u, "Plex"); g.fillText(`${SOURCE} · ${week}`, 56 * u, H - 40 * u); g.shadowBlur = 0;
}
/** 화면과 상관없는 크기로 한 장 그린다. fit(w, h, free)는 구 전체가 들어오는 카메라를 돌려준다 */
function shot(S, w, h, p, free) { const { night: n, city: c } = S, keep = [n.W, n.H, { ...n.cam }, c.dial, c.fade, n.lanes]; n.lanes = null; c.fade = 1; n.resize(w, h); Object.assign(n.cam, S.fit(w, h, free)); c.setDial(p, true); n.render(0); const o = new OffscreenCanvas(w, h); o.getContext("2d").drawImage(n.canvas, 0, 0); n.resize(keep[0], keep[1]); Object.assign(n.cam, keep[2]); c.setDial(keep[3], true); c.fade = keep[4]; n.lanes = keep[5]; n.render(0); return o; }
export async function picture(S) {
  await document.fonts.load(font(430, 50), "자리"); const W = 1080, H = 1350, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"); g.fillStyle = "#04070d"; g.fillRect(0, 0, W, H);
  const h = 500, free = [60, 30, W - 60, h - 20]; g.drawImage(shot(S, W, h, 0, free), 0, 130); g.drawImage(shot(S, W, h, HALF, free), 0, 130 + h);
  for (const [y, up] of [[130, 1], [130 + h, 1]]) { const q = g.createLinearGradient(0, y, 0, y + 60); q.addColorStop(0, "#04070d"); q.addColorStop(1, "#04070d00"); g.fillStyle = q; g.fillRect(0, y, W, 60); } const q = g.createLinearGradient(0, H - 330, 0, H - 210); q.addColorStop(0, "#04070d00"); q.addColorStop(1, "#04070d"); g.fillStyle = q; g.fillRect(0, H - 330, W, 330);
  g.shadowColor = "#04070d"; g.shadowBlur = 12; g.fillStyle = "#f3efe6"; g.font = font(430, 34); g.textAlign = "right"; g.fillText("아무도 묻지 않을 때", W - 56, 190); g.fillText("절반이 물을 때", W - 56, 130 + h + 60); g.textAlign = "left";
  text(g, W, H, S.words()); return new Promise((ok) => c.toBlob((b) => ok(new File([b], `${S.id}.jpg`, { type: "image/jpeg" })), "image/jpeg", .9));
}
export const canFilm = () => typeof MediaRecorder !== "undefined" && !!HTMLCanvasElement.prototype.captureStream;
/** 6초: 0%에서 50%로 갔다가 돌아온다. 이어 틀면 끊기지 않는다 */
export async function film(S, tick) {
  await document.fonts.load(font(430, 50), "자리"); const W = 720, H = 900, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"), { night: n, city: k } = S;
  const type = ["video/mp4;codecs=avc1.42E01F", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t)), keep = [n.W, n.H, { ...n.cam }, k.dial]; n.busy = true; n.resize(W, H); Object.assign(n.cam, S.fit(W, H, [36, 110, W - 36, H - 260])); k.fade = 1;
  const rec = new MediaRecorder(c.captureStream(30), { mimeType: type, videoBitsPerSecond: 7e6 }), parts = []; rec.ondataavailable = (e) => e.data.size && parts.push(e.data); const words = S.words();
  const draw = (t) => { const x = t < .45 ? t / .45 : t < .72 ? 1 : (1 - t) / .28, p = HALF * (x * x * (3 - 2 * x)); k.setDial(p, true); n.render(1 / 30); g.drawImage(n.canvas, 0, 0); const q = g.createLinearGradient(0, H - 300, 0, H - 170); q.addColorStop(0, "#04070d00"); q.addColorStop(1, "#04070de0"); g.fillStyle = q; g.fillRect(0, H - 300, W, 300); text(g, W, H, words); g.textAlign = "right"; g.fillStyle = "#eaf6ff"; g.font = font(300, 58); g.fillText(`${Math.round(p ** 2.6 * 100)}%`, W - 38, 92); g.textAlign = "left"; };
  draw(0); rec.start(); const t0 = performance.now(); await new Promise((ok) => { const f = () => { const t = (performance.now() - t0) / 6000; if (t >= 1) return ok(); draw(t); tick?.(t); requestAnimationFrame(f); }; requestAnimationFrame(f); });
  await new Promise((ok) => { rec.onstop = ok; rec.stop(); }); n.busy = false; n.resize(keep[0], keep[1]); Object.assign(n.cam, keep[2]); k.setDial(keep[3], true); n.render(0);
  return new File([new Blob(parts, { type })], `${S.id}.${/mp4/.test(type) ? "mp4" : "webm"}`, { type: type.split(";")[0] });
}
export async function give(file, title, url) { if (navigator.canShare?.({ files: [file] }) && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ files: [file], title, text: `${title} ${url}` }); return "보냈습니다."; } catch (e) { if (e.name === "AbortError") return ""; } } const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(file), download: file.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); return "저장했습니다."; }
