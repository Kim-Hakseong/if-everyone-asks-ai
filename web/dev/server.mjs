// 이 컴퓨터에서 실행: npm run dev (기본 http://127.0.0.1:8790). 설치할 것은 Node 24뿐입니다.
//   HOST=0.0.0.0 npm run dev   같은 공유기의 휴대폰에서도 열기
import http from "node:http"; import { readFile } from "node:fs/promises"; import path from "node:path"; import zlib from "node:zlib";
import { handle, HEADERS } from "../src/worker.js";
const ROOT = path.resolve(import.meta.dirname, "../public"), SECRET = process.env.SERVER_DATA || path.resolve(import.meta.dirname, "../../server-data");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".mp4": "video/mp4", ".csv": "text/csv; charset=utf-8" };
const json = async (f) => JSON.parse(await readFile(f, "utf8"));
export const deps = { asset: (p) => json(path.join(ROOT, p)), bytes: (p) => readFile(path.join(ROOT, p)), secret: (kind, id) => json(path.join(SECRET, kind, `${id}.json`)).catch(() => null) };
export function start(port = 8790, host = "127.0.0.1", { slow = 0, fail = null } = {}) {
  const s = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host}`), file = path.join(ROOT, path.normalize(decodeURIComponent(url.pathname))), ext = path.extname(file);
    if (fail?.test(url.pathname)) { res.writeHead(503); return res.end(); }
    let body = ext && file.startsWith(ROOT) && !/^\/(d\/marks|e\/ai)\//.test(decodeURIComponent(url.pathname)) ? await readFile(file).catch(() => null) : null, head = { "content-type": TYPES[ext] || "application/octet-stream", "cache-control": "no-cache", ...HEADERS }, code = 200;
    if (!body) { const r = await handle(new Request(url, { method: req.method }), deps); code = r.status; head = Object.fromEntries(r.headers); body = Buffer.from(await r.arrayBuffer()); }
    if (/gzip/.test(req.headers["accept-encoding"] || "") && !/image|font|video/.test(head["content-type"]) && body.length > 900) { body = zlib.gzipSync(body, { level: 5 }); head["content-encoding"] = "gzip"; }
    if (slow) await new Promise((r) => setTimeout(r, 80 + body.length / slow));
    res.writeHead(code, { ...head, "content-length": body.length }); res.end(req.method === "HEAD" ? undefined : body);
  });
  return new Promise((ok) => s.listen(port, host, () => ok(s)));
}
if (process.argv[1] === import.meta.filename) { const port = Number(process.env.PORT || 8790), host = process.env.HOST || "127.0.0.1"; await start(port, host); console.log(`http://${host}:${port}`); }
