# Port / Process Inspector

Mở **Debugging → Port / Process Inspector**.

## Máy cá nhân

- Hỗ trợ Windows và Linux.
- Nhập port, ví dụ `8080`, hoặc để trống để liệt kê tất cả.
- Chọn TCP, UDP hoặc cả hai rồi bấm **Kiểm tra / Refresh**.
- TCP hiển thị các socket đang LISTEN; UDP hiển thị các socket đã bind.
- Kết quả gồm địa chỉ bind, port, protocol, PID, tên tiến trình và executable.
- Lọc theo tên/PID/đường dẫn; mỗi trang hiển thị tối đa 50 dòng.

Thông tin là snapshot tại lúc bấm kiểm tra. Tiến trình có thể kết thúc trong lúc
đọc thông tin. Nếu không đủ quyền, cổng vẫn được hiển thị và trường không đọc được
được đánh dấu rõ. Có thể chạy ứng dụng với quyền Administrator trên Windows hoặc
dùng tài khoản Linux đủ quyền để xem tiến trình của người dùng khác.

## Server Linux qua SSH

1. Chọn **Server qua SSH**, nhập host/IP, SSH port và username.
2. Bấm **Kiểm tra SSH server**; đối chiếu SHA256 fingerprint qua quản trị server,
   rồi bấm **Tin cậy fingerprint này**. Fingerprint được kiểm tra lại trước mọi
   lần đăng nhập. Khi khóa server thay đổi, kết nối sẽ bị từ chối đến khi xác nhận lại.
3. Chọn mật khẩu hoặc private key trên máy cá nhân. Key có passphrase được hỗ trợ.
4. Bấm **Kiểm tra / Refresh**. Có thể bật sudo và nhập sudo password để xem đầy đủ
   thông tin tiến trình. Với sudo NOPASSWD, để trống sudo password.

Server cần OpenSSH và lệnh `ss` từ `iproute2` (Debian/Ubuntu) hoặc `iproute`
(RHEL/Fedora), cùng các tiện ích Linux thông thường `cat`, `tr`, `readlink`, `grep`.
Không cần cài agent hoặc Python trên server.

Hồ sơ server chỉ lưu host, port, username, đường dẫn key và tùy chọn sudo.
Password, sudo password và key passphrase không được lưu vào localStorage hoặc file.
Fingerprint được lưu riêng trong `inspector-known-hosts.json` tại thư mục dữ liệu ứng dụng.

## Tạo và cài SSH key

- **Tạo SSH key mới** tạo cặp RSA 4096 / PEM trong `inspector-keys` tại thư mục dữ liệu
  ứng dụng. Mỗi lần dùng tên ngẫu nhiên, không ghi đè key cũ. Máy cá nhân cần `ssh-keygen`
  (OpenSSH Client). Gói `.deb` khai báo các phụ thuộc cần thiết.
- Key được tạo không có passphrase; có thể chọn một key đã mã hóa có sẵn thay thế.
- **Copy public key** để tự cấu hình server, hoặc dùng kết nối đang hoạt động rồi bấm
  **Cài public key lên tài khoản SSH**. Thao tác này thêm public key vào
  `~/.ssh/authorized_keys` của tài khoản đăng nhập, giữ các key cũ và bỏ qua dòng đã tồn tại.
- Ứng dụng kiểm tra đăng nhập bằng key mới trước khi chuyển form sang chế độ private key.
  Bấm **Lưu hồ sơ** để lưu phương thức mới. **Dùng key này** chỉ chọn key ở phía client,
  không tự cài public key lên server.

## Kiểm thử

```powershell
cargo test --manifest-path src-tauri/Cargo.toml --offline --lib port_inspector::tests -- --test-threads=1
```

Test local mở cổng TCP/UDP tạm thời và đối chiếu PID thực tế. Test tạo key xác nhận
không ghi đè key cũ. Các test parser kiểm tra IPv4/IPv6, nhiều chủ sở hữu socket,
quyền truy cập thiếu và bộ lọc port chính xác.

Để chạy thêm test SSH với fixture Linux chỉ mở trên localhost:

```powershell
docker build -t dev-toolbox-inspector-test scripts/port-inspector-test
docker run --detach --rm --name dev-toolbox-inspector-fixture -p 127.0.0.1:22022:22 dev-toolbox-inspector-test
cargo test --manifest-path src-tauri/Cargo.toml --offline --lib port_inspector::tests -- --include-ignored --test-threads=1
docker stop dev-toolbox-inspector-fixture
```

Fixture kiểm tra password đúng/sai, fingerprint chưa được tin cậy hoặc không khớp,
sudo, cài public key không trùng lặp, đăng nhập bằng key và key có passphrase đúng/sai.
Test này chỉ dành cho fixture localhost có thông tin đăng nhập thử nghiệm cố định.

Tài liệu API SSH: https://docs.rs/ssh2/0.9.6/ssh2/struct.Session.html
