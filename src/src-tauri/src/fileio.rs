//! 문서 파일 읽기·쓰기. 쓰기는 같은 폴더의 임시 파일에 쓴 뒤 바꿔치기 — 쓰다 죽어도 원본이 남는다.

use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

/// 문서 파일 최대 크기(64 MiB). 이보다 크면 잘못 고른 파일로 본다.
pub const MAX_BYTES: u64 = 64 * 1024 * 1024;

/// 크기 한도 안에서 날 바이트로
pub fn read_bytes(path: &Path) -> Result<Vec<u8>, String> {
    let meta = fs::metadata(path).map_err(|e| format!("파일을 열 수 없어요: {e}"))?;
    if meta.len() > MAX_BYTES {
        return Err(format!("파일이 너무 커요({} MB)", meta.len() / 1024 / 1024));
    }
    fs::read(path).map_err(|e| format!("파일을 읽을 수 없어요: {e}"))
}

pub fn read_text(path: &Path) -> Result<String, String> {
    let bytes = read_bytes(path)?;
    // UTF-8 BOM 은 떼고 읽는다(메모장으로 고친 파일)
    let body = bytes.strip_prefix(&[0xEF, 0xBB, 0xBF][..]).unwrap_or(&bytes);
    String::from_utf8(body.to_vec()).map_err(|_| "UTF-8 텍스트가 아니에요".to_string())
}

pub fn write_text_atomic(path: &Path, contents: &str) -> Result<(), String> {
    write_bytes_atomic(path, contents.as_bytes())
}

/// 표준 base64(패딩 있음/없음 모두) → 바이트. 이미지 내보내기용 — 의존성 없이 직접.
pub fn decode_base64(s: &str) -> Result<Vec<u8>, String> {
    fn val(c: u8) -> Option<u32> {
        match c {
            b'A'..=b'Z' => Some((c - b'A') as u32),
            b'a'..=b'z' => Some((c - b'a' + 26) as u32),
            b'0'..=b'9' => Some((c - b'0' + 52) as u32),
            b'+' => Some(62),
            b'/' => Some(63),
            _ => None,
        }
    }
    let body: Vec<u8> = s.bytes().filter(|c| !c.is_ascii_whitespace()).collect();
    let body = body.strip_suffix(b"==").or_else(|| body.strip_suffix(b"=")).unwrap_or(&body);
    if body.len() % 4 == 1 {
        return Err("base64 길이가 맞지 않아요".into());
    }
    let mut out = Vec::with_capacity(body.len() * 3 / 4);
    for chunk in body.chunks(4) {
        let mut acc = 0u32;
        for (i, &c) in chunk.iter().enumerate() {
            acc |= val(c).ok_or("base64 가 아닌 글자가 있어요")? << (18 - 6 * i);
        }
        let bytes = [(acc >> 16) as u8, (acc >> 8) as u8, acc as u8];
        out.extend_from_slice(&bytes[..chunk.len() - 1]);
    }
    Ok(out)
}

pub fn write_bytes_atomic(path: &Path, contents: &[u8]) -> Result<(), String> {
    let dir = path.parent().filter(|p| !p.as_os_str().is_empty()).unwrap_or(Path::new("."));
    let name = path.file_name().ok_or("파일 이름이 없어요")?.to_string_lossy().to_string();
    let tmp: PathBuf = dir.join(format!(".{name}.tmp-{}", std::process::id()));
    let result = (|| {
        let mut f = fs::File::create(&tmp).map_err(|e| format!("저장할 수 없어요: {e}"))?;
        f.write_all(contents).map_err(|e| format!("저장 중 오류: {e}"))?;
        f.sync_all().map_err(|e| format!("저장 중 오류: {e}"))?;
        drop(f);
        fs::rename(&tmp, path).map_err(|e| format!("저장을 마무리할 수 없어요: {e}"))
    })();
    if result.is_err() {
        let _ = fs::remove_file(&tmp);
    }
    result
}

/// 파일을 마지막으로 고친 시각(ms) — 밖에서 바뀌었는지(에이전트가 고쳤는지) 보려고. 없으면 None.
pub fn mtime_ms(path: &Path) -> Option<u64> {
    let t = fs::metadata(path).ok()?.modified().ok()?;
    Some(t.duration_since(std::time::UNIX_EPOCH).ok()?.as_millis() as u64)
}

