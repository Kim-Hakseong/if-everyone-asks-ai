// 공유 그림에 찍히는 수: 구마다 식당의 [자리가 차는 때, 아래 끝, 위 끝], 강남구 업종마다의 [차는 때, 손실]. stills.mjs가 적고 시험이 견준다.
import fs from "node:fs";
export function madeFrom(P) {
  const J = (p) => JSON.parse(fs.readFileSync(P + "d/" + p)), S = J("summary.json"), G = J("results/seoul-gangnam.json").trades;
  return { week: J("districts.json").week, district: Object.fromEntries(Object.entries(S).map(([d, t]) => [d, t["places-dining"]?.slice(2)])), gangnam: Object.fromEntries(Object.entries(G).map(([k, r]) => [k, [r.full, r.lo, r.hi, r.loss.at(-1), r.lossLo.at(-1), r.lossHi.at(-1)]])) };
}
