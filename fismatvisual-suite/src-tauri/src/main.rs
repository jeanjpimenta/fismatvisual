#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::Serialize;
use std::fs::{self, File};
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::process::Command;
use tauri::{AppHandle, Emitter};

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

fn silent_command(program: &str) -> Command {
    #[allow(unused_mut)]
    let mut cmd = Command::new(program);
    #[cfg(target_os = "windows")]
    cmd.creation_flags(0x08000000);
    cmd
}

#[derive(Serialize)]
struct InstalledAppInfo {
    id: String,
    installed: bool,
    exe_path: Option<String>,
    version: Option<String>,
}

#[derive(Clone, Serialize)]
struct DownloadProgressPayload {
    id: String,
    downloaded: u64,
    total: u64,
}

#[derive(Serialize)]
struct CacheInfo {
    cache_dir: String,
    file_count: usize,
    total_bytes: u64,
}

#[cfg(target_os = "windows")]
fn read_exe_version(exe_path: &Path) -> Option<String> {
    let p = exe_path.to_string_lossy().replace('\'', "''");
    let out = silent_command("powershell")
        .args([
            "-NoProfile",
            "-Command",
            &format!("(Get-Item '{}').VersionInfo.ProductVersion", p),
        ])
        .output()
        .ok()?;
    if out.status.success() {
        let v = String::from_utf8_lossy(&out.stdout).trim().to_string();
        if !v.is_empty() {
            let parts: Vec<&str> = v.split('.').collect();
            if parts.len() == 4 && parts[3] == "0" {
                return Some(format!("{}.{}.{}", parts[0], parts[1], parts[2]));
            }
            return Some(v);
        }
    }
    None
}

#[cfg(target_os = "linux")]
fn read_linux_pkg_version(pkg_names: &[&str]) -> Option<String> {
    for pkg in pkg_names {
        if let Ok(out) = Command::new("dpkg-query")
            .args(["-W", "-f=${Version}", pkg])
            .output()
        {
            if out.status.success() {
                let raw = String::from_utf8_lossy(&out.stdout).trim().to_string();
                if !raw.is_empty() {
                    let clean = raw.split('-').next().unwrap_or(&raw).to_string();
                    return Some(clean);
                }
            }
        }
    }
    None
}

fn find_installed_app(
    display_names: &[&str],
    exe_names: &[&str],
    linux_bins: &[&str],
) -> (bool, Option<String>, Option<String>) {
    #[cfg(target_os = "windows")]
    {
        let _ = linux_bins;
        let local_app_data = std::env::var("LOCALAPPDATA").unwrap_or_default();
        let program_files =
            std::env::var("ProgramFiles").unwrap_or_else(|_| "C:\\Program Files".to_string());
        for folder in display_names {
            for exe in exe_names {
                let p1 = Path::new(&local_app_data).join(folder).join(exe);
                if p1.exists() {
                    return (
                        true,
                        Some(p1.to_string_lossy().to_string()),
                        read_exe_version(&p1),
                    );
                }
                let p2 = Path::new(&program_files).join(folder).join(exe);
                if p2.exists() {
                    return (
                        true,
                        Some(p2.to_string_lossy().to_string()),
                        read_exe_version(&p2),
                    );
                }
            }
        }
    }

    #[cfg(target_os = "linux")]
    {
        let _ = (display_names, exe_names);
        let home = std::env::var("HOME").unwrap_or_default();
        let candidates = [
            "/usr/bin".to_string(),
            "/usr/local/bin".to_string(),
            format!("{}/.local/bin", home),
        ];
        for dir in &candidates {
            for bin in linux_bins {
                let p = Path::new(dir).join(bin);
                if p.exists() {
                    return (
                        true,
                        Some(p.to_string_lossy().to_string()),
                        read_linux_pkg_version(linux_bins),
                    );
                }
                let appimg = Path::new(dir).join(format!("{}.AppImage", bin));
                if appimg.exists() {
                    return (true, Some(appimg.to_string_lossy().to_string()), None);
                }
            }
        }
    }

    #[cfg(not(any(target_os = "windows", target_os = "linux")))]
    let _ = (display_names, exe_names, linux_bins);

    (false, None, None)
}

