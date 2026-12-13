#[tauri::command]
pub fn check_grammar(text: String) -> Result<Vec<String>, String> {
    let mut suggestions = Vec::new();
    let text_lower = text.to_lowercase();

    // 1. Kiểm tra dấu câu & khoảng trắng
    if text.contains("  ") {
        suggestions.push("⚠️ Dấu câu: Phát hiện khoảng trắng kép.".into());
    }
    if text.contains(" ,") || text.contains(" .") {
        suggestions
            .push("⚠️ Dấu câu: Không được có khoảng trắng trước dấu phẩy hoặc dấu chấm.".into());
    }

    // 2. Kiểm tra lỗi sai kinh điển của Dev khi viết Email tiếng Anh
    if text_lower.contains("please to inform") {
        suggestions
            .push("💡 Ngữ pháp: Hãy đổi 'please to inform' thành 'pleased to inform'.".into());
    }
    if text_lower.contains("looking forward to hear") {
        suggestions
            .push("💡 Ngữ pháp: Cấu trúc đúng là 'looking forward to hearing' (V-ing).".into());
    }
    if text_lower.contains("i am agree") {
        suggestions.push("💡 Ngữ pháp: Đổi 'I am agree' thành 'I agree'.".into());
    }
    if text_lower.contains("advices") || text_lower.contains("informations") {
        suggestions.push(
            "💡 Từ vựng: 'Advice' và 'Information' là danh từ không đếm được, không có 's'.".into(),
        );
    }

    if suggestions.is_empty() {
        suggestions.push("✅ Tuyệt vời! Không phát hiện lỗi ngữ pháp cơ bản nào.".into());
    }

    Ok(suggestions)
}
