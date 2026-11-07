// 키 입력 → 명령 이름. 입력란에 있을 때는 아무것도 하지 않는다(글자 입력 우선).

export type KeyAction =
  | "undo"
  | "redo"
  | "save"
  | "saveAs"
  | "open"
  | "new"
  | "toolSelect"
  | "toolConnect"
  | "toggleMode"
  | "layerUp"
  | "layerDown"
  | "togglePlay"
  | "delete"
  | "escape"
  | "fit"
  | "selectAll"
  | "copy"
  | "cut"
  | "paste"
  | "duplicate"
  | "nudgeLeft"
  | "nudgeRight"
  | "nudgeUp"
  | "nudgeDown"
  | "find"
  | "toggleNav"
  | "tabParent"
  | "tabNext"
  | "tabPrev"
  | "tabClose"
  | "nextNode"
  | "prevNode"
  | "focusPanel";

export interface KeyInput {
  key: string;
  ctrl: boolean;
  shift: boolean;
  alt: boolean;
  /** 포커스가 input/select/textarea 에 있는가 */
  typing: boolean;
}

export function keyAction(k: KeyInput): KeyAction | null {
  const key = k.key.length === 1 ? k.key.toLowerCase() : k.key;
  if (k.ctrl) {
    // 저장·열기는 입력 중에도 동작
    if (key === "s") return k.shift ? "saveAs" : "save";
    if (key === "o") return "open";
    if (key === "n") return "new";
    // 찾기는 입력 중에도(찾기 칸에서 다시 누르면 전체 선택)
    if (key === "f") return "find";
    if (key === "Tab") return k.shift ? "tabPrev" : "tabNext";
    if (key === "w") return "tabClose";
    if (k.typing) return null;
    if (key === "z") return k.shift ? "redo" : "undo";
    if (key === "y") return "redo";
    if (key === "a") return "selectAll";
    if (key === "c") return "copy";
    if (key === "x") return "cut";
    if (key === "v") return "paste";
    if (key === "d") return "duplicate";
    return null;
  }
  if (k.typing) return key === "Escape" ? "escape" : null;
  if (k.alt) return key === "ArrowLeft" ? "tabParent" : null;
  switch (key) {
    case "v":
      return "toolSelect";
    case "c":
      return "toolConnect";
    case "e":
      return "toggleMode";
    case "f":
      return "fit";
    case "m":
      return "toggleNav";
    case "Tab":
      return k.shift ? "prevNode" : "nextNode";
    case "Enter":
      return "focusPanel";
    case "PageUp":
    case "]":
      return "layerUp";
    case "PageDown":
    case "[":
      return "layerDown";
    case " ":
      return "togglePlay";
    case "Delete":
    case "Backspace":
      return "delete";
    case "Escape":
      return "escape";
    case "ArrowLeft":
      return "nudgeLeft";
    case "ArrowRight":
      return "nudgeRight";
    case "ArrowUp":
      return "nudgeUp";
    case "ArrowDown":
      return "nudgeDown";
  }
  return null;
}
