import { getCurrentWindow } from "@tauri-apps/api/window";
import { useEffect, useState } from "react";
import * as C from "./core/commands";
import { keyAction } from "./core/keymap";
import { layerIndex, nodeById } from "./core/query";
import { windowTitle } from "./core/filename";
import { revealX, zoomAt } from "./core/viewport";
import { stepNode } from "./core/find";
import { box } from "./core/geometry";
import { tr } from "./i18n";
import { confirmDiscard, inTauri } from "./platform/docio";
import { isDirty, useEditor } from "./store/editor";
import { Badge } from "./ui/Badge";
import { Canvas, fitToStage } from "./ui/Canvas";
import { revealNode } from "./ui/reveal";
import { ExportModal } from "./ui/ExportModal";
import { Explode } from "./ui/Explode";
import { exportFile, newDocument, openFile, openInitial, saveFile } from "./ui/fileActions";
import { FileMenu } from "./ui/FileMenu";
import { FindBox, openFind } from "./ui/FindBox";
import { EmptyHint, Intro } from "./ui/Onboarding";
import { ImportModal } from "./ui/ImportModal";
import { Header } from "./ui/Header";
import { IconSprite } from "./ui/icons";
import { Palette } from "./ui/Palette";
import { Navigator } from "./ui/Navigator";
import { Panel, usePanelMode } from "./ui/Panel";
import { HelpButton } from "./ui/Help";
import { RecoveryBar } from "./ui/RecoveryBar";
import { ExternalBar } from "./ui/ExternalBar";
import { checkExternal, WATCH_MS } from "./ui/watch";
import { AUTOSAVE_MS, autosaveNow, chooseFold, clearRecovery, initSession, useSession } from "./ui/session";
import { togglePlay } from "./ui/playback";
import { recording, stopRecord, watchRecord } from "./ui/record";
import { copySelection, cutSelection, deleteSelection, duplicate, nudge, paste, selectAll } from "./ui/selectionActions";
import { Timeline } from "./ui/Timeline";
import { TabBar } from "./ui/TabBar";
import { checkRefs, refsKey } from "./ui/detail";
import { anyDirty, closeTab, cycleTab, goParentTab, useTabs } from "./ui/tabs";
import { Toast } from "./ui/Toast";
import "./styles.css";

/** 시작 동작은 한 번만 — 언어를 바꾸면 App 을 다시 그리므로 */
let started = false;

/** 뜬 패널이 가리는 폭(styles.css --rp 와 같게) */
const PANEL_COVER = 316;
/** 마우스 단추를 누르고 있나 — 끄는 동안 화면을 옮기지 않게 */
let pointerDown = false;
window.addEventListener("pointerdown", () => (pointerDown = true), true);
window.addEventListener("pointerup", () => (pointerDown = false), true);

