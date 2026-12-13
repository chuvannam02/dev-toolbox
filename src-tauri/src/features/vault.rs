use crate::state::AppState;
use keyring::{Entry, Error as KeyringError};
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use tauri::State;

/// Thông tin không bí mật, lưu trong SQLite. Mật khẩu chỉ nằm trong keyring.
#[derive(Debug, PartialEq, Serialize, Deserialize)]
pub struct Credential {
    pub id: i32,
    pub name: String,
    pub username: String,
}

#[tauri::command]
pub fn save_credential(
    state: State<AppState>,
    name: String,
    username: String,
    password: String,
) -> Result<(), String> {
    let conn = state.db.lock().map_err(|_| "Không thể truy cập Vault")?;
    create(&conn, &name, &username, &password)
}

#[tauri::command]
pub fn get_credentials(state: State<AppState>) -> Result<Vec<Credential>, String> {
    let conn = state.db.lock().map_err(|_| "Không thể truy cập Vault")?;
    list(&conn)
}

/// Trả mật khẩu về UI. Chỉ gọi khi người dùng bấm xem hoặc copy.
#[tauri::command]
pub fn get_credential_password(state: State<AppState>, id: i32) -> Result<String, String> {
    let conn = state.db.lock().map_err(|_| "Không thể truy cập Vault")?;
    let credential = find(&conn, id)?;
    read_password(&credential.name, &credential.username)
}

/// `password` là None thì giữ nguyên mật khẩu cũ.
#[tauri::command]
pub fn update_credential(
    state: State<AppState>,
    id: i32,
    name: String,
    username: String,
    password: Option<String>,
) -> Result<(), String> {
    let conn = state.db.lock().map_err(|_| "Không thể truy cập Vault")?;
    update(&conn, id, &name, &username, password.as_deref())
}

#[tauri::command]
pub fn delete_credential(state: State<AppState>, id: i32) -> Result<(), String> {
    let conn = state.db.lock().map_err(|_| "Không thể truy cập Vault")?;
    remove(&conn, id)
}

fn entry(name: &str, username: &str) -> Result<Entry, String> {
    Entry::new(&format!("dev-toolbox-{name}"), username).map_err(|e| e.to_string())
}

fn read_password(name: &str, username: &str) -> Result<String, String> {
    match entry(name, username)?.get_password() {
        Ok(password) => Ok(password),
        Err(KeyringError::NoEntry) => {
            Err("Không tìm thấy mật khẩu trong keyring. Hãy bấm Sửa để nhập lại.".into())
        }
        Err(error) => Err(format!("Không đọc được mật khẩu: {error}")),
    }
}

fn write_password(name: &str, username: &str, password: &str) -> Result<(), String> {
    entry(name, username)?
        .set_password(password)
        .map_err(|error| format!("Không lưu được mật khẩu vào keyring: {error}"))
}

fn delete_password(name: &str, username: &str) -> Result<(), String> {
    let entry = entry(name, username)?;
    // Mỗi lần gọi chỉ xóa một bản, nên lặp đến khi hết các bản khác hoa thường.
    loop {
        match entry.delete_credential() {
            Ok(()) => continue,
            Err(KeyringError::NoEntry) => return Ok(()),
            Err(error) => return Err(format!("Không xóa được mật khẩu khỏi keyring: {error}")),
        }
    }
}

/// Keyring tìm mật khẩu theo tên + tài khoản, nên hai mục trùng nhau dùng chung một
/// mật khẩu. Windows lưu riêng "prod" và "Prod" nhưng khi đọc và xóa lại coi là một,
/// vì vậy ở đây so sánh không phân biệt hoa thường.
fn shared_with_other(
    conn: &Connection,
    name: &str,
    username: &str,
    except_id: Option<i32>,
) -> Result<bool, String> {
    conn.query_row(
        "SELECT EXISTS(SELECT 1 FROM credentials
         WHERE name = ?1 COLLATE NOCASE AND username = ?2 COLLATE NOCASE AND id IS NOT ?3)",
        params![name, username, except_id],
        |row| row.get(0),
    )
    .map_err(|e| e.to_string())
}

