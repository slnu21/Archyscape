// 웹판 통합 테스트 — web-dist 를 _headers(CSP 포함)까지 흉내 내는 작은 정적 서버로 띄우고, 헤드리스 Edge(CDP)로 조작·검사한다.
// 사용: npm run build:web && npm run e2e:web [-- --shot <png>]
//
// - 파일 피커(showOpenFilePicker/showSaveFilePicker)는 메모리 가짜 핸들로 바꿔 끼운다(헤드리스에서 대화상자를 못 누르므로).
// - 다운로드(내보내기)는 a.click 을 가로채 blob 크기·종류만 본다.
// - 포트: 정적 서버 1491, Edge CDP 9350. 사용자 미리보기 서버(4173·4180·4190)와 겹치지 않는다.

import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const DIST = path.resolve(here, "../web-dist");
const PORT = 1491;
const CDP_PORT = 9350;
const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const args = process.argv.slice(2);
const shotAt = args.includes("--shot") ? args[args.indexOf("--shot") + 1] : null;
let failures = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function check(name, ok, detail = "") {
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  — ${detail}`}`);
  if (!ok) failures++;
}

// ── _headers 를 Pages 처럼 적용하는 정적 서버 ──
function parseHeaders(text) {
  const rules = [];
  let cur = null;
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    if (!line.startsWith(" ")) rules.push((cur = { pat: line.trim(), h: {} }));
    else if (cur) {
      const i = line.indexOf(":");
      const k = line.slice(0, i).trim();
      const v = line.slice(i + 1).trim();
      cur.h[k] = cur.h[k] ? `${cur.h[k]}, ${v}` : v;
    }
  }
  return (p) => {
    const out = {};
    for (const r of rules) {
      const on = r.pat.endsWith("*") ? p.startsWith(r.pat.slice(0, -1)) : p === r.pat;
      if (on) for (const [k, v] of Object.entries(r.h)) out[k] = out[k] ? `${out[k]}, ${v}` : v;
    }
    return out;
  };
}
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".xml": "application/xml", ".txt": "text/plain" };

function serve() {
  const headersFor = parseHeaders(fs.readFileSync(path.join(DIST, "_headers"), "utf8"));
  const server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    let file = path.join(DIST, p === "/" ? "index.html" : p);
    let status = 200;
    if (!file.startsWith(DIST) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      file = path.join(DIST, "404.html");
      status = 404;
    }
    res.writeHead(status, { "Content-Type": TYPES[path.extname(file)] ?? "application/octet-stream", ...headersFor(p) });
    res.end(fs.readFileSync(file));
  });
  return new Promise((r) => server.listen(PORT, "127.0.0.1", () => r(server)));
}

// ── CDP ──
async function cdp(port) {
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
  const events = [];
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id) {
      pending.get(msg.id)?.(msg);
      pending.delete(msg.id);
    } else events.push(msg);
  };
  const send = (method, params = {}) =>
    new Promise((r) => {
      const my = ++id;
      pending.set(my, r);
      ws.send(JSON.stringify({ id: my, method, params }));
    });
  const evaluate = async (expr) => {
    const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 400));
    return r.result?.result?.value;
  };
  return { ws, send, evaluate, events };
}

const until = async (fn, ms = 6000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await fn().catch(() => false)) return true;
    await sleep(150);
  }
  return false;
};

// 페이지가 뜨기 전에 심는 것: 가짜 파일 피커·다운로드 가로채기·CSP 위반 기록·window.open 기록
const PRELUDE = `(() => {
  const files = (window.__files = {});
  window.__picks = { open: 0, save: 0 };
  window.__nextOpen = null;
  const handle = (name) => ({
    name,
    async getFile() { const f = files[name]; return { name, lastModified: f.at, text: async () => f.text }; },
    async createWritable() { let buf = ""; return { write: async (d) => { buf += typeof d === "string" ? d : await d.text(); }, close: async () => { files[name] = { text: buf, at: (files[name]?.at ?? 0) + 1000 }; } }; },
    async isSameEntry(o) { return o.name === name; },
  });
  window.showSaveFilePicker = async (o) => { window.__picks.save++; files[o.suggestedName] ??= { text: "", at: 1 }; return handle(o.suggestedName); };
  window.showOpenFilePicker = async () => { window.__picks.open++; const n = window.__nextOpen; if (!n) throw Object.assign(new Error("x"), { name: "AbortError" }); return [handle(n)]; };
  window.__downloads = [];
  // blob: 을 fetch 하면 CSP(connect-src) 에 걸리므로 만들 때 Blob 을 기억해 둔다
  const blobs = new Map();
  const mk = URL.createObjectURL;
  URL.createObjectURL = (b) => { const u = mk.call(URL, b); blobs.set(u, b); return u; };
  const click = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    if (this.download && this.href.startsWith("blob:")) {
      const b = blobs.get(this.href);
      window.__downloads.push({ name: this.download, size: b?.size ?? -1, type: b?.type ?? "" });
      return;
    }
    return click.call(this);
  };
  window.__opened = [];
  window.open = (u) => { window.__opened.push(String(u)); return null; };
  window.__csp = [];
  document.addEventListener("securitypolicyviolation", (e) => window.__csp.push(e.violatedDirective + " " + e.blockedURI));
})();`;

