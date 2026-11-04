import type { Iso } from "../core/geometry";
import { layerById } from "../core/query";
import type { ArchyDoc, LayerKind } from "../core/types";

export const KIND_COLOR: Record<LayerKind, string> = {
  site: "var(--l-site)",
  infra: "var(--l-infra)",
  virtual: "var(--l-virtual)",
  service: "var(--l-service)",
  custom: "var(--l-custom)",
};

export const layerColor = (doc: ArchyDoc, layerId: string) => KIND_COLOR[layerById(doc, layerId)?.kind ?? "custom"] ?? KIND_COLOR.custom;

/** 분해도 투영 — FlowDot 과 공유 */
export const EXPLODE_ISO: Iso = { scale: 0.5, gap: 150 };
