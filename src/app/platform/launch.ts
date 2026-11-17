// 접속 열기 브리지 — 앱(Tauri)에서는 Rust 커맨드가 셸 없이 프로그램을 띄운다.
// 브라우저(웹판)에서는 웹 관리 화면만 새 탭으로 열고, SSH·RDP·VNC 는 앱 전용이라고 알린다.

import { invoke } from "@tauri-apps/api/core";
import { webUrl } from "../core/endpoints";
import type { Endpoint } from "../core/types";
import { tr } from "../i18n";
import { inTauri } from "./docio";

/** 띄운 프로그램 이름(시험 모드면 띄울 명령)을 돌려준다. 실패하면 던진다. */
export async function openEndpoint(e: Endpoint, viewer?: string): Promise<string> {
  if (!inTauri()) {
    if (e.kind !== "web") throw new Error(tr().endpoints.appOnly);
    window.open(webUrl(e), "_blank", "noopener,noreferrer");
    return tr().endpoints.browser;
  }
  return invoke<string>("open_endpoint", { kind: e.kind, host: e.host, port: e.port ?? null, user: e.user ?? null, viewer: viewer || null });
}