// 통합 테스트 — 릴리스 exe 를 띄우고 WebView2 원격 디버깅(CDP)으로 화면을 조작·검사한다(Queuey 방식).
// 사용: node scripts/e2e.mjs [exe] [--shot <png>]
//
// - 디버그 exe 는 dev 서버(1480)를 띄우므로 릴리스 exe 로 돈다: `npx tauri build --no-bundle`.
// - Archyscape 가 이미 떠 있으면 먼저 끌 것.

import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const args = process.argv.slice(2);
const exe = args.find((a) => a.endsWith(".exe")) ?? "D:/build/archyscape/release/archyscape.exe";
const shotAt = args.includes("--shot") ? args[args.indexOf("--shot") + 1] : null;
const PORT = 9334;
const here = path.dirname(fileURLToPath(import.meta.url));
let failures = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function check(name, ok, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  — ${detail}`}`);
  if (!ok) failures++;
}

async function cdp(port = PORT) {
  let target;
  for (let i = 0; i < 80 && !target; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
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

/** 내보낸 뷰어 HTML 을 실제 브라우저(헤드리스 Edge)로 — 따로 디버깅 포트·프로필 */
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
let edgePort = 9340;
async function openEdge(url) {
  const port = edgePort++;
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "archyscape-edge-"));
  const proc = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--no-first-run", "--window-size=1400,900", url], { stdio: "ignore" });
  const { ws, evaluate } = await cdp(port);
  return {
    evaluate,
    close: async () => {
      ws.close();
      // Edge 는 자식 프로세스를 여럿 띄운다 — 트리째 끈다(부모만 끄면 프로필 폴더를 잡고 남는다)
      spawnSync("taskkill", ["/PID", String(proc.pid), "/T", "/F"], { stdio: "ignore" });
      await sleep(300);
      try {
        fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
      } catch {
        /* 임시 폴더 — 못 지워도 테스트 결과와 무관 */
      }
    },
  };
}

const until = async (fn, ms = 6000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    // 페이지가 아직 안 떴으면 평가가 던진다 — 기다린다
    if (await fn().catch(() => false)) return true;
    await sleep(150);
  }
  return false;
};

