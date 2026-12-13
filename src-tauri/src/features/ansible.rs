use std::process::Command;

#[tauri::command]
pub fn execute_ansible(command: String) -> Result<String, String> {
    // Trên Windows, dev thường chạy Ansible qua WSL (Windows Subsystem for Linux)
    // Nếu bạn cài Ansible trực tiếp trên Windows (Python), bạn có thể bỏ "wsl" đi.
    let output = Command::new("wsl")
        .arg("-e")
        .arg("bash")
        .arg("-c")
        .arg(&command)
        .output()
        .map_err(|e| e.to_string())?;

    let stdout = String::from_utf8_lossy(&output.stdout).to_string();
    let stderr = String::from_utf8_lossy(&output.stderr).to_string();

    if output.status.success() {
        Ok(stdout) // Trả về Log thành công
    } else {
        Err(format!("LỖI THỰC THI:\n{}\n{}", stderr, stdout)) // Trả về Log lỗi
    }
}
