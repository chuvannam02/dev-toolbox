use keyring::{Entry, Error as KeyringError};
use reqwest::Client;
use serde::Serialize;
use std::collections::HashMap;
use std::time::Duration;
use tauri::{AppHandle, Emitter};
use tokio::time::sleep;

const SECRET_SERVICE: &str = "dev-toolbox-jenkins";
const TOKEN_ENTRY: &str = "api-token";

fn entry(name: &str) -> Result<Entry, String> {
    Entry::new(SECRET_SERVICE, name).map_err(|e| e.to_string())
}

fn read_token(entry: &Entry) -> Result<Option<String>, String> {
    match entry.get_password() {
        Ok(token) => Ok(Some(token)),
        Err(KeyringError::NoEntry) => Ok(None),
        Err(error) => Err(format!("Không đọc được Jenkins token từ keyring: {error}")),
    }
}

fn store_token(entry: &Entry, token: &str) -> Result<(), String> {
    let token = token.trim();
    if token.is_empty() {
        return Err("Jenkins token không được để trống.".into());
    }
    entry
        .set_password(token)
        .map_err(|error| format!("Không lưu được Jenkins token vào keyring: {error}"))
}

fn remove_token(entry: &Entry) -> Result<(), String> {
    match entry.delete_credential() {
        Ok(()) | Err(KeyringError::NoEntry) => Ok(()),
        Err(error) => Err(format!("Không xóa được Jenkins token khỏi keyring: {error}")),
    }
}

/// Chỉ cho UI biết đã có token hay chưa, không trả token về.
#[tauri::command]
pub fn has_jenkins_token() -> Result<bool, String> {
    Ok(read_token(&entry(TOKEN_ENTRY)?)?.is_some())
}

#[tauri::command]
pub fn save_jenkins_token(token: String) -> Result<(), String> {
    store_token(&entry(TOKEN_ENTRY)?, &token)
}

#[tauri::command]
pub fn delete_jenkins_token() -> Result<(), String> {
    remove_token(&entry(TOKEN_ENTRY)?)
}

#[tauri::command]
pub async fn trigger_jenkins_job(
    app: AppHandle,
    url: String,
    user: String,
    job_name: String,
    params: HashMap<String, String>,
) -> Result<(), String> {
    let token = read_token(&entry(TOKEN_ENTRY)?)?
        .ok_or("❌ Chưa có Jenkins API token. Hãy nhập token trước khi chạy.")?;
    let client = Client::new();

    // 1. Xác định URL trigger (Có Parameter hoặc không)
    let trigger_url = if params.is_empty() {
        format!("{}/job/{}/build", url.trim_end_matches('/'), job_name)
    } else {
        format!(
            "{}/job/{}/buildWithParameters",
            url.trim_end_matches('/'),
            job_name
        )
    };

    // 2. Gửi Request bằng API Token
    let res = client
        .post(&trigger_url)
        .basic_auth(&user, Some(&token))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !res.status().is_success() {
        return Err(format!(
            "❌ Lỗi Trigger (HTTP {}): Kiểm tra lại Token hoặc Tên Job.",
            res.status()
        ));
    }

    let _ = app.emit(
        "jenkins-log",
        format!(
            "[Dev Toolbox] 🚀 Đã gửi lệnh trigger Job: {}. Đang đợi Jenkins xử lý...\n",
            job_name
        ),
    );

    // 3. Khởi tạo Background Task để lấy Log Realtime
    tokio::spawn(async move {
        sleep(Duration::from_secs(4)).await; // Đợi Jenkins bốc Job từ Queue lên Build
        let mut start_byte = 0;

        loop {
            let log_url = format!(
                "{}/job/{}/lastBuild/logText/api/json?start={}",
                url.trim_end_matches('/'),
                job_name,
                start_byte
            );

            if let Ok(response) = client
                .get(&log_url)
                .basic_auth(&user, Some(&token))
                .send()
                .await
            {
                // Jenkins trả về Header 'X-More-Data' nếu Job vẫn đang chạy
                let more_data = response.headers().get("X-More-Data").is_some();
                let new_size = response
                    .headers()
                    .get("X-Text-Size")
                    .and_then(|v| v.to_str().ok())
                    .and_then(|v| v.parse::<usize>().ok())
                    .unwrap_or(start_byte);

                if let Ok(text) = response.text().await {
                    if !text.is_empty() {
                        let _ = app.emit("jenkins-log", text);
                    }
                }

                start_byte = new_size;

                if !more_data {
                    let _ = app.emit("jenkins-log", "\n[Dev Toolbox] ✅ Pipeline hoàn tất.\n");
                    break;
                }
            } else {
                break; // Mất kết nối
            }
            sleep(Duration::from_millis(1500)).await; // Polling mỗi 1.5 giây
        }
    });

    Ok(())
}

