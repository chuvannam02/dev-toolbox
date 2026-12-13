use crate::state::AppState;

use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use tauri::State;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveCompareInput {
    pub name: String,

    pub original_name: String,
    pub original_content: String,

    pub modified_name: String,
    pub modified_content: String,

    pub language: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CompareHistory {
    pub id: i64,

    pub name: String,

    pub original_name: String,
    pub original_content: String,

    pub modified_name: String,
    pub modified_content: String,

    pub language: String,

    pub created_at: String,
}

#[tauri::command]
pub fn save_compare_history(
    state: State<AppState>,
    input: SaveCompareInput,
) -> Result<i64, String> {
    let db = state
        .db
        .lock()
        .map_err(|_| "Không thể truy cập database")?;

    insert_history(&db, input)
}

#[tauri::command]
pub fn search_compare_history(
    state: State<AppState>,
    query: String,
) -> Result<Vec<CompareHistory>, String> {
    let db = state
        .db
        .lock()
        .map_err(|_| "Không thể truy cập database")?;

    find_history(&db, &query)
}

#[tauri::command]
pub fn delete_compare_history(
    state: State<AppState>,
    id: i64,
) -> Result<(), String> {
    let db = state
        .db
        .lock()
        .map_err(|_| "Không thể truy cập database")?;

    remove_history(&db, id)
}

fn insert_history(db: &Connection, input: SaveCompareInput) -> Result<i64, String> {
    db.execute(
        r#"
        INSERT INTO compare_history (
            name,
            original_name,
            original_content,
            modified_name,
            modified_content,
            language
        )
        VALUES (?1, ?2, ?3, ?4, ?5, ?6)
        "#,
        rusqlite::params![
            input.name,
            input.original_name,
            input.original_content,
            input.modified_name,
            input.modified_content,
            input.language,
        ],
    )
    .map_err(|e| e.to_string())?;

    Ok(db.last_insert_rowid())
}

fn find_history(db: &Connection, query: &str) -> Result<Vec<CompareHistory>, String> {
    let search = format!(
        "%{}%",
        query.trim()
    );

    let mut statement = db
        .prepare(
            r#"
            SELECT
                id,
                name,
                original_name,
                original_content,
                modified_name,
                modified_content,
                language,
                created_at
            FROM compare_history
            WHERE
                ?1 = '%%'
                OR name LIKE ?1
                OR original_name LIKE ?1
                OR modified_name LIKE ?1
            ORDER BY created_at DESC
            LIMIT 100
            "#,
        )
        .map_err(|e| e.to_string())?;

    let rows = statement
        .query_map(
            [search],
            |row| {
                Ok(CompareHistory {
                    id: row.get(0)?,

                    name: row.get(1)?,

                    original_name: row.get(2)?,
                    original_content: row.get(3)?,

                    modified_name: row.get(4)?,
                    modified_content: row.get(5)?,

                    language: row.get(6)?,

                    created_at: row.get(7)?,
                })
            },
        )
        .map_err(|e| e.to_string())?;

    let mut result = Vec::new();

    for row in rows {
        result.push(
            row.map_err(|e| e.to_string())?
        );
    }

    Ok(result)
}

fn remove_history(db: &Connection, id: i64) -> Result<(), String> {
    db.execute("DELETE FROM compare_history WHERE id = ?1", [id])
        .map_err(|e| e.to_string())?;

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::state::init_db;

    fn fresh_db() -> Connection {
        init_db(":memory:".into()).unwrap()
    }

    fn input(original: &str, modified: &str) -> SaveCompareInput {
        SaveCompareInput {
            name: format!("{original} ↔ {modified}"),
            original_name: original.into(),
            original_content: "cũ".into(),
            modified_name: modified.into(),
            modified_content: "mới".into(),
            language: "json".into(),
        }
    }

    #[test]
    fn saves_and_searches_on_a_fresh_database() {
        let db = fresh_db();
        let id = insert_history(&db, input("a.json", "b.json")).unwrap();
        insert_history(&db, input("x.sql", "y.sql")).unwrap();

        assert_eq!(find_history(&db, "").unwrap().len(), 2);

        let found = find_history(&db, "a.json").unwrap();
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].id, id);
        assert_eq!(found[0].original_content, "cũ");
        assert_eq!(found[0].modified_content, "mới");
        assert!(!found[0].created_at.is_empty());
    }

    #[test]
    fn deletes_only_the_selected_entry() {
        let db = fresh_db();
        let removed = insert_history(&db, input("a", "b")).unwrap();
        let kept = insert_history(&db, input("c", "d")).unwrap();

        remove_history(&db, removed).unwrap();

        let ids: Vec<i64> = find_history(&db, "").unwrap().iter().map(|h| h.id).collect();
        assert_eq!(ids, vec![kept]);
    }

    #[test]
    fn reopening_the_database_keeps_history() {
        let path = std::env::temp_dir().join(format!("dev-toolbox-{}.db", uuid::Uuid::new_v4()));
        let db = init_db(path.clone()).unwrap();
        insert_history(&db, input("a", "b")).unwrap();
        drop(db);

        let db = init_db(path.clone()).unwrap();
        let count = find_history(&db, "").unwrap().len();
        drop(db);
        std::fs::remove_file(path).unwrap();

        assert_eq!(count, 1);
    }
}
