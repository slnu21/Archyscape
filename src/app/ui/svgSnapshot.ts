// 화면의 SVG → 홀로 서는 SVG 문자열/PNG. CSS 클래스를 계산된 값으로 인라인하고, 참조하는 심볼·마커를 함께 담는다.
// 내보낸 그림은 늘 밝은 테마로 — 문서·슬라이드에 붙이는 용도라서.

import { pixelSize, type Rect, viewBoxAttr } from "../core/bounds";
import { referencedIds, resolveCssVars } from "../core/svgtext";
import { tr } from "../i18n";

const PROPS = [
  "fill",
  "fill-opacity",
  "stroke",
  "stroke-width",
  "stroke-opacity",
  "stroke-dasharray",
  "stroke-linecap",
  "stroke-linejoin",
  "opacity",
  "font-family",
  "font-size",
  "font-weight",
  "text-anchor",
  "dominant-baseline",
  "paint-order",
  "color",
];

/** 계산된 스타일은 테마를 따르므로 잠깐 밝은 테마로 — 같은 프레임 안에서 되돌려 깜빡이지 않는다 */
function withLightTheme<T>(fn: () => T): T {
  const root = document.documentElement;
  const prev = root.getAttribute("data-theme");
  root.setAttribute("data-theme", "light");
  try {
    return fn();
  } finally {
    if (prev === null) root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", prev);
  }
}

/** 테두리를 먼저 칠하는 글자(paint-order: stroke …)이고 테두리가 실제로 있나 */
function haloText(el: Element, cs: CSSStyleDeclaration): boolean {
  return el.tagName.toLowerCase() === "text" && cs.paintOrder.trim().startsWith("stroke") && cs.stroke !== "none" && parseFloat(cs.strokeWidth) > 0;
}

export interface SnapshotOptions {
  /** 그림 범위(월드 좌표) */
  rect: Rect;
  /** 흰 배경 — false 면 투명 */
  background: boolean;
}

export function snapshotSvg(src: SVGSVGElement, opts: SnapshotOptions): string {
  return withLightTheme(() => {
    const clone = src.cloneNode(true) as SVGSVGElement;
    const from = [src, ...src.querySelectorAll("*")];
    const to = [clone, ...clone.querySelectorAll("*")];
    const drop: Element[] = [];
    const halos: Element[] = [];
    from.forEach((el, i) => {
      const c = to[i];
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || el.classList.contains("edge-hit")) {
        drop.push(c);
        return;
      }
      if (i > 0) c.setAttribute("style", PROPS.map((p) => `${p}:${cs.getPropertyValue(p)}`).join(";"));
      for (const a of [...c.attributes]) if (a.name === "class" || a.name.startsWith("data-") || a.name === "id") c.removeAttribute(a.name);
      if (haloText(el, cs)) halos.push(c);
    });
    drop.forEach((c) => c.remove());
    // 글자 테두리(paint-order: stroke)를 모르는 프로그램(파워포인트)에서는 테두리가 글자를 덮는다 —
    // 테두리만 그린 사본을 뒤에 두고 원본은 채움만 남긴다
    for (const c of halos) {
      const back = c.cloneNode(true) as Element;
      back.setAttribute("style", `${back.getAttribute("style")};fill:none`);
      c.setAttribute("style", `${c.getAttribute("style")};stroke:none`);
      c.before(back);
    }

    const rootStyle = getComputedStyle(document.documentElement);
    const look = (name: string) => rootStyle.getPropertyValue(name);
    // 참조하는 심볼·마커·무늬를 따라가며 모은다(심볼 안에서 또 참조할 수 있어서 반복)
    const defs: string[] = [];
    const seen = new Set<string>();
    let body = clone.innerHTML;
    let queue = referencedIds(body);
    while (queue.length) {
      const next: string[] = [];
      for (const id of queue) {
        if (seen.has(id)) continue;
        seen.add(id);
        const el = document.getElementById(id);
        if (!el) continue;
        const html = el.outerHTML;
        defs.push(html);
        next.push(...referencedIds(html));
      }
      queue = next;
    }
    body = resolveCssVars(body, look);
    const { x, y, w, h } = opts.rect;
    const bg = opts.background ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#ffffff"/>` : "";
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${viewBoxAttr(opts.rect)}" width="${Math.round(w)}" height="${Math.round(h)}">` +
      `<defs>${resolveCssVars(defs.join(""), look)}</defs>${bg}${body}</svg>`
    );
  });
}

/** SVG 문자열 → PNG 바이트(scale 배) */
export async function svgToPng(svg: string, rect: Rect, scale = 2): Promise<Blob> {
  const { w, h } = pixelSize(rect, scale);
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")!.drawImage(img, 0, 0, w, h);
    return await new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error(tr().image.pngFailed))), "image/png"));
  } finally {
    URL.revokeObjectURL(url);
  }
}
