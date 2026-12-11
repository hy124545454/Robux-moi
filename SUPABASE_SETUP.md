# ☁️ Hướng dẫn kết nối Supabase Cloud Database cho Khang Hy Robux (5 phút)

Làm theo 5 bước sau để nâng cấp **Khang Hy Robux** sang cơ sở dữ liệu PostgreSQL thật, bật **Đăng nhập Google OAuth 2.0 thật** và **bảo mật Row-Level Security (RLS)**:

## Bước 1: Tạo Project Supabase miễn phí
1. Truy cập [https://supabase.com](https://supabase.com) và đăng nhập bằng GitHub / Google.
2. Bấm **New Project** → đặt tên `khang-hy-robux` → chọn Region gần Việt Nam (**Singapore - ap-southeast-1**) → đặt mật khẩu Database → bấm **Create new project** (chờ ~1 phút).

## Bước 2: Chạy file SQL tạo toàn bộ bảng & bảo mật RLS
1. Trong trang quản trị Supabase, mở mục **SQL Editor** (biểu tượng `>_` bên trái) → bấm **New query**.
2. Mở file `supabase/schema.sql` trong dự án này (hoặc bấm nút **📄 Copy SQL Schema** trong tab **Quản trị** trên web).
3. Dán toàn bộ nội dung SQL vào và bấm **Run** (Ctrl+Enter).
   - Hệ thống sẽ tự tạo 6 bảng: `profiles`, `packages`, `vouchers`, `orders`, `wallet_transactions`, `audit_logs`, bật **Row-Level Security (RLS)**, tạo sẵn 10 gói Robux + 3 mã giảm giá, và cài đặt các hàm RPC bảo mật (`create_secure_order`, `admin_update_order_status`, `admin_credit_wallet`).

## Bước 3: Bật Đăng nhập bằng Google thật (OAuth 2.0)
1. Trong Supabase Dashboard: vào **Authentication → URL Configuration**:
   - **Site URL:** `http://localhost:8080` (hoặc tên miền thật của bạn khi deploy).
   - **Redirect URLs:** thêm `http://localhost:8080/*`.
2. Vào **Authentication → Sign In / Providers → Google** → bật **Enable Sign in with Google**.
3. Tạo OAuth Client ID tại [Google Cloud Console](https://console.cloud.google.com/apis/credentials) (Web Application), dán **Callback URL** từ Supabase vào *Authorized redirect URIs*, rồi dán **Client ID** & **Client Secret** vào Supabase → bấm **Save**.

## Bước 4: Kết nối Web Khang Hy Robux với Supabase
1. Trong Supabase Dashboard: vào **Project Settings → API** (hoặc **Connect**):
   - Copy **Project URL** (`https://xxxxx.supabase.co`).
   - Copy **anon / public key** (`eyJ...`).
2. Mở web Khang Hy Robux → vào tab **Quản trị** → mục **☁️ Kết nối Cơ sở dữ liệu Cloud (Supabase)** → dán **Project URL** & **Anon Key** → bấm **Lưu & Kết nối Supabase**.
   - *(Khi đưa web lên mạng public cho khách dùng chung, bạn điền cố định 2 giá trị đó vào biến `DEFAULT_CONFIG` ở đầu file `js/supabase-client.js`.)*

## Bước 5: Cấp quyền Admin cho tài khoản của bạn
1. Đăng nhập vào web bằng Google (hoặc Email).
2. Quay lại **Supabase → SQL Editor**, chạy 1 dòng lệnh sau (thay bằng email của bạn):
   ```sql
   UPDATE public.profiles SET role = 'admin' WHERE email = 'email-cua-ban@gmail.com';
   ```
3. Tải lại trang web — bạn đã có toàn quyền **Admin** (duyệt đơn, thêm/xóa gói Robux, cộng tiền ví cho khách)!
