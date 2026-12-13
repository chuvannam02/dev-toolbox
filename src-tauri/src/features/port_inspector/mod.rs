use base64::{engine::general_purpose::STANDARD, Engine};
use serde::{Deserialize, Serialize};
use ssh2::{ExtendedData, HashType, Session};
use std::{
    collections::{BTreeMap, BTreeSet},
    fs,
    io::{Read, Write},
    net::{TcpStream, ToSocketAddrs},
    path::Path,
    process::Stdio,
    sync::Mutex,
    time::{Duration, Instant},
};
use tauri::{AppHandle, Manager};
use tokio::{process::Command, time::timeout};

const LINUX_SCAN: &str = include_str!("port_inspector_linux.sh");
const MAX_OUTPUT: u64 = 8 * 1024 * 1024;
static TRUST_LOCK: Mutex<()> = Mutex::new(());

#[derive(Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Endpoint {
    host: String,
    port: u16,
}

// Credentials are deliberately not Debug/Serialize and never persisted.
#[derive(Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SshConnection {
    endpoint: Endpoint,
    user: String,
    auth_type: String,
    password: Option<String>,
    key_path: Option<String>,
    passphrase: Option<String>,
    use_sudo: bool,
    sudo_password: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PortProcess {
    protocol: String,
    address: String,
    port: u16,
    state: String,
    pid: Option<u32>,
    process_name: Option<String>,
    executable: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct InspectionReport {
    entries: Vec<PortProcess>,
    duration_ms: u128,
    warnings: Vec<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HostIdentity {
    fingerprint: String,
    trusted: bool,
    changed: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GeneratedKey {
    key_path: String,
    public_key: String,
}

fn endpoint_key(endpoint: &Endpoint) -> Result<String, String> {
    let host = endpoint.host.trim();
    if host.is_empty()
        || host.len() > 253
        || endpoint.port == 0
        || !host
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || ".-_:".contains(c))
        || host.starts_with('-')
    {
        return Err("SSH host hoặc port không hợp lệ. Chỉ nhập hostname/IP, không kèm URL.".into());
    }
    Ok(format!("[{}]:{}", host.to_ascii_lowercase(), endpoint.port))
}

fn handshake(endpoint: &Endpoint) -> Result<(Session, String), String> {
    endpoint_key(endpoint)?;
    let addresses = (endpoint.host.trim(), endpoint.port)
        .to_socket_addrs()
        .map_err(|e| format!("Không phân giải được SSH host: {e}"))?;
    let started = Instant::now();
    let mut connected = None;
    for address in addresses.take(8) {
        let remaining = Duration::from_secs(10).saturating_sub(started.elapsed());
        if remaining.is_zero() {
            break;
        }
        if let Ok(stream) =
            TcpStream::connect_timeout(&address, remaining.min(Duration::from_secs(3)))
        {
            connected = Some(stream);
            break;
        }
    }
    let stream = connected.ok_or("Không kết nối được SSH server trong 10 giây.")?;
    stream
        .set_read_timeout(Some(Duration::from_secs(15)))
        .map_err(|e| e.to_string())?;
    stream
        .set_write_timeout(Some(Duration::from_secs(15)))
        .map_err(|e| e.to_string())?;
    let mut session = Session::new().map_err(|e| e.to_string())?;
    session.set_timeout(15_000);
    session.set_tcp_stream(stream);
    session
        .handshake()
        .map_err(|e| format!("SSH handshake thất bại: {e}"))?;
    let digest = session
        .host_key_hash(HashType::Sha256)
        .ok_or("Server không cung cấp SHA256 fingerprint.")?;
    let fingerprint = format!("SHA256:{}", STANDARD.encode(digest).trim_end_matches('='));
    Ok((session, fingerprint))
}

fn trusted_hosts(base: &Path) -> Result<BTreeMap<String, String>, String> {
    let path = base.join("inspector-known-hosts.json");
    match fs::read_to_string(path) {
        Ok(text) => serde_json::from_str(&text)
            .map_err(|e| format!("Không đọc được danh sách server đã tin cậy: {e}")),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(BTreeMap::new()),
        Err(e) => Err(e.to_string()),
    }
}

fn authenticate(base: &Path, config: &SshConnection) -> Result<Session, String> {
    let (session, fingerprint) = handshake(&config.endpoint)?;
    {
        let _guard = TRUST_LOCK.lock().map_err(|e| e.to_string())?;
        let known = trusted_hosts(base)?;
        if known.get(&endpoint_key(&config.endpoint)?) != Some(&fingerprint) {
            return Err("Fingerprint server chưa được tin cậy hoặc đã thay đổi. Kiểm tra SSH server trước khi đăng nhập.".into());
        }
    }
    if config.user.trim().is_empty() {
        return Err("Thiếu SSH username.".into());
    }
    match config.auth_type.as_str() {
        "password" => session.userauth_password(
            config.user.trim(),
            config
                .password
                .as_deref()
                .filter(|s| !s.is_empty())
                .ok_or("Thiếu SSH password.")?,
        ),
        "key" => session.userauth_pubkey_file(
            config.user.trim(),
            None,
            Path::new(
                config
                    .key_path
                    .as_deref()
                    .filter(|s| !s.trim().is_empty())
                    .ok_or("Thiếu private key path.")?,
            ),
            config.passphrase.as_deref().filter(|s| !s.is_empty()),
        ),
        _ => return Err("Kiểu xác thực SSH không hợp lệ.".into()),
    }
    .map_err(|e| format!("Đăng nhập SSH thất bại: {e}"))?;
    if !session.authenticated() {
        return Err("Server chưa xác thực phiên SSH.".into());
    }
    Ok(session)
}

fn shell_quote(value: &str) -> String {
    format!("'{}'", value.replace('\'', "'\"'\"'"))
}

fn remote_command(
    session: &Session,
    script: &str,
    sudo: bool,
    password: Option<&str>,
) -> Result<String, String> {
    let mut channel = session.channel_session().map_err(|e| e.to_string())?;
    // Merge stderr before reading to avoid an unread stderr buffer blocking stdout.
    channel
        .handle_extended_data(ExtendedData::Merge)
        .map_err(|e| e.to_string())?;
    let prefix = if sudo { "sudo -S -p '' " } else { "" };
    // Sudo lectures and shell login banners must not be parsed as socket data.
    let marker = format!("__DEV_TOOLBOX_{}__", uuid::Uuid::new_v4());
    let script = format!("printf '%s\\n' {};\n{script}", shell_quote(&marker));
    channel
        .exec(&format!("{prefix}sh -c {}", shell_quote(&script)))
        .map_err(|e| format!("Không chạy được lệnh SSH: {e}"))?;
    if sudo {
        let password = password.unwrap_or("");
        if password.contains(['\n', '\r']) {
            return Err("Sudo password không được chứa xuống dòng.".into());
        }
        channel
            .write_all(format!("{password}\n").as_bytes())
            .map_err(|e| e.to_string())?;
    }
    channel.send_eof().map_err(|e| e.to_string())?;
    let mut bytes = Vec::new();
    (&mut channel)
        .take(MAX_OUTPUT + 1)
        .read_to_end(&mut bytes)
        .map_err(|e| format!("Đọc SSH output thất bại hoặc quá thời gian chờ: {e}"))?;
    if bytes.len() as u64 > MAX_OUTPUT {
        return Err("Output server vượt giới hạn 8 MB.".into());
    }
    channel.wait_close().map_err(|e| e.to_string())?;
    let output = String::from_utf8_lossy(&bytes).to_string();
    if channel.exit_status().map_err(|e| e.to_string())? != 0 {
        return Err(format!("Lệnh trên server thất bại: {}", output.trim()));
    }
    output
        .split_once(&format!("{marker}\n"))
        .map(|(_, data)| data.to_string())
        .ok_or_else(|| "SSH server không trả về output hợp lệ.".into())
}

fn parse_ss(output: &str) -> Result<Vec<PortProcess>, String> {
    let mut rows = Vec::new();
    for line in output.lines().filter(|line| !line.trim().is_empty()) {
        let columns: Vec<&str> = line.split_whitespace().collect();
        if columns.len() < 6 || !matches!(columns[0], "tcp" | "udp") {
            return Err(format!(
                "Không đọc được output ss: {}",
                line.chars().take(160).collect::<String>()
            ));
        }
        let (address, port) = columns[4]
            .rsplit_once(':')
            .ok_or("ss trả về địa chỉ không hợp lệ.")?;
        let port = port.parse::<u16>().map_err(|e| e.to_string())?;
        let mut owners = BTreeSet::new();
        for suffix in line.split("pid=").skip(1) {
            let digits: String = suffix.chars().take_while(|c| c.is_ascii_digit()).collect();
            if let Ok(pid) = digits.parse::<u32>() {
                owners.insert(pid);
            }
        }
        let owners: Vec<Option<u32>> = if owners.is_empty() {
            vec![None]
        } else {
            owners.into_iter().map(Some).collect()
        };
        for pid in owners {
            rows.push(PortProcess {
                protocol: columns[0].into(),
                address: address.trim_matches(['[', ']']).into(),
                port,
                state: if columns[0] == "udp" {
                    "BOUND".into()
                } else {
                    columns[1].into()
                },
                pid,
                process_name: None,
                executable: None,
            });
        }
    }
    Ok(rows)
}

fn filter_rows(
    rows: &mut Vec<PortProcess>,
    port: Option<u16>,
    protocol: &str,
) -> Result<(), String> {
    if port == Some(0) || !matches!(protocol, "all" | "tcp" | "udp") {
        return Err("Port hoặc protocol không hợp lệ.".into());
    }
    rows.retain(|row| {
        port.is_none_or(|port| row.port == port) && (protocol == "all" || row.protocol == protocol)
    });
    rows.sort_by(|a, b| {
        (a.port, &a.protocol, &a.address, a.pid).cmp(&(b.port, &b.protocol, &b.address, b.pid))
    });
    rows.dedup_by(|a, b| {
        a.port == b.port && a.protocol == b.protocol && a.address == b.address && a.pid == b.pid
    });
    Ok(())
}

fn process_script(rows: &[PortProcess]) -> String {
    let pids: BTreeSet<u32> = rows.iter().filter_map(|row| row.pid).collect();
    let mut script = String::new();
    // Only parsed numeric PIDs are interpolated; no user input enters the shell.
    for pid in pids {
        script.push_str(&format!("printf 'P\\t{pid}\\t'; (tr '\\t\\r\\n' '   ' < /proc/{pid}/comm) 2>/dev/null || true; printf '\\t'; (readlink /proc/{pid}/exe 2>/dev/null || true) | tr '\\t\\r\\n' '   '; printf '\\n';\n"));
    }
    script
}

fn fill_processes(rows: &mut [PortProcess], output: &str) {
    let info: BTreeMap<u32, (&str, &str)> = output
        .lines()
        .filter_map(|line| {
            let fields: Vec<&str> = line.splitn(4, '\t').collect();
            if fields.len() != 4 || fields[0] != "P" {
                return None;
            }
            Some((
                fields[1].parse().ok()?,
                (fields[2].trim(), fields[3].trim()),
            ))
        })
        .collect();
    for row in rows {
        if let Some((name, path)) = row.pid.and_then(|pid| info.get(&pid)) {
            row.process_name = (!name.is_empty()).then(|| name.to_string());
            row.executable = (!path.is_empty()).then(|| path.to_string());
        }
    }
}

async fn local_command(program: &str, args: &[String]) -> Result<String, String> {
    let mut command = Command::new(program);
    command.args(args).stdin(Stdio::null()).kill_on_drop(true);
    #[cfg(target_os = "windows")]
    command.creation_flags(0x08000000); // CREATE_NO_WINDOW
    let output = timeout(Duration::from_secs(30), command.output())
        .await
        .map_err(|_| format!("{program} vượt quá 30 giây."))?
        .map_err(|e| format!("Không chạy được {program}: {e}"))?;
    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).trim().to_string());
    }
    if output.stdout.len() as u64 > MAX_OUTPUT {
        return Err("Output vượt giới hạn 8 MB.".into());
    }
    Ok(String::from_utf8_lossy(&output.stdout)
        .trim_start_matches('\u{feff}')
        .to_string())
}

