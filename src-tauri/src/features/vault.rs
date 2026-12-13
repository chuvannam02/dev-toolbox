use crate::state::AppState;
use keyring::Entry;
use rusqlite::params;
use serde::{Deserialize, Serialize};

#[derive(Serialize, Deserialize)]
pub struct Credential {
    pub id: i32,
    pub name: String,
    pub username: String,
}

#[tauri::command]
pub fn save_credential(
    state: tauri::State<AppState>,
    name: String,
    username: String,
    password: String,
) -> Result<(), String> {
    let conn = state.db.lock().unwrap();
    conn.execute(
        "INSERT INTO credentials (name, username) VALUES (?1, ?2)",
        params![&name, &username],
    )
    .map_err(|e| e.to_string())?;
    let entry_name = format!("dev-toolbox-{}", name);
    let entry = Entry::new(&entry_name, &username).map_err(|e| e.to_string())?;
    entry.set_password(&password).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn get_credentials(state: tauri::State<AppState>) -> Result<Vec<Credential>, String> {
    let conn = state.db.lock().unwrap();
    let mut stmt = conn
        .prepare("SELECT id, name, username FROM credentials")
        .map_err(|e| e.to_string())?;
    let creds_iter = stmt
        .query_map([], |row| {
            Ok(Credential {
                id: row.get(0)?,
                name: row.get(1)?,
                username: row.get(2)?,
            })
        })
        .map_err(|e| e.to_string())?;

    let mut result = Vec::new();
    for cred in creds_iter {
        if let Ok(c) = cred {
            result.push(c);
        }
    }
    Ok(result)
}
