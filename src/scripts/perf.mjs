// 규모·성능 측정 — 요소 수를 늘린 문서를 릴리스 exe 에 넣고 열기·끌기·레이어 전환·분해도·영향 분석·내보내기 시간을 잰다.
// 사용: node scripts/perf.mjs [exe] [--sizes 60,500,2000,5000]
// 숫자는 이 PC 기준의 상대값이다(같은 PC 에서 고치기 전후를 비교할 때 쓴다). 상태 폴더는 임시.

import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const exe = args.find((a) => a.endsWith(".exe")) ?? "D:/build/archyscape/release/archyscape.exe";
const sizes = (args.includes("--sizes") ? args[args.indexOf("--sizes") + 1] : "60,500,2000,5000").split(",").map(Number);
const PORT = 9337;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const S = "window.__archyscape.getState()";

/**
 * 요소 약 n 개짜리 문서 — 전산실(L0) › 랙(L1, 호스트 8대) › VM 3대(L2) › 서비스 1개(L3).
 * 랙 하나가 요소 약 33개. 호스트–스위치 연결선, VM→호스트·서비스→VM 관계 포함.
 */
export function synthDoc(n) {
  const racks = Math.max(1, Math.round(n / 33));
  const cols = Math.ceil(Math.sqrt(racks));
  const RW = 520, RH = 700;
  const nodes = [], edges = [], links = [];
  const W = cols * RW + 80, H = Math.ceil(racks / cols) * RH + 80;
  nodes.push({ id: "room", layer: "L0", type: "zone", name: "전산실", x: 20, y: 20, w: W, h: H });
  nodes.push({ id: "core", layer: "L1", type: "switch", name: "코어 스위치", x: W / 2, y: 0 });
  for (let r = 0; r < racks; r++) {
    const ox = 60 + (r % cols) * RW, oy = 60 + Math.floor(r / cols) * RH;
    const rack = `rack-${r}`;
    nodes.push({ id: rack, layer: "L1", type: "rack", name: `Rack ${r}`, x: ox, y: oy, w: RW - 40, h: RH - 40 });
    nodes.push({ id: `tor-${r}`, layer: "L1", type: "switch", name: `ToR ${r}`, x: ox + 240, y: oy + 40, parent: rack });
    edges.push({ id: `e-up-${r}`, from: `tor-${r}`, to: "core", kind: "network" });
    for (let h = 0; h < 8; h++) {
      const host = `h-${r}-${h}`, hx = ox + 120 + (h % 2) * 240, hy = oy + 130 + Math.floor(h / 2) * 140;
      nodes.push({ id: host, layer: "L1", type: "server", name: `host-${r}-${h}`, sub: "2U · 256GB", x: hx, y: hy, parent: rack, attrs: [{ key: "IP", value: `10.${r % 250}.${h}.1` }] });
      edges.push({ id: `e-${host}`, from: host, to: `tor-${r}`, kind: "network" });
      // VM 3대 — 호스트 위에 겹쳐 놓고 앵커 관계
      for (let v = 0; v < 3; v++) {
        const vm = `vm-${r}-${h}-${v}`;
        nodes.push({ id: vm, layer: "L2", type: "vm", name: `vm-${r}-${h}-${v}`, x: hx + (v - 1) * 8, y: hy + (v - 1) * 8 });
        links.push({ id: `pl-${vm}`, from: vm, to: host, kind: "runs-on" });
      }
      const svc = `svc-${r}-${h}`;
      nodes.push({ id: svc, layer: "L3", type: "service", name: `svc-${r}-${h}`, x: hx, y: hy });
      links.push({ id: `l-${svc}`, from: svc, to: `vm-${r}-${h}-0`, kind: "runs-on" });
    }
  }
  return {
    schema: "archyscape/0.1",
    title: `성능 ${n}`,
    layers: [
      { id: "L0", name: "건물", kind: "site" },
      { id: "L1", name: "장비", kind: "infra" },
      { id: "L2", name: "가상화", kind: "virtual" },
      { id: "L3", name: "서비스", kind: "service" },
    ],
    nodes,
    edges,
    links,
    scenarios: [],
  };
}

async function cdp() {
  let target;
  for (let i = 0; i < 80 && !target; i++) {
    try {
      target = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === "page");
    } catch {
      /* 아직 */
    }
    if (!target) await sleep(250);
  }
  if (!target) throw new Error("CDP 에 붙지 못했어요");
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pending = new Map();
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    pending.get(d.id)?.(d);
    pending.delete(d.id);
  };
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const evaluate = async (expr) => {
    const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 300));
    return r.result?.result?.value;
  };
  return { ws, send, evaluate };
}

/** 문서 전체가 캔버스에 들어오는 배율로 — 화면 맞춤과 같은 상황 */
export const FIT = `(() => { const s = ${S}; const r = document.getElementById("cv").getBoundingClientRect(); const G = new Set(["rack", "zone", "zoneDashed", "cluster"]);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const n of s.doc.nodes) { const w = n.w ?? 150, h = n.h ?? 52; const b = G.has(n.type) ? [n.x, n.y, n.x + w, n.y + h] : [n.x - w / 2, n.y - h / 2, n.x + w / 2, n.y + h / 2]; x0 = Math.min(x0, b[0]); y0 = Math.min(y0, b[1]); x1 = Math.max(x1, b[2]); y1 = Math.max(y1, b[3]); }
  const k = Math.min(r.width / (x1 - x0), r.height / (y1 - y0)) * 0.95; s.set({ view: { k, x: -x0 * k + 10, y: -y0 * k + 10 } }); return Math.round(k * 100) / 100; })()`;