async fn local_scan(port: Option<u16>, protocol: &str) -> Result<Vec<PortProcess>, String> {
    #[cfg(target_os = "windows")]
    let mut rows = {
        let script = include_str!("port_inspector_windows.ps1");
        let bytes: Vec<u8> = script.encode_utf16().flat_map(u16::to_le_bytes).collect();
        let output = local_command(
            "powershell.exe",
            &[
                "-NoProfile".into(),
                "-NonInteractive".into(),
                "-OutputFormat".into(),
                "Text".into(),
                "-EncodedCommand".into(),
                STANDARD.encode(bytes),
            ],
        )
        .await?;
        serde_json::from_str::<Vec<PortProcess>>(output.trim())
            .map_err(|e| format!("Không đọc được thông tin cổng Windows: {e}"))?
    };
    #[cfg(target_os = "linux")]
    let mut rows = parse_ss(&local_command("sh", &["-c".into(), LINUX_SCAN.into()]).await?)?;
    #[cfg(not(any(target_os = "windows", target_os = "linux")))]
    let mut rows: Vec<PortProcess> = return Err("Máy cá nhân hiện hỗ trợ Windows và Linux.".into());
    filter_rows(&mut rows, port, protocol)?;
    #[cfg(target_os = "linux")]
    {
        let script = process_script(&rows);
        if !script.is_empty() {
            fill_processes(
                &mut rows,
                &local_command("sh", &["-c".into(), script]).await?,
            );
        }
    }
    Ok(rows)
}

