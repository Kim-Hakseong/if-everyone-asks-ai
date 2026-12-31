// playwright-core 는 저장소에 넣지 않는다. 설치한 곳을 PLAYWRIGHT_CORE 로 알려 주거나 `npm i --no-save playwright-core` 로 받는다
import { createRequire } from "node:module"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";
const require = createRequire(import.meta.url), npx = path.join(os.homedir(), ".npm/_npx");
const found = () => { for (const p of [process.env.PLAYWRIGHT_CORE, "playwright-core", ...(fs.existsSync(npx) ? fs.readdirSync(npx).map((d) => path.join(npx, d, "node_modules/playwright-core")) : [])]) { if (!p) continue; try { return require(p); } catch { /* 다음 자리 */ } } throw new Error("playwright-core 를 찾지 못했습니다. npm i --no-save playwright-core"); };
export const { chromium } = found();
export const GPU = ["--use-angle=gl-egl", "--ignore-gpu-blocklist", "--enable-gpu"], SOFT = ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
export const launch = (args = GPU) => chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args });
