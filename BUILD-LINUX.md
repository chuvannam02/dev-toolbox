# Build gói Linux .deb

Build trên Windows bằng Docker Desktop ở chế độ Linux containers:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/build-deb.ps1
```

File kết quả nằm trong `artifacts/dev-toolbox_0.1.0_amd64.deb`.
Lần đầu cần Internet để tải image, thư viện Linux, npm và Rust dependencies.
Các lần build sau dùng cache Docker.

Kiểm tra metadata, ELF/shared libraries, Notebook kernel và Nginx từ gói đã tạo:

```powershell
docker run --rm --mount "type=bind,source=$PWD/scripts/linux,target=/checks,readonly" --entrypoint bash dev-toolbox-deb:local /checks/verify-deb.sh /packages/dev-toolbox_0.1.0_amd64.deb
```

Gói dành cho Linux x64, build trên Debian 12 (glibc 2.36), phù hợp Debian 12+
và Ubuntu 24.04+. Cài bằng:

```bash
sudo apt install ./dev-toolbox_0.1.0_amd64.deb
dev-toolbox
```

Gói chứa Python 3.12 cùng các thư viện Notebook và Nginx bản Linux.
Các thư viện hệ thống được khai báo trong metadata để apt cài tự động.
Máy đích cần phiên desktop với GTK/WebKitGTK 4.1.
Các chức năng chỉ hỗ trợ Windows, ví dụ thiết lập khởi động cùng hệ thống,
vẫn giữ giới hạn hiện có.

`src-tauri/tauri.linux.conf.json` được Tauri tự động áp dụng khi build trên Linux.
`npm run build:deb` chạy build trên Linux khi đã chuẩn bị tài nguyên trong
`src-tauri/.linux-resources/`; Dockerfile thực hiện đầy đủ bước chuẩn bị này.

Tham khảo: [Tauri Debian packaging](https://v2.tauri.app/distribute/debian/),
[Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).