#[tauri::command]
fn check_installed_apps() -> Vec<InstalledAppInfo> {
    let specs: [(&str, &[&str], &[&str], &[&str]); 7] = [
        (
            "fismat-funcoes",
            &["FisMat Funcoes", "FisMat Explorador de Funções"],
            &["fismat-funcoes.exe"],
            &["fismat-funcoes"],
        ),
        (
            "fismat-mecanica",
            &["FisMat Mecanica", "FisMat Mecânica & Órbitas"],
            &["fismat-mecanica.exe"],
            &["fismat-mecanica"],
        ),
        (
            "fismat-ondas",
            &["FisMat Ondas", "FisMat Ondas & Cordas"],
            &["fismat-ondas.exe"],
            &["fismat-ondas"],
        ),
        (
            "fismat-eletro",
            &["FisMat Eletro", "FisMat Eletromagnetismo"],
            &["fismat-eletro.exe"],
            &["fismat-eletro"],
        ),
        (
            "fismat-hiperespaco",
            &["FisMat Hiperespaco", "FisMat Hiperespaço 4D"],
            &["fismat-hiperespaco.exe"],
            &["fismat-hiperespaco"],
        ),
        (
            "fismat-variedades",
            &["FisMat Variedades", "FisMat Variedades & Topologia"],
            &["fismat-variedades.exe"],
            &["fismat-variedades"],
        ),
        (
            "fismat-fractais",
            &["FisMat Fractais", "FisMat Fractais & Cálculo"],
            &["fismat-fractais.exe"],
            &["fismat-fractais"],
        ),
    ];

    specs
        .iter()
        .map(|(id, folders, exes, bins)| {
            let (installed, exe_path, version) = find_installed_app(folders, exes, bins);
            InstalledAppInfo {
                id: (*id).to_string(),
                installed,
                exe_path,
                version,
            }
        })
        .collect()
}

#[tauri::command]
fn launch_app(exe_path: String) -> Result<(), String> {
    silent_command(&exe_path)
        .spawn()
        .map_err(|e| format!("Falha ao abrir {}: {}", exe_path, e))?;
    Ok(())
}

#[tauri::command]
fn fetch_manifest(url: String) -> Result<String, String> {
    let resp = ureq::get(&url)
        .set("User-Agent", "FisMatVisual-App-Suite/1.0")
        .call()
        .map_err(|e| format!("Erro ao buscar manifesto: {}", e))?;
    resp.into_string()
        .map_err(|e| format!("Erro ao ler manifesto: {}", e))
}

fn resolve_cache_dir(download_dir: Option<String>) -> PathBuf {
    if let Some(d) = download_dir {
        let trimmed = d.trim();
        if !trimmed.is_empty() {
            return PathBuf::from(trimmed);
        }
    }
    std::env::temp_dir().join("fismatvisual-suite-cache")
}

#[tauri::command]
fn get_installer_cache_info(download_dir: Option<String>) -> Result<CacheInfo, String> {
    let dir = resolve_cache_dir(download_dir);
    if !dir.exists() {
        return Ok(CacheInfo {
            cache_dir: dir.to_string_lossy().to_string(),
            file_count: 0,
            total_bytes: 0,
        });
    }
    let mut file_count = 0usize;
    let mut total_bytes = 0u64;
    for entry in fs::read_dir(&dir).map_err(|e| e.to_string())? {
        if let Ok(entry) = entry {
            if let Ok(meta) = entry.metadata() {
                if meta.is_file() {
                    file_count += 1;
                    total_bytes += meta.len();
                }
            }
        }
    }
    Ok(CacheInfo {
        cache_dir: dir.to_string_lossy().to_string(),
        file_count,
        total_bytes,
    })
}

#[tauri::command]
fn clear_installer_cache(download_dir: Option<String>) -> Result<u64, String> {
    let dir = resolve_cache_dir(download_dir);
    if !dir.exists() {
        return Ok(0);
    }
    let mut freed = 0u64;
    for entry in fs::read_dir(&dir).map_err(|e| e.to_string())? {
        if let Ok(entry) = entry {
            let p = entry.path();
            if p.is_file() {
                if let Ok(meta) = entry.metadata() {
                    freed += meta.len();
                }
                let _ = fs::remove_file(p);
            }
        }
    }
    Ok(freed)
}

