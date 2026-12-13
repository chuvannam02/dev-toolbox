use crate::state::AppState;
use serde::{Deserialize, Serialize};
use std::process::Command;

#[derive(Serialize, Deserialize, Clone)]
pub struct AppItem {
    pub id: Option<i32>,
    pub name: String,
    pub path: String,
    pub icon: String, // Dùng Emoji cho nhanh, vd: 🚀, 📁, 🦊
}

#[tauri::command]
pub fn get_launcher_apps(state: tauri::State<AppState>) -> Result<Vec<AppItem>, String> {
    let conn = state.db.lock().unwrap();
    let mut stmt = conn
        .prepare("SELECT id, name, path, icon FROM launcher_apps")
        .unwrap();
    let iter = stmt
        .query_map([], |row| {
            Ok(AppItem {
                id: Some(row.get(0)?),
                name: row.get(1)?,
                path: row.get(2)?,
                icon: row.get(3)?,
            })
        })
        .unwrap();
    Ok(iter.filter_map(|i| i.ok()).collect())
}

#[tauri::command]
pub fn add_launcher_app(state: tauri::State<AppState>, item: AppItem) -> Result<(), String> {
    let conn = state.db.lock().unwrap();
    conn.execute(
        "INSERT INTO launcher_apps (name, path, icon) VALUES (?1, ?2, ?3)",
        rusqlite::params![item.name, item.path, item.icon],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn launch_items(paths: Vec<String>) -> Result<(), String> {
    for path in paths {
        // Lệnh 'start' của Windows tự động mở file/folder/ứng dụng bằng chương trình mặc định
        Command::new("cmd")
            .args(["/C", "start", "", &path])
            .spawn()
            .map_err(|e| format!("Lỗi khi mở {}: {}", path, e))?;
    }
    Ok(())
}
