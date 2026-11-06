//! 접속 열기 — SSH·RDP·VNC·웹. 셸을 거치지 않고 프로그램 + 인자 배열로 띄운다.
//! 문서는 남이 만든 파일일 수 있으므로 호스트·사용자·뷰어 경로를 여기서 다시 검사한다(앱 쪽 검사와 같은 규칙).
//! 비밀번호는 다루지 않는다 — 인증은 각 프로그램(ssh·mstsc·VNC 뷰어·브라우저)이 묻는다.

use std::path::Path;
use std::process::Command;

/// 호스트 이름·IPv4·[IPv6] — 영숫자와 . - _ : [ ] % 만, '-' 로 시작하지 않음(옵션으로 읽히지 않게)
pub fn valid_host(h: &str) -> bool {
    !h.is_empty()
        && h.len() <= 253
        && !h.starts_with('-')
        && h.chars().all(|c| c.is_ascii_alphanumeric() || ".-_:[]%".contains(c))
}

/// SSH 사용자 — 영숫자와 . _ - 만, '-' 로 시작하지 않음
pub fn valid_user(u: &str) -> bool {
    !u.is_empty() && u.len() <= 64 && !u.starts_with('-') && u.chars().all(|c| c.is_ascii_alphanumeric() || "._-".contains(c))
}

/// VNC 뷰어 — 있는 절대 경로의 .exe
pub fn valid_viewer(p: &str) -> bool {
    let path = Path::new(p);
    path.is_absolute() && p.to_ascii_lowercase().ends_with(".exe") && path.is_file()
}

pub const DEFAULT_PORTS: [(&str, u16); 4] = [("ssh", 22), ("rdp", 3389), ("vnc", 5900), ("web", 443)];

fn default_port(kind: &str) -> Option<u16> {
    DEFAULT_PORTS.iter().find(|(k, _)| *k == kind).map(|(_, p)| *p)
}

/// [::1] → ::1 (ssh 는 괄호 없이)
fn bare(host: &str) -> &str {
    host.trim_start_matches('[').trim_end_matches(']')
}

/// IPv6 면 괄호를 붙여 host:port 로
fn with_port(host: &str, port: u16) -> String {
    let h = bare(host);
    if h.contains(':') {
        format!("[{h}]:{port}")
    } else {
        format!("{h}:{port}")
    }
}

/// 띄울 프로그램 후보(앞에서부터 시도). 두 번째 값이 true 면 새 콘솔 창으로.
pub fn plan(kind: &str, host: &str, port: Option<u16>, user: Option<&str>, viewer: Option<&str>) -> Result<Vec<(String, Vec<String>, bool)>, String> {
    if !valid_host(host) {
        return Err(format!("올바르지 않은 호스트: {host}"));
    }
    let port = match port {
        Some(0) => return Err("포트는 1–65535".into()),
        Some(p) => p,
        None => default_port(kind).ok_or_else(|| format!("모르는 접속 종류: {kind}"))?,
    };
    let user = match user.filter(|u| !u.is_empty()) {
        Some(u) if !valid_user(u) => return Err(format!("올바르지 않은 사용자 이름: {u}")),
        u => u,
    };
    let s = |v: &str| v.to_string();
    Ok(match kind {
        "ssh" => {
            let target = match user {
                Some(u) => format!("{u}@{}", bare(host)),
                None => bare(host).to_string(),
            };
            let args = vec![target, s("-p"), port.to_string()];
            // Windows Terminal 이 있으면 새 탭, 없으면 새 콘솔 창의 ssh
            let mut wt = vec![s("ssh")];
            wt.extend(args.iter().cloned());
            vec![(s("wt.exe"), wt, false), (s("ssh.exe"), args, true)]
        }
        "rdp" => vec![(s("mstsc.exe"), vec![format!("/v:{}", with_port(host, port))], false)],
        "vnc" => match viewer.filter(|v| !v.is_empty()) {
            Some(v) if !valid_viewer(v) => return Err(format!("VNC 뷰어를 찾을 수 없어요: {v}")),
            // TightVNC·RealVNC·TigerVNC 는 host::port 를 받는다
            Some(v) => vec![(s(v), vec![format!("{}::{port}", bare(host))], false)],
            // 뷰어를 정하지 않았으면 vnc:// 에 연결된 프로그램으로
            None => vec![(s("explorer.exe"), vec![format!("vnc://{}", with_port(host, port))], false)],
        },
        "web" => {
            let scheme = if port == 80 || port == 8080 { "http" } else { "https" };
            let url = if (scheme == "https" && port == 443) || (scheme == "http" && port == 80) {
                let h = bare(host);
                if h.contains(':') {
                    format!("{scheme}://[{h}]/")
                } else {
                    format!("{scheme}://{h}/")
                }
            } else {
                format!("{scheme}://{}/", with_port(host, port))
            };
            vec![(s("explorer.exe"), vec![url], false)]
        }
        _ => return Err(format!("모르는 접속 종류: {kind}")),
    })
}

