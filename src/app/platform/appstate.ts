// 앱 상태 파일(최근 파일·복구본) 브리지. Tauri 에서는 앱 데이터 폴더(Rust 커맨드),
// 브라우저(dev 서버)에서는 localStorage. 실패해도 앱은 계속한다(호출부가 무시할 수 있게 조용히).

import { invoke } from "@tauri-apps/api/core";
import { inTauri } from "./docio";

const KEY = (name: string) => `archyscape:${name}`;

export async function readState(name: string): Promise<string | null> {
  try {
    if (inTauri()) return (await invoke<string | null>("app_state_read", { name })) ?? null;
    return localStorage.getItem(KEY(name));
  } catch {
    return null;
  }
}

export async function writeState(name: string, contents: string): Promise<boolean> {
  try {
    if (inTauri()) await invoke("app_state_write", { name, contents });
    else localStorage.setItem(KEY(name), contents);
    return true;
  } catch {
    return false;
  }
}

export async function removeState(name: string): Promise<void> {
  try {
    if (inTauri()) await invoke("app_state_remove", { name });
    else localStorage.removeItem(KEY(name));
  } catch {
    // 지우기 실패는 다음 저장 때 덮인다
  }
}
