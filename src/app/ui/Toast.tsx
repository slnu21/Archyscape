import { useEffect } from "react";
import { create } from "zustand";

const useToast = create<{ text: string | null; err: boolean; seq: number }>(() => ({ text: null, err: false, seq: 0 }));

export function showToast(text: string, err = false) {
  useToast.setState((s) => ({ text, err, seq: s.seq + 1 }));
}

export function Toast() {
  const { text, err, seq } = useToast();
  useEffect(() => {
    if (!text) return;
    const t = setTimeout(() => useToast.setState({ text: null }), err ? 6000 : 2400);
    return () => clearTimeout(t);
  }, [seq, text, err]);
  if (!text) return null;
  return (
    <div id="toast" className={`toast ${err ? "err" : ""}`} role="status" onClick={() => useToast.setState({ text: null })}>
      {text}
    </div>
  );
}
