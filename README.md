# 🎀 Khang Hy Robux — Shop Bán Robux Hello Kitty Chính Hãng & Bảo Mật

Ứng dụng web cửa hàng bán Robux phong cách **Hello Kitty pastel hồng – trắng – nơ đỏ**, tích hợp đăng nhập Google OAuth & bảo mật dữ liệu đa lớp.

## Tính năng nổi bật
- **Giao diện Hello Kitty siêu dễ thương**: Tông hồng dâu pastel chấm bi, thẻ trắng kem, biểu tượng mèo Kitty nơ đỏ và typography mềm mại (`Quicksand` + `JetBrains Mono`).
- **Đăng nhập đa phương thức**:
  - **Đăng nhập bằng Google (OAuth 2.0 Flow)** — chọn tài khoản 1 chạm hoặc nhập email Google của bạn, tự động điền thông tin khi thanh toán.
  - **Đăng ký / Đăng nhập Email bảo mật** — đánh giá độ mạnh mật khẩu trực tiếp.
- **Bảo mật thông tin tối đa (`js/security.js`)**:
  - Mã hóa phiên đăng nhập và hồ sơ cá nhân bằng **Web Crypto API `AES-GCM-256`**.
  - Băm mật khẩu 1 chiều bằng **`PBKDF2-SHA256` (100.000 vòng + muối ngẫu nhiên)** — không bao giờ lưu mật khẩu dạng thô.
  - Chính sách **Content-Security-Policy (CSP)**, HTTP Security Headers (`X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`), kiểm tra nghiêm ngặt link `https://www.roblox.com/...` và **ẩn danh hóa Email** (`kh***x@gmail.com`).
  - **Trung tâm Bảo mật & Quyền riêng tư**: Cho phép xem trạng thái mã hóa, lưu Username Roblox mặc định và nút **Xóa sạch toàn bộ dữ liệu cá nhân khỏi thiết bị**.
  - **Tuyệt đối không bao giờ hỏi mật khẩu Roblox**.
- **Đầy đủ tính năng bán Robux**: Bộ tính giá tự động bù 30% thuế Gamepass, mã giảm giá (`KITTY10`, `KHANGHY20`, `VIP50`), giỏ hàng, thanh toán VietQR / MoMo / Ví / Thẻ cào, sinh mã Gift Card tự động, tra cứu đơn hàng và Bảng Quản trị Shop.

## Cách chạy
```powershell
powershell -ExecutionPolicy Bypass -File .\start-server.ps1
```
Mở trình duyệt tại `http://localhost:8080`.