// 상태를 바꾸고 화면이 두 번 그려질 때까지(ms)
const timed = (body) => `(async () => { const t = performance.now(); ${body}; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); return Math.round(performance.now() - t); })()`;
const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];

// 다른 스크립트가 synthDoc 만 가져다 쓸 때는 측정하지 않는다
async function main() {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), "archyscape-perf-"));
  const app = spawn(exe, [], { env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORT}`, ARCHYSCAPE_STATE_DIR: stateDir }, stdio: "ignore" });
  const rows = [];
  try {
    const { ws, send, evaluate } = await cdp();
    for (let i = 0; i < 40 && !(await evaluate("!!window.__archyscape").catch(() => false)); i++) await sleep(250);
    await sleep(800);
    for (const n of sizes) {
      const doc = synthDoc(n);
      const json = JSON.stringify(doc);
      await evaluate(`window.__perfDoc = ${json}`);
      const row = { n: doc.nodes.length, kb: Math.round(json.length / 1024) };
      row.open = await evaluate(timed(`${S}.load(window.__perfDoc, null); ${S}.set({ mode: "edit", layer: "L1", sel: null, impact: null })`));
      row.dom = await evaluate(`document.querySelectorAll("svg *").length`);
      // 화면 맞춤 상태에서 호스트 하나를 끌기 — 움직임 한 번당 다음 그림까지(중앙값)
      // 전체가 보이게 맞춘다(키 입력은 포커스에 따라 빠질 수 있어 직접 계산)
      row.k = await evaluate(FIT);
      await sleep(300);
      const c = await evaluate(`(() => { const r = document.querySelector('#scene [data-id="h-0-0"] .card').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
      const mouse = (type, x, y) => send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1 });
      await mouse("mousePressed", c.x, c.y);
      const frames = [];
      for (let i = 1; i <= 15; i++) {
        const t = Date.now();
        await mouse("mouseMoved", c.x + i * 3, c.y);
        await evaluate("new Promise((r) => requestAnimationFrame(() => r()))");
        frames.push(Date.now() - t);
      }
      const t0 = Date.now();
      await mouse("mouseReleased", c.x + 45, c.y);
      await evaluate("new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))");
      row.dragMove = med(frames);
      row.drop = Date.now() - t0;
      row.layer = await evaluate(timed(`${S}.setLayer("L2")`));
      row.explode = await evaluate(timed(`${S}.set({ mode: "explode" })`));
      await evaluate(timed(`${S}.set({ mode: "edit", layer: "L1" })`));
      // 확대(배율 1)해서 일부만 볼 때의 레이어 전환 — 화면 밖 생략이 듣는 경우
      await evaluate(`${S}.set({ layer: "L1", view: { k: 1, x: 0, y: 0 } })`);
      await sleep(200);
      row.layerZoom = await evaluate(timed(`${S}.setLayer("L2")`));
      await evaluate(timed(`${S}.setLayer("L1")`));
      await evaluate(FIT);
      await sleep(200);
      row.impact = await evaluate(timed(`${S}.set({ impact: "core" })`));
      await evaluate(timed(`${S}.set({ impact: null })`));
      // 내보내기 — 창을 열고 탭을 그릴 때까지
      const press = async (sel) => {
        const p = await evaluate(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
        await mouse("mousePressed", p.x, p.y);
        await mouse("mouseReleased", p.x, p.y);
      };
      const wait = async (expr) => { const t = Date.now(); for (let i = 0; i < 400 && !(await evaluate(expr).catch(() => false)); i++) await sleep(25); return Date.now() - t; };
      await press("#bExport");
      await press('[data-tab="md"]');
      row.md = await wait(`!!document.getElementById("mBody")?.textContent`);
      await evaluate("window.__archyscapeImage = undefined; window.__archyscapeViewer = undefined");
      await press('[data-tab="image"]');
      row.image = await wait("!!window.__archyscapeImage && window.__archyscapeImage.svg().length > 0");
      await press('[data-tab="viewer"]');
      row.viewer = await wait("!!window.__archyscapeViewer && window.__archyscapeViewer.html().length > 0");
      row.viewerKb = Math.round((await evaluate("window.__archyscapeViewer.html().length")) / 1024);
      await send("Input.dispatchKeyEvent", { type: "rawKeyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
      await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
      await sleep(200);
      row.heapMb = Math.round((await evaluate("performance.memory?.usedJSHeapSize ?? 0")) / 1048576);
      rows.push(row);
      console.log(JSON.stringify(row));
    }
    ws.close();
  } finally {
    app.kill();
  }
  console.log("\n| 요소 | 배율 | 파일 KB | 열기 ms | SVG 요소 | 끌기 한 번 ms | 놓기 ms | 레이어 전환 ms | 확대 상태 전환 ms | 분해도 ms | 영향 분석 ms | MD ms | 이미지 ms | 뷰어 ms | 뷰어 KB | 힙 MB |");
  console.log("|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|");
  for (const r of rows) console.log(`| ${r.n} | ${r.k} | ${r.kb} | ${r.open} | ${r.dom} | ${r.dragMove} | ${r.drop} | ${r.layer} | ${r.layerZoom} | ${r.explode} | ${r.impact} | ${r.md} | ${r.image} | ${r.viewer} | ${r.viewerKb} | ${r.heapMb} |`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
