// 통합 테스트 — 릴리스 exe 를 띄우고 WebView2 원격 디버깅(CDP)으로 화면을 조작·검사한다(Queuey 방식).
// 사용: node scripts/e2e.mjs [exe] [--shot <png>]
//
// - 디버그 exe 는 dev 서버(1480)를 띄우므로 릴리스 exe 로 돈다: `npx tauri build --no-bundle`.
// - Archyscape 가 이미 떠 있으면 먼저 끌 것.

import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
const exe = args.find((a) => a.endsWith(".exe")) ?? "D:/build/archyscape/release/archyscape.exe";
const shotAt = args.includes("--shot") ? args[args.indexOf("--shot") + 1] : null;
const PORT = 9334;
let failures = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function check(name, ok, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  — ${detail}`}`);
  if (!ok) failures++;
}

async function cdp() {
  let target;
  for (let i = 0; i < 80 && !target; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
      target = list.find((t) => t.type === "page");
    } catch {
      /* 아직 안 떴다 */
    }
    if (!target) await sleep(250);
  }
  if (!target) throw new Error("CDP 에 붙지 못했어요");
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => {
    ws.onopen = r;
    ws.onerror = j;
  });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    pending.get(msg.id)?.(msg);
    pending.delete(msg.id);
  };
  const send = (method, params = {}) =>
    new Promise((r) => {
      const my = ++id;
      pending.set(my, r);
      ws.send(JSON.stringify({ id: my, method, params }));
    });
  const evaluate = async (expr) => {
    const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails));
    return r.result?.result?.value;
  };
  return { ws, send, evaluate };
}

const until = async (fn, ms = 6000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn()) return true;
    await sleep(150);
  }
  return false;
};

// 각 단계 작업이 여기에 시나리오를 더한다. ctx = { evaluate, send, tmp }
const suites = [
  async ({ evaluate }) => {
    check("창이 뜨고 제목이 Archyscape", await until(async () => (await evaluate("document.title")) === "Archyscape"));
  },
];

let app;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "archyscape-e2e-"));
try {
  app = spawn(exe, [], {
    env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORT}` },
    stdio: "ignore",
  });
  const { ws, send, evaluate } = await cdp();
  for (const suite of suites) await suite({ evaluate, send, tmp });
  if (shotAt) {
    const r = await send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(shotAt, Buffer.from(r.result.data, "base64"));
    console.log(`shot → ${shotAt}`);
  }
  ws.close();
} catch (e) {
  check("실행", false, String(e?.stack ?? e));
} finally {
  app?.kill();
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(failures ? `RESULT=FAIL (${failures})` : "RESULT=OK");
process.exit(failures ? 1 : 0);
