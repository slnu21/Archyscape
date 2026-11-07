mod appstate;
mod fileio;
mod launch;

use std::path::PathBuf;
use tauri::Manager;

fn state_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    appstate::state_dir(|| app.path().app_data_dir().ok())
}

/// 앱 상태 파일(최근 파일·복구본) 읽기 — 없으면 null
#[tauri::command]
fn app_state_read(app: tauri::AppHandle, name: String) -> Result<Option<String>, String> {
    appstate::read(&state_dir(&app)?, &name)
}

#[tauri::command]
fn app_state_write(app: tauri::AppHandle, name: String, contents: String) -> Result<(), String> {
    appstate::write(&state_dir(&app)?, &name, &contents)
}

#[tauri::command]
fn app_state_remove(app: tauri::AppHandle, name: String) -> Result<(), String> {
    appstate::remove(&state_dir(&app)?, &name)
}

/// 문서·내보내기 파일 읽기. 경로는 사용자가 대화상자로 고른 것.
#[tauri::command]
fn read_text_file(path: String) -> Result<String, String> {
    fileio::read_text(&PathBuf::from(path))
}

/// 가져오기(CSV) — 글자 인코딩(UTF-8·EUC-KR)은 앱이 가린다. 날 바이트로 돌려준다.
#[tauri::command]
fn read_binary_file(path: String) -> Result<tauri::ipc::Response, String> {
    fileio::read_bytes(&PathBuf::from(path)).map(tauri::ipc::Response::new)
}

/// 임시 파일에 쓴 뒤 바꿔치기 — 쓰다 실패해도 원본이 남는다.
#[tauri::command]
fn write_text_file(path: String, contents: String) -> Result<(), String> {
    fileio::write_text_atomic(&PathBuf::from(path), &contents)
}

/// 이미지(PNG) 등 바이너리 내보내기 — base64 로 받아 원자적으로 쓴다
#[tauri::command]
fn write_binary_file(path: String, data_base64: String) -> Result<(), String> {
    let bytes = fileio::decode_base64(&data_base64)?;
    fileio::write_bytes_atomic(&PathBuf::from(path), &bytes)
}

/// 파일을 마지막으로 고친 시각(ms) — 열어 둔 문서가 밖에서 바뀌었는지
#[tauri::command]
fn file_mtime(path: String) -> Option<u64> {
    fileio::mtime_ms(&PathBuf::from(path))
}

/// 접속 열기(SSH·RDP·VNC·웹) — 셸 없이 프로그램을 띄우고 그 이름을 돌려준다. 인증은 그 프로그램이 묻는다.
#[tauri::command]
fn open_endpoint(kind: String, host: String, port: Option<u16>, user: Option<String>, viewer: Option<String>) -> Result<String, String> {
    let plan = launch::plan(&kind, &host, port, user.as_deref(), viewer.as_deref())?;
    // 통합 테스트: 띄우지 않고 띄울 명령만 돌려준다
    if std::env::var_os("ARCHYSCAPE_LAUNCH_DRY").is_some() {
        return Ok(plan.first().map(|(p, a, _)| format!("{p} {}", a.join(" "))).unwrap_or_default());
    }
    launch::launch(plan)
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
        .invoke_handler(tauri::generate_handler![
            read_text_file,
            read_binary_file,
            write_text_file,
            write_binary_file,
            file_mtime,
            initial_file,
            open_endpoint,
            app_state_read,
            app_state_write,
            app_state_remove
        ])
        .run(tauri::generate_context!())
        .expect("Archyscape 실행 실패");
}
