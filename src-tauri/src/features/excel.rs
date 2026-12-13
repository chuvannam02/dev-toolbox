use rust_xlsxwriter::Workbook;
use serde_json::Value;

#[tauri::command]
pub fn csv_to_excel(csv_text: String) -> Result<String, String> {
    let mut rdr = csv::ReaderBuilder::new().from_reader(csv_text.as_bytes());
    let mut workbook = rust_xlsxwriter::Workbook::new();
    let worksheet = workbook.add_worksheet();

    // Đọc và ghi Headers (Dòng 0)
    let headers = rdr.headers().map_err(|e| e.to_string())?.clone();
    for (col, header) in headers.iter().enumerate() {
        worksheet
            .write_string(0, col as u16, header)
            .map_err(|e| e.to_string())?;
    }

    // Đọc và ghi Dữ liệu (Từ dòng 1)
    for (row, result) in rdr.records().enumerate() {
        let record = result.map_err(|e| e.to_string())?;
        for (col, field) in record.iter().enumerate() {
            worksheet
                .write_string((row + 1) as u32, col as u16, field)
                .map_err(|e| e.to_string())?;
        }
    }

    // Lưu file
    let desktop_dir = dirs::desktop_dir().unwrap_or_else(|| std::env::temp_dir());
    let file_path = desktop_dir.join(format!(
        "CSV_Export_{}.xlsx",
        chrono::Local::now().format("%Y%m%d_%H%M%S")
    ));

    workbook
        .save(&file_path)
        .map_err(|e| format!("Lỗi lưu file: {}", e))?;
    Ok(file_path.to_string_lossy().to_string())
}

#[tauri::command]
pub fn json_to_excel(json_text: String, array_path: String) -> Result<String, String> {
    // 1. Parse JSON
    let parsed: Value =
        serde_json::from_str(&json_text).map_err(|e| format!("JSON không hợp lệ: {}", e))?;

    // 2. Duyệt qua các node dựa trên array_path (vd: "data.items")
    let mut current_node = &parsed;
    if !array_path.trim().is_empty() {
        for key in array_path.split('.') {
            current_node = current_node
                .get(key)
                .ok_or_else(|| format!("Không tìm thấy trường '{}' trong JSON", key))?;
        }
    }

    // 3. Ép kiểu về Array
    let arr = current_node.as_array().ok_or_else(|| {
        "Dữ liệu tại path được chỉ định không phải là một mảng (Array) []".to_string()
    })?;

    if arr.is_empty() {
        return Err("Mảng JSON trống, không có dữ liệu để xuất".to_string());
    }

    // 4. Lấy danh sách Headers động (Quét tất cả các key xuất hiện trong các object)
    let mut headers: Vec<String> = Vec::new();
    for item in arr {
        if let Some(obj) = item.as_object() {
            for key in obj.keys() {
                if !headers.contains(key) {
                    headers.push(key.clone());
                }
            }
        }
    }

    // 5. Tạo file Excel
    let mut workbook = Workbook::new();
    let worksheet = workbook.add_worksheet();

    // Ghi Headers (Dòng 0)
    for (col, header) in headers.iter().enumerate() {
        worksheet
            .write_string(0, col as u16, header)
            .map_err(|e| e.to_string())?;
    }

    // Ghi Dữ liệu (Từ dòng 1)
    for (row, item) in arr.iter().enumerate() {
        if let Some(obj) = item.as_object() {
            for (col, header) in headers.iter().enumerate() {
                if let Some(val) = obj.get(header) {
                    // Xử lý loại dữ liệu
                    let val_str = match val {
                        Value::String(s) => s.clone(),
                        Value::Null => "".to_string(),
                        Value::Object(_) | Value::Array(_) => {
                            serde_json::to_string(val).unwrap_or_default()
                        }
                        other => other.to_string(),
                    };
                    worksheet
                        .write_string((row + 1) as u32, col as u16, &val_str)
                        .map_err(|e| e.to_string())?;
                }
            }
        }
    }

    // 6. Lưu ra Desktop của người dùng
    let desktop_dir = dirs::desktop_dir().unwrap_or_else(|| std::env::temp_dir());
    let file_path = desktop_dir.join(format!(
        "Export_{}.xlsx",
        chrono::Local::now().format("%Y%m%d_%H%M%S")
    ));

    workbook
        .save(&file_path)
        .map_err(|e| format!("Lỗi lưu file: {}", e))?;

    Ok(file_path.to_string_lossy().to_string())
}
