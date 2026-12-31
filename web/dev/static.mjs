// 개발용 파일 서버
import http from "node:http"; import { readFile } from "node:fs/promises"; import path from "node:path";
const R = path.resolve(import.meta.dirname, ".."), T = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".woff2": "font/woff2", ".webp": "image/webp", ".png": "image/png" };
export const serve = (port) => new Promise((ok) => { const s = http.createServer(async (q, r) => { const p = decodeURIComponent(new URL(q.url, "http://a").pathname), f = path.join(R, p.startsWith("/dev/") ? "" : "public", path.normalize(p)); try { const b = await readFile(f); r.writeHead(200, { "content-type": T[path.extname(f)] || "application/octet-stream" }); r.end(b); } catch { r.writeHead(404); r.end(); } }); s.listen(port, "127.0.0.1", () => ok(s)); });
if (process.argv[1] === import.meta.filename) { await serve(Number(process.argv[2] || 8901)); console.log("ok"); }
