use crate::storage::{read_data, write_data};
use chrono::Utc;
use serde_json::{json, Value};
use tauri::AppHandle;

pub fn get_sync_status(app: &AppHandle) -> Result<Value, String> {
    let data = read_data(app)?;
    let cfg = data
        .get("meta")
        .and_then(|m| m.get("syncConfig"))
        .cloned()
        .unwrap_or_else(|| json!({}));

    let enabled = cfg.get("enabled").and_then(Value::as_bool).unwrap_or(false);
    let provider = cfg
        .get("provider")
        .and_then(Value::as_str)
        .unwrap_or("none");
    let endpoint = cfg.get("endpoint").and_then(Value::as_str).unwrap_or("");
    let has_api_key = cfg
        .get("apiKey")
        .and_then(Value::as_str)
        .map(|s| !s.is_empty())
        .unwrap_or(false);
    let auto_sync = cfg
        .get("autoSync")
        .and_then(Value::as_bool)
        .unwrap_or(false);

    Ok(json!({
        "mode": "local-first",
        "enabled": enabled,
        "provider": provider,
        "endpoint": endpoint,
        "hasApiKey": has_api_key,
        "autoSync": auto_sync,
        "localUpdatedAt": data.get("meta").and_then(|m| m.get("updatedAt")).cloned().unwrap_or(Value::Null),
        "lastSyncAt": data.get("meta").and_then(|m| m.get("lastSyncAt")).cloned().unwrap_or(Value::Null),
        "supportedProviders": [
            { "id": "none", "name": "仅本地运行（默认）" },
            { "id": "custom-rest", "name": "自定义 REST 云端接口（预留标准协议）" },
            { "id": "supabase", "name": "Supabase（预留扩展）" },
            { "id": "cloudflare-kv", "name": "Cloudflare Workers（预留扩展）" }
        ]
    }))
}

pub fn update_sync_config(app: &AppHandle, new_cfg: Value) -> Result<Value, String> {
    let mut data = read_data(app)?;
    let prev = data
        .get("meta")
        .and_then(|m| m.get("syncConfig"))
        .cloned()
        .unwrap_or_else(|| json!({}));

    let enabled = new_cfg
        .get("enabled")
        .and_then(Value::as_bool)
        .unwrap_or(false);
    let provider = new_cfg
        .get("provider")
        .and_then(Value::as_str)
        .or_else(|| prev.get("provider").and_then(Value::as_str))
        .unwrap_or("none")
        .to_string();
    let endpoint = new_cfg
        .get("endpoint")
        .and_then(Value::as_str)
        .or_else(|| prev.get("endpoint").and_then(Value::as_str))
        .unwrap_or("")
        .trim()
        .to_string();
    let api_key = match new_cfg.get("apiKey").and_then(Value::as_str) {
        Some(k) if !k.trim().is_empty() => k.trim().to_string(),
        _ => prev
            .get("apiKey")
            .and_then(Value::as_str)
            .unwrap_or("")
            .to_string(),
    };
    let auto_sync = new_cfg
        .get("autoSync")
        .and_then(Value::as_bool)
        .unwrap_or(false);

    if let Some(meta) = data.get_mut("meta").and_then(Value::as_object_mut) {
        meta.insert(
            "syncConfig".into(),
            json!({
                "enabled": enabled,
                "provider": provider,
                "endpoint": endpoint,
                "apiKey": api_key,
                "autoSync": auto_sync
            }),
        );
    }

    write_data(app, data)?;
    Ok(json!({ "ok": true, "status": get_sync_status(app)? }))
}

