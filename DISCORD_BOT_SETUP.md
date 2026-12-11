# 🎀 Hướng dẫn kết nối 2 Bot Discord (Theme Hồng Nơ Hello Kitty + 3 Nút Tương Tác)

Hệ thống hỗ trợ **2 Bot nằm ở 2 Channel khác nhau** trên server Discord của bạn:
- **Bot 1 (Kênh `#don-hang-moi`)**: Nhận thông báo đơn hàng mới màu hồng + nơ 🎀 kèm **3 nút tương tác trực tiếp** (`🎀 Đang xử lý`, `✅ Hoàn thành`, `❌ Hủy đơn`).
- **Bot 2 (Kênh `#lich-su-duyet-don`)**: Tự động ghi log màu hồng mỗi khi có đơn mới hoặc khi Admin bấm duyệt đơn.

## Bước 1: Tạo 2 Bot trên Discord Developer Portal
1. Vào [https://discord.com/developers/applications](https://discord.com/developers/applications) → tạo **Bot 1** (`Khang Hy Order Bot`) và **Bot 2** (`Khang Hy Log Bot`).
2. Mời cả 2 bot vào server Discord của bạn (quyền `Send Messages`, `Embed Links`, `View Channel`).
3. Lấy các thông tin sau:
   - **Bot 1:** `PUBLIC KEY` (mục General Information) và `BOT TOKEN` (mục Bot).
   - **Bot 2:** `BOT TOKEN` (mục Bot).
   - **Channel IDs:** Bật Developer Mode trong Discord → chuột phải vào Kênh 1 (`#don-hang-moi`) chọn *Copy Channel ID*, và Kênh 2 (`#lich-su-duyet-don`) chọn *Copy Channel ID*.

## Bước 2: Thêm Biến Môi Trường (Environment Variables) trên Vercel
Vào **Vercel Dashboard → Project `new-robux` → Settings → Environment Variables**, thêm 6 biến sau rồi bấm **Redeploy**:
- `DISCORD_PUBLIC_KEY` = Public Key của Bot 1
- `DISCORD_BOT_1_TOKEN` = Token của Bot 1
- `DISCORD_CHANNEL_ORDERS_ID` = Channel ID của Kênh 1 (kênh đơn hàng mới)
- `DISCORD_BOT_2_TOKEN` = Token của Bot 2
- `DISCORD_CHANNEL_LOGS_ID` = Channel ID của Kênh 2 (kênh lịch sử duyệt đơn)
- `SUPABASE_SERVICE_ROLE_KEY` = Service Role Key trong *Supabase Dashboard → Project Settings → API* (để khi bấm nút trên Discord tự cập nhật trạng thái đơn lên web!)

## Bước 3: Gắn Interactions Endpoint URL cho Bot 1
1. Quay lại **Discord Developer Portal → Bot 1 → General Information**.
2. Ở ô **Interactions Endpoint URL**, dán:
   ```
   https://new-robux.vercel.app/api/discord/interactions
   ```
3. Bấm **Save Changes** — Discord sẽ tự gửi PING kiểm tra và hiện tích xanh thành công!
