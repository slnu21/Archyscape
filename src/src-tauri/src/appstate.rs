//! 앱 상태 파일(최근 파일 목록·복구본) — 앱 데이터 폴더 안의 정해진 이름만 읽고 쓴다.
//! 폴더는 `ARCHYSCAPE_STATE_DIR` 로 바꿀 수 있다(e2e 가 사용자의 실제 상태를 건드리지 않게).

use std::fs;
use std::path::{Path, PathBuf};

use crate::fileio;

pub const STATE_DIR_ENV: &str = "ARCHYSCAPE_STATE_DIR";

/// 쓸 수 있는 이름: 영소문자·숫자·하이픈 + .json/.archyscape. 경로 구분자·상위 폴더는 받지 않는다.
pub fn valid_name(name: &str) -> bool {
    let Some((stem, ext)) = name.rsplit_once('.') else { return false };
    !stem.is_empty()
        && stem.len() <= 40
        && stem.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-')
        && matches!(ext, "json" | "archyscape")
}

/// 상태 폴더 — 환경 변수가 있으면 그것, 없으면 앱 데이터 폴더
pub fn state_dir(default_dir: impl FnOnce() -> Option<PathBuf>) -> Result<PathBuf, String> {
    match std::env::var_os(STATE_DIR_ENV).filter(|v| !v.is_empty()) {
        Some(v) => Ok(PathBuf::from(v)),
        None => default_dir().ok_or_else(|| "앱 데이터 폴더를 찾을 수 없어요".to_string()),
    }
}

fn path_in(dir: &Path, name: &str) -> Result<PathBuf, String> {
    if !valid_name(name) {
        return Err(format!("허용하지 않는 상태 파일 이름: {name}"));
    }
    Ok(dir.join(name))
}

/// 없으면 None
pub fn read(dir: &Path, name: &str) -> Result<Option<String>, String> {
    let p = path_in(dir, name)?;
    if !p.is_file() {
        return Ok(None);
    }
    fileio::read_text(&p).map(Some)
}

pub fn write(dir: &Path, name: &str, contents: &str) -> Result<(), String> {
    let p = path_in(dir, name)?;
    fs::create_dir_all(dir).map_err(|e| format!("상태 폴더를 만들 수 없어요: {e}"))?;
    fileio::write_text_atomic(&p, contents)
}

/// 없어도 성공
pub fn remove(dir: &Path, name: &str) -> Result<(), String> {
    let p = path_in(dir, name)?;
    match fs::remove_file(&p) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(format!("상태 파일을 지울 수 없어요: {e}")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn names_are_whitelisted() {
        assert!(valid_name("recent.json"));
        assert!(valid_name("recovery.archyscape"));
        assert!(valid_name("a-1.json"));
        for bad in ["", ".json", "recent", "Recent.json", "../x.json", "a/b.json", "a\\b.json", "x.exe", "x.json.exe", "가.json"] {
            assert!(!valid_name(bad), "{bad}");
        }
    }

    #[test]
    fn write_read_remove_in_missing_dir() {
        let d = std::env::temp_dir().join(format!("archyscape-state-{}", std::process::id())).join("nested");
        let _ = fs::remove_dir_all(d.parent().unwrap());
        assert_eq!(read(&d, "recent.json").unwrap(), None);
        write(&d, "recent.json", "[\"C:/문서/a.archyscape\"]").unwrap();
        assert_eq!(read(&d, "recent.json").unwrap().as_deref(), Some("[\"C:/문서/a.archyscape\"]"));
        remove(&d, "recent.json").unwrap();
        remove(&d, "recent.json").unwrap(); // 두 번째도 성공
        assert_eq!(read(&d, "recent.json").unwrap(), None);
        assert!(write(&d, "../escape.json", "x").is_err());
        fs::remove_dir_all(d.parent().unwrap()).unwrap();
    }

    #[test]
    fn state_dir_falls_back_to_default() {
        // 테스트 프로세스엔 환경 변수가 없다고 가정하지 않고, 둘 다 확인
        let got = state_dir(|| Some(PathBuf::from("C:/default")));
        match std::env::var_os(STATE_DIR_ENV).filter(|v| !v.is_empty()) {
            Some(v) => assert_eq!(got.unwrap(), PathBuf::from(v)),
            None => assert_eq!(got.unwrap(), PathBuf::from("C:/default")),
        }
        if std::env::var_os(STATE_DIR_ENV).is_none() {
            assert!(state_dir(|| None).is_err());
        }
    }
}
