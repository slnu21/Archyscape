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
    expect(keyAction(k("m"))).toBe("toggleNav");
    expect(keyAction(k("q"))).toBeNull();
    expect(keyAction(k("Tab"))).toBe("nextNode");
    expect(keyAction(k("Tab", { shift: true }))).toBe("prevNode");
    expect(keyAction(k("Tab", { typing: true }))).toBeNull();
    expect(keyAction(k("Enter"))).toBe("focusPanel");
    expect(keyAction(k("ArrowLeft", { alt: true }))).toBe("tabParent");
    expect(keyAction(k("ArrowRight", { alt: true }))).toBeNull();
    expect(keyAction(k("Tab", { ctrl: true }))).toBe("tabNext");
    expect(keyAction(k("Tab", { ctrl: true, shift: true }))).toBe("tabPrev");
    expect(keyAction(k("w", { ctrl: true, typing: true }))).toBe("tabClose");
  });
  it("Ctrl+F 찾기 — 입력 중에도", () => {
    expect(keyAction({ key: "f", ctrl: true, shift: false, alt: false, typing: false })).toBe("find");
    expect(keyAction({ key: "F", ctrl: true, shift: false, alt: false, typing: true })).toBe("find");
    expect(keyAction({ key: "f", ctrl: false, shift: false, alt: false, typing: false })).toBe("fit");
  });
  it("Ctrl 조합", () => {
    expect(keyAction(k("z", { ctrl: true }))).toBe("undo");
    expect(keyAction(k("Z", { ctrl: true, shift: true }))).toBe("redo");
    expect(keyAction(k("y", { ctrl: true }))).toBe("redo");
    expect(keyAction(k("s", { ctrl: true }))).toBe("save");
    expect(keyAction(k("S", { ctrl: true, shift: true }))).toBe("saveAs");
    expect(keyAction(k("o", { ctrl: true }))).toBe("open");
    expect(keyAction(k("a", { ctrl: true }))).toBe("selectAll");
    expect(keyAction(k("c", { ctrl: true }))).toBe("copy");
    expect(keyAction(k("x", { ctrl: true }))).toBe("cut");
    expect(keyAction(k("V", { ctrl: true }))).toBe("paste");
    expect(keyAction(k("d", { ctrl: true }))).toBe("duplicate");
  });
  it("방향키는 조금씩 옮기기, 입력 중이면 글자 우선", () => {
    expect(keyAction(k("ArrowLeft"))).toBe("nudgeLeft");
    expect(keyAction(k("ArrowDown", { shift: true }))).toBe("nudgeDown");
    expect(keyAction(k("ArrowUp", { typing: true }))).toBeNull();
    expect(keyAction(k("c", { ctrl: true, typing: true }))).toBeNull();
    expect(keyAction(k("v", { ctrl: true, typing: true }))).toBeNull();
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
