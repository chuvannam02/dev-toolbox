mod features;
mod state;

use features::*;
use state::{init_db, AppState};
use std::sync::Mutex;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(tauri_plugin_opener::init())
        // XỬ LÝ LƯU DATABASE VÀO APPDATA CỦA HỆ ĐIỀU HÀNH
        .setup(|app| {
            let app_data_dir = app
                .path()
                .app_data_dir()
                .expect("Không lấy được thư mục AppData");
            // Tự động tạo thư mục nếu chưa có (vd: C:\Users\Nam\AppData\Roaming\com.dev-toolbox.app\)
            std::fs::create_dir_all(&app_data_dir).expect("Không thể tạo thư mục AppData");

            let db_path = app_data_dir.join("toolbox.db");
            println!("Đang lưu Database tại: {:?}", db_path); // Mở console sẽ thấy đường dẫn này

            let db = init_db(db_path.clone()).expect("Khởi tạo SQLite thất bại!");
            app.manage(AppState { db: Mutex::new(db) });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            ansible::execute_ansible,
            bilingual_writer::check_grammar,
            compare::save_compare_history,
            compare::search_compare_history,
            compare::delete_compare_history,
            cron_builder::preview_cron,
            database::test_database_connection,
            database::list_database_tables,
            database::describe_database_table,
            docker_logs::get_docker_containers,
            docker_logs::get_docker_logs,
            docker_logs::install_ssh_key,
            excel::json_to_excel,
            excel::csv_to_excel,
            fake_data::generate_fake_data,
            fake_data::generate_fake_data_from_schema,
            formatter::detect_and_format,
            jenkins::analyze_build_log,
            jenkins::trigger_jenkins_job,
            jenkins::has_jenkins_token,
            jenkins::save_jenkins_token,
            jenkins::delete_jenkins_token,
            jira::get_jira_settings,
            jira::save_jira_settings,
            jira::test_jira_connection,
            jira::get_jira_issues,
            jira::get_jira_worklogs,
            jira::get_jira_projects,
            jira::get_jira_child_issues,
            jira::get_jira_issue_detail,
            jira::get_jira_assignable_users,
            jira::create_jira_subtask,
            jira::add_jira_worklog,
            jira::check_jira_worklog_today,
            jwt::verify_jwt_hmac,
            launcher::get_launcher_apps,
            launcher::add_launcher_app,
            launcher::launch_items,
            network::network_ping,
            network::network_tcp_check,
            network::network_dns_resolve,
            network::network_nslookup,
            network::network_trace,
            nginx::commands::nginx_parse,
            nginx::commands::nginx_parse_file,
            nginx::commands::nginx_native_test,
            nginx::commands::nginx_native_dump,
            nginx::commands::nginx_bundled_test,
            nginx::commands::nginx_bundled_dump,
            nginx::commands::nginx_ensure_bundled,
            notebook::ensure_kernel_started,
            notebook::execute_cell,
            notebook::restart_kernel,
            port_inspector::inspect_ports,
            port_inspector::inspector_ssh_host,
            port_inspector::inspector_trust_host,
            port_inspector::inspector_generate_key,
            port_inspector::inspector_install_key,
            system_settings::get_launch_at_login,
            system_settings::set_launch_at_login,
            system_settings::clear_app_cache,
            vault::save_credential,
            vault::get_credentials,
            vault::get_credential_password,
            vault::update_credential,
            vault::delete_credential,
        ])
        .run(tauri::generate_context!())
        .expect("Lỗi khi chạy ứng dụng Tauri");
}
