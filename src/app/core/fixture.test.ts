import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { sampleDoc } from "./sample";
import { parseDoc, serializeDoc } from "./serialize";

// e2e 가 쓰는 예제 파일(scripts/fixtures/sample.archyscape)이 예제 문서와 같은지 지킨다.
// 예제를 바꿨으면: ARCHY_WRITE_FIXTURE=1 npx vitest run app/core/fixture.test.ts
const FIXTURE = path.resolve(__dirname, "../../scripts/fixtures/sample.archyscape");

describe("e2e 예제 파일", () => {
  it("예제 문서와 같고 그대로 열린다", () => {
    const text = serializeDoc(sampleDoc());
    if (process.env.ARCHY_WRITE_FIXTURE === "1") {
      fs.mkdirSync(path.dirname(FIXTURE), { recursive: true });
      fs.writeFileSync(FIXTURE, text, "utf8");
    }
    const onDisk = fs.readFileSync(FIXTURE, "utf8");
    expect(onDisk).toBe(text);
    expect(parseDoc(onDisk).ok).toBe(true);
  });
});