fn remote_scan(
    base: &Path,
    ssh: &SshConnection,
    port: Option<u16>,
    protocol: &str,
) -> Result<Vec<PortProcess>, String> {
    let session = authenticate(base, ssh)?;
    let mut rows = parse_ss(&remote_command(
        &session,
        LINUX_SCAN,
        ssh.use_sudo,
        ssh.sudo_password.as_deref(),
    )?)?;
    filter_rows(&mut rows, port, protocol)?;
    let script = process_script(&rows);
    if !script.is_empty() {
        fill_processes(
            &mut rows,
            &remote_command(
                &session,
                &script,
                ssh.use_sudo,
                ssh.sudo_password.as_deref(),
            )?,
        );
    }
    Ok(rows)
}

#[tauri::command]
pub async fn inspect_ports(
    app: AppHandle,
    ssh: Option<SshConnection>,
    port: Option<u16>,
    protocol: String,
) -> Result<InspectionReport, String> {
    filter_rows(&mut Vec::new(), port, &protocol)?;
    let started = Instant::now();
    let rows = if let Some(ssh) = ssh {
        let base = app.path().app_data_dir().map_err(|e| e.to_string())?;
        tokio::task::spawn_blocking(move || remote_scan(&base, &ssh, port, &protocol))
            .await
            .map_err(|e| e.to_string())??
    } else {
        local_scan(port, &protocol).await?
    };
    let warnings = if rows
        .iter()
        .any(|row| row.pid.is_none() || row.process_name.is_none() || row.executable.is_none())
    {
        vec!["Một số PID/tên/đường dẫn không đọc được do quyền truy cập hoặc tiến trình đã kết thúc. Với Linux có thể dùng tài khoản đủ quyền hoặc tùy chọn sudo; với Windows có thể mở ứng dụng bằng quyền Administrator.".into()]
    } else {
        vec![]
    };
    Ok(InspectionReport {
        entries: rows,
        duration_ms: started.elapsed().as_millis(),
        warnings,
    })
}