/// 명령줄로 받은 문서 경로(파일 연결로 열 때). 실제 파일이 있을 때만.
pub fn initial_file(args: &[String]) -> Option<String> {
    args.iter()
        .skip(1)
        .find(|a| !a.starts_with('-') && Path::new(a).is_file())
        .cloned()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_dir(tag: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("archyscape-test-{tag}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn write_then_read_roundtrip_with_korean() {
        let d = temp_dir("rt");
        let p = d.join("문서.archyscape");
        write_text_atomic(&p, "{\"title\":\"본사 IT 인프라\"}\n").unwrap();
        assert_eq!(read_text(&p).unwrap(), "{\"title\":\"본사 IT 인프라\"}\n");
        // 덮어쓰기
        write_text_atomic(&p, "두 번째").unwrap();
        assert_eq!(read_text(&p).unwrap(), "두 번째");
        // 임시 파일이 남지 않는다
        let left: Vec<_> = fs::read_dir(&d).unwrap().map(|e| e.unwrap().file_name()).collect();
        assert_eq!(left.len(), 1);
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn read_strips_bom_and_rejects_binary() {
        let d = temp_dir("bom");
        let p = d.join("a.json");
        fs::write(&p, [0xEF, 0xBB, 0xBF, b'{', b'}']).unwrap();
        assert_eq!(read_text(&p).unwrap(), "{}");
        fs::write(&p, [0xFF, 0xFE, 0x00]).unwrap();
        assert!(read_text(&p).is_err());
        assert!(read_text(&d.join("없음")).is_err());
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn read_bytes_keeps_non_utf8() {
        let d = temp_dir("bytes");
        let p = d.join("표.csv");
        // EUC-KR "이름" — UTF-8 이 아니어도 그대로
        fs::write(&p, [0xC0, 0xCC, 0xB8, 0xA7, b'\n']).unwrap();
        assert_eq!(read_bytes(&p).unwrap(), vec![0xC0, 0xCC, 0xB8, 0xA7, b'\n']);
        assert!(read_bytes(&d.join("없음")).is_err());
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn write_into_missing_folder_fails_cleanly() {
        let d = temp_dir("missing");
        let p = d.join("no").join("x.archyscape");
        assert!(write_text_atomic(&p, "x").is_err());
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn base64_decodes_with_and_without_padding() {
        assert_eq!(decode_base64("").unwrap(), b"");
        assert_eq!(decode_base64("TQ==").unwrap(), b"M");
        assert_eq!(decode_base64("TWE=").unwrap(), b"Ma");
        assert_eq!(decode_base64("TWFu").unwrap(), b"Man");
        assert_eq!(decode_base64("TWE").unwrap(), b"Ma");
        assert_eq!(decode_base64("iVBO\nRw0K").unwrap(), [0x89, b'P', b'N', b'G', 0x0D, 0x0A]);
        assert_eq!(decode_base64("7JWI64WV").unwrap(), "안녕".as_bytes());
        assert!(decode_base64("T").is_err());
        assert!(decode_base64("TW$u").is_err());
    }

    #[test]
    fn write_bytes_keeps_binary() {
        let d = temp_dir("bin");
        let p = d.join("그림.png");
        let data = [0x89u8, 0x50, 0x4E, 0x47, 0x00, 0xFF];
        write_bytes_atomic(&p, &data).unwrap();
        assert_eq!(fs::read(&p).unwrap(), data);
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn mtime_changes_when_rewritten() {
        let d = temp_dir("mtime");
        let p = d.join("a.archyscape");
        assert_eq!(mtime_ms(&p), None);
        write_text_atomic(&p, "1").unwrap();
        let a = mtime_ms(&p).unwrap();
        std::thread::sleep(std::time::Duration::from_millis(30));
        write_text_atomic(&p, "2").unwrap();
        assert!(mtime_ms(&p).unwrap() > a);
        fs::remove_dir_all(&d).unwrap();
    }

    #[test]
    fn initial_file_skips_flags_and_missing() {
        let d = temp_dir("args");
        let p = d.join("x.archyscape");
        fs::write(&p, "{}").unwrap();
        let ps = p.to_string_lossy().to_string();
        let args = vec!["archyscape.exe".into(), "--flag".into(), "C:/없는/파일".into(), ps.clone()];
        assert_eq!(initial_file(&args), Some(ps));
        assert_eq!(initial_file(&["archyscape.exe".into()]), None);
        fs::remove_dir_all(&d).unwrap();
    }
}
