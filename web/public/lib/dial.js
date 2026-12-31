// 다이얼: 0에서 100%까지, 앞쪽을 넓게 편 활 모양의 눈금. 손을 떼면 그 자리에 있습니다.
const POW = 2.6; export const shareAt = (p) => p ** POW, placeOf = (s) => s ** (1 / POW);
const LABEL = [0, .01, .03, .1, .3, .5, 1], NARROW = [0, .01, .1, .3, 1], TICK = [...Array(10)].map((_, i) => i / 1000).concat([...Array(18)].map((_, i) => .01 + i * .005), [...Array(19)].map((_, i) => .1 + i * .05));

export class Dial {
  constructor(canvas, input, onturn) {
    Object.assign(this, { c: canvas, i: input, onturn, p: 0, full: null, band: null, glow: 0 }); this.g = canvas.getContext("2d");
    const turn = (e) => { const r = canvas.getBoundingClientRect(); this.set(Math.min(1, Math.max(0, (e.clientX - r.left - this.x0) / (this.x1 - this.x0))), true); };
    canvas.addEventListener("pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); this.held = true; input.focus({ preventScroll: true }); turn(e); });
    canvas.addEventListener("pointermove", (e) => this.held && turn(e));
    for (const n of ["pointerup", "pointercancel"]) canvas.addEventListener(n, () => { this.held = false; });
    canvas.addEventListener("wheel", (e) => { e.preventDefault(); this.set(Math.min(1, Math.max(0, this.p + Math.sign(e.deltaX || -e.deltaY) * .012)), true); }, { passive: false });
    input.addEventListener("input", () => this.set(input.value / 1000, true, true)); for (const n of ["focus", "blur"]) input.addEventListener(n, () => this.draw());
    new ResizeObserver(() => this.size()).observe(canvas.parentElement); this.size();
  }
  size() { const w = Math.min(820, this.c.parentElement.clientWidth), narrow = w < 540, compact = narrow && (this.c.closest("[data-step='4']") || this.c.closest("[data-step='1']")), h = compact ? 78 : narrow ? 94 : 128, d = Math.min(2, devicePixelRatio || 1); if (!w) return; this.w = w; this.h = h; this.c.width = w * d; this.c.height = h * d; this.c.style.width = w + "px"; this.c.style.height = h + "px"; this.d = d; this.x0 = narrow ? 20 : 26; this.x1 = w - this.x0; this.draw(); }
  set(p, user, fromInput) { p = Math.round(p * 1000) / 1000; if (p === this.p) return; this.p = p; if (!fromInput) this.i.value = p * 1000; this.draw(); if (user) this.onturn(p); }
  limits(full, band, name = "만석") { this.full = full; this.band = band; this.name = name; this.draw(); }
  y(p) { const t = p * 2 - 1, narrow = this.w < 540, own = this.h < 88; return (own ? 32 : narrow ? 40 : 56) + t * t * (own ? 11 : narrow ? 15 : 24); }
  draw() {
    const g = this.g, { x0, x1, d, w, h, p } = this; if (!w) return; const X = (q) => x0 + (x1 - x0) * q, narrow = w < 540, own = h < 90; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); g.lineCap = "round";
    const arc = (a, b, style, width) => { g.beginPath(); for (let i = 0; i <= 60; i++) { const q = a + (b - a) * i / 60; g[i ? "lineTo" : "moveTo"](X(q), this.y(q)); } g.strokeStyle = style; g.lineWidth = width; g.stroke(); };
    if (this.band) { g.globalAlpha = .30; arc(placeOf(this.band[0]), placeOf(this.band[1] ?? 1), "#ffb38a", narrow ? 7 : 9); g.globalAlpha = 1; }
    for (const s of TICK) { const q = placeOf(s), y = this.y(q), big = LABEL.some((l) => Math.abs(l - s) < 1e-9); g.beginPath(); g.moveTo(X(q), y + 4); g.lineTo(X(q), y + (big ? (own ? 12 : 15) : (own ? 8 : 10))); g.strokeStyle = q <= p ? "#dcefff" : "#7f8da3"; g.globalAlpha = big ? .95 : .45; g.lineWidth = 1; g.stroke(); }
    g.globalAlpha = 1; arc(0, 1, "#64728a", 1.5); if (p > 0) { g.shadowColor = "#bfe4ff"; g.shadowBlur = 14; arc(0, p, "#e6f4ff", 2.6); g.shadowBlur = 0; }
    g.font = `400 ${own ? 11 : narrow ? 12 : 13}px Plex, sans-serif`; g.textAlign = "center"; g.fillStyle = "#aab6c8"; for (const s of w < 380 ? NARROW : LABEL) { const q = placeOf(s); g.fillText(`${Math.round(s * 100)}%`, X(q), this.y(q) + (own ? 24 : narrow ? 27 : 32)); }
    if (this.full) { const q = placeOf(this.full), y = this.y(q), lx = Math.max(24, Math.min(w - 24, X(q))); g.beginPath(); g.arc(X(q), y, own ? 4.5 : 5.5, 0, 7); g.strokeStyle = "#ffd9c2"; g.lineWidth = 2; g.stroke(); g.fillStyle = "#ffcdb0"; g.font = `600 ${own ? 11 : 13}px Plex, sans-serif`; const nearKnob = Math.abs(X(q) - X(p)) < (narrow ? 46 : 64); g.fillText(this.name, lx, Math.max(13, y - (nearKnob ? (own ? 23 : narrow ? 27 : 34) : (own ? 11 : 14)))); }
    const kx = X(p), ky = this.y(p), kr = own ? 20 : 26, r = g.createRadialGradient(kx, ky, 0, kx, ky, kr); r.addColorStop(0, "rgba(255,255,255,.95)"); r.addColorStop(.25, "rgba(214,238,255,.55)"); r.addColorStop(1, "rgba(160,210,255,0)"); g.fillStyle = r; g.beginPath(); g.arc(kx, ky, kr, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.arc(kx, ky, own ? 7 : 8.5, 0, 7); g.fill();
    if (document.activeElement === this.i) { g.beginPath(); g.arc(kx, ky, own ? 12 : 15, 0, 7); g.strokeStyle = "#fff"; g.lineWidth = 1.5; g.stroke(); }
  }
}