#[tauri::command]
pub async fn inspector_ssh_host(
    app: AppHandle,
    endpoint: Endpoint,
) -> Result<HostIdentity, String> {
    let base = app.path().app_data_dir().map_err(|e| e.to_string())?;
    tokio::task::spawn_blocking(move || {
        let (_, fingerprint) = handshake(&endpoint)?;
        let _guard = TRUST_LOCK.lock().map_err(|e| e.to_string())?;
        let known = trusted_hosts(&base)?;
        let saved = known.get(&endpoint_key(&endpoint)?);
        Ok(HostIdentity {
            trusted: saved == Some(&fingerprint),
            changed: saved.is_some_and(|saved| saved != &fingerprint),
            fingerprint,
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn inspector_trust_host(
    app: AppHandle,
    endpoint: Endpoint,
    fingerprint: String,
) -> Result<(), String> {
    let base = app.path().app_data_dir().map_err(|e| e.to_string())?;
    tokio::task::spawn_blocking(move || {
        let (_, actual) = handshake(&endpoint)?;
        if actual != fingerprint {
            return Err("Fingerprint thay đổi trong lúc xác nhận. Hãy kiểm tra lại server.".into());
        }
        let _guard = TRUST_LOCK.lock().map_err(|e| e.to_string())?;
        let mut known = trusted_hosts(&base)?;
        known.insert(endpoint_key(&endpoint)?, fingerprint);
        fs::create_dir_all(&base).map_err(|e| e.to_string())?;
        let path = base.join("inspector-known-hosts.json");
        fs::write(
            &path,
            serde_json::to_vec_pretty(&known).map_err(|e| e.to_string())?,
        )
        .map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn inspector_generate_key(app: AppHandle) -> Result<GeneratedKey, String> {
    let directory = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("inspector-keys");
    generate_key(&directory).await
}

async fn generate_key(directory: &Path) -> Result<GeneratedKey, String> {
    fs::create_dir_all(directory).map_err(|e| e.to_string())?;
    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        fs::set_permissions(directory, fs::Permissions::from_mode(0o700))
            .map_err(|e| e.to_string())?;
    }
    let path = directory.join(format!("inspector_{}", uuid::Uuid::new_v4()));
    // A unique filename prevents replacing an existing private key. RSA PEM also
    // works with the Windows libssh2 backend used by the existing application.
    local_command(
        "ssh-keygen",
        &[
            "-q".into(),
            "-t".into(),
            "rsa".into(),
            "-b".into(),
            "4096".into(),
            "-m".into(),
            "PEM".into(),
            "-N".into(),
            "".into(),
            "-C".into(),
            "dev-toolbox-inspector".into(),
            "-f".into(),
            path.to_string_lossy().into(),
        ],
    )
    .await
    .map_err(|e| format!("Không tạo được SSH key. Cần cài OpenSSH Client (ssh-keygen). {e}"))?;
    let public_key = fs::read_to_string(path.with_extension("pub")).map_err(|e| e.to_string())?;
    Ok(GeneratedKey {
        key_path: path.to_string_lossy().into(),
        public_key: public_key.trim().into(),
    })
}

fn validate_public_key(key: &str) -> Result<&str, String> {
    let key = key.trim();
    let fields: Vec<&str> = key.split_whitespace().collect();
    if key.len() > 16_384
        || key.contains(['\r', '\n'])
        || fields.len() < 2
        || !matches!(
            fields[0],
            "ssh-rsa"
                | "ssh-ed25519"
                | "ecdsa-sha2-nistp256"
                | "ecdsa-sha2-nistp384"
                | "ecdsa-sha2-nistp521"
        )
        || STANDARD.decode(fields[1]).is_err()
    {
        return Err("Public key OpenSSH không hợp lệ.".into());
    }
    Ok(key)
}

#[tauri::command]
pub async fn inspector_install_key(
    app: AppHandle,
    ssh: SshConnection,
    public_key: String,
    key_path: String,
) -> Result<(), String> {
    let base = app.path().app_data_dir().map_err(|e| e.to_string())?;
    tokio::task::spawn_blocking(move || install_key(&base, &ssh, &public_key, &key_path))
        .await
        .map_err(|e| e.to_string())?
}

fn install_key(
    base: &Path,
    ssh: &SshConnection,
    public_key: &str,
    key_path: &str,
) -> Result<(), String> {
    let public_key = validate_public_key(public_key)?;
    // Ensure the selected local key pair matches before changing authorized_keys.
    let local_public = fs::read_to_string(format!("{key_path}.pub"))
        .map_err(|e| format!("Không đọc được public key của private key đã chọn: {e}"))?;
    if local_public.trim() != public_key {
        return Err("Public key không khớp key pair trên máy cá nhân.".into());
    }
    let session = authenticate(base, ssh)?;
    // Only install for the logged-in account, without sudo or overwriting keys.
    let script = format!("set -eu\numask 077\nmkdir -p \"$HOME/.ssh\"\nchmod 700 \"$HOME/.ssh\"\ntouch \"$HOME/.ssh/authorized_keys\"\nchmod 600 \"$HOME/.ssh/authorized_keys\"\nif ! grep -qxF -- {key} \"$HOME/.ssh/authorized_keys\"; then printf '\\n%s\\n' {key} >> \"$HOME/.ssh/authorized_keys\"; fi", key = shell_quote(public_key));
    remote_command(&session, &script, false, None)?;
    let mut verify = ssh.clone();
    verify.auth_type = "key".into();
    verify.key_path = Some(key_path.into());
    verify.password = None;
    verify.passphrase = None;
    authenticate(base, &verify).map_err(|e| {
        format!("Public key đã được cài, nhưng kiểm tra đăng nhập bằng key thất bại: {e}")
    })?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn parses_ipv4_ipv6_udp_and_shared_socket_owners() {
        let rows = parse_ss("tcp LISTEN 0 128 [::]:8080 [::]:* users:((\"node\",pid=12,fd=1),(\"node\",pid=13,fd=2))\nudp UNCONN 0 0 127.0.0.53%lo:53 0.0.0.0:*\n").unwrap();
        assert_eq!(rows.len(), 3);
        assert_eq!(rows[0].address, "::");
        assert_eq!(rows[0].pid, Some(12));
        assert_eq!(rows[1].pid, Some(13));
        assert_eq!(rows[2].pid, None);
        assert_eq!(rows[2].state, "BOUND");
    }
    #[test]
    fn filters_exact_port_and_protocol() {
        let mut rows = parse_ss(
            "tcp LISTEN 0 128 *:8080 *:*\ntcp LISTEN 0 128 *:18080 *:*\nudp UNCONN 0 0 *:8080 *:*",
        )
        .unwrap();
        filter_rows(&mut rows, Some(8080), "tcp").unwrap();
        assert_eq!(rows.len(), 1);
        assert_eq!(rows[0].port, 8080);
        assert!(filter_rows(&mut rows, Some(0), "all").is_err());
        assert!(filter_rows(&mut rows, None, "invalid").is_err());
    }
    #[test]
    fn rejects_error_output_instead_of_reporting_no_ports() {
        assert!(parse_ss("sudo: authentication failure").is_err());
        assert!(parse_ss("").unwrap().is_empty());
    }
    #[test]
    fn preserves_paths_with_spaces_and_missing_process_info() {
        let mut rows =
            parse_ss("tcp LISTEN 0 128 *:8080 *:* users:((\"node\",pid=12,fd=1))").unwrap();
        fill_processes(&mut rows, "P\t12\tnode\t/opt/My App/node\n");
        assert_eq!(rows[0].executable.as_deref(), Some("/opt/My App/node"));
        fill_processes(&mut rows, "P\t12\t\t\n");
        assert!(rows[0].executable.is_none());
    }
    #[test]
    fn validates_endpoint_and_public_key_input() {
        assert!(endpoint_key(&Endpoint {
            host: "127.0.0.1; touch /tmp/x".into(),
            port: 22
        })
        .is_err());
        assert!(endpoint_key(&Endpoint {
            host: "::1".into(),
            port: 22
        })
        .is_ok());
        assert!(validate_public_key("ssh-rsa YWJj\nssh-rsa YWJj").is_err());
        assert!(validate_public_key("ssh-rsa invalid!!").is_err());
        assert!(shell_quote("a'b").contains("'\"'\"'"));
    }
    #[tokio::test]
    async fn local_scan_finds_a_real_listener() {
        let listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        let port = listener.local_addr().unwrap().port();
        let rows = local_scan(Some(port), "tcp").await.unwrap();
        assert!(rows
            .iter()
            .any(|row| row.pid == Some(std::process::id()) && row.port == port));
        let udp = std::net::UdpSocket::bind("127.0.0.1:0").unwrap();
        let port = udp.local_addr().unwrap().port();
        let rows = local_scan(Some(port), "udp").await.unwrap();
        assert!(rows
            .iter()
            .any(|row| row.pid == Some(std::process::id()) && row.state == "BOUND"));
    }
    #[tokio::test]
    async fn generates_distinct_keys_without_overwriting() {
        let base =
            std::env::temp_dir().join(format!("inspector-key-test-{}", uuid::Uuid::new_v4()));
        let first = generate_key(&base).await.unwrap();
        let original = fs::read(&first.key_path).unwrap();
        let second = generate_key(&base).await.unwrap();
        assert_ne!(first.key_path, second.key_path);
        assert_eq!(original, fs::read(&first.key_path).unwrap());
        assert!(first.public_key.starts_with("ssh-rsa "));
        assert!(validate_public_key(&first.public_key).is_ok());
        fs::remove_dir_all(base).unwrap();
    }
    #[tokio::test]
    #[ignore = "requires the localhost SSH fixture in scripts/port-inspector-test"]
    async fn ssh_password_key_trust_and_process_integration() {
        let endpoint = Endpoint {
            host: "127.0.0.1".into(),
            port: 22022,
        };
        let base =
            std::env::temp_dir().join(format!("inspector-ssh-test-{}", uuid::Uuid::new_v4()));
        fs::create_dir_all(&base).unwrap();
        let mut ssh = SshConnection {
            endpoint: endpoint.clone(),
            user: "inspector".into(),
            auth_type: "password".into(),
            password: Some("inspector-test-only".into()),
            key_path: None,
            passphrase: None,
            use_sudo: false,
            sudo_password: None,
        };
        // Authentication must fail closed before a host is trusted.
        assert!(authenticate(&base, &ssh)
            .err()
            .unwrap()
            .contains("Fingerprint"));
        let (_, fingerprint) = handshake(&endpoint).unwrap();
        let mut known = BTreeMap::new();
        known.insert(
            endpoint_key(&endpoint).unwrap(),
            "wrong-fingerprint".to_string(),
        );
        fs::write(
            base.join("inspector-known-hosts.json"),
            serde_json::to_vec(&known).unwrap(),
        )
        .unwrap();
        assert!(authenticate(&base, &ssh)
            .err()
            .unwrap()
            .contains("Fingerprint"));
        known.insert(endpoint_key(&endpoint).unwrap(), fingerprint);
        fs::write(
            base.join("inspector-known-hosts.json"),
            serde_json::to_vec(&known).unwrap(),
        )
        .unwrap();
        let rows = remote_scan(&base, &ssh, Some(8080), "tcp").unwrap();
        assert!(rows.iter().any(|row| row.pid.is_some()
            && row.process_name.is_some()
            && row.executable.is_some()));
        let root_rows = remote_scan(&base, &ssh, Some(8081), "tcp").unwrap();
        assert!(!root_rows.is_empty());
        assert!(root_rows.iter().all(|row| row.pid.is_none()));
        ssh.use_sudo = true;
        ssh.sudo_password = Some("inspector-test-only".into());
        let root_rows = remote_scan(&base, &ssh, Some(8081), "tcp").unwrap();
        assert!(root_rows.iter().any(|row| row.executable.is_some()));
        ssh.use_sudo = false;
        let key = generate_key(&base.join("keys")).await.unwrap();
        install_key(&base, &ssh, &key.public_key, &key.key_path).unwrap();
        install_key(&base, &ssh, &key.public_key, &key.key_path).unwrap();
        let session = authenticate(&base, &ssh).unwrap();
        let count = remote_command(
            &session,
            &format!(
                "grep -cxF -- {} ~/.ssh/authorized_keys",
                shell_quote(&key.public_key)
            ),
            false,
            None,
        )
        .unwrap();
        assert_eq!(
            count.trim(),
            "1",
            "Installing the same key twice must not append duplicates"
        );
        ssh.auth_type = "key".into();
        ssh.key_path = Some(key.key_path.clone());
        ssh.password = None;
        assert!(!remote_scan(&base, &ssh, Some(8080), "tcp")
            .unwrap()
            .is_empty());
        local_command(
            "ssh-keygen",
            &[
                "-p".into(),
                "-m".into(),
                "PEM".into(),
                "-P".into(),
                "".into(),
                "-N".into(),
                "fixture-passphrase".into(),
                "-f".into(),
                key.key_path,
            ],
        )
        .await
        .unwrap();
        ssh.passphrase = Some("fixture-passphrase".into());
        assert!(!remote_scan(&base, &ssh, Some(8080), "tcp")
            .unwrap()
            .is_empty());
        ssh.passphrase = Some("wrong-passphrase".into());
        assert!(authenticate(&base, &ssh).is_err());
        ssh.auth_type = "password".into();
        ssh.password = Some("incorrect".into());
        assert!(authenticate(&base, &ssh).is_err());
        fs::remove_dir_all(base).unwrap();
    }
}