fn validate<'a>(
    conn: &Connection,
    name: &'a str,
    username: &'a str,
    except_id: Option<i32>,
) -> Result<(&'a str, &'a str), String> {
    let (name, username) = (name.trim(), username.trim());
    if name.is_empty() || username.is_empty() {
        return Err("Tên server và tài khoản không được để trống.".into());
    }
    if shared_with_other(conn, name, username, except_id)? {
        return Err(format!(
            "Đã có tài khoản \"{username}\" của \"{name}\". Hãy sửa mục đó."
        ));
    }
    Ok((name, username))
}

fn create(conn: &Connection, name: &str, username: &str, password: &str) -> Result<(), String> {
    let (name, username) = validate(conn, name, username, None)?;
    if password.is_empty() {
        return Err("Mật khẩu không được để trống.".into());
    }

    // Lưu keyring trước, để không có mục nào hiện ra mà thiếu mật khẩu.
    write_password(name, username, password)?;
    conn.execute(
        "INSERT INTO credentials (name, username) VALUES (?1, ?2)",
        params![name, username],
    )
    .map_err(|e| {
        let _ = delete_password(name, username);
        e.to_string()
    })?;
    Ok(())
}

fn list(conn: &Connection) -> Result<Vec<Credential>, String> {
    let mut stmt = conn
        .prepare("SELECT id, name, username FROM credentials")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], to_credential)
        .map_err(|e| e.to_string())?;
    rows.collect::<Result<_, _>>().map_err(|e| e.to_string())
}

fn find(conn: &Connection, id: i32) -> Result<Credential, String> {
    conn.query_row(
        "SELECT id, name, username FROM credentials WHERE id = ?1",
        [id],
        to_credential,
    )
    .optional()
    .map_err(|e| e.to_string())?
    .ok_or_else(|| "Mục này không còn trong Vault.".into())
}

fn to_credential(row: &rusqlite::Row) -> rusqlite::Result<Credential> {
    Ok(Credential {
        id: row.get(0)?,
        name: row.get(1)?,
        username: row.get(2)?,
    })
}

fn update(
    conn: &Connection,
    id: i32,
    name: &str,
    username: &str,
    password: Option<&str>,
) -> Result<(), String> {
    let old = find(conn, id)?;
    let same_key = old.name.eq_ignore_ascii_case(name.trim())
        && old.username.eq_ignore_ascii_case(username.trim());
    // Dữ liệu cũ có thể đã có mục trùng. Vẫn cho đổi mật khẩu của các mục đó.
    let (name, username) = if same_key {
        (name.trim(), username.trim())
    } else {
        validate(conn, name, username, Some(id))?
    };

    match password.filter(|value| !value.is_empty()) {
        Some(password) => write_password(name, username, password)?,
        None if (name, username) != (old.name.as_str(), old.username.as_str()) => {
            write_password(name, username, &read_password(&old.name, &old.username)?)?
        }
        None => {}
    }

    conn.execute(
        "UPDATE credentials SET name = ?1, username = ?2 WHERE id = ?3",
        params![name, username, id],
    )
    .map_err(|e| {
        if !same_key {
            let _ = delete_password(name, username);
        }
        e.to_string()
    })?;

    // Nếu chỉ đổi hoa thường thì vẫn là mật khẩu vừa lưu, không được xóa. Bản viết
    // kiểu cũ còn lại được dọn khi xóa mục này.
    if !same_key && !shared_with_other(conn, &old.name, &old.username, Some(id))? {
        delete_password(&old.name, &old.username)?;
    }
    Ok(())
}

