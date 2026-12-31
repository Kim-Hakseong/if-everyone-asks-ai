// node dev/clip.mjs out.mp4 seconds '{from,to,look,after}' [w h fps]
import { serve } from "./static.mjs"; import { launch } from "./browser.mjs"; import { spawn } from "node:child_process";
const [out, sec, spec, w = 1600, h = 900, fps = 30] = process.argv.slice(2); const s = await serve(0), b = await launch();
const p = await (await b.newContext({ viewport: { width: +w, height: +h } })).newPage(); p.on("pageerror", (e) => console.log("ERR", e.message));
await p.goto(`http://127.0.0.1:${s.address().port}/dev/lab.html`); await p.waitForFunction("window.ready||window.err");
await p.evaluate(async (o) => { o = eval(`(${o})`); const { flight, smooth } = await import("/lib/camera.js"); for (const k of ["from", "to"]) if (o[k].ll) [o[k].x, o[k].y] = world(...o[k].ll);
  Object.assign(n.look, o.look || {}); n.prefetch(o.to.x, o.to.y); for (let i = 0; i < 600; i++) { await new Promise((r) => setTimeout(r, 20)); if (![...n.tiles.values(), ...n.mids.values(), ...n.spots.values()].includes(null)) break; }
  const f = flight(o.from, o.to); window.frame = async (t, T) => { const k = Math.min(1, t / (T * .82)), e = smooth(k) * .75 + k * .25 * (2 - k) ; Object.assign(n.cam, f.at(Math.min(1, e))); const more = Math.max(0, t - T * .7) / (T * .3); n.cam.x += Math.sin(n.cam.bearing) * more * more * .05; n.cam.y += Math.cos(n.cam.bearing) * more * more * .05; n.render(1 / 30); await new Promise((r) => requestAnimationFrame(() => { n.render(0); r(); })); }; }, spec);
const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-r", fps, "-i", "-", "-c:v", "libx264", "-crf", "17", "-preset", "slow", "-pix_fmt", "yuv420p", out], { stdio: ["pipe", "inherit", "inherit"] });
const N = Math.round(sec * fps); for (let i = 0; i < N; i++) { await p.evaluate(([t, T]) => frame(t, T), [i / fps, +sec]); const j = await p.screenshot({ type: "jpeg", quality: 95 }); if (!ff.stdin.write(j)) await new Promise((r) => ff.stdin.once("drain", r)); }
ff.stdin.end(); await new Promise((r) => ff.on("close", r)); await b.close(); s.close();
