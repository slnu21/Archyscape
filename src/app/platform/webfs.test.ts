import { afterEach, describe, expect, it } from "vitest";
import { handleOf, hasFilePicker, isWebPath, mtime, pickOpen, pickSave, readText, register, resetWebFiles, writeData, type WebFileHandle } from "./webfs";

/** 메모리 파일 하나를 흉내 내는 핸들 */
function fakeHandle(name: string, text = "", at = 1000) {
  const file = { name, text, at };
  const h: WebFileHandle & { file: typeof file } = {
    name,
    file,
    getFile: async () => ({ name, text: async () => file.text, lastModified: file.at }),
    createWritable: async () => {
      let buf = "";
      return {
        write: async (d: string | Blob) => void (buf += typeof d === "string" ? d : await d.text()),
        close: async () => {
          file.text = buf;
          file.at += 1;
        },
      };
    },
    isSameEntry: async (o) => (o as typeof h).file === file,
  };
  return h;
}

const G = globalThis as Record<string, unknown>;
const abort = () => Object.assign(new Error("cancel"), { name: "AbortError" });

afterEach(() => {
  resetWebFiles();
  delete G.showOpenFilePicker;
  delete G.showSaveFilePicker;
});

describe("웹판 파일 핸들", () => {
  it("경로 모양 — web:<번호>/<이름>, 데스크톱 경로와 구분", async () => {
    const p = await register(fakeHandle("본사.archyscape"));
    expect(p).toBe("web:1/본사.archyscape");
    expect(p.split(/[\\/]/).pop()).toBe("본사.archyscape");
    expect(isWebPath(p)).toBe(true);
    expect(isWebPath("C:/x/본사.archyscape")).toBe(false);
    expect(isWebPath(null)).toBe(false);
  });

  it("같은 파일을 다시 열면 같은 경로(탭 겹침 방지), 다른 파일은 새 번호", async () => {
    const a = fakeHandle("a.archyscape");
    const p1 = await register(a);
    const again = { ...fakeHandle("a.archyscape"), file: a.file, isSameEntry: a.isSameEntry };
    expect(await register(again)).toBe(p1);
    expect(await register(fakeHandle("a.archyscape"))).toBe("web:2/a.archyscape");
  });

  it("읽기·쓰기·고친 시각 — 저장하면 시각이 바뀐다", async () => {
    const h = fakeHandle("x.archyscape", "{}", 5);
    const p = await register(h);
    expect(await readText(p)).toBe("{}");
    expect(await mtime(p)).toBe(5);
    await writeData(p, '{"a":1}');
    expect(h.file.text).toBe('{"a":1}');
    expect(await mtime(p)).toBe(6);
    expect(await mtime("web:99/none")).toBeNull();
    await expect(readText("web:99/none")).rejects.toThrow();
    expect(handleOf(p)).toBe(h);
  });

  it("피커 — 있을 때만 사용, 취소(AbortError)는 null, 다른 오류는 던진다", async () => {
    expect(hasFilePicker()).toBe(false);
    G.showOpenFilePicker = async () => [fakeHandle("o.archyscape", "doc")];
    G.showSaveFilePicker = async (o: { suggestedName: string }) => fakeHandle(o.suggestedName);
    expect(hasFilePicker()).toBe(true);
    expect(await pickOpen([])).toEqual({ path: "web:1/o.archyscape", name: "o.archyscape", text: "doc" });
    expect(await pickSave("s.archyscape", [])).toBe("web:2/s.archyscape");
    G.showOpenFilePicker = async () => {
      throw abort();
    };
    G.showSaveFilePicker = async () => {
      throw abort();
    };
    expect(await pickOpen([])).toBeNull();
    expect(await pickSave("s", [])).toBeNull();
    G.showSaveFilePicker = async () => {
      throw new Error("denied");
    };
    await expect(pickSave("s", [])).rejects.toThrow("denied");
  });
});