pub fn push_sync(app: &AppHandle) -> Result<Value, String> {
    let mut data = read_data(app)?;
    let cfg = data
        .get("meta")
        .and_then(|m| m.get("syncConfig"))
        .cloned()
        .unwrap_or_else(|| json!({}));

    let enabled = cfg.get("enabled").and_then(Value::as_bool).unwrap_or(false);
    let provider = cfg.get("provider").and_then(Value::as_str).unwrap_or("none");
    let endpoint = cfg.get("endpoint").and_then(Value::as_str).unwrap_or("");
    let api_key = cfg.get("apiKey").and_then(Value::as_str).unwrap_or("");

    if !enabled || provider == "none" || endpoint.is_empty() {
        return Ok(json!({
            "ok": false,
            "code": "SYNC_NOT_CONFIGURED",
            "message": "云端同步尚未启用或未填写 Endpoint。当前数据已安全保存在本地。"
        }));
    }

    let mut req = ureq::put(endpoint).set("Content-Type", "application/json");
    if !api_key.is_empty() {
        req = req.set("Authorization", &format!("Bearer {api_key}"));
    }

    let body = json!({
        "schemaVersion": "0.0.4",
        "pushedAt": Utc::now().to_rfc3339(),
        "payload": data
    });

    match req.send_json(body) {
        Ok(_) => {
            let sync_time = Utc::now().to_rfc3339();
            if let Some(meta) = data.get_mut("meta").and_then(Value::as_object_mut) {
                meta.insert("lastSyncAt".into(), Value::String(sync_time.clone()));
            }
            write_data(app, data)?;
            Ok(json!({
                "ok": true,
                "lastSyncAt": sync_time,
                "message": "已成功推送本地数据快照至云端。"
            }))
        }
        Err(err) => Ok(json!({
            "ok": false,
            "code": "REMOTE_ERROR",
            "message": format!("云端推送失败：{err}")
        })),
    }
}

pub fn pull_sync(app: &AppHandle) -> Result<Value, String> {
    let data = read_data(app)?;
    let cfg = data
        .get("meta")
        .and_then(|m| m.get("syncConfig"))
        .cloned()
        .unwrap_or_else(|| json!({}));

    let enabled = cfg.get("enabled").and_then(Value::as_bool).unwrap_or(false);
    let provider = cfg.get("provider").and_then(Value::as_str).unwrap_or("none");
    let endpoint = cfg.get("endpoint").and_then(Value::as_str).unwrap_or("");
    let api_key = cfg.get("apiKey").and_then(Value::as_str).unwrap_or("");

    if !enabled || provider == "none" || endpoint.is_empty() {
        return Ok(json!({
            "ok": false,
            "code": "SYNC_NOT_CONFIGURED",
            "message": "云端同步尚未启用或未填写 Endpoint。"
        }));
    }

    let mut req = ureq::get(endpoint);
    if !api_key.is_empty() {
        req = req.set("Authorization", &format!("Bearer {api_key}"));
    }

    match req.call() {
        Ok(resp) => {
            let remote: Value = resp
                .into_json()
                .map_err(|e| format!("解析云端返回 JSON 失败: {e}"))?;
            let mut payload = remote.get("payload").cloned().unwrap_or(remote);
            let valid = payload.get("areas").and_then(Value::as_array).is_some()
                && payload.get("tasks").and_then(Value::as_array).is_some();
            if !valid {
                return Ok(json!({
                    "ok": false,
                    "code": "INVALID_REMOTE_PAYLOAD",
                    "message": "云端返回的数据格式不符合 DailyHub 协议。"
                }));
            }
            let sync_time = Utc::now().to_rfc3339();
            if let Some(meta) = payload.get_mut("meta").and_then(Value::as_object_mut) {
                meta.insert("syncConfig".into(), cfg);
                meta.insert("lastSyncAt".into(), Value::String(sync_time.clone()));
            }
            let saved = write_data(app, payload)?;
            Ok(json!({
                "ok": true,
                "data": saved,
                "lastSyncAt": sync_time,
                "message": "已从云端拉取最新数据并更新本地存储。"
            }))
        }
        Err(err) => Ok(json!({
            "ok": false,
            "code": "REMOTE_ERROR",
            "message": format!("云端拉取失败：{err}")
        })),
    }
}