fn remove(conn: &Connection, id: i32) -> Result<(), String> {
    let credential = find(conn, id)?;
    if !shared_with_other(conn, &credential.name, &credential.username, Some(id))? {
        delete_password(&credential.name, &credential.username)?;
    }
    conn.execute("DELETE FROM credentials WHERE id = ?1", [id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

// Dùng kho thông tin đăng nhập thật của Windows, với tên riêng cho mỗi test.
#[cfg(all(test, target_os = "windows"))]
mod tests {
    use super::*;
    use crate::state::init_db;

    /// Xóa mọi mật khẩu test khỏi keyring, kể cả khi test fail.
    struct Vault {
        conn: Connection,
        prefix: String,
    }

    impl Vault {
        fn new() -> Self {
            Self {
                conn: init_db(":memory:".into()).unwrap(),
                prefix: format!("test-{}-", uuid::Uuid::new_v4()),
            }
        }

        fn name(&self, name: &str) -> String {
            format!("{}{name}", self.prefix)
        }

        fn add(&self, name: &str, password: &str) -> i32 {
            create(&self.conn, &self.name(name), "root", password).unwrap();
            self.conn.last_insert_rowid() as i32
        }

        fn password(&self, name: &str) -> Option<String> {
            read_password(&self.name(name), "root").ok()
        }
    }

    impl Drop for Vault {
        fn drop(&mut self) {
            for name in ["a", "b"] {
                for username in ["root", "admin"] {
                    let _ = delete_password(&self.name(name), username);
                }
            }
        }
    }

    #[test]
    fn saves_and_reads_back_a_password() {
        let vault = Vault::new();
        vault.add("a", "p@ss ");

        assert_eq!(vault.password("a").as_deref(), Some("p@ss "));
        assert_eq!(list(&vault.conn).unwrap()[0].name, vault.name("a"));
    }

    #[test]
    fn rejects_duplicates_and_empty_values() {
        let vault = Vault::new();
        vault.add("a", "first");

        let upper = vault.name("a").to_uppercase();
        assert!(create(&vault.conn, &upper, "ROOT", "second").is_err());
        assert!(create(&vault.conn, "  ", "root", "x").is_err());
        assert!(create(&vault.conn, &vault.name("b"), "root", "").is_err());
        assert_eq!(list(&vault.conn).unwrap().len(), 1);
        assert_eq!(vault.password("a").as_deref(), Some("first"));
    }

    #[test]
    fn renaming_moves_the_password() {
        let vault = Vault::new();
        let id = vault.add("a", "secret");

        update(&vault.conn, id, &vault.name("b"), "root", None).unwrap();

        assert_eq!(vault.password("a"), None);
        assert_eq!(vault.password("b").as_deref(), Some("secret"));
        assert_eq!(find(&vault.conn, id).unwrap().name, vault.name("b"));
    }

    #[test]
    fn changing_only_the_case_keeps_the_password() {
        let vault = Vault::new();
        let id = vault.add("a", "secret");

        update(&vault.conn, id, &vault.name("A"), "Root", None).unwrap();

        assert_eq!(vault.password("a").as_deref(), Some("secret"));
        assert_eq!(find(&vault.conn, id).unwrap().username, "Root");

        remove(&vault.conn, id).unwrap();
        assert_eq!(vault.password("a"), None);
    }

    #[test]
    fn updates_only_the_password() {
        let vault = Vault::new();
        let id = vault.add("a", "old");

        update(&vault.conn, id, &vault.name("a"), "root", Some("new")).unwrap();

        assert_eq!(vault.password("a").as_deref(), Some("new"));
    }

    #[test]
    fn renaming_onto_another_entry_changes_nothing() {
        let vault = Vault::new();
        vault.add("a", "one");
        let id = vault.add("b", "two");

        assert!(update(&vault.conn, id, &vault.name("a"), "root", Some("x")).is_err());

        assert_eq!(vault.password("a").as_deref(), Some("one"));
        assert_eq!(vault.password("b").as_deref(), Some("two"));
    }

    #[test]
    fn deleting_removes_the_password() {
        let vault = Vault::new();
        let id = vault.add("a", "secret");

        remove(&vault.conn, id).unwrap();

        assert_eq!(vault.password("a"), None);
        assert!(list(&vault.conn).unwrap().is_empty());
        assert!(remove(&vault.conn, id).is_err());
    }

    #[test]
    fn deleting_an_old_duplicate_keeps_the_shared_password() {
        let vault = Vault::new();
        let first = vault.add("a", "secret");
        // Bản cũ cho phép lưu trùng.
        vault
            .conn
            .execute(
                "INSERT INTO credentials (name, username) VALUES (?1, 'root')",
                [vault.name("a")],
            )
            .unwrap();
        let second = vault.conn.last_insert_rowid() as i32;

        remove(&vault.conn, first).unwrap();
        assert_eq!(vault.password("a").as_deref(), Some("secret"));

        remove(&vault.conn, second).unwrap();
        assert_eq!(vault.password("a"), None);
    }
}
