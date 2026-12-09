use std::net::{SocketAddr, TcpStream};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant};
use tauri::RunEvent;

struct ManagedProcesses(Mutex<Vec<Child>>);

fn is_port_open(port: u16) -> bool {
    let addr: SocketAddr = ([127, 0, 0, 1], port).into();
    TcpStream::connect_timeout(&addr, Duration::from_millis(300)).is_ok()
}

fn wait_for_port(port: u16, timeout_secs: u64) -> bool {
    let start = Instant::now();
    while start.elapsed() < Duration::from_secs(timeout_secs) {
        if is_port_open(port) {
            return true;
        }
        thread::sleep(Duration::from_millis(350));
    }
    false
}

fn find_repo_root() -> Option<PathBuf> {
    let mut dir = std::env::current_dir().ok()?;
    for _ in 0..5 {
        if dir.join("backend").is_dir() && dir.join("frontend").is_dir() {
            return Some(dir);
        }
        if !dir.pop() {
            break;
        }
    }
    None
}

fn ensure_services(children: &mut Vec<Child>) {
    let Some(root) = find_repo_root() else {
        return;
    };

    let backend_dir = root.join("backend");
    let frontend_dir = root.join("frontend");

    if !is_port_open(8000) && backend_dir.is_dir() {
        let venv_uvicorn = backend_dir.join(".venv/bin/uvicorn");
        let cmd = if venv_uvicorn.exists() {
            Command::new(venv_uvicorn)
                .args(["main:app", "--host", "127.0.0.1", "--port", "8000"])
                .current_dir(&backend_dir)
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()
        } else {
            Command::new("uv")
                .args(["run", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8000"])
                .current_dir(&backend_dir)
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .spawn()
        };
        if let Ok(child) = cmd {
            children.push(child);
            let _ = wait_for_port(8000, 30);
        }
    }

    if !is_port_open(3000) && frontend_dir.is_dir() {
        let has_build = frontend_dir.join(".next/BUILD_ID").exists();
        let script = if has_build { "start" } else { "dev" };
        if let Ok(child) = Command::new("yarn")
            .arg(script)
            .current_dir(&frontend_dir)
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .spawn()
        {
            children.push(child);
            let _ = wait_for_port(3000, 45);
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let mut spawned = Vec::new();
    ensure_services(&mut spawned);

    let app = tauri::Builder::default()
        .manage(ManagedProcesses(Mutex::new(spawned)))
        .build(tauri::generate_context!())
        .expect("error while building VittOS Tauri application");

    app.run(|app_handle, event| {
        if let RunEvent::Exit = event {
            if let Some(state) = app_handle.try_state::<ManagedProcesses>() {
                if let Ok(mut procs) = state.0.lock() {
                    for child in procs.iter_mut() {
                        let _ = child.kill();
                    }
                }
            }
        }
    });
}
