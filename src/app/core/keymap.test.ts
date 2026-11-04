import { describe, expect, it } from "vitest";
import { keyAction, type KeyInput } from "./keymap";

const k = (key: string, o: Partial<KeyInput> = {}): KeyInput => ({ key, ctrl: false, shift: false, alt: false, typing: false, ...o });

describe("keyAction", () => {
  it("단일 키", () => {
    expect(keyAction(k("v"))).toBe("toolSelect");
    expect(keyAction(k("C"))).toBe("toolConnect");
    expect(keyAction(k("e"))).toBe("toggleMode");
    expect(keyAction(k("PageUp"))).toBe("layerUp");
    expect(keyAction(k("["))).toBe("layerDown");
    expect(keyAction(k(" "))).toBe("togglePlay");
    expect(keyAction(k("Delete"))).toBe("delete");
    expect(keyAction(k("q"))).toBeNull();
  });
  it("Ctrl 조합", () => {
    expect(keyAction(k("z", { ctrl: true }))).toBe("undo");
    expect(keyAction(k("Z", { ctrl: true, shift: true }))).toBe("redo");
    expect(keyAction(k("y", { ctrl: true }))).toBe("redo");
    expect(keyAction(k("s", { ctrl: true }))).toBe("save");
    expect(keyAction(k("S", { ctrl: true, shift: true }))).toBe("saveAs");
    expect(keyAction(k("o", { ctrl: true }))).toBe("open");
  });
  it("입력 중에는 글자가 우선 — 저장·Esc 만", () => {
    expect(keyAction(k("v", { typing: true }))).toBeNull();
    expect(keyAction(k("Backspace", { typing: true }))).toBeNull();
    expect(keyAction(k("z", { ctrl: true, typing: true }))).toBeNull();
    expect(keyAction(k("s", { ctrl: true, typing: true }))).toBe("save");
    expect(keyAction(k("Escape", { typing: true }))).toBe("escape");
  });
  it("Alt 는 비워 둔다(들여다보기 예약)", () => {
    expect(keyAction(k("v", { alt: true }))).toBeNull();
  });
});
