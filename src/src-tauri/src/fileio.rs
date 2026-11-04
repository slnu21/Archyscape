//! 문서 파일 읽기·쓰기. 쓰기는 같은 폴더의 임시 파일에 쓴 뒤 바꿔치기 — 쓰다 죽어도 원본이 남는다.

use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

/// 문서 파일 최대 크기(64 MiB). 이보다 크면 잘못 고른 파일로 본다.
pub const MAX_BYTES: u64 = 64 * 1024 * 1024;

pub fn read_text(path: &Path) -> Result<String, String> {
    let meta = fs::metadata(path).map_err(|e| format!("파일을 열 수 없어요: {e}"))?;
    if meta.len() > MAX_BYTES {
        return Err(format!("파일이 너무 커요({} MB)", meta.len() / 1024 / 1024));
    }
    let bytes = fs::read(path).map_err(|e| format!("파일을 읽을 수 없어요: {e}"))?;
    // UTF-8 BOM 은 떼고 읽는다(메모장으로 고친 파일)
    let body = bytes.strip_prefix(&[0xEF, 0xBB, 0xBF][..]).unwrap_or(&bytes);
    String::from_utf8(body.to_vec()).map_err(|_| "UTF-8 텍스트가 아니에요".to_string())
}

pub fn write_text_atomic(path: &Path, contents: &str) -> Result<(), String> {
    let dir = path.parent().filter(|p| !p.as_os_str().is_empty()).unwrap_or(Path::new("."));
    let name = path.file_name().ok_or("파일 이름이 없어요")?.to_string_lossy().to_string();
    let tmp: PathBuf = dir.join(format!(".{name}.tmp-{}", std::process::id()));
    let result = (|| {
        let mut f = fs::File::create(&tmp).map_err(|e| format!("저장할 수 없어요: {e}"))?;
        f.write_all(contents.as_bytes()).map_err(|e| format!("저장 중 오류: {e}"))?;
        f.sync_all().map_err(|e| format!("저장 중 오류: {e}"))?;
        drop(f);
        fs::rename(&tmp, path).map_err(|e| format!("저장을 마무리할 수 없어요: {e}"))
    })();
    if result.is_err() {
        let _ = fs::remove_file(&tmp);
    }
    result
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
    fn write_into_missing_folder_fails_cleanly() {
        let d = temp_dir("missing");
        let p = d.join("no").join("x.archyscape");
        assert!(write_text_atomic(&p, "x").is_err());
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
