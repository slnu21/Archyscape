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
  await ev(`(() => { window.__dnd = {}; for (const k of ["pointerdown", "dragstart", "dragenter", "dragover", "drop", "dragend"]) addEventListener(k, () => (window.__dnd[k] = (window.__dnd[k] ?? 0) + 1), true); })()`);
  const g = await ev(`(() => {
    const dpr = devicePixelRatio, bx = (outerWidth - innerWidth) / 2, top = outerHeight - innerHeight - bx;
    const it = document.querySelector('#palette .item[data-type="server"]') ?? document.querySelector('.item[draggable]');
    const a = it.getBoundingClientRect(), c = document.getElementById('cv').getBoundingClientRect();
    const toS = (x, y) => [Math.round((screenX + bx + x) * dpr), Math.round((screenY + top + y) * dpr)];
    return { focus: toS(c.left + c.width * 0.5, c.top + c.height - 30), from: toS(a.left + a.width / 2, a.top + a.height / 2), to: toS(c.left + c.width * 0.75, c.top + 120), type: it.dataset.type };
  })()`);
  const ps = `
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class M { [DllImport("user32.dll")] public static extern bool SetCursorPos(int x,int y);
[DllImport("user32.dll")] public static extern void mouse_event(uint f,uint x,uint y,uint d,UIntPtr e);
[DllImport("user32.dll")] public static extern bool SetProcessDPIAware(); }
"@
[M]::SetProcessDPIAware() | Out-Null
# 새로 띄운 창이 다른 창 뒤에 있으면 마우스가 앱에 닿지 않는다 — 앞으로 가져온다
(New-Object -ComObject WScript.Shell).AppActivate(${app.pid}) | Out-Null; Start-Sleep -m 300
$c=@(${g.focus}); $f=@(${g.from}); $t=@(${g.to})
# 먼저 캔버스 빈 곳(배지 위쪽 여백)을 한 번 눌러 창을 앞으로 — 활성화 클릭이 끌기 시작을 삼키지 않게
[M]::SetCursorPos($c[0],$c[1]) | Out-Null; Start-Sleep -m 150
[M]::mouse_event(2,0,0,0,[UIntPtr]::Zero); [M]::mouse_event(4,0,0,0,[UIntPtr]::Zero); Start-Sleep -m 400
[M]::SetCursorPos($f[0],$f[1]) | Out-Null; Start-Sleep -m 200
[M]::mouse_event(2,0,0,0,[UIntPtr]::Zero); Start-Sleep -m 150
# 끌기 문턱을 천천히 넘긴다
for($i=1;$i -le 6;$i++){ [M]::SetCursorPos($f[0]+2*$i,$f[1]) | Out-Null; Start-Sleep -m 40 }
for($i=1;$i -le 25;$i++){ [M]::SetCursorPos([int]($f[0]+($t[0]-$f[0])*$i/25),[int]($f[1]+($t[1]-$f[1])*$i/25)) | Out-Null; Start-Sleep -m 30 }
Start-Sleep -m 200
[M]::mouse_event(4,0,0,0,[UIntPtr]::Zero); Start-Sleep -m 400`;
  spawnSync("powershell", ["-NoProfile", "-Command", ps], { stdio: "inherit" });
  await sleep(500);
  const r = await ev(`(() => { const s = ${S}; const n = s.doc.nodes.at(-1); return s.doc.nodes.length + ' ' + n.type + ' ' + n.layer; })()`);
  console.log("type", g.type, "before", n0, "after", r, "events", JSON.stringify(await ev("window.__dnd")), "focus", await ev("document.hasFocus()"));
  const ok = Number(r.split(" ")[0]) === n0 + 1;
  // 포인터 입력이 아예 안 닿았으면 앱 문제가 아니라 창이 뒤에 있던 것 — 판정 불가로 따로 알린다
  const reached = !!(await ev("window.__dnd.pointerdown"));
  console.log(ok ? "OSDRAG=OK" : reached ? "OSDRAG=FAIL" : "OSDRAG=NOINPUT (창이 앞에 없어 마우스가 앱에 닿지 않음 — 다시 실행)");
  process.exitCode = ok ? 0 : reached ? 1 : 2;
} finally {
  ws?.close();
  app.kill();
}
