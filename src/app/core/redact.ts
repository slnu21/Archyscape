// 내보낼 때 IP 숨기기 — 접속 정보를 빼고, 글자 속 IP 주소를 가린다. 순수 함수.
// 대상: 요소 이름·설명·속성 값, 연결 라벨, 시나리오 단계 설명, 문서 제목. 이름이 IP 류인 속성(IP·주소·host…)은 값을 통째로.

import type { ArchyDoc } from "./types";

export const MASK = "•••";

const IPV4 = /\b(?:25[0-5]|2[0-4]\d|1?\d?\d)(?:\.(?:25[0-5]|2[0-4]\d|1?\d?\d)){3}(?:\/\d{1,2})?(?::\d{1,5})?\b/g;
// 콜론으로 이은 16진 묶음 — 16진 글자가 있거나 묶음이 넷 이상일 때만(시각 10:20:30 은 그대로)
const IPV6 = /\[?\b(?:[0-9a-f]{1,4}:){2,7}(?::|[0-9a-f]{1,4})(?:%\w+)?\]?(?:\/\d{1,3})?/gi;
// 줄인 꼴 ::1 · fe80::1 — 앞뒤가 글자·콜론이 아닐 때(std::vector 같은 것은 그대로)
const IPV6_SHORT = /(?<![\w:])\[?(?:[0-9a-f]{1,4})?::[0-9a-f]{1,4}(?::[0-9a-f]{1,4})*(?:%\w+)?\]?(?![\w:])/gi;
const IP_KEY = /^(ip|ipv4|ipv6|ip ?addr(ess)?|address|addr|host|hostname|주소|아이피|ip ?주소|mgmt|관리 ?ip|ilo|idrac|bmc|ipmi)$/i;

/** 글자 속 IP 주소를 가린다 */
export function maskIps(s: string): string {
  return s
    .replace(IPV4, MASK)
    .replace(IPV6, (m) => (/[a-f]/i.test(m) || (m.match(/:/g) ?? []).length >= 4 ? MASK : m))
    .replace(IPV6_SHORT, MASK);
}

export const isIpKey = (k: string) => IP_KEY.test(k.trim());

export function redactDoc(doc: ArchyDoc): ArchyDoc {
  const m = maskIps;
  return {
    ...doc,
    title: m(doc.title),
    nodes: doc.nodes.map((n) => {
      const { endpoints: _e, ...rest } = n;
      return {
        ...rest,
        name: m(n.name),
        ...(n.sub !== undefined ? { sub: m(n.sub) } : {}),
        ...(n.attrs ? { attrs: n.attrs.map((a) => ({ ...a, value: isIpKey(a.key) && a.value ? MASK : m(a.value) })) } : {}),
      };
    }),
    edges: doc.edges.map((e) => (e.label !== undefined ? { ...e, label: m(e.label) } : e)),
    scenarios: doc.scenarios.map((s) => ({ ...s, name: m(s.name), steps: s.steps.map((st) => ({ ...st, label: m(st.label) })) })),
  };
}