async function main() {
  if (!fs.existsSync(path.join(DIST, "index.html"))) throw new Error("web-dist 가 없어요 — 먼저 npm run build:web");
  const server = await serve();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "archyscape-web-"));
  const proc = spawn(EDGE, ["--headless=new", `--remote-debugging-port=${CDP_PORT}`, `--user-data-dir=${profile}`, "--no-first-run", "--window-size=1440,900", "about:blank"], { stdio: "ignore" });
  const { ws, send, evaluate, events } = await cdp(CDP_PORT);
  const S = "window.__archyscape.getState()";
  const press = (sel) => evaluate(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) throw new Error("없음: ${sel}"); el.click(); return true; })()`);
  const key = async (k, mods) => {
    const vk = k.toUpperCase().charCodeAt(0);
    await send("Input.dispatchKeyEvent", { type: "rawKeyDown", key: k, code: `Key${k.toUpperCase()}`, windowsVirtualKeyCode: vk, modifiers: mods });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: k, code: `Key${k.toUpperCase()}`, windowsVirtualKeyCode: vk, modifiers: mods });
    await sleep(80);
  };
  try {
    await send("Runtime.enable");
    await send("Log.enable");
    await send("Page.enable");
    await send("Page.addScriptToEvaluateOnNewDocument", { source: PRELUDE });
    await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/` });

    // 1. 뜨는가 — 예제 문서, Tauri 없음, 헤더
    check("앱이 뜬다(예제 문서)", await until(() => evaluate(`!!window.__archyscape && ${S}.doc.nodes.length > 5 && !!document.querySelector('#cv')`), 15000));
    check("Tauri 없이(브라우저 경로)", (await evaluate(`"__TAURI_INTERNALS__" in window`)) === false);
    check("제목·설명 메타", await evaluate(`document.querySelector('meta[name=description]')?.content.length > 40 && document.querySelector('link[rel=canonical]')?.href === "https://archy.ondolworks.com/"`));
    const hdr = await (await fetch(`http://127.0.0.1:${PORT}/`)).headers;
    check("_headers CSP 를 실제로 받는다", (hdr.get("content-security-policy") ?? "").includes("script-src 'self'"));
    if (await evaluate(`!!document.querySelector('#introOk')`)) await press("#introOk");

    // 2. 저장 — 처음은 저장 대화상자, 고친 뒤 Ctrl+S 는 그 자리에(대화상자 없이)
    await key("s", 2);
    check("Ctrl+S → 저장 대화상자 → 파일에 씀", await until(() => evaluate(`window.__picks.save === 1 && Object.values(window.__files).some((f) => f.text.includes('"schema"'))`)));
    const path1 = await evaluate(`${S}.filePath`);
    check("경로 = web:<n>/<이름>, 변경 표시 없음", /^web:\d+\/.+\.archyscape$/.test(path1 ?? "") && (await evaluate(`!document.querySelector('header .dirty')`)), path1);
    check("헤더에 파일 이름", await evaluate(`document.querySelector('header .fname').textContent.includes(".archyscape")`));
    await evaluate(`(() => { const st = ${S}; st.apply((d) => ({ ...d, title: "웹 저장 시험" }), "title"); return true; })()`);
    await key("s", 2);
    const name1 = path1.slice(path1.indexOf("/") + 1);
    check("다시 Ctrl+S → 같은 파일에 덮어씀(대화상자 없음)", await until(() => evaluate(`window.__picks.save === 1 && window.__files[${JSON.stringify(name1)}].text.includes("웹 저장 시험")`)));

    // 3. 밖에서 고침 → 다시 불러오기 알림
    await evaluate(`(() => { const f = window.__files[${JSON.stringify(name1)}]; const d = JSON.parse(f.text); d.title = "에이전트가 고침"; window.__files[${JSON.stringify(name1)}] = { text: JSON.stringify(d), at: f.at + 5000 }; window.dispatchEvent(new Event("focus")); return true; })()`);
    check("밖에서 고치면 다시 불러오기 알림", await until(() => evaluate(`!!document.querySelector('#extReload')`)));
    await press("#extReload");
    check("다시 불러오기 → 고친 내용", await until(() => evaluate(`${S}.doc.title === "에이전트가 고침"`)));

    // 4. 열기 — 열기 대화상자(파일 메뉴), 같은 파일을 또 열면 같은 경로
    await evaluate(`(() => { const t = window.__files[${JSON.stringify(name1)}].text; const d = JSON.parse(t); d.title = "열기 시험"; window.__files["other.archyscape"] = { text: JSON.stringify(d), at: 1 }; window.__nextOpen = "other.archyscape"; return true; })()`);
    await press("#bFile");
    await press("#mOpen");
    check("파일 ▾ › 열기 → 문서", await until(() => evaluate(`${S}.doc.title === "열기 시험" && /^web:\\d+\\/other\\.archyscape$/.test(${S}.filePath)`)));
    await evaluate(`window.__nextOpen = null`);
    await press("#bFile");
    await press("#mOpen");
    await sleep(300);
    check("열기 취소는 조용히(오류 알림 없음)", await evaluate(`!document.querySelector('#toast.err')`));

    // 5. 내보내기 — PNG(SVG→canvas, CSP 아래에서), Markdown
    await press("#bExport");
    await until(() => evaluate(`!!document.querySelector('[data-tab=image]')`));
    await press("[data-tab=image]");
    await until(() => evaluate(`!!document.querySelector('#imgPng')`));
    await press("#imgPng");
    check("PNG 내보내기 → 다운로드", await until(() => evaluate(`window.__downloads.some((d) => d.name.endsWith(".png") && d.type === "image/png" && d.size > 2000)`), 8000), JSON.stringify(await evaluate(`window.__downloads`)));
    await press("[data-tab=md]");
    await until(() => evaluate(`!!document.querySelector('#mSave')`));
    await press("#mSave");
    check("Markdown 내보내기 → 다운로드", await until(() => evaluate(`window.__downloads.some((d) => d.name.endsWith(".md") && d.size > 200)`)));
    await press("[data-tab=viewer]");
    await sleep(800);
    check("뷰어(HTML) 탭이 열린다(지연 청크)", await evaluate(`!!document.querySelector('#modal') && !document.querySelector('#toast.err')`));
    await press("#mClose");

    // 6. 접속 — 웹 관리 화면은 새 탭, SSH 는 앱 전용 알림
    await evaluate(`(() => { const st = ${S}; const n = st.doc.nodes[0]; st.apply((d) => ({ ...d, nodes: d.nodes.map((m) => m.id === n.id ? { ...m, endpoints: [{ kind: "web", host: "10.0.0.5", port: 8443 }, { kind: "ssh", host: "10.0.0.5" }] } : m) }), "ep"); st.set({ sel: { type: "node", id: n.id }, layer: n.layer }); return n.id; })()`);
    await until(() => evaluate(`!!document.querySelector('#pEndpoints .go')`));
    await evaluate(`document.querySelectorAll('#pEndpoints .eprow .go')[0].click()`);
    check("웹 접속 → 새 탭 https://10.0.0.5:8443/", await until(() => evaluate(`window.__opened.includes("https://10.0.0.5:8443/")`)));
    await evaluate(`document.querySelectorAll('#pEndpoints .eprow .go')[1].click()`);
    check("SSH → 앱 전용 알림", await until(() => evaluate(`document.querySelector('#toast.err')?.textContent.includes("SSH")`)));
    check("VNC 뷰어 지정 줄 없음(웹)", await evaluate(`!document.querySelector('#pVncPick')`));

    // 7. 저장 안 한 변경 — 복구본(localStorage)·떠나기 전 확인
    await evaluate(`window.__archyscapeSession.autosaveNow()`);
    check("복구본이 localStorage 에", await until(() => evaluate(`Object.keys(localStorage).some((k) => k.startsWith("archyscape:") && localStorage.getItem(k).includes("schema"))`)));
    check("떠나기 전 확인(beforeunload)", await evaluate(`(() => { const e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; })()`));

    if (shotAt) {
      const r = await send("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(shotAt, Buffer.from(r.result.data, "base64"));
    }

    // 8. 오류·CSP 위반 없음
    const csp = await evaluate(`window.__csp`);
    check("CSP 위반 없음", csp.length === 0, JSON.stringify(csp));
    const errs = events
      .filter((e) => (e.method === "Runtime.exceptionThrown") || (e.method === "Log.entryAdded" && e.params.entry.level === "error") || (e.method === "Runtime.consoleAPICalled" && e.params.type === "error"))
      .map((e) => JSON.stringify(e.params).slice(0, 200));
    check("콘솔 오류 없음", errs.length === 0, errs.join("\n"));
  } finally {
    ws.close();
    spawnSync("taskkill", ["/PID", String(proc.pid), "/T", "/F"], { stdio: "ignore" });
    server.close();
    await sleep(300);
    try {
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch {
      /* 임시 폴더 */
    }
  }
  console.log(failures ? `\n${failures} 개 실패` : "\n모두 통과");
  process.exit(failures ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
