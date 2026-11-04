mod fileio;

use std::path::PathBuf;

/// 문서·내보내기 파일 읽기. 경로는 사용자가 대화상자로 고른 것.
#[tauri::command]
fn read_text_file(path: String) -> Result<String, String> {
    fileio::read_text(&PathBuf::from(path))
}

/// 임시 파일에 쓴 뒤 바꿔치기 — 쓰다 실패해도 원본이 남는다.
#[tauri::command]
fn write_text_file(path: String, contents: String) -> Result<(), String> {
    fileio::write_text_atomic(&PathBuf::from(path), &contents)
}

/// 파일 연결(더블클릭)로 받은 문서 경로
#[tauri::command]
fn initial_file() -> Option<String> {
    fileio::initial_file(&std::env::args().collect::<Vec<_>>())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![read_text_file, write_text_file, initial_file])
        .run(tauri::generate_context!())
        .expect("Archyscape 실행 실패");
}
