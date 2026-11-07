import { nodeById } from "../core/query";
import type { GrowLog } from "../core/stack";
import type { ArchyDoc } from "../core/types";
import { tr } from "../i18n";

/** 키우기·밀어내기 알림 조각(없으면 빈 문자열) */
export function growNote(doc: ArchyDoc, log: GrowLog): string {
  const grown = [...log.grown];
  if (!grown.length) return "";
  return tr().canvas.grew(nodeById(doc, grown[0])?.name ?? grown[0], grown.length - 1, log.pushed.size);
}
