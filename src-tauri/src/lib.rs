mod seed;
mod storage;
mod sync;

use serde_json::{json, Value};
use std::path::Path;
use tauri::AppHandle;
use tauri_plugin_opener::OpenerExt;

#[tauri::command]
fn app_info(app: AppHandle) -> Result<Value, String> {
    let data_file = storage::resolve_data_file(&app)?;
    Ok(json!({
        "app": "DailyHub",
        "version": "0.0.2",
        "publisher": "Jonathon Lee",
        "runtime": "tauri-2",
        "platform": std::env::consts::OS,
        "dataFile": data_file.to_string_lossy()
    }))
}

#[tauri::command]
fn load_data(app: AppHandle) -> Result<Value, String> {
    storage::read_data(&app)
}

#[tauri::command]
fn save_data(app: AppHandle, data: Value) -> Result<Value, String> {
    let saved = storage::write_data(&app, data)?;
    Ok(json!({ "ok": true, "data": saved }))
}

#[tauri::command]
fn reset_data(app: AppHandle) -> Result<Value, String> {
    let seed = storage::reset_data(&app)?;
    Ok(json!({ "ok": true, "data": seed }))
}

#[tauri::command]
fn open_target(app: AppHandle, target: String, entry_type: Option<String>) -> Result<Value, String> {
    let cleaned = target.trim().to_string();
    if cleaned.is_empty() {
        return Ok(json!({ "ok": false, "message": "入口路径或链接为空。" }));
    }

    let is_web = cleaned.starts_with("http://")
        || cleaned.starts_with("https://")
        || entry_type.as_deref() == Some("url");

    if is_web {
        match app.opener().open_url(&cleaned, None::<&str>) {
            Ok(_) => Ok(json!({ "ok": true, "message": "已在默认浏览器中打开链接。" })),
            Err(e) => Ok(json!({ "ok": false, "message": format!("无法打开网页链接：{e}") })),
        }
    } else {
        if !Path::new(&cleaned).exists() {
            return Ok(json!({
                "ok": false,
                "code": "PATH_NOT_FOUND",
                "message": format!("本地路径不存在：{cleaned}。请点击“选择”按钮或修改为你设备上的实际路径。")
            }));
        }
        match app.opener().open_path(&cleaned, None::<&str>) {
            Ok(_) => Ok(json!({ "ok": true, "message": "已调用系统默认应用打开本地入口。" })),
            Err(e) => Ok(json!({ "ok": false, "message": format!("无法打开本地入口：{e}") })),
        }
    }
}

#[tauri::command]
fn sync_status(app: AppHandle) -> Result<Value, String> {
    sync::get_sync_status(&app)
}

#[tauri::command]
fn sync_config(app: AppHandle, config: Value) -> Result<Value, String> {
    sync::update_sync_config(&app, config)
}

#[tauri::command]
fn sync_push(app: AppHandle) -> Result<Value, String> {
    sync::push_sync(&app)
}

#[tauri::command]
fn sync_pull(app: AppHandle) -> Result<Value, String> {
    sync::pull_sync(&app)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            app_info,
            load_data,
            save_data,
            reset_data,
            open_target,
            sync_status,
            sync_config,
            sync_push,
            sync_pull
        ])
        .run(tauri::generate_context!())
        .expect("error while running DailyHub Tauri application");
}
