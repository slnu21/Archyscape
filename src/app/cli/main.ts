// archyscape CLI 진입점 — Node 에서 돈다(npm run build:cli → cli-dist/archyscape.mjs).
// 사용: node archyscape.mjs validate 문서.archyscape

import { readFileSync } from "node:fs";
import { runCli } from "./commands";

const r = runCli(process.argv.slice(2), (p) => readFileSync(p, "utf8"));
(r.code === 0 ? process.stdout : process.stderr).write(r.out.endsWith("\n") ? r.out : `${r.out}\n`);
process.exitCode = r.code;