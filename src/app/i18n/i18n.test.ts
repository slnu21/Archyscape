import { afterEach, describe, expect, it } from "vitest";
import { NODE_TYPES } from "../core/catalog";
import { parsePrefs, serializePrefs } from "../core/prefs";
import { richParts, richPlain } from "../core/rich";
import { blankDoc, sampleDoc } from "../core/sample";
import { parseDoc } from "../core/serialize";
import { formatWhen } from "../core/session";
import { windowTitle } from "../core/filename";
import { addNode } from "../core/commands";
import { nodeInfo } from "../core/custom";
import { en } from "./en";
import { detectLang, getLang, setLang, subscribeLang, tr, typeLabel } from "./index";
import { ko } from "./ko";

const HANGUL = /[가-힣]/;

/** 사전을 훑어 (경로, 값) — 함수는 그럴듯한 인자로 불러 본 결과 */
function leaves(v: unknown, path = ""): [string, string][] {
  if (typeof v === "string") return [[path, v]];
  if (typeof v === "function") {
    const args = Array.from({ length: v.length }, (_, i) => (i % 2 ? 3 : "x"));
    return leaves((v as (...a: unknown[]) => unknown)(...args), path + "()");
  }
  if (Array.isArray(v)) return v.flatMap((x, i) => leaves(x, `${path}[${i}]`));
  if (v && typeof v === "object") return Object.entries(v).flatMap(([k, x]) => leaves(x, path ? `${path}.${k}` : k));
  return [[path, String(v)]];
}

/** 모양(키 경로·함수 인자 수)만 */
function shape(v: unknown, path = ""): string[] {
  if (typeof v === "function") return [`${path}:fn${v.length}`];
  if (Array.isArray(v)) return [`${path}:arr${v.length}`];
  if (v && typeof v === "object") return Object.entries(v).flatMap(([k, x]) => shape(x, path ? `${path}.${k}` : k));
  return [`${path}:${typeof v}`];
}

afterEach(() => setLang("ko"));

describe("사전", () => {
  it("영어는 한국어와 모양이 같다(키·배열 길이·함수 인자 수)", () => {
    expect(shape(en).sort()).toEqual(shape(ko).sort());
  });
  it("모든 요소 종류에 이름이 있다", () => {
    for (const k of Object.keys(NODE_TYPES)) {
      expect(ko.types[k], k).toBeTruthy();
      expect(en.types[k], k).toBeTruthy();
    }
  });
  it("영어 사전에는 한글이 없다(언어 이름 제외)", () => {
    const bad = leaves(en).filter(([p, s]) => p !== "langName" && HANGUL.test(s));
    expect(bad).toEqual([]);
  });
  it("빈 문자열이 없다", () => {
    expect(leaves(en).filter(([, s]) => !s.trim())).toEqual([]);
    expect(leaves(ko).filter(([, s]) => !s.trim())).toEqual([]);
  });
});

describe("언어 바꾸기", () => {
  it("기본은 한국어, 바꾸면 구독자에게 알린다", () => {
    expect(getLang()).toBe("ko");
    let n = 0;
    const off = subscribeLang(() => n++);
    setLang("en");
    setLang("en"); // 같으면 알리지 않음
    expect(n).toBe(1);
    expect(tr()).toBe(en);
    off();
    setLang("ko");
    expect(n).toBe(1);
  });
  it("OS 언어 감지 — 한국어가 아니면 영어", () => {
    expect(detectLang("ko-KR")).toBe("ko");
    expect(detectLang("ko")).toBe("ko");
    expect(detectLang("en-US")).toBe("en");
    expect(detectLang("ja")).toBe("en");
    expect(detectLang(undefined)).toBe("en");
  });
  it("종류 이름·새 요소 이름이 언어를 따른다", () => {
    expect(typeLabel("server")).toBe("서버");
    expect(typeLabel("zzz")).toBe("zzz");
    setLang("en");
    expect(typeLabel("server")).toBe("Server");
    const r = addNode(blankDoc(), "server", "L1", { x: 100, y: 100 });
    expect(r.doc.nodes[0].name).toBe("Server 1");
    expect(nodeInfo(r.doc, r.doc.nodes[0]).label).toBe("Server");
  });
  it("검증 오류·날짜·창 제목", () => {
    setLang("en");
    const r = parseDoc("{}");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[0]).toMatch(/^Unsupported schema/);
    const at = new Date(2026, 10, 5, 21, 30).getTime();
    expect(formatWhen(at, at)).toBe("today 21:30");
    expect(formatWhen(at, new Date(2026, 10, 7).getTime())).toBe("Nov 5, 21:30");
    expect(windowTitle(null, "", false)).toBe("New architecture — Archyscape");
  });
});

describe("예제·새 문서", () => {
  it("영어면 이름이 영어(구조는 같다)", () => {
    const k = sampleDoc();
    setLang("en");
    const e = sampleDoc();
    expect(e.nodes.map((n) => [n.id, n.x, n.y])).toEqual(k.nodes.map((n) => [n.id, n.x, n.y]));
    expect(e.links).toEqual(k.links);
    const text = [e.title, ...e.layers.map((l) => l.name), ...e.nodes.flatMap((n) => [n.name, n.sub ?? ""]), ...e.scenarios.flatMap((s) => [s.name, ...s.steps.map((st) => st.label)])];
    expect(text.filter((s) => HANGUL.test(s))).toEqual([]);
    expect(blankDoc().layers.map((l) => l.name)).toEqual(en.doc.blankLayers);
  });
  it("한국어 예제는 그대로", () => {
    expect(sampleDoc().title).toBe("본사 IT 인프라");
  });
});

describe("설정 파일", () => {
  it("언어를 읽고 쓴다 — 깨졌거나 모르는 값은 무시", () => {
    expect(parsePrefs(serializePrefs({ lang: "en" }))).toEqual({ lang: "en" });
    expect(parsePrefs(null)).toEqual({});
    expect(parsePrefs("{oops")).toEqual({});
    expect(parsePrefs('{"lang":"fr"}')).toEqual({});
  });
});

describe("표식 문자열", () => {
  it("굵게·코드·키를 나눈다", () => {
    expect(richParts("a **b** `c` [[D]] e")).toEqual([
      { kind: "text", text: "a " },
      { kind: "b", text: "b" },
      { kind: "text", text: " " },
      { kind: "code", text: "c" },
      { kind: "text", text: " " },
      { kind: "kbd", text: "D" },
      { kind: "text", text: " e" },
    ]);
    expect(richPlain(ko.panel.example)).toBe("예: UPS-1을 선택하고 영향 분석을 눌러 보세요.");
    expect(richParts("plain")).toEqual([{ kind: "text", text: "plain" }]);
  });
});