export default function App() {
  const [exporting, setExporting] = useState(false);
  const tool = useEditor((s) => s.tool);
  const mode = useEditor((s) => s.mode);
  const panel = usePanelMode();
  const rail = useSession((s) => s.paletteRail);
  const navPos = useSession((s) => s.navPos);
  useEffect(() => {
    document.body.dataset.tool = tool;
  }, [tool]);
  // 시나리오 ● 기록: 선택이 바뀌는 대로 단계를 잇는다
  useEffect(() => watchRecord(), []);

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const t = ev.target as HTMLElement;
      const typing = !!t.closest?.("input,select,textarea");
      const action = keyAction({ key: ev.key, ctrl: ev.ctrlKey || ev.metaKey, shift: ev.shiftKey, alt: ev.altKey, typing });
      if (!action) return;
      const st = useEditor.getState();
      if (exporting) {
        if (action === "escape") setExporting(false);
        return;
      }
      // 다른 대화상자(내 개체 편집 등)가 열려 있으면 캔버스 단축키를 쓰지 않는다 — Esc 는 그 대화상자가 처리
      if (document.getElementById("modal")) return;
      // Tab·Enter 는 캔버스에 있을 때만(단추·입력란에서는 원래대로 포커스 이동·누르기)
      if ((action === "nextNode" || action === "prevNode" || action === "focusPanel") && t !== document.body && !t.closest?.("#cv")) return;
      ev.preventDefault();
      switch (action) {
        case "save":
          saveFile(false);
          break;
        case "saveAs":
          saveFile(true);
          break;
        case "open":
          openFile();
          break;
        case "new":
          newDocument(false);
          break;
        case "find":
          openFind();
          break;
        case "undo":
          st.undo();
          break;
        case "redo":
          st.redo();
          break;
        case "toolSelect":
          st.set({ tool: "select", pending: null });
          break;
        case "toolConnect":
          st.set({ tool: "connect", pending: null });
          break;
        case "toggleMode":
          st.set({ mode: st.mode === "edit" ? "explode" : "edit" });
          break;
        case "fit":
          fitToStage(document.getElementById("cv"));
          break;
        case "layerUp":
        case "layerDown": {
          const i = layerIndex(st.doc, st.layer) + (action === "layerUp" ? 1 : -1);
          if (i >= 0 && i < st.doc.layers.length) st.set({ layer: st.doc.layers[i].id, sel: null, pending: null });
          break;
        }
        case "delete":
          if (!deleteSelection() && st.sel?.type === "edge") st.apply((d) => C.deleteEdge(d, st.sel!.id));
          break;
        case "selectAll":
          selectAll();
          break;
        case "copy":
          copySelection();
          break;
        case "cut":
          cutSelection();
          break;
        case "paste":
          paste();
          break;
        case "duplicate":
          duplicate();
          break;
        case "nudgeLeft":
        case "nudgeRight":
        case "nudgeUp":
        case "nudgeDown": {
          if (st.mode !== "edit") break;
          const g = ev.shiftKey ? 50 : 10;
          const [dx, dy] = { nudgeLeft: [-g, 0], nudgeRight: [g, 0], nudgeUp: [0, -g], nudgeDown: [0, g] }[action];
          nudge(dx, dy);
          break;
        }
        case "togglePlay":
          togglePlay();
          break;
        case "tabParent":
          goParentTab();
          break;
        case "tabNext":
        case "tabPrev":
          cycleTab(action === "tabNext" ? 1 : -1);
          break;
        case "tabClose":
          void closeTab(useTabs.getState().active);
          break;
        case "nextNode":
        case "prevNode": {
          if (st.mode !== "edit") break;
          const id = stepNode(st.doc, st.layer, st.sel?.type === "node" ? st.sel.id : null, action === "nextNode" ? 1 : -1);
          if (!id) break;
          st.select({ type: "node", id });
          // 화면 밖이면 가운데로
          revealNode(id);
          break;
        }
        case "focusPanel":
          if (st.sel?.type === "node") (document.getElementById("pName") as HTMLInputElement | null)?.focus();
          break;
        case "toggleNav":
          if (st.mode === "edit") void chooseFold("navFolded", !useSession.getState().navFolded);
          break;
        case "escape":
          if (typing) t.blur();
          else if (recording()) stopRecord();
          else st.set({ sel: null, pending: null, impact: null, layerPanel: false });
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    // Alt 를 누르는 동안 참조 레이어를 진하게(들여다보기)
    const peekOn = (ev: KeyboardEvent) => {
      if (ev.key === "Alt") {
        ev.preventDefault();
        document.body.classList.add("peek");
      }
    };
    const peekOff = (ev?: KeyboardEvent) => {
      if (!ev || ev.key === "Alt") document.body.classList.remove("peek");
    };
    const blur = () => peekOff();
    window.addEventListener("keydown", peekOn);
    window.addEventListener("keyup", peekOff);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keydown", peekOn);
      window.removeEventListener("keyup", peekOff);
      window.removeEventListener("blur", blur);
    };
  }, [exporting]);

  // 창 제목 = 파일 이름 + 변경 표시
  const title = useEditor((s) => windowTitle(s.filePath, s.doc.title, isDirty(s)));
  useEffect(() => {
    document.title = title;
    if (inTauri()) getCurrentWindow().setTitle(title).catch(() => {});
  }, [title]);

  // 시작: 최근 목록·복구본을 먼저 읽고(열기가 복구본을 지우지 않게) 파일 연결로 받은 문서를 연다.
  // 저장 안 한 변경은 주기적으로 복구본에 쓰고, 닫을 때 확인한다.
  useEffect(() => {
    if (!started) {
      started = true;
      initSession().then(openInitial);
    }
    const timer = window.setInterval(() => void autosaveNow(), AUTOSAVE_MS);
    // 에이전트가 파일을 고쳤는지 — 창에 돌아올 때와 주기적으로(웹판은 이 탭에서 연 파일 핸들만 볼 수 있다)
    const watch = window.setInterval(() => void checkExternal(), WATCH_MS);
    const onFocus = () => void checkExternal();
    window.addEventListener("focus", onFocus);
    if (!inTauri()) {
      // 웹판: 저장 안 한 탭이 있으면 탭 닫기·새로 고침 전에 브라우저가 묻는다(복구본은 그대로 남는다)
      const beforeUnload = (ev: BeforeUnloadEvent) => {
        if (!anyDirty()) return;
        ev.preventDefault();
        ev.returnValue = "";
      };
      window.addEventListener("beforeunload", beforeUnload);
      return () => {
        window.clearInterval(timer);
        window.clearInterval(watch);
        window.removeEventListener("focus", onFocus);
        window.removeEventListener("beforeunload", beforeUnload);
      };
    }
    const win = getCurrentWindow();
    const off = win.onCloseRequested(async (ev) => {
      ev.preventDefault();
      // 저장 안 한 탭이 하나라도 있으면 묻는다
      if (anyDirty() && !(await confirmDiscard())) return;
      // 버리기로 했거나 깨끗하면 복구본은 필요 없다(복구 제안에 답하지 않았으면 남긴다)
      if (!useSession.getState().offer) await clearRecovery();
      await win.destroy();
    });
    return () => {
      window.clearInterval(timer);
      window.clearInterval(watch);
      window.removeEventListener("focus", onFocus);
      off.then((f) => f());
    };
  }, []);

  // 뜬 패널이 고른 요소를 가리면 화면을 비켜 준다 — 끄는 중이면 놓은 뒤에
  const selId = useEditor((s) => (s.sel?.type === "node" ? s.sel.id : null));
  useEffect(() => {
    if (panel !== "float" || !selId || mode !== "edit") return;
    const reveal = () => {
      const st = useEditor.getState();
      const n = nodeById(st.doc, selId);
      const cv = document.getElementById("cv");
      if (!n || !cv || st.sel?.id !== selId) return;
      const v = revealX(st.view, box(n), cv.getBoundingClientRect().width - PANEL_COVER);
      if (v !== st.view) st.set({ view: v });
    };
    if (pointerDown) {
      window.addEventListener("pointerup", reveal, { once: true });
      return () => window.removeEventListener("pointerup", reveal);
    }
    reveal();
  }, [selId, panel, mode]);

  // 상세 파일이 있는지 — 연결이 바뀌거나 다른 파일·탭으로 갈 때, 창으로 돌아올 때
  const refs = useEditor((s) => refsKey(s.doc, s.filePath));
  useEffect(() => {
    void checkRefs();
  }, [refs]);
  useEffect(() => {
    const onFocus = () => void checkRefs();
    window.addEventListener("focus", onFocus);
    return () => window.removeEventListener("focus", onFocus);
  }, []);

  useEffect(() => {
    const onResize = () => fitToStage(document.getElementById("cv"));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  return (
    <>
      <IconSprite />
      <Header onExport={() => setExporting(true)} fileMenu={<FileMenu />} />
      <TabBar />
      <div className={`app ${panel ? `p-${panel}` : ""} ${rail ? "rail" : ""}`}>
        <Palette />
        <main id="stage" className={`nav-${navPos}`}>
          {mode === "edit" ? <Canvas /> : <Explode />}
          <Badge />
          {mode === "edit" && <ZoomButtons />}
          <Timeline />
          {mode === "edit" && <Navigator />}
          <FindBox />
          {mode === "edit" && <EmptyHint />}
          <Intro />
        </main>
        <Panel />
      </div>
      {exporting && <ExportModal onClose={() => setExporting(false)} onSaveFile={(tab, text) => exportFile(tab, text)} />}
      <ImportModal />
      <RecoveryBar />
      <ExternalBar />
      <Toast />
    </>
  );
}

function ZoomButtons() {
  const zoom = (f: number) => {
    const el = document.getElementById("cv");
    if (!el) return;
    const r = el.getBoundingClientRect();
    const st = useEditor.getState();
    st.set({ view: zoomAt(st.view, r.width / 2, r.height / 2, st.view.k * f) });
  };
  return (
    <div className="zoom">
      <button id="zIn" title={tr().zoom.in} aria-label={tr().zoom.in} onClick={() => zoom(1.2)}>
        ＋
      </button>
      <button id="zOut" title={tr().zoom.out} aria-label={tr().zoom.out} onClick={() => zoom(1 / 1.2)}>
        －
      </button>
      <button id="zFit" title={tr().zoom.fit} aria-label={tr().zoom.fit} onClick={() => fitToStage(document.getElementById("cv"))}>
        ⤢
      </button>
      <button id="zFind" title={tr().find.open} aria-label={tr().find.open} onClick={openFind}>
        ⌕
      </button>
      <HelpButton />
    </div>
  );
}
