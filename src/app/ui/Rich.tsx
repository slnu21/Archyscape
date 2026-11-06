import { Fragment } from "react";
import { richParts } from "../core/rich";

/** 사전 문자열의 **굵게**·`코드`·[[키]] 표식을 요소로 */
export function Rich({ text }: { text: string }) {
  return (
    <>
      {richParts(text).map((p, i) =>
        p.kind === "b" ? <b key={i}>{p.text}</b> : p.kind === "code" ? <code key={i}>{p.text}</code> : p.kind === "kbd" ? <kbd key={i}>{p.text}</kbd> : <Fragment key={i}>{p.text}</Fragment>,
      )}
    </>
  );
}
