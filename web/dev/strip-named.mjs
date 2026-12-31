// 올리기 전에: 가게 점 파일에서 'AI가 부름' 표시(flags의 1번 비트)를 지운다. 화면은 이 표시를 읽지 않고(marks를 쓴다),
// 점 파일은 주소로 누구나 받을 수 있어, 이름 파일과 합치면 AI가 부른 목록이 되기 때문이다(GenRank 조건).
import fs from "node:fs";
const dir = new URL("../public/d/points/", import.meta.url), check = process.argv.includes("--check");
let files = 0, cleared = 0;
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".bin"))) {
  const url = new URL(f, dir), b = fs.readFileSync(url), n = b.readUInt32LE(4), pad = (k) => k + (-k & 3);
  const at = 48 + 2 * pad(2 * n) + 2 * pad(n);
  let k = 0;
  for (let i = at; i < at + n; i++) if (b[i] & 1) { b[i] &= ~1; k++; }
  if (k && !check) fs.writeFileSync(url, b);
  if (k) files++;
  cleared += k;
}
console.log(check ? "표시가 남은 가게" : "지운 표시", cleared, `(파일 ${files}개)`);
if (check && cleared) process.exitCode = 1;