#[tauri::command]
async fn download_and_run_installer(
    app: AppHandle,
    id: String,
    url: String,
    file_name: String,
    silent: bool,
    self_update: bool,
    download_dir: Option<String>,
) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let dir = resolve_cache_dir(download_dir);
        fs::create_dir_all(&dir).map_err(|e| format!("Falha ao criar pasta de cache: {}", e))?;

        let dest_path = dir.join(&file_name);
        let part_path = dir.join(format!("{}.part", file_name));

        let safe_url = if url.contains("github.com/") {
            url.replace(' ', ".").replace("%20", ".")
        } else {
            url.clone()
        };
        let resp = ureq::get(&safe_url)
            .set("User-Agent", "FisMatVisual-App-Suite/1.0")
            .call()
            .map_err(|e| format!("Falha ao baixar {}: {} ({})", file_name, safe_url, e))?;

        let total = resp
            .header("Content-Length")
            .and_then(|v| v.parse::<u64>().ok())
            .unwrap_or(0);

        let mut reader = resp.into_reader();
        let mut out = File::create(&part_path).map_err(|e| e.to_string())?;
        let mut buf = [0u8; 32768];
        let mut downloaded = 0u64;
        let mut last_emit = 0u64;

        loop {
            let n = reader.read(&mut buf).map_err(|e| e.to_string())?;
            if n == 0 {
                break;
            }
            out.write_all(&buf[..n]).map_err(|e| e.to_string())?;
            downloaded += n as u64;
            if downloaded - last_emit >= 65536 || (total > 0 && downloaded >= total) {
                last_emit = downloaded;
                let _ = app.emit(
                    "download-progress",
                    DownloadProgressPayload {
                        id: id.clone(),
                        downloaded,
                        total,
                    },
                );
            }
        }
        out.flush().map_err(|e| e.to_string())?;
        drop(out);

        if dest_path.exists() {
            let _ = fs::remove_file(&dest_path);
        }
        fs::rename(&part_path, &dest_path).map_err(|e| e.to_string())?;

        #[cfg(target_os = "windows")]
        {
            let lower = file_name.to_lowercase();
            let dest_str = dest_path.to_string_lossy().to_string();
            if lower.ends_with(".msi") {
                let mut args = vec!["/i", &dest_str];
                if silent {
                    args.push("/passive");
                    args.push("/norestart");
                }
                let status = silent_command("msiexec")
                    .args(&args)
                    .status()
                    .map_err(|e| format!("Erro ao executar msiexec: {}", e))?;
                if !status.success() {
                    return Err(format!("Instalador MSI retornou código {:?}", status.code()));
                }
            } else {
                let mut cmd = silent_command(&dest_str);
                if silent {
                    cmd.arg("/S");
                }
                let status = cmd
                    .status()
                    .map_err(|e| format!("Erro ao executar instalador: {}", e))?;
                if !status.success() {
                    return Err(format!("Instalador retornou código {:?}", status.code()));
                }
            }
        }

        #[cfg(target_os = "linux")]
        {
            let _ = silent;
            let lower = file_name.to_lowercase();
            let dest_str = dest_path.to_string_lossy().to_string();
            if lower.ends_with(".deb") {
                let status = Command::new("pkexec")
                    .args(["dpkg", "-i", &dest_str])
                    .status()
                    .map_err(|e| format!("Erro ao executar dpkg: {}", e))?;
                if !status.success() {
                    return Err("Instalação .deb cancelada ou falhou.".to_string());
                }
            } else if lower.ends_with(".appimage") {
                use std::os::unix::fs::PermissionsExt;
                let home = std::env::var("HOME").unwrap_or_default();
                let bin_dir = PathBuf::from(home).join(".local").join("bin");
                fs::create_dir_all(&bin_dir).map_err(|e| e.to_string())?;
                let target = bin_dir.join(&file_name);
                fs::copy(&dest_path, &target).map_err(|e| e.to_string())?;
                fs::set_permissions(&target, fs::Permissions::from_mode(0o755))
                    .map_err(|e| e.to_string())?;
            }
        }

        if self_update {
            app.exit(0);
        }

        Ok(format!("{} instalado/atualizado com sucesso.", file_name))
    })
    .await
    .map_err(|e| e.to_string())?
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_shell::init())
        .invoke_handler(tauri::generate_handler![
            check_installed_apps,
            launch_app,
            fetch_manifest,
            get_installer_cache_info,
            clear_installer_cache,
            download_and_run_installer
        ])
        .run(tauri::generate_context!())
        .expect("Erro ao iniciar FisMat Visual App Suite");
}