// Struct trả kết quả phân tích về cho React
#[derive(Serialize)]
pub struct LogAnalysis {
    pub status: String, // SUCCESS, FAILED, UNKNOWN
    pub error_lines: Vec<String>,
    pub failed_tests: Vec<String>,
    pub suggestion: String,
}

#[tauri::command]
pub fn analyze_build_log(log_text: String) -> LogAnalysis {
    let mut error_lines = Vec::new();
    let mut failed_tests = Vec::new();
    let mut status = "UNKNOWN".to_string();

    let lines: Vec<&str> = log_text.lines().collect();
    let mut capture_test = false;

    for line in lines {
        let lower = line.to_lowercase();

        // 1. Nhận diện trạng thái tổng thể
        if lower.contains("finished: success") {
            status = "SUCCESS".to_string();
        }
        if lower.contains("finished: failure") || lower.contains("build failure") {
            status = "FAILED".to_string();
        }

        // 2. Bắt lỗi Compile, NPM ERR!, hoặc Docker Fatal
        if line.contains("[ERROR]") || lower.contains("npm err!") || lower.contains("fatal:") {
            // Lọc bớt các dòng rác
            if !line.contains("To see the full stack trace") && !line.contains("Re-run Maven using")
            {
                error_lines.push(line.trim().to_string());
            }
        }

        // 3. Bắt lỗi Unit Test (Đặc trị cho Java Maven/Surefire)
        if line.contains("<<< FAILURE!") || line.contains("<<< ERROR!") {
            failed_tests.push(line.trim().to_string());
        }

        // Block bóc tách danh sách Test Fail
        if line.contains("Failed tests:") {
            capture_test = true;
            continue;
        }
        if capture_test {
            if line.trim().is_empty() || line.contains("Tests run:") || line.contains("[INFO]") {
                capture_test = false;
            } else {
                failed_tests.push(line.trim().to_string());
            }
        }
    }

    // 4. Sinh gợi ý tự động (Suggestion)
    let suggestion = if !failed_tests.is_empty() {
        "💡 Phát hiện lỗi Unit Test. Vui lòng kiểm tra lại các test case bị fail.".to_string()
    } else if !error_lines.is_empty() {
        "💡 Có lỗi biên dịch (Compile Error) hoặc cấu hình. Kiểm tra các dòng [ERROR].".to_string()
    } else if status == "SUCCESS" {
        "✅ Mọi thứ hoạt động trơn tru!".to_string()
    } else {
        "⚠️ Không tìm thấy lỗi rõ ràng, nhưng Pipeline có thể đã bị ngắt.".to_string()
    };

    LogAnalysis {
        status,
        error_lines: error_lines.into_iter().take(15).collect(), // Lấy tối đa 15 lỗi đầu tiên để UI không bị ngợp
        failed_tests,
        suggestion,
    }
}

// Dùng kho thông tin đăng nhập thật của Windows, với tên riêng cho mỗi lần chạy.
#[cfg(all(test, target_os = "windows"))]
mod tests {
    use super::*;

    #[test]
    fn token_round_trip_in_keyring() {
        let entry = entry(&format!("test-{}", uuid::Uuid::new_v4())).unwrap();
        assert_eq!(read_token(&entry).unwrap(), None);

        store_token(&entry, " abc123\n").unwrap();
        let saved = read_token(&entry);
        remove_token(&entry).unwrap();

        assert_eq!(saved.unwrap().as_deref(), Some("abc123"));
        assert_eq!(read_token(&entry).unwrap(), None);
        remove_token(&entry).unwrap();
    }

    #[test]
    fn rejects_an_empty_token() {
        let entry = entry("test-empty").unwrap();
        assert!(store_token(&entry, "  ").is_err());
    }
}
