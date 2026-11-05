// 빌드 산출물·문서를 문자열로 가져오기(?raw) — 뷰어 번들(viewer-dist)·CLI(cli-dist)·AGENT-GUIDE.md
declare module "*?raw" {
  const text: string;
  export default text;
}