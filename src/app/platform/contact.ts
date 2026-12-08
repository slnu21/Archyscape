// 문의 창구 — 앱 전용 주소(Cloudflare 이메일 라우팅으로 운영자 메일로 전달). 웹판 바닥글이 쓰고, 데스크톱 화면에서도 같은 값을 쓴다.
// 제목에 [Archyscape] 말머리를 붙여 받은편지함에서 다른 앱 메일과 구분한다. 순수 문자열이라 vitest 로 잰다.

export const CONTACT_EMAIL = "archy@ondolworks.com";
export const MAIL_TAG = "[Archyscape]";

/** mailto 링크 — 제목·본문은 인코딩(한글·줄바꿈·& 가 주소를 깨지 않게) */
export function mailto(subject: string, body?: string): string {
  const params = [`subject=${encodeURIComponent(subject)}`];
  if (body) params.push(`body=${encodeURIComponent(body)}`);
  return `mailto:${CONTACT_EMAIL}?${params.join("&")}`;
}

/** 말머리 붙은 문의 메일 링크 — 예: contactMailto("문의") → 제목 "[Archyscape] 문의" */
export const contactMailto = (subject: string) => mailto(`${MAIL_TAG} ${subject}`);
