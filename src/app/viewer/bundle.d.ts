// 뷰어 번들(vite.viewer.config.ts 가 viewer-dist 에 만든다)을 문자열로 — 이미지·뷰어 내보내기에 넣는다
declare module "*?raw" {
  const text: string;
  export default text;
}