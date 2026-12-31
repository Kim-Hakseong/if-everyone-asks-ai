// node dev/lab.mjs out-prefix '[["name",{cam},{look}],...]' [w] [h] [dpr]
import { serve } from "./static.mjs"; import { launch } from "./browser.mjs";
const [out, list, w = 1600, h = 900, dpr = 1] = process.argv.slice(2); const s = await serve(0), b = await launch();
const p = await (await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr })).newPage(); p.on("console", (m) => console.log(m.text())); p.on("pageerror", (e) => console.log("ERR", e.message));
await p.goto(`http://127.0.0.1:${s.address().port}/dev/lab.html`); await p.waitForFunction("window.ready||window.err"); const err = await p.evaluate("window.err"); if (err) { console.log(err); process.exit(1); }
console.log(await p.evaluate(() => { const g = n.gl, e = g.getExtension("WEBGL_debug_renderer_info"); return g.getParameter(e.UNMASKED_RENDERER_WEBGL); }));
for (const [n, cam, look] of eval(list)) { await p.evaluate(async ([c, l]) => { if (c.ll) { [c.x, c.y] = world(...c.ll); } await settle(c, l); }, [cam, look]); await p.screenshot({ path: `${out}${n}.jpg`, quality: 90, type: "jpeg" }); }
await b.close(); s.close();
