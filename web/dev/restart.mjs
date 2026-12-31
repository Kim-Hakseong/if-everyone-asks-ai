// node dev/restart.mjs : stops the local server named in .tmp/server.pid and starts it again (port 8790)
import fs from 'node:fs'
import { spawn } from 'node:child_process'
const P = '.tmp/server.pid'
try { process.kill(+fs.readFileSync(P, 'utf8')) } catch {}
await new Promise((r) => setTimeout(r, 600))
const log = fs.openSync('.tmp/server.log', 'w')
const c = spawn(process.execPath, ['dev/server.mjs'], { detached: true, stdio: ['ignore', log, log] })
c.unref(); fs.writeFileSync(P, String(c.pid))
for (let i = 0; i < 40; i++) { try { const r = await fetch('http://127.0.0.1:8790/'); console.log('server', c.pid, 'status', r.status); process.exit(0) } catch { await new Promise((r) => setTimeout(r, 250)) } }
console.log(fs.readFileSync('.tmp/server.log', 'utf8')); process.exit(1)
