use crate::seed::create_seed_data;
use chrono::Utc;
use serde_json::Value;
use std::fs;
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

pub fn resolve_data_file(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("无法获取应用数据目录: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| format!("无法创建数据目录: {e}"))?;
    Ok(dir.join("dailyhub.json"))
}

pub fn read_data(app: &AppHandle) -> Result<Value, String> {
    let path = resolve_data_file(app)?;
    if !path.exists() {
        let seed = create_seed_data();
        write_raw(&path, &seed)?;
        return Ok(seed);
    }
    let content = fs::read_to_string(&path).map_err(|e| format!("读取本地数据失败: {e}"))?;
    serde_json::from_str(&content).map_err(|e| format!("解析本地数据失败: {e}"))
}

pub fn write_data(app: &AppHandle, mut data: Value) -> Result<Value, String> {
    let path = resolve_data_file(app)?;
    if let Some(obj) = data.as_object_mut() {
        let meta = obj
            .entry("meta")
            .or_insert_with(|| serde_json::json!({}));
        if let Some(meta_obj) = meta.as_object_mut() {
            meta_obj.insert("schemaVersion".into(), Value::String("0.0.3".into()));
            meta_obj.insert("updatedAt".into(), Value::String(Utc::now().to_rfc3339()));
        }
    }
    write_raw(&path, &data)?;
    Ok(data)
}

pub fn reset_data(app: &AppHandle) -> Result<Value, String> {
    let path = resolve_data_file(app)?;
    let seed = create_seed_data();
    write_raw(&path, &seed)?;
    Ok(seed)
}

fn write_raw(path: &PathBuf, data: &Value) -> Result<(), String> {
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|e| format!("创建目录失败: {e}"))?;
    }
    let tmp = path.with_extension("json.tmp");
    let serialized =
        serde_json::to_string_pretty(data).map_err(|e| format!("序列化数据失败: {e}"))?;
    fs::write(&tmp, serialized).map_err(|e| format!("写入临时文件失败: {e}"))?;
    fs::rename(&tmp, path).map_err(|e| format!("保存数据文件失败: {e}"))?;
    Ok(())
}
