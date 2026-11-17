// 웹판 페이지 정보 — 빌드가 /ko/·/en/ 페이지의 <html data-page-lang> 에 언어를 적는다(site.ts renderAppPage).
// 데스크톱 앱과 개발 서버에는 없으므로 전부 null/false 로 빠진다.

import { isLang, type Lang } from "../i18n";

export function pageLang(): Lang | null {
  const v = typeof document === "undefined" ? undefined : document.documentElement.dataset.pageLang;
  return isLang(v) ? v : null;
}

export const isWebPage = () => pageLang() !== null;

/** 주소의 ?example=<id> 를 읽고 지운다(새로 고침마다 예제로 덮지 않게) */
export function takeExampleParam(loc: { search: string; pathname: string; hash: string } = location, replace = (url: string) => history.replaceState(null, "", url)): string | null {
  const q = new URLSearchParams(loc.search);
  const id = q.get("example");
  if (id === null) return null;
  q.delete("example");
  const rest = q.toString();
  replace(`${loc.pathname}${rest ? `?${rest}` : ""}${loc.hash}`);
  return id;
}

/** 언어를 바꿀 때 그 언어 페이지 주소 */
export const langPath = (lang: Lang) => `/${lang}/`;