/// 후보를 차례로 띄워 본다 — 띄운 프로그램 이름을 돌려준다(끝나기를 기다리지 않음)
pub fn launch(cands: Vec<(String, Vec<String>, bool)>) -> Result<String, String> {
    let mut last = String::new();
    for (prog, args, console) in cands {
        let mut cmd = Command::new(&prog);
        cmd.args(&args);
        #[cfg(windows)]
        if console {
            use std::os::windows::process::CommandExt;
            const CREATE_NEW_CONSOLE: u32 = 0x0000_0010;
            cmd.creation_flags(CREATE_NEW_CONSOLE);
        }
        #[cfg(not(windows))]
        let _ = console;
        match cmd.spawn() {
            Ok(_) => return Ok(prog),
            Err(e) => last = format!("{prog}: {e}"),
        }
    }
    Err(format!("프로그램을 띄우지 못했어요 — {last}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hosts_and_users() {
        for ok in ["10.0.0.11", "db-01.corp.local", "[fe80::1%eth0]", "fe80::1", "srv_2"] {
            assert!(valid_host(ok), "{ok}");
        }
        for bad in ["", "-oProxyCommand=calc", "a b", "a;calc", "a&b", "a|b", "a\"b", "a'b", "a/b", "a\\b", "$(x)", "a\nb", "호스트"] {
            assert!(!valid_host(bad), "{bad}");
        }
        assert!(valid_user("root") && valid_user("svc.backup_1"));
        for bad in ["-l", "a b", "a@b", "a;b", "domain\\user", ""] {
            assert!(!valid_user(bad), "{bad}");
        }
    }

    #[test]
    fn plans() {
        let ssh = plan("ssh", "10.0.0.11", None, Some("root"), None).unwrap();
        assert_eq!(ssh[0].0, "wt.exe");
        assert_eq!(ssh[0].1, vec!["ssh", "root@10.0.0.11", "-p", "22"]);
        assert_eq!(ssh[1], ("ssh.exe".to_string(), vec!["root@10.0.0.11".to_string(), "-p".into(), "22".into()], true));
        assert_eq!(plan("ssh", "[fe80::1]", Some(2222), None, None).unwrap()[1].1, vec!["fe80::1", "-p", "2222"]);
        assert_eq!(plan("rdp", "fe80::1", None, None, None).unwrap()[0].1, vec!["/v:[fe80::1]:3389"]);
        assert_eq!(plan("rdp", "ts01", Some(3390), None, None).unwrap()[0].1, vec!["/v:ts01:3390"]);
        assert_eq!(plan("vnc", "10.0.0.5", None, None, None).unwrap()[0], ("explorer.exe".to_string(), vec!["vnc://10.0.0.5:5900".to_string()], false));
        assert_eq!(plan("web", "idrac-01", None, None, None).unwrap()[0].1, vec!["https://idrac-01/"]);
        assert_eq!(plan("web", "10.0.0.1", Some(80), None, None).unwrap()[0].1, vec!["http://10.0.0.1/"]);
        assert_eq!(plan("web", "10.0.0.1", Some(8443), None, None).unwrap()[0].1, vec!["https://10.0.0.1:8443/"]);
        assert_eq!(plan("web", "fe80::1", None, None, None).unwrap()[0].1, vec!["https://[fe80::1]/"]);
    }

    #[test]
    fn rejects() {
        assert!(plan("ssh", "-oProxyCommand=calc", None, None, None).is_err());
        assert!(plan("ssh", "h", None, Some("-oX"), None).is_err());
        assert!(plan("ssh", "h", Some(0), None, None).is_err());
        assert!(plan("telnet", "h", None, None, None).is_err());
        assert!(plan("vnc", "h", None, None, Some("C:\\없는\\viewer.exe")).is_err());
        assert!(plan("vnc", "h", None, None, Some("viewer.exe")).is_err()); // 상대 경로
        assert!(!valid_viewer("C:\\Windows\\notepad.txt"));
    }
}
