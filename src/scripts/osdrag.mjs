// 실제 OS 마우스로 팔레트 → 캔버스 끌어 놓기를 해 본다(e2e.mjs 는 DragEvent 를 JS 로 흉내 내서 WebView2 가 막는 경우를 못 잡는다).
// 사용자의 마우스 포인터를 2초쯤 움직인다 — 수동 실행용: node scripts/osdrag.mjs [exe]. CDP(9335)로는 좌표·결과만 읽는다.
import { spawn, spawnSync } from "node:child_process";
const exe = process.argv[2] ?? "D:/build/archyscape/release/archyscape.exe";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const app = spawn(exe, [], { env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: "--remote-debugging-port=9335" }, stdio: "ignore" });
let ws;
try {
  let page;
  for (let i = 0; i < 40 && !page; i++) {
    await sleep(300);
    try {
      page = (await (await fetch("http://127.0.0.1:9335/json")).json()).find((t) => t.type === "page");
    } catch {}
  }
  ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pend = new Map();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (pend.has(d.id)) pend.get(d.id)(d.result), pend.delete(d.id);
  };
  const ev = (expr) => new Promise((r) => { const i = ++id; pend.set(i, (res) => r(res?.result?.value)); ws.send(JSON.stringify({ id: i, method: "Runtime.evaluate", params: { expression: expr, returnByValue: true } })); });
  await sleep(1500);
  const S = "window.__archyscape.getState()";
  const n0 = await ev(`${S}.doc.nodes.length`);
  const g = await ev(`(() => {
    const dpr = devicePixelRatio, bx = (outerWidth - innerWidth) / 2, top = outerHeight - innerHeight - bx;
    const it = document.querySelector('#palette .item[data-type="server"]') ?? document.querySelector('.item[draggable]');
    const a = it.getBoundingClientRect(), c = document.getElementById('cv').getBoundingClientRect();
    const toS = (x, y) => [Math.round((screenX + bx + x) * dpr), Math.round((screenY + top + y) * dpr)];
    return { from: toS(a.left + a.width / 2, a.top + a.height / 2), to: toS(c.left + c.width * 0.75, c.top + 120), type: it.dataset.type };
  })()`);
  const ps = `
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class M { [DllImport("user32.dll")] public static extern bool SetCursorPos(int x,int y);
[DllImport("user32.dll")] public static extern void mouse_event(uint f,uint x,uint y,uint d,UIntPtr e);
[DllImport("user32.dll")] public static extern bool SetProcessDPIAware(); }
"@
[M]::SetProcessDPIAware() | Out-Null
$f=@(${g.from}); $t=@(${g.to})
[M]::SetCursorPos($f[0],$f[1]) | Out-Null; Start-Sleep -m 200
[M]::mouse_event(2,0,0,0,[UIntPtr]::Zero); Start-Sleep -m 150
for($i=1;$i -le 25;$i++){ [M]::SetCursorPos([int]($f[0]+($t[0]-$f[0])*$i/25),[int]($f[1]+($t[1]-$f[1])*$i/25)) | Out-Null; Start-Sleep -m 30 }
Start-Sleep -m 200
[M]::mouse_event(4,0,0,0,[UIntPtr]::Zero); Start-Sleep -m 400`;
  spawnSync("powershell", ["-NoProfile", "-Command", ps], { stdio: "inherit" });
  await sleep(500);
  const r = await ev(`(() => { const s = ${S}; const n = s.doc.nodes.at(-1); return s.doc.nodes.length + ' ' + n.type + ' ' + n.layer; })()`);
  console.log("type", g.type, "before", n0, "after", r);
  const ok = Number(r.split(" ")[0]) === n0 + 1;
  console.log(ok ? "OSDRAG=OK" : "OSDRAG=FAIL");
  process.exitCode = ok ? 0 : 1;
} finally {
  ws?.close();
  app.kill();
}
