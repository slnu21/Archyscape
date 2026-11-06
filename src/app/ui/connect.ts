// 접속 열기 — 패널 ▶·우클릭 메뉴·더블클릭 공용. 결과는 알림으로.

import { endpointLabel, endpointProblem, endpointsOf, endpointTarget } from "../core/endpoints";
import { nodeById } from "../core/query";
import type { Endpoint } from "../core/types";
import { tr } from "../i18n";
import { openEndpoint } from "../platform/launch";
import { useEditor } from "../store/editor";
import { useSession } from "./session";
import { showToast } from "./Toast";

export async function connect(e: Endpoint) {
  const t = tr().endpoints;
  const p = endpointProblem(e);
  if (p) return showToast(t.failed(t.problem[p]), true);
  try {
    const prog = await openEndpoint(e, e.kind === "vnc" ? (useSession.getState().vncViewer ?? undefined) : undefined);
    showToast(t.opened(endpointLabel(e), prog));
  } catch (err) {
    showToast(t.failed(err instanceof Error ? err.message : String(err)), true);
  }
}

/** 더블클릭 — 첫 접속을 연다 */
export function connectFirst(id: string) {
  const n = nodeById(useEditor.getState().doc, id);
  const e = n && endpointsOf(n)[0];
  if (!e) return showToast(tr().endpoints.none);
  void connect(e);
}

export async function copyTarget(e: Endpoint) {
  try {
    await navigator.clipboard.writeText(endpointTarget(e));
    showToast(tr().endpoints.copied(endpointTarget(e)));
  } catch {
    showToast(tr().common.copyFailed, true);
  }
}