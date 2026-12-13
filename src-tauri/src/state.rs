use rusqlite::Connection;
use std::path::PathBuf;
use std::sync::Mutex;

pub(crate) struct AppState {
    pub(crate) db: Mutex<Connection>,
}

/// Mở toolbox.db và tạo các bảng còn thiếu. Bảng mới thêm ở đây.
pub(crate) fn init_db(db_path: PathBuf) -> rusqlite::Result<Connection> {
    let conn = Connection::open(db_path)?;
    // Bảng Vault (Cũ)
    conn.execute("CREATE TABLE IF NOT EXISTS credentials (id INTEGER PRIMARY KEY, name TEXT NOT NULL, username TEXT NOT NULL)", [])?;
    // Bảng Launcher (Mới)
    conn.execute("CREATE TABLE IF NOT EXISTS launcher_apps (id INTEGER PRIMARY KEY, name TEXT, path TEXT, icon TEXT)", [])?;
    conn.execute("CREATE TABLE IF NOT EXISTS jira_settings (id INTEGER PRIMARY KEY CHECK (id = 1), config TEXT NOT NULL)", [])?;
    // Lịch sử Compare Files
    conn.execute_batch(
        r#"
        CREATE TABLE IF NOT EXISTS compare_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            original_name TEXT NOT NULL,
            original_content TEXT NOT NULL,
            modified_name TEXT NOT NULL,
            modified_content TEXT NOT NULL,
            language TEXT NOT NULL DEFAULT 'plaintext',
            created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        );
        CREATE INDEX IF NOT EXISTS idx_compare_history_name
            ON compare_history(name);
        CREATE INDEX IF NOT EXISTS idx_compare_history_created_at
            ON compare_history(created_at);
        "#,
    )?;
    Ok(conn)
}