// ── 입력 도우미 ── (CDP 좌표 = CSS px)
const S = "window.__archyscape.getState()";
function io(send, evaluate) {
  const mouse = (type, x, y, extra = {}) => send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1, ...extra });
  const click = async (x, y) => {
    await mouse("mousePressed", x, y);
    await mouse("mouseReleased", x, y);
    await sleep(60);
  };
  const dragTo = async (x0, y0, x1, y1, steps = 8) => {
    await mouse("mousePressed", x0, y0);
    for (let i = 1; i <= steps; i++) await mouse("mouseMoved", x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps);
    await mouse("mouseReleased", x1, y1);
    await sleep(80);
  };
  const key = async (key, mods = 0, code) => {
    const text = key.length === 1 ? key : undefined;
    const vk = { Delete: 46, PageUp: 33, PageDown: 34, Escape: 27, " ": 32, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Tab: 9, Enter: 13 }[key] ?? (key.length === 1 ? key.toUpperCase().charCodeAt(0) : 0);
    await send("Input.dispatchKeyEvent", { type: "rawKeyDown", key, code: code ?? key, windowsVirtualKeyCode: vk, modifiers: mods });
    if (text && !mods) await send("Input.dispatchKeyEvent", { type: "char", text, key });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key, code: code ?? key, windowsVirtualKeyCode: vk, modifiers: mods });
    await sleep(60);
  };
  /** 화면에서 요소 중심(CSS px) */
  // 그려질 때까지 잠깐 기다린다 — 없으면 어떤 선택자인지 알리고 멈춘다
  const center = async (sel) => {
    for (let i = 0; i < 20; i++) {
      const c = await evaluate(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; if (e.closest("#panel")) e.scrollIntoView({ block: "nearest" }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
      if (c) return c;
      await sleep(100);
    }
    throw new Error(`화면에 없음: ${sel}`);
  };
  /** React 제어 입력에 값 넣기 */
  const typeInto = (sel, value) =>
    evaluate(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); const proto = e instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(e, ${JSON.stringify(value)}); e.dispatchEvent(new Event(e instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true })); })()`);
  return { mouse, click, dragTo, key, center, typeInto };
}
const CTRL = 2, SHIFT = 8;

// 각 단계 작업이 여기에 시나리오를 더한다. ctx = { evaluate, send, tmp }
const suites = [
  async ({ evaluate }) => {
    // 파일 연결처럼 경로를 인자로 받아 연다(한글·공백 경로)
    check("인자로 받은 문서 파일을 연다", await until(async () => String(await evaluate(`${S}.filePath`)).endsWith("본사 인프라.archyscape"), 8000));
    check("창 제목에 파일 이름", String(await evaluate("document.title")) === "본사 인프라.archyscape — Archyscape", await evaluate("document.title"));
    // 연 뒤 다음 프레임에 화면 맞춤이 한 번 더 일어난다 — 화면이 멈출 때까지 기다려야 좌표로 누르는 다음 단계가 빗나가지 않는다
    let last = "";
    await until(async () => {
      const v = JSON.stringify(await evaluate(`${S}.view`));
      const same = v === last;
      last = v;
      return same;
    }, 3000);
    check("예제 문서가 열려 있다(4레이어)", (await evaluate(`${S}.doc.layers.length`)) === 4);
  },

  // editor-canvas
  async ({ send, evaluate }) => {
    const { click, dragTo, key, center, typeInto } = io(send, evaluate);
    check("L1 에 노드 카드 9 + 그룹 1", (await evaluate(`document.querySelectorAll('#scene .node').length + '/' + document.querySelectorAll('#scene .grp').length`)) === "9/1");
    check("아래 레이어(L0)가 비춰 보인다", (await evaluate(`document.querySelectorAll('#ghost .grp').length`)) === 4);

    // 드래그 → 이동, 랙 밖으로 빼면 소속 해제, undo 로 복구
    const h = await center('#scene [data-id="host-01"] .card');
    const k = await evaluate(`${S}.view.k`);
    await dragTo(h.x, h.y, h.x - 360 * k, h.y);
    const moved = await evaluate(`(() => { const n = ${S}.doc.nodes.find(n => n.id === 'host-01'); return { x: n.x, parent: n.parent ?? null }; })()`);
    check("노드를 끌면 격자에 맞춰 이동하고 랙 밖이면 소속이 풀린다", moved.x === 170 && moved.parent === null, JSON.stringify(moved));
    await key("z", CTRL);
    const back = await evaluate(`(() => { const n = ${S}.doc.nodes.find(n => n.id === 'host-01'); return n.x + '/' + n.parent; })()`);
    check("Ctrl+Z 로 되돌린다", back === "530/rack-a", back);
    await key("y", CTRL);
    check("Ctrl+Y 로 다시", (await evaluate(`${S}.doc.nodes.find(n => n.id === 'host-01').x`)) === 170);
    await key("z", CTRL);

    // 그룹을 끌면 자식도 함께
    const rack = await center('#scene [data-id="rack-a"] .glabel');
    await dragTo(rack.x, rack.y, rack.x, rack.y + 40 * k);
    check("랙을 끌면 안의 서버도 함께", (await evaluate(`${S}.doc.nodes.find(n => n.id === 'host-02').y`)) === 475);
    await key("z", CTRL);

    // 팔레트 드롭(HTML5 DnD 는 CDP 로 흉내 — DataTransfer 이벤트)
    const before = await evaluate(`${S}.doc.nodes.length`);
    await evaluate(`(() => { const cv = document.getElementById('cv'); const r = cv.getBoundingClientRect(); const dt = new DataTransfer(); dt.setData('text/plain', 'server');
      const v = ${S}.view; const x = r.left + v.x + 640 * v.k, y = r.top + v.y + 520 * v.k;
      cv.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: x, clientY: y, bubbles: true, cancelable: true })); })()`);
    const added = await evaluate(`(() => { const s = ${S}; const n = s.doc.nodes.at(-1); return { len: s.doc.nodes.length, layer: n.layer, parent: n.parent ?? null, sel: s.sel?.id }; })()`);
    check("팔레트에서 놓으면 현재 레이어에 추가되고 놓인 그룹에 소속", added.len === before + 1 && added.layer === "L1" && added.parent === "rack-a" && added.sel === "server-1", JSON.stringify(added));

    // 이름 바꾸기(패널) — 글자 입력은 되돌릴 지점 하나로
    await typeInto("#pName", "백업 서버");
    await typeInto("#pName", "백업 서버 B");
    check("패널에서 이름을 바꾸면 캔버스에 반영", await until(async () => (await evaluate(`document.querySelector('#scene [data-id="server-1"] .nm').textContent`)) === "백업 서버 B"));

    // 삭제
    await click(10, 10); // 포커스를 입력란에서 빼기(헤더 빈 곳)
    await evaluate(`${S}.select({ type: 'node', id: 'server-1' })`);
    await key("Delete");
    check("Delete 로 선택 노드 삭제", (await evaluate(`${S}.doc.nodes.some(n => n.id === 'server-1')`)) === false);

    // 연결 도구
    await key("c");
    const a = await center('#scene [data-id="ws-01"] .card');
    const b = await center('#scene [data-id="rtr"] .card');
    await click(a.x, a.y);
    await click(b.x, b.y);
    const edge = await evaluate(`(() => { const e = ${S}.doc.edges.at(-1); return e.from + '>' + e.to + ':' + e.kind; })()`);
    check("연결 도구로 두 노드를 이으면 레이어 기본 종류(network)", edge === "ws-01>rtr:network", edge);
    await key("v");
    await key("z", CTRL);

    // 레이어 전환
    await key("PageUp");
    check("PageUp 으로 위 레이어", (await evaluate(`${S}.layer`)) === "L2" && (await evaluate(`document.getElementById('badgeLayer').textContent`)).includes("가상화"));
    await key("PageDown");

    // 영향 분석
    await evaluate(`${S}.select({ type: 'node', id: 'ups-1' })`);
    await sleep(50);
    const imp = await center("#pImpact");
    await click(imp.x, imp.y);
    check("UPS-1 영향 분석 → L1 에 영향 카드 4(호스트 2·스토리지·UPS)", (await evaluate(`document.querySelectorAll('#scene .node.imp').length`)) === 4);
    await key("Escape");
  },

  // layer-nav + flow-playback
  async ({ send, evaluate, tmp }) => {
    const { click, key, center, mouse, dragTo, typeInto } = io(send, evaluate);
    // 레이어 간 관계 — 아래 레이어 어디든(L3 → L1 건너뛰기)
    await evaluate(`${S}.set({ layer: 'L3', sel: { type: 'node', id: 'svc-web' } })`);
    await sleep(120);
    const groups = await evaluate(`[...document.querySelectorAll('#pLinkTo optgroup')].map(g => g.label.split(' ')[0]).join(',')`);
    check("관계 대상: 아래 레이어 전부(가까운 것부터)", groups === "L2,L1,L0", groups);
    await typeInto("#pLinkTo", "ups-1");
    await sleep(60);
    check("관계 종류를 대상에 맞춰 제안", (await evaluate(`document.querySelector('#pLinkKind').value`)) !== "", "");
    const addBtn = await center("#pLinkAdd");
    await click(addBtn.x, addBtn.y);
    check("L3 → L1 관계를 만든다", (await evaluate(`${S}.doc.links.some(l => l.from === 'svc-web' && l.to === 'ups-1')`)) === true);
    await evaluate(`${S}.undo()`);
    await evaluate(`${S}.set({ sel: null })`);
    // 네비게이터 판 클릭
    const plane = await center('#navsvg [data-layer="L3"] .npl');
    await click(plane.x, plane.y);
    check("네비게이터 판을 누르면 그 레이어로", (await evaluate(`${S}.layer`)) === "L3");

    // 영향 배지
    await evaluate(`${S}.set({ impact: 'ups-1' })`);
    await sleep(80);
    check("영향 분석 중 네비게이터에 레이어별 개수 배지(3장)", (await evaluate(`document.querySelectorAll('#navsvg .ib').length`)) === 3);
    await evaluate(`${S}.set({ impact: null })`);

    // 분해도 ↔ 편집
    await key("e");
    check("E 로 분해도(4평면·관계선 16)", (await evaluate(`document.querySelectorAll('#ex .eplane').length + '/' + document.querySelectorAll('#ex .elink').length`)) === "4/16");
    // 판이 겹치지 않게 — 바로 위 판이 아래 판 높이의 절반 넘게 덮지 않는다
    const overlap = await evaluate(`(() => { const r = (id) => document.querySelector('#ex [data-layer="' + id + '"] .pl').getBoundingClientRect(); const a = r("L1"), b = r("L2"); return (b.bottom - a.top) / a.height; })()`);
    check("분해도 판 겹침이 절반 미만", overlap < 0.5, String(overlap));
    // 아이콘·이름이 타일에 붙어 있다(아이콘 아래 끝이 타일 안)
    const stuck = await evaluate(`(() => { const g = document.querySelector('#ex [data-id="vm-db"]'); const t = g.querySelector('.etile').getBoundingClientRect(), i = g.querySelector('.eicon').getBoundingClientRect(); return i.bottom > t.top && i.bottom <= t.bottom; })()`);
    check("분해도 아이콘이 타일 위에 붙는다", stuck === true);
    // 휠 확대 · 빈 곳 끌어 이동 · 빈 곳 두 번 = 맞춤
    const vbw = () => evaluate(`document.querySelector('#ex').viewBox.baseVal.width`);
    const vbx = () => evaluate(`document.querySelector('#ex').viewBox.baseVal.x`);
    const w0 = await vbw();
    const box0 = await evaluate(`(() => { const r = document.querySelector('#ex').getBoundingClientRect(); return { x: r.right - 40, y: r.top + r.height * 0.45 }; })()`); // 오른쪽 가장자리 — 왼쪽 아래는 타임라인
    await send("Input.dispatchMouseEvent", { type: "mouseWheel", x: box0.x - 300, y: box0.y, deltaX: 0, deltaY: -400 });
    await sleep(120);
    const w1 = await vbw();
    check("분해도 휠로 확대", w1 < w0 * 0.8, `${w0} → ${w1}`);
    const x1 = await vbx();
    await dragTo(box0.x, box0.y, box0.x - 120, box0.y);
    check("분해도 빈 곳 끌어 이동(선택·레이어 그대로)", (await vbx()) > x1 + 20 && (await evaluate(`${S}.mode`)) === "explode", `${x1} → ${await vbx()}`);
    await mouse("mousePressed", box0.x, box0.y, { clickCount: 1 });
    await mouse("mouseReleased", box0.x, box0.y, { clickCount: 1 });
    await mouse("mousePressed", box0.x, box0.y, { clickCount: 2 });
    await mouse("mouseReleased", box0.x, box0.y, { clickCount: 2 });
    await sleep(100);
    check("분해도 빈 곳 두 번 = 맞춤", Math.abs((await vbw()) - w0) < 1);
    const tile = await center('#ex [data-id="vm-db"] .etile');
    await click(tile.x, tile.y);
    check("분해도에서 요소를 누르면 선택되고 그 레이어가 강조", (await evaluate(`${S}.sel?.id + '/' + ${S}.layer`)) === "vm-db/L2");
    const lbl = await center('#ex [data-layer="L0"] .elabel');
    await click(lbl.x, lbl.y);
    check("평면 이름을 누르면 그 레이어 편집으로", (await evaluate(`${S}.mode + '/' + ${S}.layer`)) === "edit/L0");

    // 단계 하나: 레이어 간 이동(host-01 → vm-web) 은 도착 레이어로 넘어가고 도착 표시
    await evaluate(`${S}.set({ scenario: 's1', step: -1, playing: false })`);
    await evaluate(`document.querySelector('#chips [data-step="4"]').scrollIntoView({ inline: 'nearest' })`); // 칩에 출발→도착이 함께 나와 넓다
    const chip = await center('#chips [data-step="4"]');
    await click(chip.x, chip.y);
    check("레이어 간 단계를 고르면 도착 레이어(L2)로", (await evaluate(`${S}.layer`)) === "L2");
    check("잠시 뒤 도착 노드에 도착 표시", await until(async () => (await evaluate(`${S}.pulse`)) === "vm-web", 2000));

    // 같은 레이어 단계는 점이 경로를 따라 움직인다
    await evaluate(`document.querySelector('#chips [data-step="1"]').scrollIntoView({ inline: 'nearest' })`);
    const chip2 = await center('#chips [data-step="1"]');
    await click(chip2.x, chip2.y);
    await sleep(250);
    check("같은 레이어 단계에서 흐름 점이 보인다", (await evaluate(`[...document.querySelectorAll('#cv .flowdot > g')].some(g => g.style.display !== "none")`)) === true);
    check("지나는 연결이 강조된다", (await evaluate(`document.querySelectorAll('#scene .edge.flowing').length`)) === 1);

    // 전체 재생(Space) — 끝까지 가면 멈춘다
    await evaluate(`${S}.set({ step: -1 })`);
    await key(" ");
    check("Space 로 재생 시작", (await evaluate(`${S}.playing`)) === true);
    let t0 = Date.now();
    check("끝까지 재생하면 마지막 단계에서 멈춘다", await until(async () => (await evaluate(`${S}.playing + '/' + ${S}.step`)) === "false/9", 20000), await evaluate(`${S}.playing + '/' + ${S}.step`));
    const t1x = Date.now() - t0;

    // 배속 — 1× → 1.5× → 2×: 같은 시나리오가 눈에 띄게 빨리 끝난다, 다시 켜도 기억
    const sp = await center("#bSpeed");
    await click(sp.x, sp.y);
    await click(sp.x, sp.y);
    check("배속 단추 1× → 1.5× → 2×", (await evaluate(`document.getElementById("bSpeed").textContent`)) === "2×");
    await evaluate(`${S}.set({ step: -1 })`);
    await key(" ");
    t0 = Date.now();
    await until(async () => (await evaluate(`${S}.playing + '/' + ${S}.step`)) === "false/9", 20000);
    const t2x = Date.now() - t0;
    check("2× 는 1× 보다 빨리 끝난다", t2x < t1x * 0.7, `1× ${t1x}ms · 2× ${t2x}ms`);
    check("배속은 설정 파일에 남는다", await until(async () => JSON.parse(fs.readFileSync(path.join(tmp, "state", "prefs.json"), "utf8")).playSpeed === 2, 2000));
    await click(sp.x, sp.y);
    await click(sp.x, sp.y);
    check("2× → 0.5× → 1× 로 돈다", (await evaluate(`document.getElementById("bSpeed").textContent`)) === "1×");

    // 분해도에서도 재생
    await key("e");
    const c0 = await center('#chips [data-step="0"]');
    await click(c0.x, c0.y);
    await sleep(250);
    check("분해도에서 흐름 점이 움직인다", (await evaluate(`[...document.querySelectorAll('#ex .flowdot > g')].some(g => g.style.display !== "none")`)) === true);

    // 확대해 둔 채 재생하면 점을 따라 화면이 움직인다(점 따라가기 켬 = 기본)
    check("분해도 바에 점 따라가기(기본 켬)", (await evaluate(`document.getElementById("followDot")?.checked`)) === true);
    const exr = await evaluate(`(() => { const r = document.getElementById("ex").getBoundingClientRect(); return { x: r.x + r.width * 0.5, y: r.y + r.height * 0.4 }; })()`);
    await send("Input.dispatchMouseEvent", { type: "mouseWheel", x: exr.x, y: exr.y, deltaX: 0, deltaY: -900 });
    await sleep(150);
    const vbNow = () => evaluate(`(() => { const b = document.getElementById("ex").viewBox.baseVal; return { x: b.x, y: b.y, w: b.width, h: b.height }; })()`);
    const vbA = await vbNow();
    await evaluate(`document.querySelector('#chips [data-step="3"]').scrollIntoView({ inline: 'nearest' })`);
    const c3 = await center('#chips [data-step="3"]');
    await click(c3.x, c3.y);
    await until(async () => (await evaluate(`${S}.pulse`)) === "host-01", 3000);
    await sleep(200);
    const vbB = await vbNow();
    const dot = await evaluate(`(() => { const [a, b] = ${JSON.stringify(["sw-core", "host-01"])}; const c = [...document.querySelectorAll('#ex .flowdot circle.dot')][0]; return { x: +c.getAttribute("cx"), y: +c.getAttribute("cy") }; })()`);
    const near = Math.abs(dot.x - (vbB.x + vbB.w / 2)) < vbB.w * 0.2 && Math.abs(dot.y - (vbB.y + vbB.h / 2)) < vbB.h * 0.2;
    check("확대 중 재생 — 화면이 점을 따라가 점이 가운데 근처", vbA.w < 1500 && (vbA.x !== vbB.x || vbA.y !== vbB.y) && vbB.w === vbA.w && near, JSON.stringify({ vbA, vbB, dot }));
    // 끄면 화면은 그대로
    const fd = await center("#followDot");
    await click(fd.x, fd.y);
    check("점 따라가기 끄기 — 설정에 남음", await until(async () => JSON.parse(fs.readFileSync(path.join(tmp, "state", "prefs.json"), "utf8")).followDot === false, 2000));
    await evaluate(`document.querySelector('#chips [data-step="2"]').scrollIntoView({ inline: 'nearest' })`);
    const c2 = await center('#chips [data-step="2"]');
    await click(c2.x, c2.y);
    await until(async () => (await evaluate(`${S}.pulse`)) === "sw-core", 3000);
    await sleep(200);
    const vbC = await vbNow();
    check("체크 상자는 누른 뒤 포커스를 놓는다(단축키가 먹게)", (await evaluate(`document.activeElement?.id ?? ""`)) !== "followDot");
    check("끄면 재생해도 화면이 그대로", vbC.x === vbB.x && vbC.y === vbB.y, JSON.stringify({ vbB, vbC }));
    await click(fd.x, fd.y);
    await evaluate(`document.getElementById("ex").dispatchEvent(new MouseEvent("dblclick", { bubbles: true }))`);
    await key("e");

    // 시나리오 만들기 = 바로 ● 기록: 요소를 차례로 고르면 단계(레이어 간 포함), 연결을 고르면 그 연결
    const nb = await center("#bNewSc");
    await click(nb.x, nb.y);
    check("새 시나리오는 바로 기록 중", (await evaluate(`!!document.querySelector('#bRec.on')`)) === true);
    await evaluate(`${S}.set({ layer: 'L3', sel: { type: 'node', id: 'user' } })`);
    await sleep(50);
    check("첫 요소는 출발점 — 기록 중 안내에 이름", String(await evaluate(`document.querySelector('#tlRec')?.textContent`)).includes("임직원"));
    await evaluate(`${S}.set({ layer: 'L1', sel: { type: 'node', id: 'ws-01' } })`);
    await sleep(50);
    await evaluate(`${S}.set({ sel: { type: 'edge', id: 'e2' } })`);
    await sleep(50);
    const steps = await evaluate(`(() => { const s = ${S}; return s.doc.scenarios.find(x => x.id === s.scenario).steps.map(t => t.from + '>' + t.to).join(','); })()`);
    check("요소·연결을 골라 단계를 기록(레이어 간 포함)", steps === "user>ws-01,sw-acc>sw-core", steps);
    check("칩에 출발 → 도착", String(await evaluate(`document.querySelector('#chips [data-step="0"]').textContent`)).includes("→"));
    // 분해도에서 타일을 눌러도 이어진다
    await key("e");
    const vt = await center('#ex [data-id="vm-web"] .etile');
    await click(vt.x, vt.y);
    const last = await evaluate(`(() => { const s = ${S}; return s.doc.scenarios.find(x => x.id === s.scenario).steps.at(-1); })()`);
    check("분해도에서 누른 요소도 단계로(sw-core → VM web-01)", last?.from === "sw-core" && last?.to === "vm-web", JSON.stringify(last));
    await key("e");
    await key("Escape");
    check("Esc 로 기록 끝", (await evaluate(`!!document.querySelector('#bRec.on')`)) === false);
    await evaluate(`${S}.set({ sel: { type: 'node', id: 'user' } })`);
    await sleep(50);
    check("기록이 끝나면 골라도 단계가 늘지 않는다", (await evaluate(`(() => { const s = ${S}; return s.doc.scenarios.find(x => x.id === s.scenario).steps.length; })()`)) === 3);
    await evaluate(`${S}.set({ sel: null })`);
    const x = await center('#chips [data-step="0"] .cx');
    await click(x.x, x.y);
    check("단계 삭제", (await evaluate(`(() => { const s = ${S}; return s.doc.scenarios.find(x => x.id === s.scenario).steps.length; })()`)) === 2);
  },

  // file-io — 대화상자는 CDP 로 못 누르므로, 경로가 정해진 문서의 Ctrl+S 와 커맨드 오류 경로를 본다
  async ({ send, evaluate, docPath }) => {
    const { click, key, typeInto } = io(send, evaluate);
    await click(10, 10);
    await typeInto("#docTitle", "저장 테스트 문서");
    check("고치면 창 제목에 변경 점", await until(async () => String(await evaluate("document.title")).startsWith("● ")));
    await click(10, 10);
    await key("s", CTRL);
    check("Ctrl+S 로 같은 파일에 저장되고 변경 점이 사라진다", await until(async () => !String(await evaluate("document.title")).startsWith("● "), 4000), await evaluate("document.title"));
    const saved = JSON.parse(fs.readFileSync(docPath, "utf8"));
    check("디스크의 파일에 새 제목·스키마", saved.title === "저장 테스트 문서" && saved.schema === "archyscape/0.1", saved.title);
    check("저장 알림", String(await evaluate(`document.getElementById('toast')?.textContent ?? ''`)).includes("저장했어요"));
    const leftovers = fs.readdirSync(path.dirname(docPath)).filter((n) => n.includes(".tmp-"));
    check("임시 파일이 남지 않는다", leftovers.length === 0, leftovers.join(","));
    const err = await evaluate(`window.__TAURI_INTERNALS__.invoke('read_text_file', { path: 'C:/없는/폴더/x.archyscape' }).then(() => 'ok', (e) => 'err:' + e)`);
    check("없는 파일 읽기는 한국어 오류", String(err).startsWith("err:파일을 열 수 없어요"), err);

    // 내보내기 모달
    const b = await evaluate(`(() => { const r = document.getElementById('bExport').getBoundingClientRect(); return { x: r.left + 5, y: r.top + 5 }; })()`);
    await click(b.x, b.y);
    check("내보내기 Markdown 에 문서 제목과 id", String(await evaluate(`document.getElementById('mBody')?.textContent ?? ''`)).includes("# 저장 테스트 문서 — Archyscape 아키텍처 컨텍스트"));
    await key("Escape");
    check("Esc 로 모달 닫기", (await evaluate(`!!document.getElementById('modal')`)) === false);
  },

  // anchor-snap — 아래 레이어를 보며 정확히 올려 그리기
  async ({ send, evaluate }) => {
    const { mouse, click, dragTo, key, center } = io(send, evaluate);
    await evaluate(`${S}.set({ layer: 'L2', sel: null, ghost: true, refLayer: null, mode: 'edit' })`);
    await sleep(80);
    const links0 = await evaluate(`${S}.doc.links.length`);
    const hist0 = await evaluate(`${S}.history.past.length`);

    // 팔레트 VM 을 아래(L1) host-02 자리 근처에 놓으면 그 중심으로 맞춰지고 runs-on 이 생긴다
    await evaluate(`(() => { const cv = document.getElementById('cv'); const r = cv.getBoundingClientRect(); const dt = new DataTransfer(); dt.setData('text/plain', 'vm');
      const v = ${S}.view; const x = r.left + v.x + 765 * v.k, y = r.top + v.y + 445 * v.k;
      cv.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: x, clientY: y, bubbles: true, cancelable: true })); })()`);
    // host-02 에는 이미 vm-app 이 있다 → 둘이 격자로 나란히 놓이고 host-02 가 커진다(B안)
    const dropped = await evaluate(`(() => { const s = ${S}; const n = s.doc.nodes.at(-1); const l = s.doc.links.at(-1); const h = s.doc.nodes.find(m => m.id === "host-02"); const a = s.doc.nodes.find(m => m.id === "vm-app");
      const inH = (m) => Math.abs(m.x - h.x) < (h.w ?? 150) / 2 && Math.abs(m.y - h.y) < (h.h ?? 52) / 2;
      return l.from + ">" + l.kind + ">" + l.to + " " + (n.id === l.from) + " " + inH(n) + " " + inH(a) + " " + (Math.abs(n.x - a.x) >= 150 || Math.abs(n.y - a.y) >= 52) + " " + (h.w > 150); })()`);
    check("팔레트에서 아래 서버 위에 놓으면 runs-on + 이미 있던 VM 과 격자로(호스트가 커짐)", /^vm-\d+>runs-on>host-02 true true true true true$/.test(dropped), dropped);
    check("관계 추가 알림 — 관계 이름은 사람 말로", String(await evaluate(`document.getElementById('toast')?.textContent ?? ''`)).includes("관계 추가: 실행 위치 →"));
    check("놓기와 관계 추가는 되돌릴 지점 하나", (await evaluate(`${S}.history.past.length`)) === hist0 + 1);
    await key("z", CTRL);
    check("Ctrl+Z 한 번에 요소와 관계가 함께 취소", (await evaluate(`${S}.doc.links.length`)) === links0);

    // 끄는 동안 후보 강조 → 놓으면 다른 호스트로 옮겨 심기(runs-on 교체)
    const k = await evaluate(`${S}.view.k`);
    const vm = await center('#scene [data-id="vm-app"] .card');
    await mouse("mousePressed", vm.x, vm.y);
    for (let i = 1; i <= 8; i++) await mouse("mouseMoved", vm.x - (215 * k * i) / 8, vm.y + 3 * k);
    await sleep(60);
    check("끄는 동안 아래 후보(host-01)가 강조된다", (await evaluate(`document.querySelectorAll('#cv .anchor-hl').length`)) === 1);
    await mouse("mouseReleased", vm.x - 215 * k, vm.y + 3 * k);
    await sleep(80);
    const mig = await evaluate(`(() => { const s = ${S}; const n = s.doc.nodes.find(n => n.id === 'vm-app'); const h = s.doc.nodes.find(m => m.id === "host-01"); const inH = Math.abs(n.x - h.x) < (h.w ?? 150) / 2 && Math.abs(n.y - h.y) < (h.h ?? 52) / 2; return inH + ' ' + s.doc.links.filter(l => l.from === 'vm-app').map(l => l.kind + '>' + l.to).join('|'); })()`);
    check("다른 호스트에 놓으면 그 위에(vm-web 과 격자) runs-on 이 바뀐다", mig === "true runs-on>host-01", mig);
    check("놓은 뒤 강조가 사라진다", (await evaluate(`document.querySelectorAll('#cv .anchor-hl').length`)) === 0);
    await key("z", CTRL);

    // Shift + 끌기 = 자유 배치(관계 없음)
    const vm2 = await center('#scene [data-id="vm-app"] .card');
    await mouse("mousePressed", vm2.x, vm2.y, { modifiers: SHIFT });
    // 격자(10) 경계에 걸치지 않는 거리 — 750 → 540(배율이 바뀌어도 반올림이 흔들리지 않게)
    for (let i = 1; i <= 6; i++) await mouse("mouseMoved", vm2.x - (210 * k * i) / 6, vm2.y + 3 * k, { modifiers: SHIFT });
    await mouse("mouseReleased", vm2.x - 210 * k, vm2.y + 3 * k, { modifiers: SHIFT });
    await sleep(80);
    const free = await evaluate(`(() => { const s = ${S}; const n = s.doc.nodes.find(n => n.id === 'vm-app'); return n.x + ' ' + s.doc.links.filter(l => l.from === 'vm-app').map(l => l.to).join('|'); })()`);
    check("Shift+끌기는 자유 배치(정렬·관계 변경 없음)", free === "540 host-02", free);
    await key("z", CTRL);

    // 위 레이어에 만들기
    await evaluate(`${S}.set({ layer: 'L1', sel: { type: 'node', id: 'host-01' } })`);
    await sleep(60);
    const up = await center("#pAbove");
    await click(up.x, up.y);
    const made = await evaluate(`(() => { const s = ${S}; const n = s.doc.nodes.find(x => x.id === s.sel.id); const l = s.doc.links.at(-1); const h = s.doc.nodes.find(x => x.id === "host-01"); const w = s.doc.nodes.find(x => x.id === "vm-web");
      return s.layer + ' ' + n.type + ' ' + l.kind + '>' + l.to + ' ' + (Math.abs(n.x - h.x) < h.w / 2 && Math.abs(n.y - h.y) < h.h / 2) + ' ' + (Math.abs(n.x - w.x) >= 150 || Math.abs(n.y - w.y) >= 52); })()`);
    // host-01 에는 이미 vm-web 이 있다 → 나란히 격자(호스트가 커짐)
    check("↑ 위 레이어에 만들기 → L2 VM + runs-on, 이미 있던 VM 과 나란히", made === "L2 vm runs-on>host-01 true true", made);
    await key("z", CTRL);
    // ▾ 로 레이어를 건너뛰어 만들기 — 물리 서버 위 서비스 레이어에 컨테이너(Docker)
    await evaluate(`${S}.set({ layer: 'L1', sel: { type: 'node', id: 'host-02' } })`);
    await sleep(60);
    const more = await center("#pAboveMore");
    await click(more.x, more.y);
    check("▾ 위 레이어 고르기 — L2·L3", (await evaluate(`[...document.querySelectorAll("#pAboveMenu [data-layer]")].map(b => b.dataset.layer).join(",")`)) === "L2,L3");
    const l3 = await center('#pAboveMenu [data-layer="L3"]');
    await click(l3.x, l3.y);
    const skip = await evaluate(`(() => { const s = ${S}; const n = s.doc.nodes.find(x => x.id === s.sel.id); const l = s.doc.links.at(-1); return s.layer + ' ' + n.type + ' ' + l.kind + '>' + l.to; })()`);
    check("L3 를 고르면 그 레이어에 컨테이너 + runs-on(물리 서버)", skip === "L3 container runs-on>host-02", skip);
    await key("z", CTRL);

    // 참조 레이어 고르기·끄기, Alt 들여다보기
    await evaluate(`${S}.set({ layer: 'L3', sel: null })`);
    await sleep(60);
    await evaluate(`(() => { const e = document.getElementById('refSel'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(e, 'L1'); e.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await sleep(60);
    check("참조 레이어를 L1 로 고르면 L1 이 비친다", (await evaluate(`document.querySelectorAll('#ghost .node').length`)) === 9);
    await evaluate(`(() => { const e = document.getElementById('refSel'); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(e, 'off'); e.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await sleep(60);
    check("끄기", (await evaluate(`!!document.getElementById('ghost')`)) === false);
    await evaluate(`${S}.set({ ghost: true, refLayer: null })`);
    await send("Input.dispatchKeyEvent", { type: "rawKeyDown", key: "Alt", code: "AltLeft", windowsVirtualKeyCode: 18, modifiers: 1 });
    await sleep(40);
    check("Alt 를 누르는 동안 들여다보기", (await evaluate(`document.body.classList.contains('peek')`)) === true);
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: "Alt", code: "AltLeft", windowsVirtualKeyCode: 18, modifiers: 0 });
    await sleep(40);
    check("Alt 를 떼면 원래대로", (await evaluate(`document.body.classList.contains('peek')`)) === false);
  },

  // multi-select
  async ({ send, evaluate }) => {
    const { mouse, click, dragTo, key, center } = io(send, evaluate);
    const SEL = `(() => { const s = ${S}; return s.sel?.type === "node" ? [s.sel.id, ...s.multi] : []; })()`;
    const node = (id) => evaluate(`(() => { const n = ${S}.doc.nodes.find(n => n.id === ${JSON.stringify(id)}); return n ? n.x + "," + n.y : null; })()`);
    /** 월드 좌표 → 화면 좌표 */
    const scr = (x, y) => evaluate(`(() => { const r = document.getElementById("cv").getBoundingClientRect(); const v = ${S}.view; return { x: r.left + v.x + ${x} * v.k, y: r.top + v.y + ${y} * v.k }; })()`);
    await evaluate(`${S}.set({ mode: "edit", layer: "L1", sel: null, ghost: false, impact: null })`);
    await sleep(80);

    const rtr = await center('#scene [data-id="rtr"] .card'), fw = await center('#scene [data-id="fw"] .card');
    await mouse("mousePressed", rtr.x, rtr.y, { modifiers: CTRL });
    await mouse("mouseReleased", rtr.x, rtr.y, { modifiers: CTRL });
    await mouse("mousePressed", fw.x, fw.y, { modifiers: CTRL });
    await mouse("mouseReleased", fw.x, fw.y, { modifiers: CTRL });
    await sleep(80);
    check("Ctrl+클릭으로 여러 개 고르기", JSON.stringify(await evaluate(SEL)) === '["rtr","fw"]' && (await evaluate(`document.querySelectorAll("#scene .node.sel").length`)) === 2);
    check("여러 개면 패널에 묶음 섹션", String(await evaluate(`document.querySelector("#pMulti h3")?.textContent ?? ""`)).startsWith("2개 선택") && (await evaluate(`!!document.querySelector("#pMultiHelp")`)));

    const k = await evaluate(`${S}.view.k`);
    await dragTo(rtr.x, rtr.y, rtr.x + 100 * k, rtr.y);
    check("묶음 안의 요소를 끌면 함께 움직인다", (await node("rtr")) === "600,150" && (await node("fw")) === "860,150", (await node("rtr")) + " " + (await node("fw")));
    await key("z", CTRL);
    check("묶음 이동은 되돌릴 지점 하나", (await node("rtr")) === "500,150" && (await node("fw")) === "760,150");

    await key("Escape");
    const a = await scr(400, 100), b = await scr(900, 200);
    await mouse("mousePressed", a.x, a.y, { modifiers: SHIFT });
    for (let i = 1; i <= 6; i++) await mouse("mouseMoved", a.x + ((b.x - a.x) * i) / 6, a.y + ((b.y - a.y) * i) / 6, { modifiers: SHIFT });
    await sleep(40);
    check("Shift+빈 곳 끌기 중 사각형이 보인다", (await evaluate(`document.querySelectorAll("#cv .marquee").length`)) === 1);
    await mouse("mouseReleased", b.x, b.y, { modifiers: SHIFT });
    await sleep(80);
    check("사각형 안의 요소가 골라진다", JSON.stringify((await evaluate(SEL)).sort()) === '["fw","rtr"]' && (await evaluate(`document.querySelectorAll("#cv .marquee").length`)) === 0);

    const n0 = await evaluate(`${S}.doc.nodes.length`), e0 = await evaluate(`${S}.doc.edges.length`);
    await key("c", CTRL);
    await key("v", CTRL);
    const pasted = await evaluate(SEL);
    check("Ctrl+C·V 로 비켜서 붙이고 사이 연결도 복사", (await evaluate(`${S}.doc.nodes.length`)) === n0 + 2 && (await evaluate(`${S}.doc.edges.length`)) === e0 + 1 && pasted.length === 2 && !pasted.includes("rtr"), JSON.stringify(pasted));
    const p0 = await node(pasted[0]);
    await key("ArrowRight");
    await key("ArrowDown", SHIFT);
    const [px, py] = p0.split(",").map(Number);
    check("방향키로 조금씩(Shift 는 크게)", (await node(pasted[0])) === `${px + 10},${py + 50}`, await node(pasted[0]));
    await key("Delete");
    check("Delete 로 묶음 삭제", (await evaluate(`${S}.doc.nodes.length`)) === n0 && (await evaluate(`${S}.doc.edges.length`)) === e0);

    await key("a", CTRL);
    check("Ctrl+A 로 레이어 전체", (await evaluate(SEL)).length === (await evaluate(`${S}.doc.nodes.filter(n => n.layer === "L1").length`)));

    await evaluate(`${S}.selectNodes(["ws-01", "rtr", "sw-core"])`);
    await sleep(60);
    const al = await center("#alL");
    await click(al.x, al.y);
    check("왼쪽 정렬", (await evaluate(`[...new Set(["ws-01","rtr","sw-core"].map(id => ${S}.doc.nodes.find(n => n.id === id).x))].join()`)) === "180");
    await key("z", CTRL);

    // 다른 레이어엔 같은 자리로 붙인다
    await evaluate(`${S}.selectNodes(["rtr"])`);
    await key("c", CTRL);
    await key("PageUp");
    await key("v", CTRL);
    const other = await evaluate(`(() => { const s = ${S}; const n = s.doc.nodes.find(n => n.id === s.sel.id); return n.layer + " " + n.type + " " + n.x + "," + n.y; })()`);
    check("다른 레이어에 붙이면 같은 자리", other === "L2 router 500,150", other);
    await key("z", CTRL);
    await evaluate(`${S}.set({ ghost: true, sel: null })`);
  },

  // image-export
  async ({ send, evaluate, tmp }) => {
    const { click, key, center, typeInto } = io(send, evaluate);
    const press = async (sel) => {
      const c = await center(sel);
      await click(c.x, c.y);
    };
    const I = "window.__archyscapeImage";
    await evaluate(`${S}.set({ mode: "edit", layer: "L1", sel: null, impact: null })`);
    await press("#bExport");
    await press('[data-tab="image"]');
    check("내보내기에 이미지 탭 — 현재 레이어 미리보기", (await evaluate(`document.querySelectorAll("#imgSrc .node").length`)) === 9 && (await evaluate(`document.getElementById("imgTarget").value`)) === "L1");

    // 다크 모드에서도 밝은 테마로, 다른 프로그램이 읽을 수 있게(클래스·CSS 변수 없이, 아이콘 심볼 포함)
    await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] });
    await sleep(80);
    const svg = await evaluate(`${I}.svg()`);
    const info = await evaluate(`(() => { const d = new DOMParser().parseFromString(${I}.svg(), "image/svg+xml"); const card = d.querySelector("rect[width='150']"); return { err: !!d.querySelector("parsererror"), card: card?.getAttribute("style") ?? "" }; })()`);
    check("SVG 는 홀로 선다(파싱 OK·class/var 없음·심볼 포함·글자 포함)", !info.err && !svg.includes("class=") && !svg.includes("var(--") && svg.includes('id="i-server"') && svg.includes("ESXi host-01"), svg.slice(0, 120));
    check("다크 모드여도 카드는 밝게", /fill:\s*rgb\(255, 255, 255\)/.test(info.card), info.card.slice(0, 80));
    check("다크 모드 화면은 그대로 어둡다(테마를 되돌림)", (await evaluate(`document.documentElement.getAttribute("data-theme")`)) === null);
    await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
    check("흰 배경이 기본", svg.includes('fill="#ffffff"'));
    await press("#imgBg");
    check("흰 배경 끄면 투명", !(await evaluate(`${I}.svg()`)).includes('fill="#ffffff"'));

    const png = await evaluate(`${I}.png()`);
    check("PNG 는 2배 해상도", png.type === "image/png" && png.w === Math.round(png.rect.w * 2) && png.h === Math.round(png.rect.h * 2), JSON.stringify(png));

    await typeInto("#imgTarget", "__explode");
    await sleep(60);
    check("분해도도 내보낸다(레이어 4장·관계선)", (await evaluate(`document.querySelectorAll("#imgSrc .eplane").length`)) === 4 && (await evaluate(`${I}.svg()`)).includes("L3 · "));
    // 파워포인트는 paint-order 를 무시한다 — 테두리 글자는 "테두리만 사본 + 채움만 원본"으로 나뉘어야 한다
    const halo = await evaluate(`(() => { const d = new DOMParser().parseFromString(${I}.svg(), "image/svg+xml"); const ts = [...d.querySelectorAll("text")].filter(t => /paint-order:\\s*stroke/.test(t.getAttribute("style"))); return { n: ts.length, bad: ts.filter(t => !/fill:none|stroke:none/.test(t.getAttribute("style"))).length }; })()`);
    check("테두리 글자는 테두리·채움 두 겹으로(파워포인트 호환)", halo.n > 0 && halo.n % 2 === 0 && halo.bad === 0, JSON.stringify(halo));

    // 계층도(평면 · 적층형) — core 가 만든 SVG 문자열, 미리보기도 같은 것
    await typeInto("#imgTarget", "__layered");
    await sleep(60);
    const lay = await evaluate(`(() => { const s = ${I}.svg(); const d = new DOMParser().parseFromString(s, "image/svg+xml"); return { s, err: !!d.querySelector("parsererror"), rects: d.querySelectorAll("rect").length, uses: [...d.querySelectorAll("use")].every(u => !!d.getElementById(u.getAttribute("href").slice(1))), preview: document.querySelectorAll("#imgLayered svg rect").length, layers: document.querySelectorAll("#imgLayers input").length }; })()`);
    check("계층도 — 홀로 서는 SVG(파싱 OK·class/var 없음·쓴 아이콘 심볼 포함·레이어 띠 4개 이름)", !lay.err && !lay.s.includes("class=") && !lay.s.includes("var(--") && lay.uses && ["L0", "L1", "L2", "L3"].every((l) => lay.s.includes(`>${l}<`)) && lay.s.includes("ESXi host-02"), lay.s.slice(0, 120));
    check("계층도 미리보기·레이어 고르기(4개)", lay.preview > 20 && lay.layers === 4, JSON.stringify({ p: lay.preview, l: lay.layers }));
    check("계층도 — 그 밖의 관계 선은 기본 끔, 흰 배경 끔이 따라온다(앞에서 끔)", !lay.s.includes("저장 위치") && !lay.s.includes('fill="#ffffff"'));
    await press("#imgRel");
    check("관계 선 켜면 점선 + 관계 이름", (await evaluate(`${I}.svg()`)).includes("저장 위치"));
    await press("#imgRel");
    await press('#imgLayers input[data-layer="L2"]');
    const noL2 = await evaluate(`${I}.svg()`);
    check("가상화 레이어를 빼면 VM 이 없고 서비스는 남는다", !noL2.includes("VM web-01") && noL2.includes("웹 포털") && !noL2.includes(">L2<"));
    await press('#imgLayers input[data-layer="L2"]');
    const lpng = await evaluate(`${I}.png()`);
    check("계층도 PNG 2배", lpng.type === "image/png" && lpng.w === Math.round(lpng.rect.w * 2) && lpng.h === Math.round(lpng.rect.h * 2) && lpng.rect.x === 0, JSON.stringify(lpng));

    // PNG 복사 → 클립보드에 이미지
    await press("#imgCopy");
    check("PNG 복사", await until(async () => String(await evaluate(`document.getElementById("imgStatus").textContent`)).startsWith("복사됨"), 3000), await evaluate(`document.getElementById("imgStatus").textContent`));

    // 저장 대화상자 대신 Rust 바이너리 쓰기 커맨드를 직접
    const out = path.join(tmp, "그림.png");
    const res = await evaluate(`window.__TAURI_INTERNALS__.invoke("write_binary_file", { path: ${JSON.stringify(out)}, dataBase64: "iVBORw0KGgo=" }).then(() => "ok", (e) => "err:" + e)`);
    check("PNG 파일 쓰기(base64 → 바이트)", res === "ok" && fs.readFileSync(out).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), res);
    await key("Escape");
  },

  // anchor-drift
  async ({ send, evaluate }) => {
    const { mouse, click, key, center } = io(send, evaluate);
    const press = async (sel) => {
      const c = await center(sel);
      await click(c.x, c.y);
    };
    const pos = (id) => evaluate(`(() => { const n = ${S}.doc.nodes.find(n => n.id === ${JSON.stringify(id)}); return n.x + "," + n.y; })()`);
    const nDrift = () => evaluate(`document.querySelectorAll("#scene .node.drift").length`);
    await evaluate(`${S}.set({ mode: "edit", layer: "L2", sel: null, impact: null, ghost: true, refLayer: null })`);
    await sleep(80);
    check("어긋난 요소(vm-db)가 점선 주황 테두리", (await nDrift()) === 1 && (await evaluate(`!!document.querySelector('#scene [data-id="vm-db"].drift')`)) === true);
    check("레이어 패널에 어긋남 개수", String(await evaluate(`document.getElementById("pDriftLayer")?.textContent ?? ""`)).includes("1개"));

    await evaluate(`${S}.select({ type: "node", id: "vm-db" })`);
    await sleep(60);
    check("고르면 앵커까지 안내선·패널 알림", (await evaluate(`!!document.getElementById("driftGuide")`)) === true && String(await evaluate(`document.getElementById("pDrift")?.textContent ?? ""`)).includes("ESXi host-02"));
    const on = (id, a) => evaluate(`(() => { const s = ${S}; const n = s.doc.nodes.find((m) => m.id === "${id}"), h = s.doc.nodes.find((m) => m.id === "${a}"); return Math.abs(n.x - h.x) < (h.w ?? 150) / 2 && Math.abs(n.y - h.y) < (h.h ?? 52) / 2; })()`);
    const svc0 = await pos("svc-db");
    await press("#pAlign");
    // host-02 에는 vm-app 이 있어 둘이 격자로 — vm-db 는 호스트 위, 그 위 서비스는 vm-db 와 같은 자리
    check("앵커에 맞추기 → 호스트 위로, 그 위 서비스도 함께", (await on("vm-db", "host-02")) && (await pos("svc-db")) === (await pos("vm-db")), (await pos("vm-db")) + " / " + (await pos("svc-db")));
    check("맞춘 뒤 경고·안내선이 사라진다", (await nDrift()) === 0 && (await evaluate(`!!document.getElementById("driftGuide")`)) === false && (await evaluate(`!!document.getElementById("pDrift")`)) === false);
    await key("z", CTRL);
    check("Ctrl+Z 한 번에 함께 되돌린다", (await nDrift()) === 1 && (await pos("svc-db")) === svc0);

    // 아래(호스트)를 옮기면 위(VM)가 어긋나고, 레이어 단위로 한꺼번에 맞춘다
    await evaluate(`${S}.set({ layer: "L1", sel: null })`);
    await sleep(60);
    const h = await center('#scene [data-id="host-01"] .card');
    const k = await evaluate(`${S}.view.k`);
    await mouse("mousePressed", h.x, h.y, { modifiers: SHIFT });
    for (let i = 1; i <= 6; i++) await mouse("mouseMoved", h.x - (220 * k * i) / 6, h.y, { modifiers: SHIFT });
    await mouse("mouseReleased", h.x - 220 * k, h.y, { modifiers: SHIFT });
    await sleep(80);
    const host1 = await pos("host-01");
    await evaluate(`${S}.set({ layer: "L2", sel: null })`);
    await sleep(60);
    check("호스트를 옮기면 그 위 VM 이 어긋난다", (await nDrift()) === 2);
    await press("#pAlignAll");
    check("모두 앵커에 맞추기", (await nDrift()) === 0 && (await pos("vm-web")) === host1 && (await on("vm-db", "host-02")), (await pos("vm-web")) + " vs " + host1);
    await key("z", CTRL);
    await key("z", CTRL);
    check("되돌리면 원래대로(어긋남 1)", (await nDrift()) === 1);
    await evaluate(`${S}.set({ sel: null })`);
  },

  // step-reorder
  async ({ send, evaluate }) => {
    const { click, key, center } = io(send, evaluate);
    const press = async (sel) => {
      const c = await center(sel);
      await click(c.x, c.y);
    };
    const tos = () => evaluate(`(() => { const s = ${S}; return s.doc.scenarios.find(x => x.id === s.scenario).steps.map(x => x.to).join(","); })()`);
    await evaluate(`(() => { const s = ${S}; const sc = s.doc.scenarios.find(x => x.steps.length >= 3); s.set({ mode: "edit", scenario: sc.id, step: -1, playing: false, sel: null }); })()`);
    await sleep(80);
    const orig = (await tos()).split(",");
    await press('#chips .chip[data-step="0"]');
    await sleep(60);
    check("단계를 고르면 ◀ ▶ 순서 버튼", (await evaluate(`!!document.getElementById("bStepLater") && document.getElementById("bStepEarlier").disabled`)) === true);
    await press("#bStepLater");
    check("▶ 로 뒤로 — 고른 단계가 따라간다", (await tos()) === [orig[1], orig[0], ...orig.slice(2)].join(",") && (await evaluate(`${S}.step`)) === 1);
    await press("#bStepEarlier");
    check("◀ 로 다시 앞으로", (await tos()) === orig.join(","));

    // 칩을 끌어 놓기(HTML5 끌어 놓기를 DataTransfer 로 흉내)
    await evaluate(`(() => { const chips = document.querySelectorAll("#chips .chip[data-step]"); const dt = new DataTransfer();
      chips[0].dispatchEvent(new DragEvent("dragstart", { dataTransfer: dt, bubbles: true })); })()`);
    await sleep(40); // 실제 끌기처럼 dragstart 뒤 화면이 한 번 그려진 다음 dragover
    await evaluate(`document.querySelectorAll("#chips .chip[data-step]")[2].dispatchEvent(new DragEvent("dragover", { dataTransfer: new DataTransfer(), bubbles: true, cancelable: true }))`);
    await sleep(60);
    check("끄는 동안 놓일 자리 표시", (await evaluate(`document.querySelectorAll("#chips .chip.dropafter").length`)) === 1);
    await evaluate(`(() => { const chips = document.querySelectorAll("#chips .chip[data-step]"); const dt = new DataTransfer(); dt.setData("text/x-archyscape-step", "0");
      chips[2].dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true }));
      chips[0].dispatchEvent(new DragEvent("dragend", { dataTransfer: dt, bubbles: true })); })()`);
    await sleep(60);
    check("칩을 끌어 놓으면 그 자리로", (await tos()) === [orig[1], orig[2], orig[0], ...orig.slice(3)].join(",") && (await evaluate(`document.querySelectorAll("#chips .chip.dropafter, #chips .chip.dropbefore").length`)) === 0);
    await key("z", CTRL);
    check("Ctrl+Z 로 순서 되돌리기", (await tos()) === orig.join(","));
    await evaluate(`${S}.set({ step: -1, playing: false })`);
  },

  // rack-units
  async ({ send, evaluate }) => {
    const { mouse, click, key, center, typeInto } = io(send, evaluate);
    const press = async (sel) => {
      const c = await center(sel);
      await click(c.x, c.y);
    };
    const u = (id) => evaluate(`JSON.stringify(${S}.doc.nodes.find(n => n.id === ${JSON.stringify(id)}).u ?? null)`);
    await evaluate(`${S}.set({ mode: "edit", layer: "L1", sel: { type: "node", id: "rack-a" }, impact: null })`);
    await sleep(80);
    check("랙을 고르면 정면도·높이 42U", (await evaluate(`!!document.querySelector("#pRack .elev")`)) === true && (await evaluate(`document.getElementById("pRackUnits").value`)) === "42");
    await press("#rackAuto");
    check("자동 배치 → 아래부터 서버 2U·스토리지 4U", (await u("host-01")) === '{"pos":1,"size":2}' && (await u("stor-01")) === '{"pos":5,"size":4}' && (await evaluate(`document.querySelectorAll("#pRack .udev").length`)) === 3);
    check("캔버스 카드에 U 표시", (await evaluate(`document.querySelector('#scene [data-id="host-02"] .ubadge')?.textContent`)) === "U3–4");

    // 정면도에서 장비를 누르면 그 장비가 골라지고, U 위치를 고친다
    await press('#pRack .udev[data-dev="host-02"]');
    check("정면도 장비를 누르면 고르기", (await evaluate(`${S}.sel?.id`)) === "host-02" && (await evaluate(`!!document.getElementById("pU")`)) === true);
    await typeInto("#pUPos", "2");
    check("겹치는 자리는 거절하고 이유를 보여 준다", (await u("host-02")) === '{"pos":3,"size":2}' && String(await evaluate(`document.getElementById("pUMsg")?.textContent ?? ""`)).includes("비어 있지 않거나"));
    await typeInto("#pUPos", "20");
    check("빈자리로 옮긴다", (await u("host-02")) === '{"pos":20,"size":2}' && (await evaluate(`document.querySelector('#scene [data-id="host-02"] .ubadge')?.textContent`)) === "U20–21");

    // 랙 밖으로 끌면 U 가 빠진다(Shift = 자유 배치)
    const h = await center('#scene [data-id="host-02"] .card');
    const k = await evaluate(`${S}.view.k`);
    await mouse("mousePressed", h.x, h.y, { modifiers: SHIFT });
    for (let i = 1; i <= 6; i++) await mouse("mouseMoved", h.x + (330 * k * i) / 6, h.y, { modifiers: SHIFT });
    await mouse("mouseReleased", h.x + 330 * k, h.y, { modifiers: SHIFT });
    await sleep(80);
    check("랙 밖으로 끌면 U 위치가 빠진다", (await u("host-02")) === "null" && (await evaluate(`${S}.doc.nodes.find(n => n.id === "host-02").parent ?? null`)) === null);
    for (let i = 0; i < 3; i++) await key("z", CTRL); // 자동 배치 · U20 · 끌기
    check("되돌리면 U 없던 처음으로", (await u("host-01")) === "null" && (await u("host-02")) === "null");
    await evaluate(`${S}.set({ sel: null })`);
  },

  // html-viewer — 내보낸 파일을 실제 브라우저(헤드리스 Edge)로 열어 조작한다
  async ({ send, evaluate, tmp }) => {
    const { click, key, center } = io(send, evaluate);
    await evaluate(`${S}.set({ mode: "edit", layer: "L1", sel: null, impact: null })`);
    const c = await center("#bExport");
    await click(c.x, c.y);
    const t = await center('[data-tab="viewer"]');
    await click(t.x, t.y);
    await until(async () => (await evaluate("!!window.__archyscapeViewer")) === true, 4000); // 탭은 필요할 때 읽어 온다(lazy)
    const html = await evaluate(`window.__archyscapeViewer.html()`);
    await key("Escape");
    check("뷰어 HTML 은 파일 하나(외부 참조 없음)", html.startsWith("<!doctype html>") && !/<script[^>]+src=|<link[^>]+href=/.test(html) && html.includes('id="archy-doc"'), String(html.length));
    const file = path.join(tmp, "뷰어 테스트.html");
    fs.writeFileSync(file, html);
    const url = "file:///" + file.replace(/\\/g, "/");
    const edge = await openEdge(url + "#layer=L1");
    try {
      const E = edge.evaluate;
      check("브라우저에서 열면 #layer 로 시작(L1 카드 9)", await until(async () => (await E(`document.querySelectorAll("#vCanvas .node[data-id]").length`)) === 9, 6000));
      check("문서 제목이 창 제목", (await E("document.title")).includes("— Archyscape 뷰어"));
      await E(`document.querySelector('.vlayer[data-layer="L2"]').click()`);
      await sleep(100);
      check("레이어 목록으로 전환하고 주소에 남긴다", (await E(`document.querySelectorAll("#vCanvas .node[data-id]").length`)) === 4 && (await E("location.hash")).includes("layer=L2"), (await E(`document.querySelectorAll("#vCanvas .node[data-id]").length`)) + " " + (await E("location.hash")));
      await E(`document.querySelector('#vCanvas [data-id="vm-web"] .card').dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 1 })); document.querySelector('#vCanvas [data-id="vm-web"] .card').dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 1 }))`);
      await sleep(100);
      check("요소를 누르면 정보와 레이어 간 관계", String(await E(`document.getElementById("vNode")?.textContent ?? ""`)).includes("ESXi host-01"));
      await E(`[...document.querySelectorAll("#vNode .lk")].find(b => b.textContent.includes("ESXi host-01")).click()`);
      await sleep(100);
      check("관계를 누르면 그 레이어·요소로", (await E("location.hash")).includes("layer=L1") && (await E("location.hash")).includes("sel=host-01"));
      await E(`document.getElementById("vImpactBtn").click()`);
      await sleep(100);
      check("영향 분석(host-01 → VM·서비스)", String(await E(`document.getElementById("vImpact")?.textContent ?? ""`)).includes("VM web-01") && (await E(`document.querySelectorAll(".vlayer .meta")[0].textContent`)).includes("영향"));
      await E(`document.getElementById("vModeExplode").click()`);
      await sleep(100);
      check("분해도 — 영향 받은 타일 강조", (await E(`document.querySelectorAll("#vExplode .eplane").length`)) === 4 && (await E(`document.querySelectorAll("#vExplode .etile.imp").length`)) >= 3);
      await E(`document.getElementById("vNext").click()`);
      await E(`document.getElementById("vNext").click()`);
      await sleep(100);
      check("흐름 단계 넘기기", String(await E(`document.getElementById("vCap").textContent`)).startsWith("2/"));
      // 분해도 확대·맞춤 — 앱과 같은 코드(useExplodeView)
      const vw0 = await E(`document.getElementById("vExplode").viewBox.baseVal.width`);
      await E(`(() => { const s = document.getElementById("vExplode"), r = s.getBoundingClientRect(); s.dispatchEvent(new WheelEvent("wheel", { deltaY: -400, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, bubbles: true, cancelable: true })); })()`);
      await sleep(100);
      const vw1 = await E(`document.getElementById("vExplode").viewBox.baseVal.width`);
      check("뷰어 분해도 — 휠로 확대", vw1 < vw0 * 0.8 && (await E(`document.getElementById("vExplode").classList.contains("zoomed")`)), `${vw0} → ${vw1}`);
      await E(`document.getElementById("vExplode").dispatchEvent(new MouseEvent("dblclick", { bubbles: true }))`);
      await sleep(100);
      check("뷰어 분해도 — 빈 곳 두 번 = 맞춤", (await E(`document.getElementById("vExplode").viewBox.baseVal.width`)) === vw0);
      // 재생하면 점이 움직이고, 도착하면 깜빡임
      await E(`document.getElementById("vPlay").click()`);
      check("뷰어 재생 — 분해도에 흐름 점이 보인다", await until(async () => (await E(`[...document.querySelectorAll("#vExplode .flowdot > g")].some(g => g.style.display !== "none")`)) === true, 2000));
      await E(`document.getElementById("vPlay").click()`);
      await E(`document.getElementById("vModeLayer").click()`);
      await sleep(100);
      await E(`document.getElementById("vPrev").click()`); // 2단계(같은 L1 안 이동)
      check("뷰어 단계 넘기기 — 레이어 화면에도 점", await until(async () => (await E(`[...document.querySelectorAll("#vCanvas .flowdot > g")].some(g => g.style.display !== "none")`)) === true, 2000));
      check("점이 도착하면 도착 요소 깜빡임", await until(async () => (await E(`document.querySelectorAll("#vCanvas .pulse").length`)) > 0, 3000));
    } finally {
      await edge.close();
    }
    // 링크로 다른 화면 — 분해도 + 영향 분석
    const edge2 = await openEdge(url + "#mode=explode&impact=ups-1");
    try {
      check("#mode=explode&impact=ups-1 링크로 그 화면", await until(async () => (await edge2.evaluate(`document.querySelectorAll("#vExplode .etile.imp").length`)) >= 4, 6000));
    } finally {
      await edge2.close();
    }
  },

  // layer-view-keep — 레이어를 바꿔도 보던 위치 그대로, 분해도에서 두 번 눌러 온 요소가 화면 밖이면 가운데로
  async ({ send, evaluate }) => {
    const { click, key, center } = io(send, evaluate);
    await evaluate(`${S}.set({ mode: "edit", layer: "L1", sel: null, impact: null, playing: false, step: -1 })`);
    await evaluate(`${S}.set({ view: { x: -260, y: 40, k: 1.4 } })`);
    await sleep(80);
    const tf = () => evaluate(`document.querySelector("#cv > g").getAttribute("transform")`);
    const v0 = await tf();
    const nav = await center('#navsvg [data-layer="L2"]');
    await click(nav.x, nav.y);
    check("지도에서 레이어를 바꿔도 화면 그대로", (await evaluate(`${S}.layer`)) === "L2" && (await tf()) === v0, await tf());
    await key("PageUp");
    check("PageUp 으로 바꿔도 화면 그대로", (await evaluate(`${S}.layer`)) === "L3" && (await tf()) === v0);
    await evaluate(`${S}.set({ sel: { type: "node", id: "svc-db" } })`);
    await sleep(80);
    await evaluate(`[...document.querySelectorAll("#panel .lk")].find(b => b.textContent.includes("db-01")).click()`);
    await sleep(80);
    check("패널 관계로 아래 레이어 요소로 가도 화면 그대로(보이면)", (await evaluate(`${S}.layer`)) === "L2" && (await tf()) === v0, (await evaluate(`${S}.layer`)) + " " + (await tf()));
    // 분해도에서 화면 밖 요소를 두 번 누르면 그 요소를 가운데로
    await evaluate(`${S}.set({ sel: null, view: { x: -3000, y: -3000, k: 1.4 } })`);
    await key("e");
    const tile = await center('#ex [data-id="ups-1"] .etile');
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x: tile.x, y: tile.y, button: "left", buttons: 1, clickCount: 1 });
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: tile.x, y: tile.y, button: "left", buttons: 0, clickCount: 1 });
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x: tile.x, y: tile.y, button: "left", buttons: 1, clickCount: 2 });
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: tile.x, y: tile.y, button: "left", buttons: 0, clickCount: 2 });
    check("분해도 두 번 누르기 → 그 레이어 편집", await until(async () => (await evaluate(`${S}.mode + "/" + ${S}.layer`)) === "edit/L1", 2000), await evaluate(`${S}.mode + "/" + ${S}.layer`));
    await sleep(120);
    const vis = await evaluate(`(() => { const r = document.querySelector('#cv [data-id="ups-1"]').getBoundingClientRect(), c = document.getElementById("cv").getBoundingClientRect(); return r.right > c.left && r.left < c.right && r.bottom > c.top && r.top < c.bottom; })()`);
    check("화면 밖이던 요소가 가운데로 와서 보인다(배율 그대로)", vis && (await evaluate(`${S}.view.k`)) === 1.4);
    await evaluate(`${S}.set({ sel: null })`);
  },

  // flow-branch — ● 기록 중 Shift+클릭 = 같은 출발점 동시 갈래, 재생하면 점이 함께, 다른 레이어 갈래는 지도에 ∥
  async ({ send, evaluate }) => {
    const { click, key, center } = io(send, evaluate);
    await evaluate(`${S}.set({ mode: "edit", layer: "L1", sel: null, impact: null, playing: false, step: -1 })`);
    await evaluate(`${S}.set({ view: { x: 20, y: 160, k: 0.7 } })`);
    const shiftClick = async (sel) => {
      const c = await center(sel);
      await send("Input.dispatchMouseEvent", { type: "mousePressed", x: c.x, y: c.y, button: "left", buttons: 1, clickCount: 1, modifiers: 8 });
      await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: c.x, y: c.y, button: "left", buttons: 0, clickCount: 1, modifiers: 8 });
      await sleep(80);
    };
    const press = async (sel) => {
      const c = await center(sel);
      await click(c.x, c.y);
    };
    await press("#bNewSc");
    const sc = await evaluate(`${S}.scenario`);
    await press('#scene [data-id="sw-acc"] .card');
    await press('#scene [data-id="sw-core"] .card');
    await shiftClick('#scene [data-id="ws-01"] .card');
    const st0 = () => evaluate(`JSON.stringify(${S}.doc.scenarios.find(x => x.id === ${JSON.stringify(sc)}).steps[0])`);
    check("기록 중 Shift+클릭 = 같은 출발점에서 동시 갈래", JSON.parse(await st0()).also?.[0]?.to === "ws-01", await st0());
    check("갈래를 더해도 다음 출발점은 주 갈래 끝(코어 스위치)", String(await evaluate(`document.getElementById("tlRec")?.textContent`)).includes("코어 스위치"));
    // 분해도에서도 Shift+클릭 — 다른 레이어(L2)로 가는 갈래
    await key("e");
    await shiftClick('#ex [data-id="vm-web"] .etile');
    check("분해도에서 Shift+클릭 — 다른 레이어 갈래", JSON.parse(await st0()).also?.length === 2, await st0());
    await key("e");
    await key("Escape");
    check("칩에 갈래 수 ∥3", String(await evaluate(`document.querySelector('#chips [data-step="0"] .fork')?.textContent`)) === "∥3");
    // 편집 화면 재생 — 이 레이어 갈래 둘은 점 둘, L2 갈래는 지도에 ∥1
    await press('#chips [data-step="0"]');
    await sleep(200);
    check("편집 화면 — 같은 레이어 갈래마다 점(2)", (await evaluate(`[...document.querySelectorAll('#cv .flowdot > g')].filter(g => g.style.display !== "none").length`)) === 2);
    check("다른 레이어 갈래는 레이어 지도에 ∥", String(await evaluate(`document.querySelector('#navsvg [data-layer="L2"] .fork')?.textContent`)).includes("∥1"));
    check("주 갈래가 도착하면 갈래 도착지도 깜빡임", await until(async () => (await evaluate(`["sw-core","ws-01"].every(id => document.querySelector('#scene [data-id="' + id + '"]')?.classList.contains("pulse"))`)) === true, 3000));
    check("고른 단계의 갈래 목록", (await evaluate(`document.querySelectorAll('#tlBranches .br').length`)) === 2);
    // 분해도 재생 — 갈래 셋 모두 점
    await key("e");
    await press('#chips [data-step="0"]');
    await sleep(200);
    check("분해도 — 갈래마다 점이 함께(3)", (await evaluate(`[...document.querySelectorAll('#ex .flowdot > g')].filter(g => g.style.display !== "none").length`)) === 3);
    await key("e");
    await evaluate(`[...document.querySelectorAll('#tlBranches .br button')][0].click()`);
    await sleep(80);
    check("갈래 빼기 ✕", JSON.parse(await st0()).also?.length === 1 && JSON.parse(await st0()).also[0].to === "vm-web", await st0());
    await press("#bDelSc");
    await evaluate(`${S}.set({ sel: null, step: -1 })`);
  },

  // recent-autosave
  async ({ send, evaluate, docPath }) => {
    const { click, key, center, typeInto } = io(send, evaluate);
    const press = async (sel) => {
      const c = await center(sel);
      await click(c.x, c.y);
    };
    const X = "window.__archyscapeSession";
    const recFile = path.join(stateDir, "recovery.archyscape"), recentFile = path.join(stateDir, "recent.json");
    const clean = () => until(async () => !String(await evaluate("document.title")).startsWith("● "), 4000);

    // 앞 단계에서 Ctrl+S 로 저장했으니 최근 목록에 그 파일이 있다
    check("저장한 파일이 최근 목록(상태 폴더)에 남는다", JSON.parse(fs.readFileSync(recentFile, "utf8"))[0] === docPath);
    await press("#bFile");
    check("파일 메뉴에 최근 파일", (await evaluate(`document.querySelector("#mRecent .recent")?.dataset.path`)) === docPath && (await evaluate(`document.querySelector("#mRecent .rname").textContent`)) === "본사 인프라.archyscape");
    await key("Escape");
    await click(10, 10);

    // 자동 저장: 저장 안 한 변경이 있을 때만, 사용자의 파일이 아닌 복구본에
    const onDisk = fs.readFileSync(docPath, "utf8");
    await click(10, 10);
    await typeInto("#docTitle", "자동 저장 테스트");
    await sleep(80);
    // 15초마다 도는 자동 저장이 먼저 썼을 수도 있다 — 반환값이 아니라 복구본 내용을 본다
    await evaluate(`${X}.autosaveNow()`);
    check("변경이 있으면 복구본을 쓴다", fs.existsSync(recFile) && JSON.parse(fs.readFileSync(recFile, "utf8")).items?.[0]?.doc.title === "자동 저장 테스트");
    const rec = JSON.parse(fs.readFileSync(recFile, "utf8"));
    check("복구본에 문서·원래 경로", rec.items[0].doc.title === "자동 저장 테스트" && rec.items[0].filePath === docPath);
    check("사용자의 파일은 그대로", fs.readFileSync(docPath, "utf8") === onDisk);
    check("같은 문서는 다시 쓰지 않는다", (await evaluate(`${X}.autosaveNow()`)) === false);
    await click(10, 10);
    await key("s", CTRL);
    await clean();
    check("저장하면 복구본이 지워진다", await until(async () => !fs.existsSync(recFile), 3000));

    // 다음 시작에서 복구 제안 — 버리기
    const doc = JSON.parse(fs.readFileSync(docPath, "utf8"));
    const write = (title) => fs.writeFileSync(recFile, JSON.stringify({ recovery: 1, filePath: docPath, at: Date.now(), doc: { ...doc, title } }));
    write("버릴 작업");
    await evaluate(`${X}.initSession()`);
    await sleep(80);
    check("복구본이 있으면 시작할 때 복구 제안", String(await evaluate(`document.getElementById("recovery")?.textContent ?? ""`)).includes("버릴 작업"));
    await evaluate(`${S}.apply(d => ({ ...d, title: "제안 중 편집" }))`);
    check("제안이 떠 있는 동안에는 자동 저장이 복구본을 덮지 않는다", (await evaluate(`${X}.autosaveNow()`)) === false && JSON.parse(fs.readFileSync(recFile, "utf8")).doc.title === "버릴 작업");
    await evaluate(`${S}.undo()`);
    await sleep(60);
    await press("#recDismiss");
    check("버리기 — 제안이 닫히고 복구본이 지워진다", (await evaluate(`!!document.getElementById("recovery")`)) === false && (await until(async () => !fs.existsSync(recFile), 3000)));

    // 복구 — 되살린 문서는 "저장 안 됨" 상태, 원래 경로 유지
    write("되살릴 작업");
    await evaluate(`${X}.initSession()`);
    await sleep(80);
    await press("#recAccept");
    const st = await evaluate(`(() => { const s = ${S}; return s.doc.title + "|" + s.filePath; })()`);
    check("복구하면 문서가 열리고 원래 파일 경로", st === `되살릴 작업|${docPath}`, st);
    check("복구한 문서는 저장 안 됨 표시", await until(async () => String(await evaluate("document.title")).startsWith("● ")));
    await key("s", CTRL);
    await clean();
    check("Ctrl+S 로 원래 파일에 저장", JSON.parse(fs.readFileSync(docPath, "utf8")).title === "되살릴 작업");

    // 없어진 최근 파일은 열기 실패 알림 후 목록에서 빠진다
    const gone = path.join(path.dirname(docPath), "지워진 문서.archyscape");
    // 앞의 Ctrl+S 가 최근 목록을 늦게 쓸 수 있다 — 우리가 쓴 목록을 앱이 읽을 때까지 다시 쓴다
    const want = JSON.stringify([gone, docPath]);
    check(
      "최근 목록을 다시 읽는다",
      await until(async () => {
        fs.writeFileSync(recentFile, want);
        await evaluate(`${X}.initSession()`);
        return JSON.stringify(await evaluate(`${X}.useSession.getState().recent`)) === want;
      }, 4000),
    );
    await press("#bFile");
    await press(`#mRecent .recent[data-path="${gone.replace(/\\/g, "\\\\")}"]`);
    check("없는 최근 파일 — 오류 알림", await until(async () => String(await evaluate(`document.getElementById("toast")?.textContent ?? ""`)).includes("열 수 없어요"), 3000));
    check("없는 최근 파일은 목록에서 빠진다", await until(async () => JSON.stringify(await evaluate(`${X}.useSession.getState().recent`)) === JSON.stringify([docPath]), 3000));
  },

  // custom-object
  async ({ send, evaluate, docPath }) => {
    const { click, key, center, typeInto } = io(send, evaluate);
    const press = async (sel) => {
      const c = await center(sel);
      await click(c.x, c.y);
    };
    await evaluate(`${S}.set({ mode: "edit", layer: "L1", sel: null, ghost: false })`);
    await sleep(60);
    check("팔레트에 내 개체 칸(안내는 ? 말풍선)", (await evaluate(`!!document.querySelector("#palette #mineHint") && !document.querySelector("#palette .mineEmpty")`)) === true);

    await press("#ctNew");
    check("＋ 새 개체로 편집기가 열린다", (await evaluate(`!!document.querySelector("#modal .ctype")`)) === true);
    await typeInto("#ctLabel", "CCTV");
    await typeInto("#ctBase", "workstation");
    await press('.cticon[data-icon="camera"]');
    await press("#ctSave");
    const t = await evaluate(`JSON.stringify(${S}.doc.types)`);
    check("만들면 문서에 종류가 생기고 팔레트에 보인다", t === '[{"id":"t-1","label":"CCTV","base":"workstation","icon":"camera"}]' && (await evaluate(`document.querySelectorAll("#mine .item").length`)) === 1, t);

    // 내 개체를 캔버스에 놓기(끌어 놓기는 DataTransfer 로 흉내 — 실제 마우스는 scripts/osdrag.mjs)
    await evaluate(`(() => { const cv = document.getElementById('cv'); const r = cv.getBoundingClientRect(); const v = ${S}.view; const dt = new DataTransfer(); dt.setData('text/plain', 'custom:t-1');
      cv.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: r.left + v.x + 1000 * v.k, clientY: r.top + v.y + 300 * v.k, bubbles: true, cancelable: true })); })()`);
    await sleep(80);
    const placed = await evaluate(`(() => { const s = ${S}; const n = s.doc.nodes.find(n => n.id === s.sel.id); return n.type + " " + n.custom + " " + n.name; })()`);
    check("놓으면 기준 종류 + 내 개체 이름", placed === "workstation t-1 CCTV 1", placed);
    const nid = await evaluate(`${S}.sel.id`);
    const card = `#scene [data-id="${nid}"]`;
    check("카드 설명줄에 내 개체 이름", (await evaluate(`document.querySelector('${card} .sb').textContent`)) === "CCTV");

    // 고치면 놓인 요소에 바로 반영 — 글자 아이콘
    await press("#mine .item .edit");
    await typeInto("#ctLabel", "카메라");
    await typeInto("#ctGlyph", "캠");
    await press("#ctSave");
    check("이름·글자 고치면 캔버스에 바로", (await evaluate(`document.querySelector('${card} .sb').textContent + "/" + document.querySelector('${card} .glyph')?.textContent`)) === "카메라/캠");

    // 열린 편집기에서는 캔버스 단축키가 먹지 않고 Esc 로 닫힌다
    await evaluate(`${S}.select({ type: "node", id: "${nid}" })`);
    await press("#mine .item .edit");
    await press('.cticon[data-icon="key"]');
    await key("Delete");
    check("편집기가 열려 있으면 Delete 가 요소를 지우지 않는다", (await evaluate(`${S}.doc.nodes.some(n => n.id === "${nid}")`)) === true);
    await key("Escape");
    check("Esc 로 편집기 닫기(고친 것은 버림)", (await evaluate(`!!document.getElementById("modal")`)) === false && (await evaluate(`${S}.doc.types[0].icon`)) === "camera");

    // 놓인 기본 요소를 내 개체로 바꾸기
    await evaluate(`${S}.select({ type: "node", id: "ws-01" })`);
    await sleep(60);
    await typeInto("#pCustom", "t-1");
    check("패널에서 기존 요소를 내 개체로", (await evaluate(`${S}.doc.nodes.find(n => n.id === "ws-01").custom`)) === "t-1");

    // 저장하면 파일에 종류가 남는다
    await key("s", CTRL);
    await until(async () => !String(await evaluate("document.title")).startsWith("● "), 4000);
    const saved = JSON.parse(fs.readFileSync(docPath, "utf8"));
    check("저장한 파일에 types·custom", saved.types?.[0]?.label === "카메라" && saved.nodes.find((n) => n.id === nid)?.custom === "t-1");

    // 종류 지우기 — 요소는 남고 기본 종류로, Ctrl+Z 로 복구
    await press("#mine .item .edit");
    await press("#ctDel");
    const after = await evaluate(`(() => { const s = ${S}; const n = s.doc.nodes.find(n => n.id === "${nid}"); return s.doc.types.length + " " + n.type + " " + (n.custom ?? "-") + " " + document.querySelector('${card} .sb').textContent; })()`);
    check("종류를 지우면 요소는 기본 종류로 남는다", after === "0 workstation - 워크스테이션", after);
    await key("z", CTRL);
    check("Ctrl+Z 로 종류 복구", (await evaluate(`${S}.doc.types?.length`)) === 1 && (await evaluate(`${S}.doc.nodes.find(n => n.id === "${nid}").custom`)) === "t-1");
    await evaluate(`${S}.set({ ghost: true, sel: null })`);
  },

  // custom-library — 맨 끝(다른 묶음의 "내 개체 비었음" 안내에 영향을 주지 않게)
  async ({ send, evaluate }) => {
    const { click, center, typeInto } = io(send, evaluate);
    const press = async (sel) => {
      const c = await center(sel);
      await click(c.x, c.y);
    };
    const libFile = path.join(stateDir, "library.json");
    const make = async (label, base) => {
      await press("#ctNew");
      await typeInto("#ctLabel", label);
      await typeInto("#ctBase", base);
      check(`새 개체(${label})는 라이브러리 저장이 기본`, (await evaluate(`document.getElementById("ctLib").checked`)) === true);
      await press("#ctSave");
    };
    await evaluate(`${S}.set({ mode: "edit", layer: "L1", sel: null })`);
    await make("NAS", "storage");
    await make("PLC", "server");
    // 앞 묶음(custom-object)에서 만든 "카메라"도 라이브러리에 있다 — 새로 넣은 것이 맨 앞. 파일은 늦게 써질 수 있어 기다린다
    const libLabels = () => JSON.parse(fs.readFileSync(libFile, "utf8")).types.map((d) => d.label);
    check("라이브러리 파일(앱 상태 폴더)에 저장", await until(async () => libLabels().slice(0, 2).join() === "PLC,NAS", 3000), libLabels().join());

    // 다른 문서에서 — 문서엔 없고 라이브러리에만 있는 항목이 점선으로
    const prev = await evaluate(`JSON.stringify({ doc: ${S}.doc, path: ${S}.filePath })`);
    await evaluate(`${S}.load({ schema: "archyscape/0.1", title: "다른 문서", layers: [{ id: "L1", name: "장비", kind: "infra" }], nodes: [], edges: [], links: [], scenarios: [] }, null)`);
    await sleep(100);
    const libItems = () => evaluate(`[...document.querySelectorAll("#lib .item")].map(e => e.dataset.lib)`);
    check("다른 문서 팔레트에 라이브러리 항목", (await libItems()).slice(0, 2).join() === "PLC,NAS", (await libItems()).join());
    await evaluate(`(() => { const cv = document.getElementById('cv'); const r = cv.getBoundingClientRect(); const dt = new DataTransfer(); dt.setData('text/plain', 'lib:NAS');
      cv.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, bubbles: true, cancelable: true })); })()`);
    await sleep(80);
    const placed = await evaluate(`(() => { const s = ${S}; const n = s.doc.nodes[0]; return s.doc.types.map(t => t.label).join() + " " + n.type + " " + n.name + " " + s.history.past.length; })()`);
    check("라이브러리 항목을 놓으면 종류가 문서에 추가되고 요소가 놓인다(되돌리기 한 번)", placed === "NAS storage NAS 1 1", placed);
    check("추가된 종류는 내 개체로, 라이브러리 칸에서는 빠진다", (await evaluate(`document.querySelectorAll("#mine .item").length`)) === 1 && !(await libItems()).includes("NAS"));
    await press('#lib .item[data-lib="PLC"] .edit');
    check("✕ 로 라이브러리에서 빼기", (await until(async () => !fs.readFileSync(libFile, "utf8").includes("PLC"), 2000)) && !(await libItems()).includes("PLC"));

    // 문서의 내 개체를 고칠 때 체크를 끄면 라이브러리에서도 빠진다
    await press("#mine .item .edit");
    check("라이브러리에 있는 개체는 체크된 채로 열린다", (await evaluate(`document.getElementById("ctLib").checked`)) === true);
    await evaluate(`document.getElementById("ctLib").click()`);
    await press("#ctSave");
    check("체크를 끄고 저장하면 라이브러리에서 빠진다", await until(async () => !JSON.parse(fs.readFileSync(libFile, "utf8")).types.some((d) => d.label === "NAS"), 2000));
    await evaluate(`(() => { const p = JSON.parse(${JSON.stringify(prev)}); ${S}.load(p.doc, p.path); })()`);
  },

  // agent-guide — 매뉴얼·CLI·밖에서 바뀐 파일 다시 불러오기
  async ({ send, evaluate, docPath }) => {
    const { click, key, center } = io(send, evaluate);
    const press = async (sel) => {
      const c = await center(sel);
      await click(c.x, c.y);
    };
    await evaluate(`${S}.set({ mode: "edit", layer: "L2", sel: null })`);
    await press("#bExport");
    await press('[data-tab="agent"]');
    check("내보내기 › 에이전트 — 매뉴얼 미리보기", await until(async () => String(await evaluate(`document.getElementById("agentGuide")?.textContent ?? ""`)).startsWith("# Archyscape 에이전트 가이드"), 4000));
    await press("#agCopy");
    check("매뉴얼 복사", await until(async () => String(await evaluate(`document.querySelector(".mfoot .meta")?.textContent ?? ""`)).startsWith("복사됨"), 2000));
    await key("Escape");

    // CLI(앱과 같은 core) — 실제 문서 파일을 검사
    const cli = path.join(here, "..", "cli-dist", "archyscape.mjs");
    const v = spawnSync(process.execPath, [cli, "validate", docPath, "--json"], { encoding: "utf8" });
    check("CLI validate — 앱이 저장한 파일은 유효", v.status === 0 && JSON.parse(v.stdout).ok === true, v.stderr || v.stdout.slice(0, 200));
    const bad = path.join(path.dirname(docPath), "깨진 문서.archyscape");
    const broken = JSON.parse(fs.readFileSync(docPath, "utf8"));
    broken.edges.push({ id: "e-bad", from: "rtr", to: "vm-web", kind: "network" });
    fs.writeFileSync(bad, JSON.stringify(broken));
    const vb = spawnSync(process.execPath, [cli, "validate", bad], { encoding: "utf8" });
    check("CLI validate — 규칙 위반은 종료 코드 1·한국어 이유", vb.status === 1 && vb.stderr.includes("양 끝이 다른 레이어"), vb.stderr.slice(0, 200));

    // 앱이 저장한 것은 알리지 않는다
    await click(10, 10);
    await evaluate(`${S}.apply(d => ({ ...d, title: "앱에서 저장" }))`);
    await key("s", CTRL);
    await until(async () => !String(await evaluate("document.title")).startsWith("● "), 4000);
    await sleep(3000);
    check("앱이 저장한 변경은 '밖에서 바뀜'으로 알리지 않는다", (await evaluate(`!!document.getElementById("external")`)) === false);

    // 에이전트가 파일을 고치면 → 다시 불러오기(보던 레이어 유지)
    const edit = (title, extra) => {
      const d = JSON.parse(fs.readFileSync(docPath, "utf8"));
      d.title = title;
      if (extra) d.nodes.push(extra);
      fs.writeFileSync(docPath, JSON.stringify(d, null, 2));
    };
    await sleep(50);
    edit("에이전트가 고침", { id: "vm-agent", layer: "L2", type: "vm", name: "VM agent", x: 750, y: 435, parent: "cl" });
    check("밖에서 바뀌면 다시 불러오기 제안", await until(async () => (await evaluate(`!!document.getElementById("external")`)) === true, 6000));
    await press("#extReload");
    const after = await evaluate(`(() => { const s = ${S}; return s.doc.title + "|" + s.layer + "|" + s.doc.nodes.some(n => n.id === "vm-agent"); })()`);
    check("다시 불러오면 바뀐 내용·보던 레이어 그대로", after === "에이전트가 고침|L2|true", after);
    check("다시 불러온 문서는 저장된 상태", !String(await evaluate("document.title")).startsWith("● ") && (await evaluate(`!!document.getElementById("external")`)) === false);

    // 무시하면 그 변경은 다시 묻지 않고, 또 바뀌면 다시 묻는다
    await sleep(50);
    edit("두 번째 변경");
    await until(async () => (await evaluate(`!!document.getElementById("external")`)) === true, 6000);
    await press("#extDismiss");
    await sleep(3000);
    check("무시한 변경은 다시 묻지 않는다", (await evaluate(`!!document.getElementById("external")`)) === false && (await evaluate(`${S}.doc.title`)) === "에이전트가 고침");
    edit("세 번째 변경");
    check("또 바뀌면 다시 묻는다", await until(async () => (await evaluate(`!!document.getElementById("external")`)) === true, 6000));
    await press("#extReload");
  },

  // anchor-grow — 아래 요소를 끌면 위 요소가 따라오고(Shift = 혼자), 붐비면 격자 + 앵커가 커진다
  async ({ send, evaluate }) => {
    const { mouse, click, dragTo, key, center } = io(send, evaluate);
    const sample = fs.readFileSync(path.join(here, "fixtures", "sample.archyscape"), "utf8").trim();
    await evaluate(`${S}.load(${sample}, null)`);
    await evaluate(`${S}.set({ mode: "edit", layer: "L1", sel: null, ghost: true, refLayer: null, impact: null })`);
    await key("f");
    await sleep(150);
    const pos = (ids) => evaluate(`(() => { const s = ${S}; return ${JSON.stringify(ids)}.map((id) => { const n = s.doc.nodes.find((m) => m.id === id); return [n.x, n.y, n.w ?? 0, n.h ?? 0]; }); })()`);
    const k = await evaluate(`${S}.view.k`);
    const before = await pos(["host-01", "vm-web", "svc-web", "vm-app"]);

    const h = await center('#scene [data-id="host-01"] .card');
    await dragTo(h.x, h.y, h.x + 40 * k, h.y);
    const after = await pos(["host-01", "vm-web", "svc-web", "vm-app"]);
    const dx = after[0][0] - before[0][0];
    check("호스트를 끌면 그 위 VM·서비스가 같은 만큼 따라온다", dx === 40 && after[1][0] - before[1][0] === 40 && after[2][0] - before[2][0] === 40 && after[3][0] === before[3][0], JSON.stringify([before, after]));
    const hist = await evaluate(`${S}.history.past.length`);
    await key("z", CTRL);
    check("따라온 것까지 Ctrl+Z 한 번에", JSON.stringify(await pos(["host-01", "vm-web", "svc-web"])) === JSON.stringify(before.slice(0, 3)) && (await evaluate(`${S}.history.past.length`)) === hist - 1);

    const h2 = await center('#scene [data-id="host-01"] .card');
    await mouse("mousePressed", h2.x, h2.y, { modifiers: SHIFT });
    for (let i = 1; i <= 6; i++) await mouse("mouseMoved", h2.x + (40 * k * i) / 6, h2.y, { modifiers: SHIFT });
    await mouse("mouseReleased", h2.x + 40 * k, h2.y, { modifiers: SHIFT });
    await sleep(80);
    const alone = await pos(["host-01", "vm-web"]);
    check("Shift+끌기는 혼자만(위 요소는 그대로)", alone[0][0] === before[0][0] + 40 && alone[1][0] === before[1][0], JSON.stringify(alone));
    await key("z", CTRL);

    // 방향키도 따라온다
    await evaluate(`${S}.select({ type: "node", id: "host-01" })`);
    await key("ArrowRight");
    const nudged = await pos(["host-01", "vm-web"]);
    check("방향키로 옮겨도 위 요소가 따라온다", nudged[0][0] === before[0][0] + 10 && nudged[1][0] === before[1][0] + 10, JSON.stringify(nudged));
    await key("z", CTRL);

    // 일반 카드 크기 바꾸기(손잡이) — 왼쪽 위 고정
    await evaluate(`${S}.select({ type: "node", id: "ups-1" })`);
    await sleep(80);
    const u0 = (await pos(["ups-1"]))[0];
    const hd = await center('#scene [data-resize="ups-1"]');
    await dragTo(hd.x, hd.y, hd.x + 60 * k, hd.y + 40 * k);
    const u1 = (await pos(["ups-1"]))[0];
    check("카드 손잡이로 크기 바꾸기(왼쪽 위 고정)", u1[2] === 210 && u1[3] >= 90 && u1[0] - u1[2] / 2 === u0[0] - 75 && u1[1] - u1[3] / 2 === u0[1] - 26, JSON.stringify([u0, u1]));
    await key("z", CTRL);

    // 어긋난 vm-db 를 맞추면 host-02 위에서 vm-app 과 격자로, host-02 가 커진다
    await evaluate(`${S}.set({ layer: "L2" })`);
    await evaluate(`${S}.select({ type: "node", id: "vm-db" })`);
    await sleep(80);
    const al = await center("#pAlign");
    await click(al.x, al.y);
    const g = await evaluate(`(() => { const s = ${S}; const f = (id) => s.doc.nodes.find((m) => m.id === id); const h = f("host-02"), a = f("vm-app"), b = f("vm-db");
      const inH = (m) => Math.abs(m.x - h.x) < h.w / 2 && Math.abs(m.y - h.y) < h.h / 2;
      return [h.w > 150, inH(a), inH(b), Math.abs(a.x - b.x) >= 150 || Math.abs(a.y - b.y) >= 52, !document.getElementById("pDriftLayer")].join(","); })()`);
    check("앵커에 맞추기 — 이미 있던 VM 과 격자로, 호스트가 커진다", g === "true,true,true,true,true", g);
    const rack = await evaluate(`(() => { const s = ${S}; const f = (id) => s.doc.nodes.find((m) => m.id === id); const r = f("rack-a"), h = f("host-02"); return h.x + h.w / 2 <= r.x + r.w && h.y + h.h / 2 <= r.y + r.h; })()`);
    check("커진 호스트를 랙이 품는다", rack === true);
    check("커진 호스트는 아래 레이어 비춰 보기에도 크게", (await evaluate(`document.querySelector('#ghost [class~="big"]') !== null`)) === true);
    await key("z", CTRL);

    await evaluate(`${S}.load(${sample}, null)`);
    await evaluate(`${S}.set({ layer: "L2", sel: null })`);
  },

  // node-attrs — 자유 속성: 패널에서 넣고, 마우스를 올리면 툴팁, 📌 은 카드 아래 늘, "항상 표시", 뷰어·Markdown
  async ({ send, evaluate, tmp }) => {
    const { mouse, click, key, center, typeInto } = io(send, evaluate);
    const press = async (sel) => {
      const c = await center(sel);
      await click(c.x, c.y);
    };
    const sample = fs.readFileSync(path.join(here, "fixtures", "sample.archyscape"), "utf8").trim();
    await evaluate(`${S}.load(${sample}, null)`);
    await evaluate(`${S}.set({ mode: "edit", layer: "L1", sel: { type: "node", id: "host-01" }, impact: null })`);
    await key("f");
    await sleep(120);
    const attrs = () => evaluate(`JSON.stringify(${S}.doc.nodes.find((n) => n.id === "host-01").attrs ?? [])`);
    await press("#pAttrAdd");
    await typeInto("#pAttrs .attrrow[data-i=\"0\"] .ak", "IP");
    await typeInto("#pAttrs .attrrow[data-i=\"0\"] .av", "10.0.0.11");
    await press("#pAttrAdd");
    await typeInto("#pAttrs .attrrow[data-i=\"1\"] .ak", "OS");
    await typeInto("#pAttrs .attrrow[data-i=\"1\"] .av", "ESXi 8");
    check("패널에서 속성 둘 넣기", (await attrs()) === JSON.stringify([{ key: "IP", value: "10.0.0.11" }, { key: "OS", value: "ESXi 8" }]), await attrs());
    check("속성이 있어도 카드 아래엔 아직 없음(마우스 오버 모드)", (await evaluate(`!!document.querySelector('#scene [data-id="host-01"] .attrs')`)) === false);

    // 마우스를 올리면 툴팁
    await evaluate(`${S}.set({ sel: null })`);
    const c = await center('#scene [data-id="host-01"] .card');
    await mouse("mouseMoved", c.x, c.y, { button: "none", buttons: 0 });
    check("마우스를 올리면 속성 툴팁", await until(async () => String(await evaluate(`document.getElementById("attrTip")?.textContent ?? ""`)).includes("10.0.0.11"), 2000));
    await mouse("mouseMoved", c.x, c.y - 300, { button: "none", buttons: 0 });
    check("벗어나면 툴팁이 사라진다", await until(async () => (await evaluate(`!!document.getElementById("attrTip")`)) === false, 2000));

    // 📌 고정 → 카드 아래 늘
    await evaluate(`${S}.select({ type: "node", id: "host-01" })`);
    await press("#pAttrs .attrrow[data-i=\"0\"] .pin");
    const line = () => evaluate(`document.querySelector('#scene [data-id="host-01"] .attrs')?.textContent ?? ""`);
    check("📌 고정한 속성은 카드 아래 늘 보인다", (await line()) === "IP: 10.0.0.11", await line());
    await typeInto("#attrMode", "always");
    check("항상 표시 — 모든 속성", await until(async () => (await line()) === "IP: 10.0.0.11OS: ESXi 8", 1500), await line());
    check("보이기 방식을 앱 설정에 기억", await until(async () => JSON.parse(fs.readFileSync(path.join(tmp, "state", "prefs.json"), "utf8")).attrMode === "always", 2000));
    await typeInto("#attrMode", "hover");
    await sleep(80);

    // 순서·삭제
    await press("#pAttrs .attrrow[data-i=\"1\"] .x[title]:not(.pin)");
    check("↑ 로 순서 바꾸기", JSON.parse(await attrs())[0].key === "OS", await attrs());
    await key("z", CTRL);

    // 내보내기 — Markdown 과 뷰어
    await press("#bExport");
    await press('[data-tab="md"]');
    check("Markdown 에 속성", String(await evaluate(`document.getElementById("mBody").textContent`)).includes("  - 속성: IP: 10.0.0.11 · OS: ESXi 8"));
    await press('[data-tab="viewer"]');
    await until(async () => (await evaluate("!!window.__archyscapeViewer")) === true, 4000);
    const html = String(await evaluate("window.__archyscapeViewer.html()"));
    await key("Escape");
    const vfile = path.join(tmp, "viewer-attrs.html");
    fs.writeFileSync(vfile, html);
    const edge = await openEdge("file:///" + vfile.replace(/\\/g, "/") + "#layer=L1&sel=host-01");
    try {
      const E = edge.evaluate;
      await until(async () => (await E(`document.querySelectorAll("#vCanvas .node[data-id]").length`)) > 0, 6000);
      check("뷰어 — 고른 요소 정보에 속성", String(await E(`document.getElementById("vNode")?.textContent ?? ""`)).includes("10.0.0.11"));
      check("뷰어 — 📌 고정한 속성은 카드 아래", String(await E(`document.querySelector('#vCanvas [data-id="host-01"] .attrs')?.textContent ?? ""`)) === "IP: 10.0.0.11");
      await E(`document.getElementById("vAllAttrs").click()`);
      check("뷰어 — 속성 모두 보기", await until(async () => String(await E(`document.querySelector('#vCanvas [data-id="host-01"] .attrs')?.textContent ?? ""`)).includes("OS: ESXi 8"), 2000));
    } finally {
      await edge.close();
    }

    await evaluate(`${S}.load(${sample}, null)`);
    await evaluate(`${S}.set({ layer: "L2", sel: null })`);
  },

  // endpoints — 접속 정보: 패널 ▶·우클릭·더블클릭(시험 모드: 띄울 명령만), 검사(앱·Rust), 내보내기 IP 숨기기
  async ({ send, evaluate, tmp }) => {
    const { mouse, click, key, center, typeInto } = io(send, evaluate);
    const press = async (sel) => {
      const c = await center(sel);
      await click(c.x, c.y);
    };
    const toast = () => evaluate(`document.getElementById("toast")?.textContent ?? ""`);
    const sample = fs.readFileSync(path.join(here, "fixtures", "sample.archyscape"), "utf8").trim();
    await evaluate(`${S}.load(${sample}, null)`);
    await evaluate(`${S}.set({ mode: "edit", layer: "L1", sel: { type: "node", id: "host-01" }, impact: null })`);
    await key("f");
    await sleep(120);
    await press("#pEpAdd");
    await typeInto('#pEndpoints .eprow[data-i="0"] .eh', "10.0.0.11");
    await typeInto('#pEndpoints .eprow[data-i="0"] .eu', "root");
    const eps = () => evaluate(`JSON.stringify(${S}.doc.nodes.find((n) => n.id === "host-01").endpoints ?? [])`);
    check("패널에서 SSH 접속 넣기", (await eps()) === JSON.stringify([{ kind: "ssh", host: "10.0.0.11", user: "root" }]), await eps());
    await press('#pEndpoints .eprow[data-i="0"] .go');
    check("▶ — 셸 없이 ssh 를 띄운다(Windows Terminal 우선)", await until(async () => String(await toast()).includes("wt.exe ssh root@10.0.0.11 -p 22"), 2000), await toast());

    // 쓸 수 없는 글자 — 앱이 막고, Rust 도 다시 막는다
    await typeInto('#pEndpoints .eprow[data-i="0"] .eh', "a;calc");
    check("쓸 수 없는 호스트는 ▶ 가 꺼지고 이유가 보인다", (await evaluate(`document.querySelector('#pEndpoints .eprow[data-i="0"] .go').disabled`)) === true && (await evaluate(`!!document.querySelector("#pEndpoints .umsg")`)) === true);
    const rust = await evaluate(`window.__TAURI_INTERNALS__.invoke("open_endpoint", { kind: "ssh", host: "-oProxyCommand=calc", port: null, user: null, viewer: null }).then(() => "열림", (e) => String(e))`);
    check("Rust 도 옵션처럼 보이는 호스트를 거절", String(rust).includes("올바르지 않은 호스트"), rust);
    await typeInto('#pEndpoints .eprow[data-i="0"] .eh', "10.0.0.11");

    // VNC — 뷰어를 정하지 않으면 vnc:// 에 연결된 프로그램
    await press("#pEpAdd");
    await typeInto('#pEndpoints .eprow[data-i="1"] .ek', "vnc");
    await press('#pEndpoints .eprow[data-i="1"] .go');
    check("VNC — 뷰어가 없으면 vnc:// 로", await until(async () => String(await toast()).includes("explorer.exe vnc://10.0.0.11:5900"), 2000), await toast());
    check("VNC 가 있으면 뷰어 지정 줄", (await evaluate(`!!document.getElementById("pVncPick")`)) === true);

    // 우클릭 메뉴
    await evaluate(`${S}.set({ sel: null })`);
    const c = await center('#scene [data-id="host-01"] .card');
    await mouse("mousePressed", c.x, c.y, { button: "right", buttons: 2 });
    await mouse("mouseReleased", c.x, c.y, { button: "right", buttons: 0 });
    check("우클릭 — 접속 메뉴", await until(async () => String(await evaluate(`document.getElementById("nodeMenu")?.textContent ?? ""`)).includes("SSH root@10.0.0.11"), 2000));
    await press('#nodeMenu .ep-open[data-i="1"]');
    check("메뉴에서 열기", await until(async () => String(await toast()).includes("vnc://10.0.0.11:5900"), 2000) && (await evaluate(`!!document.getElementById("nodeMenu")`)) === false);
    await mouse("mousePressed", c.x, c.y, { button: "right", buttons: 2 });
    await mouse("mouseReleased", c.x, c.y, { button: "right", buttons: 0 });
    await until(async () => (await evaluate(`!!document.getElementById("nodeMenu")`)) === true, 2000);
    await key("Escape");
    check("Esc 로 메뉴 닫기", (await evaluate(`!!document.getElementById("nodeMenu")`)) === false);

    // 더블클릭 — 첫 접속
    await evaluate(`document.getElementById("toast") && (document.getElementById("toast").textContent = "")`);
    await mouse("mousePressed", c.x, c.y, { clickCount: 1 });
    await mouse("mouseReleased", c.x, c.y, { clickCount: 1, buttons: 0 });
    await mouse("mousePressed", c.x, c.y, { clickCount: 2 });
    await mouse("mouseReleased", c.x, c.y, { clickCount: 2, buttons: 0 });
    check("더블클릭 — 첫 접속(SSH)", await until(async () => String(await toast()).includes("wt.exe ssh root@10.0.0.11"), 2000), await toast());
    check("더블클릭해도 요소가 옮겨지지 않는다", (await evaluate(`${S}.doc.nodes.find((n) => n.id === "host-01").x`)) === 530);

    // 내보내기 IP 숨기기
    await evaluate(`${S}.apply((d) => ({ ...d, nodes: d.nodes.map((n) => (n.id === "fw" ? { ...n, sub: "UTM 203.0.113.5", attrs: [{ key: "IP", value: "10.0.0.254" }] } : n)) }))`);
    await press("#bExport");
    await press('[data-tab="md"]');
    const md = () => evaluate(`document.getElementById("mBody").textContent`);
    check("Markdown 에 접속 줄", String(await md()).includes("접속: SSH root@10.0.0.11 · VNC 10.0.0.11"));
    await press("#mHideIp");
    const hidden = String(await md());
    check("IP 숨기기 — Markdown 에 IP·접속이 없다", !/10\.0\.0\.\d+|203\.0\.113/.test(hidden) && !hidden.includes("접속:") && hidden.includes("UTM •••"), hidden.slice(0, 200));
    await press('[data-tab="viewer"]');
    await until(async () => (await evaluate("!!window.__archyscapeViewer")) === true, 4000);
    const html = String(await evaluate("window.__archyscapeViewer.html()"));
    check("IP 숨기기 — 뷰어 HTML 에도 없다", !/10\.0\.0\.\d+|203\.0\.113/.test(html));
    await press('[data-tab="image"]');
    await until(async () => (await evaluate("!!window.__archyscapeImage")) === true, 4000);
    check("IP 숨기기 — 이미지에도 없다", !/203\.0\.113/.test(String(await evaluate("window.__archyscapeImage.svg()"))));
    check("IP 숨기기를 기억", await until(async () => JSON.parse(fs.readFileSync(path.join(tmp, "state", "prefs.json"), "utf8")).hideIp === true, 2000));
    await press("#mHideIp");
    await key("Escape");
    check("원본 문서는 그대로", (await evaluate(`${S}.doc.nodes.find((n) => n.id === "host-01").endpoints.length`)) === 2);

    await evaluate(`${S}.load(${sample}, null)`);
    await evaluate(`${S}.set({ layer: "L2", sel: null })`);
  },

  // i18n — 파일 메뉴에서 영어로 바꾸면 화면 문자열이 모두 영어(문서 데이터·AI 내보내기·매뉴얼 제외), 기억하고, 되돌린다
  async ({ send, evaluate, tmp }) => {
    const { click, key, center } = io(send, evaluate);
    const press = async (sel) => {
      const c = await center(sel);
      await click(c.x, c.y);
    };
    const prefs = () => fs.readFileSync(path.join(tmp, "state", "prefs.json"), "utf8");
    // 화면의 글자 + title·placeholder·aria-label 중 한글 — 사용자 데이터(내 개체·라이브러리 이름)와 한국어로 두는 내보내기 본문은 뺀다
    const hangul = () =>
      evaluate(`(() => {
        const root = document.body.cloneNode(true);
        root.querySelectorAll(".item.mine, #mBody, #agentGuide, #toast, #mRecent, #mLang, select option[value^='t-'], #pCustom option").forEach((e) => e.remove());
        const bits = [root.innerText];
        root.querySelectorAll("[title],[placeholder],[aria-label]").forEach((e) => bits.push(e.getAttribute("title") ?? "", e.getAttribute("placeholder") ?? "", e.getAttribute("aria-label") ?? ""));
        return bits.join("\\n").split("\\n").filter((s) => /[가-힣]/.test(s)).slice(0, 5);
      })()`);
    const noHangul = async (what) => {
      const h = await hangul();
      check(`영어 화면에 한글 없음 — ${what}`, h.length === 0, JSON.stringify(h));
    };

    await evaluate(`${S}.set({ mode: "edit", sel: null, impact: null })`);
    const title = await evaluate(`${S}.doc.title`);
    await press("#bFile");
    await press('[data-lang="en"]');
    check("영어로 바꾸면 헤더가 영어", await until(async () => (await evaluate(`document.getElementById("bExport")?.textContent`)) === "Export", 3000));
    check("고른 언어를 앱 상태에 기억", await until(async () => JSON.parse(prefs()).lang === "en", 2000), prefs());
    check("언어를 바꿔도 문서는 그대로", (await evaluate(`${S}.doc.title`)) === title);

    await press("#bFile");
    await press("#mSample");
    check("영어 예제 문서", await until(async () => (await evaluate(`${S}.doc.title`)) === "HQ IT infrastructure", 3000));
    await evaluate(`${S}.set({ layer: "L1", sel: null })`);
    await sleep(150);
    await noHangul("빈 선택(단축키)");
    await evaluate(`${S}.set({ sel: { type: "node", id: "ups-1" }, impact: "ups-1" })`);
    await sleep(150);
    await noHangul("요소·영향 분석");
    await evaluate(`${S}.set({ sel: { type: "node", id: "rack-a" }, impact: null })`);
    await sleep(150);
    await noHangul("랙");
    await evaluate(`${S}.set({ sel: { type: "node", id: "host-01" } })`);
    await sleep(150);
    await noHangul("랙 안 장비");
    await evaluate(`${S}.set({ sel: { type: "edge", id: "e1" } })`);
    await sleep(150);
    await noHangul("연결");
    await evaluate(`${S}.selectNodes(["host-01", "host-02", "stor-01"])`);
    await sleep(150);
    await noHangul("여러 개");
    await evaluate(`${S}.set({ layer: "L2", sel: { type: "node", id: "vm-db" }, scenario: "s1", step: 2 })`);
    await sleep(150);
    await noHangul("어긋남·타임라인");
    await evaluate(`${S}.set({ mode: "explode", sel: null })`);
    await sleep(200);
    await noHangul("분해도");
    await evaluate(`${S}.set({ mode: "edit" })`);
    await press("#ctNew");
    await sleep(100);
    await noHangul("새 개체 대화상자");
    await key("Escape");
    await press("#bExport");
    for (const tab of ["md", "json", "image", "viewer", "agent"]) {
      await press(`[data-tab="${tab}"]`);
      if (tab === "viewer") await until(async () => (await evaluate("!!window.__archyscapeViewer")) === true, 4000);
      if (tab === "agent") await until(async () => (await evaluate(`!!document.getElementById("agentGuide")`)) === true, 4000);
      await sleep(100);
      await noHangul(`내보내기 › ${tab}`);
    }
    await press('[data-tab="viewer"]');
    await until(async () => (await evaluate("!!window.__archyscapeViewer")) === true, 4000);
    const html = String(await evaluate("window.__archyscapeViewer.html()"));
    check("영어로 내보낸 뷰어는 <html lang=en>", html.includes('<html lang="en">') && html.includes("<title>HQ IT infrastructure — Archyscape viewer</title>"));
    await key("Escape");
    const vfile = path.join(tmp, "viewer-en.html");
    fs.writeFileSync(vfile, html);
    const edge = await openEdge("file:///" + vfile.replace(/\\/g, "/") + "#layer=L2&sel=vm-db&impact=host-02&scenario=s1&step=2");
    try {
      await until(async () => (await edge.evaluate(`document.querySelectorAll("#vCanvas .node[data-id]").length`)) > 0, 6000);
      const vh = await edge.evaluate(`(document.body.innerText + [...document.querySelectorAll("[title],[aria-label]")].map(e => (e.title || "") + (e.getAttribute("aria-label") || "")).join("\\n")).split("\\n").filter(s => /[가-힣]/.test(s)).slice(0, 5)`);
      check("영어 뷰어 화면에 한글 없음", vh.length === 0, JSON.stringify(vh));
    } finally {
      await edge.close();
    }

    await press("#bFile");
    await sleep(100);
    await noHangul("파일 메뉴");
    await press('[data-lang="ko"]');
    check("한국어로 되돌리기", await until(async () => (await evaluate(`document.getElementById("bExport")?.textContent`)) === "내보내기", 3000));
    check("한국어도 기억", await until(async () => JSON.parse(prefs()).lang === "ko", 2000), prefs());
  },

  // ux-polish — 파일 메뉴 Esc, 관계 이름은 사람 말로(코드는 툴팁), 영향 분석 결과는 패널 맨 위, 접속 줄 글자가 잘리지 않음
  async ({ send, evaluate }) => {
    const { click, key, center } = io(send, evaluate);
    const press = async (sel) => {
      const c = await center(sel);
      await click(c.x, c.y);
    };
    const sample = fs.readFileSync(path.join(here, "fixtures", "sample.archyscape"), "utf8").trim();
    await evaluate(`${S}.load(${sample}, null)`);
    await evaluate(`${S}.set({ mode: "edit", layer: "L2", sel: { type: "node", id: "vm-web" }, impact: null })`);
    await press("#bFile");
    check("파일 메뉴 열림", (await evaluate(`!!document.querySelector(".filemenu .dropdown")`)) === true);
    await key("Escape");
    check("Esc 로 파일 메뉴 닫기 — 선택은 그대로", (await evaluate(`!!document.querySelector(".filemenu .dropdown")`)) === false && (await evaluate(`${S}.sel?.id`)) === "vm-web");
    const rel = await evaluate(`[...document.querySelectorAll("#panel .lkrow .rel")].map((e) => e.textContent + "|" + e.title).join(",")`);
    check("패널 관계는 사람 말(코드는 툴팁)", String(rel).includes("실행 위치|runs-on"), rel);
    check("관계 종류 고르기도 사람 말", (await evaluate(`[...document.querySelectorAll("#panel .addl select:nth-of-type(2) option")].map((o) => o.textContent).join(",")`)).startsWith("실행 위치"));
    await evaluate(`${S}.set({ layer: "L1", sel: { type: "node", id: "ups-1" }, impact: "ups-1" })`);
    await sleep(100);
    check("영향 분석 결과가 패널 맨 위", (await evaluate(`document.querySelector("#panel section")?.classList.contains("impact")`)) === true);
    await evaluate(`${S}.set({ impact: null })`);
    // 접속 줄 — 종류·포트 칸에 글자가 다 들어간다
    await evaluate(`${S}.apply((d) => ({ ...d, nodes: d.nodes.map((n) => (n.id === "ups-1" ? { ...n, endpoints: [{ kind: "web", host: "10.0.0.9", port: 8443 }, { kind: "rdp", host: "10.0.0.9", port: 33890 }] } : n)) }))`);
    await sleep(100);
    const fits = await evaluate(`[...document.querySelectorAll("#pEndpoints .ep, #pEndpoints .ek")].map((e) => { const c = document.createElement("canvas").getContext("2d"); const cs = getComputedStyle(e); c.font = cs.fontSize + " " + cs.fontFamily; const text = e.tagName === "SELECT" ? e.selectedOptions[0].textContent : e.value; const pad = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + (e.tagName === "SELECT" ? 16 : 2); return c.measureText(text).width + pad <= e.clientWidth + 1; }).join(",")`);
    check("접속 줄 종류·포트 칸에 글자가 다 보인다", !String(fits).includes("false"), fits);
    await evaluate(`${S}.load(${sample}, null)`);
    await evaluate(`${S}.set({ layer: "L2", sel: null })`);
  },

  // canvas-space — 레이어 지도·단계 목록 접기(기억), 작은 창에서 지도 줄이기, 작게 볼 때 글자 숨기기
  async ({ send, evaluate, tmp }) => {
    const { click, center } = io(send, evaluate);
    const press = async (sel) => {
      const c = await center(sel);
      await click(c.x, c.y);
    };
    const prefs = () => JSON.parse(fs.readFileSync(path.join(tmp, "state", "prefs.json"), "utf8"));
    const sample = fs.readFileSync(path.join(here, "fixtures", "sample.archyscape"), "utf8").trim();
    await evaluate(`${S}.load(${sample}, null)`);
    await evaluate(`${S}.set({ mode: "edit", layer: "L1", sel: null, impact: null, scenario: "s1" })`);
    await sleep(100);
    const navH = () => evaluate(`Math.round(document.getElementById("nav").getBoundingClientRect().height)`);
    const h0 = await navH();
    await press("#navFold");
    check("레이어 지도 접기 — 한 줄(지금 레이어 이름)", (await evaluate(`!!document.getElementById("navsvg")`)) === false && String(await evaluate(`document.querySelector("#nav .nh").textContent`)).startsWith("L1 · ") && (await navH()) < 50, `${h0} → ${await navH()}`);
    check("접기를 기억", await until(async () => prefs().navFolded === true, 2000));
    await press("#navFold");
    check("다시 펼치기", (await evaluate(`!!document.getElementById("navsvg")`)) === true && (await navH()) === h0);

    await press("#bTlFold");
    check("단계 목록 접기 — 재생 줄만", (await evaluate(`!!document.getElementById("chips")`)) === false && (await evaluate(`!!document.getElementById("bPlay")`)) === true);
    check("단계 목록 접기를 기억", await until(async () => prefs().tlFolded === true, 2000));
    await press("#bTlFold");
    check("단계 목록 다시 펼치기", (await evaluate(`!!document.getElementById("chips")`)) === true);

    // 작게 볼 때 설명 글자 숨기기
    const lod = () => evaluate(`document.getElementById("cv").classList.contains("lod-lo")`);
    await evaluate(`${S}.set({ view: { ...${S}.view, k: 0.5 } })`);
    await sleep(80);
    const hidden = await evaluate(`getComputedStyle(document.querySelector('#scene [data-id="host-01"] .sb')).display`);
    check("배율이 작으면 카드 설명 숨김", (await lod()) === true && hidden === "none", hidden);
    await evaluate(`${S}.set({ view: { ...${S}.view, k: 1 } })`);
    await sleep(80);
    check("배율이 크면 다시 보임", (await lod()) === false);

    // 작은 창 — 레이어 지도가 줄어든다
    await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await sleep(200);
    const w = await evaluate(`Math.round(document.getElementById("navsvg").getBoundingClientRect().width)`);
    check("작은 창에서는 레이어 지도를 줄인다", w === 240, w);
    await send("Emulation.clearDeviceMetricsOverride");
    await sleep(200);
    await evaluate(`${S}.set({ layer: "L2", sel: null })`);
  },

  // grow-no-overlap — 커진 호스트가 옆 카드를 밀어내 겹치지 않고, 알림에 커짐·밀어냄
  async ({ send, evaluate }) => {
    const { click, key, center } = io(send, evaluate);
    const sample = fs.readFileSync(path.join(here, "fixtures", "sample.archyscape"), "utf8").trim();
    await evaluate(`${S}.load(${sample}, null)`);
    // host-02 위에 VM 을 둘 더 얹어 두고(같은 자리 + runs-on) 어긋난 vm-db 를 맞춘다 → 4개 격자로 크게 커진다
    await evaluate(`${S}.apply((d) => { const h = d.nodes.find((n) => n.id === "host-02"); const vms = [1, 2].map((i) => ({ id: "vm-x" + i, layer: "L2", type: "vm", name: "VM x" + i, x: h.x, y: h.y })); return { ...d, nodes: [...d.nodes, ...vms], links: [...d.links, ...vms.map((v) => ({ id: "l-" + v.id, from: v.id, to: "host-02", kind: "runs-on" }))] }; })`);
    await evaluate(`${S}.set({ mode: "edit", layer: "L2", sel: { type: "node", id: "vm-db" }, impact: null })`);
    await sleep(100);
    const al = await center("#pAlign");
    await click(al.x, al.y);
    const toast = String(await evaluate(`document.getElementById("toast")?.textContent ?? ""`));
    check("앵커에 맞추기 — 알림에 커짐·밀어냄", toast.includes("커짐") && toast.includes("밀어냄"), toast);
    const clash = await evaluate(`(() => { const s = ${S}; const groups = new Set(["rack", "zone", "zoneDashed", "cluster"]); const ns = s.doc.nodes.filter((n) => n.layer === "L1" && !groups.has(n.type));
      const b = (n) => { const w = n.w ?? 150, h = n.h ?? 52; return [n.x - w / 2, n.y - h / 2, n.x + w / 2, n.y + h / 2]; };
      const out = []; ns.forEach((a, i) => ns.slice(i + 1).forEach((c) => { const p = b(a), q = b(c); if (p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3]) out.push(a.id + "/" + c.id); })); return out.join(","); })()`);
    check("커진 호스트가 옆 카드와 겹치지 않는다", clash === "", clash);
    await key("z", CTRL);
    check("되돌리기 한 번에 원래대로", (await evaluate(`${S}.doc.nodes.find((n) => n.id === "host-02").w ?? 0`)) === 0);
    await evaluate(`${S}.load(${sample}, null)`);
    await evaluate(`${S}.set({ layer: "L2", sel: null })`);
  },

  // find-import — Ctrl+F 찾아 가기, CSV 가져오기 미리 보기 → 넣기 → 한 번에 되돌리기
  async ({ send, evaluate }) => {
    const { click, key, center } = io(send, evaluate);
    const press = async (sel) => {
      const c = await center(sel);
      await click(c.x, c.y);
    };
    const sample = fs.readFileSync(path.join(here, "fixtures", "sample.archyscape"), "utf8").trim();
    await evaluate(`${S}.load(${sample}, null)`);
    await evaluate(`${S}.set({ mode: "edit", layer: "L3", sel: null, impact: null })`);
    await key("f", CTRL);
    check("Ctrl+F — 찾기 칸에 글자 입력", await until(async () => (await evaluate(`document.activeElement?.id`)) === "findQ", 2000));
    await send("Input.insertText", { text: "host-02" });
    check("찾기 결과", await until(async () => String(await evaluate(`document.getElementById("findList")?.textContent ?? ""`)).includes("ESXi host-02"), 2000));
    await key("Enter");
    await sleep(150);
    const got = await evaluate(`(() => { const s = ${S}; const r = document.getElementById("cv").getBoundingClientRect(); const n = s.doc.nodes.find((m) => m.id === "host-02"); const cx = s.view.x + n.x * s.view.k, cy = s.view.y + n.y * s.view.k; return [s.layer, s.sel?.id, Math.abs(cx - r.width / 2) < 2 && Math.abs(cy - r.height / 2) < 2, !!document.getElementById("find")].join(","); })()`);
    check("Enter — 그 레이어로 가서 고르고 화면 가운데, 찾기 닫힘", got === "L1,host-02,true,false", got);
    await press("#zFind");
    check("돋보기 단추로도 열린다", (await evaluate(`!!document.getElementById("findQ")`)) === true);
    await key("Escape");
    check("Esc 로 찾기 닫기", (await evaluate(`!!document.getElementById("find")`)) === false);

    // CSV 가져오기
    await press("#bFile");
    check("파일 메뉴에 CSV 가져오기", (await evaluate(`!!document.getElementById("mImport")`)) === true);
    await key("Escape");
    const csv = "이름,종류,소속,올려놓을 곳,IP\\nRack C,랙,,,\\nesx-31,서버,Rack C,,10.3.0.31\\nesx-32,서버,Rack C,,10.3.0.32\\nvm-31a,가상 머신,,esx-31,10.3.1.1\\nvm-31b,가상 머신,,esx-31,10.3.1.2\\nesx-31,서버,,,\\n";
    await evaluate(`window.__archyscapeImport("자산.csv", "${csv}")`);
    check("미리 보기 — 추가·건너뜀 개수", await until(async () => String(await evaluate(`document.getElementById("impSum")?.textContent ?? ""`)).startsWith("추가 5 · 갱신 0 · 건너뜀 1"), 2000), await evaluate(`document.getElementById("impSum")?.textContent ?? ""`));
    check("미리 보기 — 건너뛴 줄과 이유", String(await evaluate(`document.querySelector('.imptable tr[data-line="7"]')?.textContent ?? ""`)).includes("파일 안에서 이름이 겹쳐요"));
    const n0 = await evaluate(`${S}.doc.nodes.length`);
    const hist = await evaluate(`${S}.history.past.length`);
    await press("#impRun");
    check("가져오기 — 5개 추가 알림·창 닫힘", String(await evaluate(`document.getElementById("toast")?.textContent ?? ""`)).startsWith("5개 추가") && (await evaluate(`!!document.getElementById("modal")`)) === false);
    const placed = await evaluate(`(() => { const s = ${S}; const f = (nm) => s.doc.nodes.find((n) => n.name === nm); const b = (n) => { if (["rack","zone","zoneDashed","cluster"].includes(n.type)) return [n.x, n.y, n.x + n.w, n.y + n.h]; const w = n.w ?? 150, h = n.h ?? 52; return [n.x - w / 2, n.y - h / 2, n.x + w / 2, n.y + h / 2]; };
      const inn = (a, c) => { const p = b(a), q = b(c); return p[0] >= q[0] && p[1] >= q[1] && p[2] <= q[2] && p[3] <= q[3]; };
      const r = f("Rack C"), h = f("esx-31"), v = f("vm-31a");
      return [s.doc.nodes.length, inn(h, r), inn(f("esx-32"), r), inn(v, h), inn(f("vm-31b"), h), s.doc.links.some((l) => l.from === v.id && l.to === h.id), h.attrs?.[0]?.value].join(","); })()`);
    check("랙 안 격자, VM 은 호스트 위(관계), 속성", placed === `${n0 + 5},true,true,true,true,true,10.3.0.31`, placed);
    check("가져오기는 되돌릴 지점 하나", (await evaluate(`${S}.history.past.length`)) === hist + 1);
    await key("z", CTRL);
    check("Ctrl+Z 로 한 번에 취소", (await evaluate(`${S}.doc.nodes.length`)) === n0);
    await evaluate(`${S}.load(${sample}, null)`);
    await evaluate(`${S}.set({ layer: "L2", sel: null })`);
  },

  // onboarding — 첫 실행 안내(한 번), 빈 문서 안내, 팔레트 클릭·Enter 로 넣기, 아이콘 단추 이름
  async ({ send, evaluate, tmp }) => {
    const { click, key, center } = io(send, evaluate);
    const press = async (sel) => {
      const c = await center(sel);
      await click(c.x, c.y);
    };
    const X = "window.__archyscapeSession";
    const prefs = () => JSON.parse(fs.readFileSync(path.join(tmp, "state", "prefs.json"), "utf8"));
    await evaluate(`${X}.useSession.setState({ introDone: false })`);
    check("첫 실행 안내", String(await evaluate(`document.getElementById("intro")?.textContent ?? ""`)).includes("세 가지"));
    await press("#introOk");
    check("안내를 닫으면 다시 나오지 않게 기억", (await evaluate(`!!document.getElementById("intro")`)) === false && (await until(async () => prefs().introDone === true, 2000)));

    // 빈 문서 — 레이어 넷, 가운데 안내(끌어 놓기는 캔버스로 지나간다)
    await evaluate(`${S}.load({ schema: "archyscape/0.1", title: "빈", layers: [{ id: "L0", name: "건물·공간", kind: "site" }, { id: "L1", name: "인프라 장비", kind: "infra" }, { id: "L2", name: "가상화", kind: "virtual" }, { id: "L3", name: "서비스", kind: "service" }], nodes: [], edges: [], links: [], scenarios: [] }, null)`);
    await evaluate(`${S}.set({ mode: "edit", layer: "L1", sel: null, view: { x: 0, y: 0, k: 1 } })`);
    await sleep(100);
    check("빈 문서 안내와 단추", String(await evaluate(`document.getElementById("emptyHint")?.textContent ?? ""`)).includes("CSV 가져오기") && (await evaluate(`getComputedStyle(document.getElementById("emptyHint")).pointerEvents`)) === "none");
    // 팔레트 클릭 → 화면 가운데에
    await press('#palette .item[data-type="server"]');
    const one = await evaluate(`(() => { const s = ${S}; const n = s.doc.nodes[0]; const r = document.getElementById("cv").getBoundingClientRect(); return [s.doc.nodes.length, n?.type, n?.layer, s.sel?.id === n?.id, (() => { const c = document.querySelector('#scene [data-id="' + n.id + '"] .card').getBoundingClientRect(), v = document.getElementById("nav").getBoundingClientRect(); const free = !(c.left < v.right && v.left < c.right && c.top < v.bottom && v.top < c.bottom); return free && c.left > r.left && c.right < r.right && c.top > r.top && c.bottom < r.bottom && Math.abs(n.y - r.height / 2) < r.height / 4; })()].join(","); })()`);
    check("팔레트를 누르면 화면 가운데(지도·타임라인을 뺀 자리)에 넣고 고른다", one === "1,server,L1,true,true", one);
    check("요소가 생기면 빈 문서 안내가 사라진다", (await evaluate(`!!document.getElementById("emptyHint")`)) === false);
    await press('#palette .item[data-type="server"]');
    check("한 번 더 누르면 겹치지 않게 비켜 놓는다", (await evaluate(`(() => { const [a, b] = ${S}.doc.nodes; return a.x !== b.x && a.y !== b.y; })()`)) === true);
    // 키보드 — 팔레트 항목에서 Enter
    await evaluate(`document.querySelector('#palette .item[data-type="switch"]').focus()`);
    await key("Enter");
    check("팔레트 항목에서 Enter 로 넣기", (await evaluate(`${S}.doc.nodes.at(-1)?.type`)) === "switch");
    check("아이콘 단추에 이름(스크린 리더)", (await evaluate(`["bUndo", "bRedo", "zIn", "zFit", "zFind", "zHelp", "navAdd", "navSize", "bNewSc"].every((id) => !!document.getElementById(id)?.getAttribute("aria-label"))`)) === true);
    const sample = fs.readFileSync(path.join(here, "fixtures", "sample.archyscape"), "utf8").trim();
    await evaluate(`${S}.load(${sample}, null)`);
    await evaluate(`${S}.set({ layer: "L2", sel: null })`);
  },
  // file-link — 요소에 다른 저장 파일 연결(ref) → ↗ 로 새 탭, 탭마다 되돌리기·변경 표시, Alt+←·Ctrl+Tab, 없는 파일은 알림만
  async ({ send, evaluate, tmp, docPath }) => {
    const { click, key, center } = io(send, evaluate);
    const press = async (sel) => {
      const c = await center(sel);
      await click(c.x, c.y);
    };
    const has = (sel) => evaluate(`!!document.querySelector(${JSON.stringify(sel)})`);
    const ALT = 1;
    fs.mkdirSync(path.join(tmp, "racks"), { recursive: true });
    const child = { schema: "archyscape/0.1", title: "Rack A 상세", layers: [{ id: "L1", name: "장비", kind: "infra" }], nodes: [{ id: "sv-9", layer: "L1", type: "server", name: "DB 서버 9", x: 300, y: 200 }], edges: [], links: [], scenarios: [] };
    fs.writeFileSync(path.join(tmp, "racks", "rack-a.archyscape"), JSON.stringify(child));
    const sample = fs.readFileSync(path.join(here, "fixtures", "sample.archyscape"), "utf8").trim();
    await evaluate(`${S}.load(${sample}, ${JSON.stringify(docPath)})`);
    await evaluate(`${S}.apply((d) => ({ ...d, nodes: d.nodes.map((n) => (n.id === "rack-a" ? { ...n, ref: "racks/rack-a.archyscape" } : n)) }))`);
    await evaluate(`${S}.set({ mode: "edit", layer: "L1", sel: null, impact: null })`);
    await key("f");
    await sleep(150);
    check("연결한 요소에 ↗ 표시", await has('#scene [data-ref="rack-a"]'));
    check("탭이 하나면 탭 줄이 없다", !(await has("#tabs")));
    await press('#scene [data-ref="rack-a"] rect');
    check("↗ 를 누르면 상세 파일이 새 탭으로", await until(async () => String(await evaluate(`${S}.filePath`)).endsWith("rack-a.archyscape"), 4000));
    check("새 탭의 문서", (await evaluate(`${S}.doc.title`)) === "Rack A 상세" && (await evaluate(`${S}.history.past.length`)) === 0);
    check("탭 두 개와 경로(본사 › rack-a)", (await evaluate(`document.querySelectorAll("#tabs .tab").length`)) === 2 && String(await evaluate(`document.getElementById("crumbs")?.textContent`)).includes("본사 인프라›rack-a"), await evaluate(`document.getElementById("crumbs")?.textContent`));
    await evaluate(`${S}.apply((d) => ({ ...d, title: "Rack A 고침" }))`);
    await sleep(80);
    check("고친 탭에 변경 표시", (await evaluate(`document.querySelector("#tabs .tab.on .dirty") !== null`)) === true);
    await key("ArrowLeft", ALT);
    await sleep(120);
    check("Alt+← 로 상위 파일로", String(await evaluate(`${S}.filePath`)) === docPath && (await evaluate(`${S}.doc.nodes.find((n) => n.id === "rack-a").ref`)) === "racks/rack-a.archyscape");
    check("탭마다 되돌리기 기록", (await evaluate(`${S}.history.past.length`)) === 1 && (await evaluate(`${S}.layer`)) === "L1");
    check("다른 탭의 변경 표시는 남는다", (await evaluate(`[...document.querySelectorAll("#tabs .tab")].filter((t) => t.querySelector(".dirty")).length`)) === 2);
    const recFile = path.join(tmp, "state", "recovery.archyscape");
    check("자동 저장은 저장 안 한 탭 전부(지금 탭 먼저)", (await evaluate(`window.__archyscapeSession.autosaveNow()`)) === true && JSON.parse(fs.readFileSync(recFile, "utf8")).items.map((x) => x.doc.title).join("|") === "본사 IT 인프라|Rack A 고침", JSON.parse(fs.readFileSync(recFile, "utf8")).items?.map((x) => x.doc.title).join("|"));
    await press('#scene [data-ref="rack-a"] rect');
    await sleep(150);
    check("이미 열린 파일은 그 탭으로(고친 내용 그대로)", (await evaluate(`document.querySelectorAll("#tabs .tab").length`)) === 2 && (await evaluate(`${S}.doc.title`)) === "Rack A 고침");
    await key("Tab", CTRL);
    await sleep(100);
    check("Ctrl+Tab 다음 탭", String(await evaluate(`${S}.filePath`)) === docPath);
    await key("Tab", CTRL);
    await key("z", CTRL);
    await sleep(80);
    await press("#tabs .tab.on .tx");
    await sleep(150);
    check("깨끗한 탭은 묻지 않고 닫힌다 → 탭 줄 사라짐", !(await has("#tabs")) && String(await evaluate(`${S}.filePath`)) === docPath);
    // 없는 파일
    await evaluate(`${S}.apply((d) => ({ ...d, nodes: d.nodes.map((n) => (n.id === "rack-a" ? { ...n, ref: "없음/x.archyscape" } : n)) }))`);
    await sleep(100);
    await press('#scene [data-ref="rack-a"] rect');
    check("없는 상세 파일은 알림만(탭 안 생김)", (await until(async () => String(await evaluate(`document.getElementById("toast")?.textContent ?? ""`)).includes("열 수 없어요"), 3000)) && !(await has("#tabs")));
    // 패널 — 연결 칸, 빼기
    await evaluate(`${S}.set({ sel: { type: "node", id: "rack-a" } })`);
    await sleep(100);
    check("패널에 상세 파일", String(await evaluate(`document.getElementById("pRefOpen")?.textContent`)).includes("x"));
    await press("#pRefUnlink");
    check("연결 빼기", (await evaluate(`"ref" in ${S}.doc.nodes.find((n) => n.id === "rack-a")`)) === false && !(await has('#scene [data-ref="rack-a"]')));
    // 복구 — 탭 둘이 저장 안 됨으로 되살아난다
    await evaluate(`${S}.load(${sample}, null)`);
    const recDoc = JSON.parse(sample);
    fs.writeFileSync(recFile, JSON.stringify({ recovery: 2, at: Date.now(), items: [{ filePath: docPath, doc: { ...recDoc, title: "복구 1" } }, { filePath: null, doc: { ...child, title: "복구 2" } }] }));
    await evaluate(`window.__archyscapeSession.initSession()`);
    await sleep(80);
    check("복구 제안에 문서 수", String(await evaluate(`document.getElementById("recovery")?.textContent ?? ""`)).includes("외 1개"));
    await press("#recAccept");
    await sleep(150);
    check("복구하면 탭 둘, 둘 다 저장 안 됨, 첫 문서가 지금 탭", (await evaluate(`document.querySelectorAll("#tabs .tab").length`)) === 2 && (await evaluate(`document.querySelectorAll("#tabs .tab .dirty").length`)) === 2 && (await evaluate(`${S}.doc.title`)) === "복구 1");
    const clean = `window.__archyscape.setState((s) => ({ saved: s.history.present }))`;
    await key("Tab", CTRL);
    await evaluate(clean);
    await key("w", CTRL);
    await sleep(100);
    await evaluate(clean);
    check("복구한 탭 닫기", !(await has("#tabs")));
    await evaluate(`${S}.load(${sample}, null)`);
    await evaluate(`${S}.set({ layer: "L2", sel: null })`);
  },

  // export-linked — 내보내기 "상세 파일 포함": AI 컨텍스트 하나로 묶기, 뷰어 HTML 안에서 ↗ 로 들어가고 ← 로 돌아오기
  async ({ send, evaluate, tmp, docPath }) => {
    const { click, key, center } = io(send, evaluate);
    const press = async (sel) => {
      const c = await center(sel);
      await click(c.x, c.y);
    };
    fs.mkdirSync(path.join(tmp, "racks"), { recursive: true });
    const child = { schema: "archyscape/0.1", title: "Rack A 상세", layers: [{ id: "L1", name: "장비", kind: "infra" }], nodes: [{ id: "sv-9", layer: "L1", type: "server", name: "DB 서버 9", x: 300, y: 200, attrs: [{ key: "IP", value: "10.9.9.9" }], ref: "../본사 인프라.archyscape" }], edges: [], links: [], scenarios: [] };
    fs.writeFileSync(path.join(tmp, "racks", "rack-a.archyscape"), JSON.stringify(child));
    const sample = fs.readFileSync(path.join(here, "fixtures", "sample.archyscape"), "utf8").trim();
    await evaluate(`${S}.load(${sample}, ${JSON.stringify(docPath)})`);
    await evaluate(`${S}.apply((d) => ({ ...d, nodes: d.nodes.map((n) => (n.id === "rack-a" ? { ...n, ref: "racks/rack-a.archyscape" } : n)) }))`);
    await evaluate(`${S}.set({ mode: "edit", layer: "L1", sel: null, impact: null })`);
    await press("#bExport");
    const body = () => evaluate(`document.getElementById("mBody")?.textContent ?? ""`);
    check("상세 파일 포함 — 기본으로 켜지고 개수", await until(async () => String(await evaluate(`document.getElementById("mLinkedNote")?.textContent`)).includes("상세 파일 1개"), 4000), await evaluate(`document.getElementById("mLinkedNote")?.textContent`));
    const md = String(await body());
    check("AI 컨텍스트에 상세 파일 절과 내용", md.includes("# 상세 파일 `racks/rack-a.archyscape` — Rack A 상세") && md.includes("DB 서버 9") && md.includes("(`rack-a`)에서 연결"));
    check("되돌아가는 연결(순환)은 한 번만", md.split("# 상세 파일 `").length === 2);
    await press("#mHideIp");
    check("IP 숨기기는 상세 파일에도", await until(async () => !String(await body()).includes("10.9.9.9") && String(await body()).includes("DB 서버 9"), 2000));
    await press("#mHideIp");
    await press("#mLinked");
    check("끄면 지금 파일만", await until(async () => !String(await body()).includes("# 상세 파일 `"), 2000));
    await press("#mLinked");
    await until(async () => String(await body()).includes("# 상세 파일 `"), 3000);

    await press('[data-tab="viewer"]');
    await until(async () => (await evaluate("!!window.__archyscapeViewer")) === true, 4000);
    await until(async () => String(await evaluate("window.__archyscapeViewer.html()")).includes('id="archy-linked"'), 4000);
    const html = String(await evaluate("window.__archyscapeViewer.html()"));
    await key("Escape");
    check("뷰어 HTML 에 상세 파일 묶음", html.includes('id="archy-linked"'));
    const file = path.join(tmp, "연결 뷰어.html");
    fs.writeFileSync(file, html);
    const url = "file:///" + file.replace(/\\/g, "/");
    const edge = await openEdge(url);
    try {
      const E = edge.evaluate;
      await until(async () => (await E(`!!document.querySelector('#vCanvas [data-ref="rack-a"] rect')`)) === true, 6000);
      const tapRef = `(() => { const r = document.querySelector('#vCanvas [data-ref="rack-a"] rect').getBoundingClientRect(); const o = { bubbles: true, pointerId: 1, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }; const svg = document.getElementById("vCanvas"); svg.dispatchEvent(new PointerEvent("pointerdown", o)); svg.dispatchEvent(new PointerEvent("pointerup", o)); })()`;
      await E(tapRef);
      check("뷰어에서 ↗ 를 누르면 상세 파일로", await until(async () => (await E(`document.querySelector(".vtitle").textContent`)) === "Rack A 상세", 3000));
      check("경로·주소에 파일", (await E(`!!document.getElementById("vTrail")`)) === true && String(await E("location.hash")).includes("file=racks"));
      await E(`document.getElementById("vBack").click()`);
      await sleep(150);
      check("← 로 상위 파일", (await E(`document.querySelector(".vtitle").textContent`)) !== "Rack A 상세" && !(await E(`!!document.getElementById("vTrail")`)));
    } finally {
      await edge.close();
    }
    const edge2 = await openEdge(url + "#file=racks%2Frack-a.archyscape");
    try {
      check("#file= 링크로 상세 파일에서 시작", await until(async () => (await edge2.evaluate(`document.querySelector(".vtitle")?.textContent`)) === "Rack A 상세", 6000));
    } finally {
      await edge2.close();
    }
    await evaluate(`${S}.load(${sample}, null)`);
    await evaluate(`${S}.set({ layer: "L2", sel: null })`);
  },

  // link-flow — 새 상세 파일 만들기 · 찾을 수 없는 상세 파일 표시 · 상세 파일로 떼어 내기(쌓인 것까지, 경계 선은 랙으로)
  async ({ send, evaluate, tmp, docPath }) => {
    const { key } = io(send, evaluate);
    const has = (sel) => evaluate(`!!document.querySelector(${JSON.stringify(sel)})`);
    const D = "window.__archyscapeDetail";
    const sample = fs.readFileSync(path.join(here, "fixtures", "sample.archyscape"), "utf8").trim();
    await evaluate(`${S}.load(${sample}, ${JSON.stringify(docPath)})`);
    await evaluate(`${S}.set({ mode: "edit", layer: "L1", sel: { type: "node", id: "rack-a" }, impact: null })`);
    await sleep(100);
    check("상세 파일 칸은 칩으로 접혀 있다", (await has("#pRefShow")) && !(await has("#pRefNew")));
    await evaluate(`document.getElementById("pRefShow").click()`);
    await sleep(80);
    check("패널에 새로 만들기·고르기·떼어 내기", (await has("#pRefNew")) && (await has("#pRefPick")) && (await has("#pRefExtract")));
    // 새로 만들기
    const upsFile = path.join(tmp, "UPS-1.archyscape");
    await evaluate(`${D}.createDetail("ups-1", ${JSON.stringify(upsFile)})`);
    await sleep(150);
    const made = fs.existsSync(upsFile) ? JSON.parse(fs.readFileSync(upsFile, "utf8")) : null;
    check("새 상세 파일 — 같은 레이어 구성에 그 요소 하나", made?.title === "UPS-1" && made.layers.length === 4 && made.nodes.length === 1 && made.nodes[0].id === "ups-1");
    check("만들면 탭으로 열린다", String(await evaluate(`${S}.filePath`)) === upsFile && (await evaluate(`document.querySelectorAll("#tabs .tab").length`)) === 2);
    await key("w", CTRL);
    await sleep(100);
    check("원래 문서에 연결(이 폴더 기준)", (await evaluate(`${S}.doc.nodes.find((n) => n.id === "ups-1").ref`)) === "UPS-1.archyscape");
    // 찾을 수 없는 상세 파일
    fs.unlinkSync(upsFile);
    await evaluate(`${D}.checkRefs()`);
    await sleep(100);
    check("파일이 없으면 ↗ 를 빨간 점선으로", await has('#scene .refbad[data-id="ups-1"] .reflink'));
    await evaluate(`${S}.set({ sel: { type: "node", id: "ups-1" } })`);
    await sleep(80);
    check("패널에 찾을 수 없음 안내", await has("#pRefBroken"));
    // 떼어 내기
    const rackFile = path.join(tmp, "Rack A.archyscape");
    await evaluate(`${D}.extractToDetail("rack-a", ${JSON.stringify(rackFile)}, true)`);
    await sleep(150);
    const child = fs.existsSync(rackFile) ? JSON.parse(fs.readFileSync(rackFile, "utf8")) : null;
    check("떼어 낸 파일 — 랙·장비·VM·서비스 10개", child?.nodes.length === 10 && child.nodes.some((n) => n.id === "svc-db"));
    check("원래 문서 — 옮긴 것은 빠지고 랙은 ↗ 상자로", (await evaluate(`${S}.doc.nodes.some((n) => n.id === "host-01" || n.id === "vm-web")`)) === false && (await evaluate(`${S}.doc.nodes.find((n) => n.id === "rack-a").ref`)) === "Rack A.archyscape");
    check("코어 스위치 → 장비 선은 랙으로 다시 잇는다", (await evaluate(`${S}.doc.edges.filter((e) => e.from === "sw-core" && e.to === "rack-a").length`)) === 1);
    check("알림에 옮긴 수·다시 이은 선", String(await evaluate(`document.getElementById("toast")?.textContent ?? ""`)).includes("옮길 요소 9개"));
    check("알림에 끊은 선 이름", String(await evaluate(`document.getElementById("toast")?.textContent ?? ""`)).includes("vSwitch0 → VM"));
    await key("z", CTRL);
    await sleep(80);
    check("Ctrl+Z 로 이 문서는 되돌리고 새 파일은 남는다", (await evaluate(`${S}.doc.nodes.some((n) => n.id === "host-01")`)) === true && fs.existsSync(rackFile));
    await evaluate(`${S}.load(${sample}, null)`);
    await evaluate(`${S}.set({ layer: "L2", sel: null })`);
  },

  // ui-tidy — 뜬 패널이 가리면 화면 비키기 · Tab/Shift+Tab 으로 요소 고르기·Enter 로 패널 · 평소 안내는 ⓘ · 탭 끌어 순서
  async ({ send, evaluate }) => {
    const { click, key, center } = io(send, evaluate);
    const press = async (sel) => {
      const c = await center(sel);
      await click(c.x, c.y);
    };
    const rect = (sel) => evaluate(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { l: r.left, r: r.right }; })()`);
    const sample = fs.readFileSync(path.join(here, "fixtures", "sample.archyscape"), "utf8").trim();
    await evaluate(`${S}.load(${sample}, null)`);
    await evaluate(`${S}.set({ mode: "edit", layer: "L1", sel: { type: "node", id: "rtr" }, impact: null })`);
    await sleep(100);
    await press("#pPin"); // 고정 풀기
    await evaluate(`${S}.set({ sel: null })`);
    await key("f");
    await sleep(100);
    // 화면 맞춤은 이제 지도·패널 자리를 비워 두므로, UPS-1 이 오른쪽 끝(뜬 패널 자리)에 오게 옮겨 둔다
    await evaluate(`(() => { const s = ${S}; const r = document.getElementById("cv").getBoundingClientRect(); const u = s.doc.nodes.find((n) => n.id === "ups-1"); s.set({ view: { ...s.view, x: r.width - 150 - (u.x + 75) * s.view.k } }); })()`);
    await sleep(100);
    check("평소 안내는 ? 하나로", (await evaluate(`document.getElementById("badgeTip").textContent.trim()`)) === "?");
    {
      const h = await evaluate(`(() => { const r = document.getElementById("badgeTip").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
      await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: h.x, y: h.y });
      await sleep(80);
      check("? 에 올리면 말풍선", String(await evaluate(`document.querySelector(".hintpop")?.textContent ?? ""`)).length > 10);
      await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: h.x + 300, y: h.y + 300 });
      await sleep(80);
      check("벗어나면 말풍선이 닫힌다", (await evaluate(`!document.querySelector(".hintpop")`)) === true);
    }
    const before = await rect('#scene [data-id="ups-1"] .card');
    await evaluate(`${S}.set({ sel: { type: "node", id: "ups-1" } })`);
    await sleep(200);
    const after = await rect('#scene [data-id="ups-1"] .card');
    const pl = (await rect("#panel")).l;
    check("뜬 패널이 가리던 요소를 비켜 보인다", before.r > pl && after.r < pl, `${Math.round(before.r)} → ${Math.round(after.r)} < ${Math.round(pl)}`);
    // 키보드
    await key("Escape");
    await evaluate(`document.activeElement?.blur()`);
    await key("Tab");
    check("Tab — 맨 위 줄 왼쪽 요소부터", (await evaluate(`${S}.sel?.id`)) === "rtr");
    await key("Tab");
    check("Tab — 다음 요소", (await evaluate(`${S}.sel?.id`)) === "fw");
    await key("Tab", SHIFT);
    check("Shift+Tab — 이전 요소", (await evaluate(`${S}.sel?.id`)) === "rtr");
    await key("Enter");
    await sleep(80);
    check("Enter — 패널 이름 칸으로", (await evaluate(`document.activeElement?.id`)) === "pName");
    await key("Escape");
    await key("Escape");
    // 영향 분석 단추(패널 아래쪽)를 누르면 결과(패널 맨 위)가 보이게 올라간다
    await evaluate(`${S}.set({ sel: { type: "node", id: "ups-1" } })`);
    await sleep(100);
    await press("#pImpact");
    await sleep(150);
    check("영향 분석을 누르면 패널이 맨 위로(결과가 보인다)", (await evaluate(`document.getElementById("panel").scrollTop`)) === 0 && (await evaluate(`!!document.querySelector("#panel .impact")`)) === true);
    await key("Escape");
    // 요소 패널 — 자주 쓰는 동작이 위, 빈 칸은 칩
    await evaluate(`${S}.set({ sel: { type: "node", id: "rtr" } })`);
    await sleep(100);
    check("자주 쓰는 동작(영향 분석·위 레이어·삭제)이 속성 칸보다 위", (await evaluate(`document.getElementById("pActs").getBoundingClientRect().top < document.getElementById("pChips").getBoundingClientRect().top`)) === true);
    check("비어 있는 속성·접속·상세 파일은 칩", (await evaluate(`[...document.querySelectorAll("#pChips .chip")].map((b) => b.id).join(",")`)) === "pAttrAdd,pEpAdd,pRefShow");
    // 긴 이름은 카드 안에서 말줄임
    await evaluate(`${S}.apply((d) => ({ ...d, nodes: [...d.nodes, { id: "long-1", layer: "L1", type: "server", name: "주문 처리 데이터베이스 서버 Windows Server 2022", sub: "아주 긴 설명 문장이 카드 밖으로 나가면 안 됩니다", x: 300, y: 650 }] }))`);
    await evaluate(`${S}.set({ sel: null, view: { x: 0, y: 0, k: 1 } })`);
    await sleep(150);
    const ovf = await evaluate(`[...document.querySelectorAll('#scene .node[data-id]')].filter((g) => { const c = g.querySelector('.card').getBoundingClientRect(); return [...g.querySelectorAll('.nm, .sb')].some((t) => t.getBoundingClientRect().right > c.right - 1); }).map((g) => g.dataset.id).join(",")`);
    check("긴 이름·설명이 카드 오른쪽을 넘지 않는다", ovf === "", ovf);
    await key("z", CTRL);
    // 자동 정리 — 랙 안에 겹치게 넣은 서버들 → ▦ 안 정리
    await evaluate(`${S}.apply((d) => ({ ...d, nodes: [...d.nodes, ...[0, 1, 2, 3, 4].map((i) => ({ id: "mx" + i, layer: "L1", type: "server", name: "서버 " + i, x: 470 + i * 13, y: 450 + (i % 2) * 9, parent: "rack-a" }))] }))`);
    await evaluate(`${S}.set({ sel: { type: "node", id: "rack-a" } })`);
    await sleep(100);
    const kidsOverlap = () => evaluate(`(() => { const s = ${S}; const ks = [...document.querySelectorAll('#scene .node[data-id]')].filter((g) => s.doc.nodes.find((n) => n.id === g.dataset.id)?.parent === "rack-a").map((g) => g.querySelector(".card").getBoundingClientRect()); return ks.some((a, i) => ks.some((b, j) => i < j && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)); })()`);
    check("정리 전에는 겹쳐 있다", (await kidsOverlap()) === true);
    await press("#pArrange");
    await sleep(150);
    check("▦ 안 정리 — 랙 안 요소가 겹치지 않게 격자로", (await kidsOverlap()) === false && String(await evaluate(`document.getElementById("toast")?.textContent ?? ""`)).includes("정리했어요"));
    await key("z", CTRL);
    await key("z", CTRL);
    // 여러 개 고르기 → ▦ 격자로 정리
    await evaluate(`${S}.selectNodes(["rtr", "fw", "ws-01", "sw-acc", "ups-1"])`);
    await sleep(100);
    await press("#pGrid");
    await sleep(150);
    const gridOk = await evaluate(`(() => { const ids = ["rtr", "fw", "ws-01", "sw-acc", "ups-1"]; const bs = ids.map((id) => document.querySelector('#scene [data-id="' + id + '"] .card').getBoundingClientRect()); return !bs.some((a, i) => bs.some((b, j) => i < j && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)) && new Set(bs.map((b) => Math.round(b.top))).size <= 2; })()`);
    check("▦ 격자로 정리 — 겹치지 않고 두 줄 안", gridOk === true);
    await key("z", CTRL);
    await key("Escape");
    // 연결 중에는 할 일을 글로
    await key("c");
    check("연결 도구에서는 안내를 글로", String(await evaluate(`document.getElementById("badgeTip").textContent`)).includes("클릭"));
    await key("v");
    // 다시 고정
    await evaluate(`${S}.set({ sel: { type: "node", id: "rtr" } })`);
    await sleep(80);
    await press("#pPin");
    await evaluate(`${S}.set({ layer: "L2", sel: null })`);
  },

  // cross-file — 상세 파일까지 영향 분석(걸린 상세 파일은 전체)·찾기·AI 컨텍스트
  async ({ send, evaluate, tmp, docPath }) => {
    const { click, key, center, typeInto } = io(send, evaluate);
    const press = async (sel) => {
      const c = await center(sel);
      await click(c.x, c.y);
    };
    fs.mkdirSync(path.join(tmp, "racks"), { recursive: true });
    const mk = (title, nodes) => ({ schema: "archyscape/0.1", title, layers: [{ id: "L1", name: "장비", kind: "infra" }], nodes, edges: [], links: [], scenarios: [] });
    fs.writeFileSync(path.join(tmp, "racks", "rack-a.archyscape"), JSON.stringify(mk("Rack A 상세", [{ id: "sv-9", layer: "L1", type: "server", name: "DB 서버 9", x: 300, y: 200, ref: "shelf.archyscape" }, { id: "sv-8", layer: "L1", type: "server", name: "앱 서버 8", x: 500, y: 200 }])));
    fs.writeFileSync(path.join(tmp, "racks", "shelf.archyscape"), JSON.stringify(mk("디스크 셸프", [{ id: "d1", layer: "L1", type: "storage", name: "셸프 1", x: 300, y: 200 }])));
    const sample = fs.readFileSync(path.join(here, "fixtures", "sample.archyscape"), "utf8").trim();
    await evaluate(`${S}.load(${sample}, ${JSON.stringify(docPath)})`);
    await evaluate(`${S}.apply((d) => ({ ...d, nodes: d.nodes.map((n) => (n.id === "rack-a" ? { ...n, ref: "racks/rack-a.archyscape" } : n)) }))`);
    await evaluate(`${S}.set({ mode: "edit", layer: "L1", sel: { type: "node", id: "ups-1" }, impact: "ups-1" })`);
    const cross = () => evaluate(`document.getElementById("pImpCross")?.textContent ?? ""`);
    check("영향 분석 — 상세 파일까지(걸린 파일은 전체, 그 안의 상세 파일도)", await until(async () => String(await cross()).includes("Rack A 상세") && String(await cross()).includes("디스크 셸프"), 4000), await cross());
    check("파일마다 요소 수", String(await cross()).includes("요소 2개 전체") && String(await cross()).includes("요소 1개 전체"));
    await evaluate(`${S}.set({ impact: "fw", sel: { type: "node", id: "fw" } })`);
    await sleep(300);
    check("상세 파일이 걸린 요소가 영향 밖이면 없다", !(await evaluate(`!!document.getElementById("pImpCross")`)));
    await evaluate(`${S}.set({ impact: "ups-1", sel: { type: "node", id: "ups-1" } })`);
    await until(async () => String(await cross()).includes("Rack A 상세"), 4000);
    await press('#pImpCross [data-file="racks/rack-a.archyscape"]');
    check("누르면 그 상세 파일 탭", await until(async () => String(await evaluate(`${S}.filePath`)).endsWith("rack-a.archyscape"), 3000));
    await key("w", CTRL);
    await sleep(100);
    // AI 컨텍스트
    await press("#bExport");
    check("AI 컨텍스트 영향 분석에 상세 파일까지", await until(async () => String(await evaluate(`document.getElementById("mBody")?.textContent ?? ""`)).includes("- 상세 파일까지: `racks/rack-a.archyscape` Rack A 상세(요소 2개 전체)"), 4000));
    await key("Escape");
    // 찾기
    await evaluate(`${S}.set({ impact: null, sel: null })`);
    await key("f", CTRL);
    await typeInto("#findQ", "DB 서버 9");
    check("찾기 — 상세 파일 안의 요소도(파일 이름과)", await until(async () => String(await evaluate(`document.querySelector('#findList [data-file]')?.textContent ?? ""`)).includes("rack-a"), 4000));
    await key("Enter");
    check("고르면 그 파일 탭에서 그 요소로", await until(async () => String(await evaluate(`${S}.filePath`)).endsWith("rack-a.archyscape") && (await evaluate(`${S}.sel?.id`)) === "sv-9", 3000));
    await key("w", CTRL);
    await sleep(100);
    await evaluate(`${S}.load(${sample}, null)`);
    await evaluate(`${S}.set({ layer: "L2", sel: null })`);
  },

  // chrome-slim — 패널 고정 풀기(고를 때만 뜸)·? 단축키·⚙ 레이어 설정·아이콘 막대·레이어 지도 자리/크기/M·시나리오 없으면 단추 하나
  async ({ send, evaluate, tmp }) => {
    const { click, key, center, dragTo } = io(send, evaluate);
    const press = async (sel) => {
      const c = await center(sel);
      await click(c.x, c.y);
    };
    const prefs = () => JSON.parse(fs.readFileSync(path.join(tmp, "state", "prefs.json"), "utf8"));
    const rect = (sel) => evaluate(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; const r = e.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) }; })()`);
    const has = (sel) => evaluate(`!!document.querySelector(${JSON.stringify(sel)})`);
    const sample = fs.readFileSync(path.join(here, "fixtures", "sample.archyscape"), "utf8").trim();
    await evaluate(`${S}.load(${sample}, null)`);
    await evaluate(`${S}.set({ mode: "edit", layer: "L1", sel: null, impact: null, layerPanel: false })`);
    await sleep(150);
    const w0 = (await rect("#cv")).w;
    await press("#pPin");
    await sleep(150);
    check("고정 풀기 — 고른 게 없으면 패널이 닫히고 캔버스가 넓어진다", !(await has("#panel")) && (await rect("#cv")).w >= w0 + 270, `${w0} → ${(await rect("#cv")).w}`);
    check("고정 풀기를 기억", await until(async () => prefs().panelPinned === false, 2000));
    const w1 = (await rect("#cv")).w;
    await evaluate(`${S}.set({ sel: { type: "node", id: "ups-1" } })`);
    await sleep(150);
    const pr = await rect("#panel");
    check("고르면 패널이 캔버스 위에 뜬다(캔버스 폭 그대로)", (await has("#panel.float")) && (await rect("#cv")).w === w1);
    check("뜬 패널만큼 확대 단추가 비켜 선다", (await rect("#zIn")).r < pr.l, `${(await rect("#zIn")).r} < ${pr.l}`);
    check("뜬 패널에는 고른 요소만(레이어 설정 없음)", (await has("#pName")) && !(await has("#pLName")));
    await key("Escape");
    await sleep(100);
    check("Esc 로 선택을 풀면 패널이 닫힌다", !(await has("#panel")));
    await press("#bLayerSet");
    check("⚙ 로 레이어 설정이 뜬다", await has("#panel.float #pLName"));
    await press("#pClose");
    check("✕ 로 닫는다", !(await has("#panel")));
    // drift-text — 레이어 바 ⚙ 옆 어긋남은 숫자만이 아니라 글로
    await evaluate(`${S}.set({ layer: "L2", sel: null, mode: "edit" })`);
    await sleep(80);
    const lset = () => evaluate(`document.getElementById("bLayerSet")?.textContent ?? ""`);
    const before = await lset();
    const drift0 = Number((/어긋남 (\d+)/.exec(before) ?? [0, 0])[1]);
    await evaluate(`${S}.apply(d => ({ ...d, nodes: d.nodes.map(n => n.id === "vm-web" ? { ...n, x: n.x + 700 } : n) }))`);
    await sleep(80);
    check("레이어 바 어긋남 표시가 글(어긋남 n)", (await lset()) === `⚙ 어긋남 ${drift0 + 1}`, await lset());
    await evaluate(`${S}.undo()`);
    await sleep(80);
    check("되돌리면 이전 표시", (await lset()) === before, before + " / " + (await lset()));
    await evaluate(`${S}.set({ layer: "L1" })`);
    await press("#zHelp");
    check("? 로 단축키 목록", (await evaluate(`document.querySelectorAll("#help .keys li").length`)) >= 8);
    await press("#cv");
    check("바깥을 누르면 단축키 목록이 닫힌다", !(await has("#help")));

    // 팔레트 아이콘 막대
    await press("#palRail");
    await sleep(100);
    const pw = (await rect("#palette")).w;
    check("팔레트를 아이콘 막대로", pw <= 56 && (await evaluate(`[...document.querySelectorAll("#palette .lbl")].every((e) => e.offsetParent === null)`)) === true, pw);
    check("아이콘 막대를 기억", await until(async () => prefs().paletteRail === true, 2000));
    check("아이콘에 이름(툴팁·스크린 리더)", (await evaluate(`[...document.querySelectorAll("#palette .item")].every((e) => !!e.title)`)) === true);
    const n0 = await evaluate(`${S}.doc.nodes.length`);
    await press('#palette .item[data-type="switch"]');
    check("아이콘 막대에서도 눌러 넣기", (await evaluate(`${S}.doc.nodes.length`)) === n0 + 1 && (await evaluate(`${S}.doc.nodes.at(-1).type`)) === "switch");
    await key("z", CTRL);
    await key("Escape");
    await press("#palRail");
    await sleep(100);
    check("다시 이름과 함께 펼치기", (await rect("#palette")).w >= 200);

    // 레이어 지도 — M 으로 숨기기, 크기 두 가지, 끌어서 모서리 옮기기
    await key("m");
    check("M 으로 레이어 지도 접기", !(await has("#navsvg")));
    await key("m");
    check("M 으로 다시 펼치기", await has("#navsvg"));
    await press("#navSize");
    await sleep(100);
    check("지도 크게(440)", (await rect("#navsvg")).w === 440 && (await until(async () => prefs().navSize === "l", 2000)));
    await press("#navSize");
    await sleep(100);
    check("지도 작게(240)", (await rect("#navsvg")).w === 240);
    const st = await rect("#stage");
    const nh = await center("#nav .nh");
    await dragTo(nh.x - 60, nh.y, st.l + 120, st.t + 120, 10);
    await sleep(150);
    const nv = await rect("#nav");
    check("머리줄을 끌어 왼쪽 위로", (await has("#nav.pos-tl")) && nv.l - st.l < 40 && nv.t - st.t < 80, JSON.stringify(nv));
    check("자리를 기억", await until(async () => prefs().navPos === "tl", 2000));
    check("지도가 위에 있으면 타임라인이 넓어진다", (await rect("#tl")).w > 620);
    const nh2 = await center("#nav .nh");
    await dragTo(nh2.x - 60, nh2.y, st.r - 60, st.b - 40, 10);
    await sleep(150);
    check("다시 오른쪽 아래로", await has("#nav.pos-br"));

    // 시나리오가 없으면 타임라인은 단추 하나
    await evaluate(`${S}.load({ schema: "archyscape/0.1", title: "빈", layers: [{ id: "L1", name: "장비", kind: "infra" }], nodes: [], edges: [], links: [], scenarios: [] }, null)`);
    await sleep(150);
    const tl = await rect("#tl");
    check("시나리오가 없으면 작은 단추 하나", (await has("#tl.mini #bNewSc")) && !(await has("#scSel")) && tl.w < 160, JSON.stringify(tl));
    await press("#bNewSc");
    check("눌러 만들면 원래 타임라인 + 바로 기록", (await has("#scSel")) && (await has("#bRec.on")));
    await key("Escape");

    // 뒤 시나리오를 위해 다시 고정
    await evaluate(`${S}.load(${sample}, null)`);
    await evaluate(`${S}.set({ layer: "L1", sel: { type: "node", id: "ups-1" } })`);
    await sleep(100);
    await press("#pPin");
    check("다시 고정", await until(async () => prefs().panelPinned === true, 2000));
    await evaluate(`${S}.set({ layer: "L2", sel: null })`);
  },
];

let app;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "archyscape-e2e-"));
const docPath = path.join(tmp, "본사 인프라.archyscape");
const stateDir = path.join(tmp, "state");
fs.copyFileSync(path.join(here, "fixtures", "sample.archyscape"), docPath);
// 화면 언어는 한국어로 고정(검사 문자열이 한국어) — OS 언어와 상관없이
fs.mkdirSync(stateDir, { recursive: true });
// 첫 실행 안내는 끈다(onboarding 시나리오가 따로 켜서 본다)
// 앞쪽 시나리오는 패널을 고정(옆에 붙은 예전 배치)으로 — chrome-slim 시나리오가 고정을 풀고 본다
fs.writeFileSync(path.join(stateDir, "prefs.json"), JSON.stringify({ lang: "ko", introDone: true, panelPinned: true }));
try {
  app = spawn(exe, [docPath], {
    // 최근 목록·복구본은 임시 폴더로 — 사용자의 실제 앱 상태를 건드리지 않는다
    env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORT}`, ARCHYSCAPE_STATE_DIR: stateDir, ARCHYSCAPE_LAUNCH_DRY: "1" },
    stdio: "ignore",
  });
  const { ws, send, evaluate } = await cdp();
  for (const suite of suites) await suite({ evaluate, send, tmp, docPath });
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
