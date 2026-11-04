import { useEffect, useState } from "react";
import * as C from "./core/commands";
import { keyAction } from "./core/keymap";
import { layerIndex } from "./core/query";
import { zoomAt } from "./core/viewport";
import { useEditor } from "./store/editor";
import { Badge } from "./ui/Badge";
import { Canvas, fitToStage } from "./ui/Canvas";
import { ExportModal } from "./ui/ExportModal";
import { Explode } from "./ui/Explode";
import { Header } from "./ui/Header";
import { IconSprite } from "./ui/icons";
import { Palette } from "./ui/Palette";
import { Navigator } from "./ui/Navigator";
import { Panel } from "./ui/Panel";
import { togglePlay } from "./ui/playback";
import { Timeline } from "./ui/Timeline";
import "./styles.css";

export default function App() {
  const [exporting, setExporting] = useState(false);
  const tool = useEditor((s) => s.tool);
  const mode = useEditor((s) => s.mode);
  useEffect(() => {
    document.body.dataset.tool = tool;
  }, [tool]);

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
      ev.preventDefault();
      switch (action) {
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
          if (st.sel?.type === "node") st.apply((d) => C.deleteNode(d, st.sel!.id));
          else if (st.sel?.type === "edge") st.apply((d) => C.deleteEdge(d, st.sel!.id));
          break;
        case "togglePlay":
          togglePlay();
          break;
        case "escape":
          if (typing) t.blur();
          else st.set({ sel: null, pending: null, impact: null });
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [exporting]);

  useEffect(() => {
    const onResize = () => fitToStage(document.getElementById("cv"));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  return (
    <>
      <IconSprite />
      <Header onExport={() => setExporting(true)} />
      <div className="app">
        <Palette />
        <main id="stage">
          {mode === "edit" ? <Canvas /> : <Explode />}
          <Badge />
          {mode === "edit" && <ZoomButtons />}
          <Timeline />
          {mode === "edit" && <Navigator />}
        </main>
        <Panel />
      </div>
      {exporting && <ExportModal onClose={() => setExporting(false)} />}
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
      <button id="zIn" title="확대" onClick={() => zoom(1.2)}>
        ＋
      </button>
      <button id="zOut" title="축소" onClick={() => zoom(1 / 1.2)}>
        －
      </button>
      <button id="zFit" title="화면 맞춤 (F)" onClick={() => fitToStage(document.getElementById("cv"))}>
        ⤢
      </button>
    </div>
  );
}
