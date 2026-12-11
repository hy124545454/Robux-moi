# 🚀 Hướng dẫn đưa Khang Hy Robux lên Vercel (Chạy 24/7 Miễn phí)

Khi deploy lên Vercel, toàn bộ giao diện Hello Kitty, ảnh, **Supabase Cloud Database**, **Đăng nhập Google** và **4 API Quét Acc/Gamepass Roblox** (`/api/roblox/*`) sẽ chạy **24/7** kể cả khi bạn tắt máy tính.

## Cách 1: Deploy qua GitHub (Khuyên dùng — tự cập nhật mỗi lần sửa code)
1. Đẩy thư mục `robux-store` lên một repository GitHub (Private hay Public đều được).
2. Vào [https://vercel.com](https://vercel.com) → đăng nhập bằng GitHub → bấm **Add New... → Project**.
3. Chọn repo `robux-store` → giữ nguyên mặc định (Framework Preset: **Other**) → bấm **Deploy**.
4. Sau ~30 giây, Vercel sẽ cấp cho bạn link dạng `https://khang-hy-robux.vercel.app`.

## Bước cuối: Bật Đăng nhập Google cho link Vercel
1. Vào **Supabase Dashboard** (`Khanghyrblx`) → **Authentication → URL Configuration**:
   - **Site URL:** đổi thành `https://khang-hy-robux.vercel.app` (link Vercel của bạn).
   - **Redirect URLs:** thêm `https://khang-hy-robux.vercel.app/*`.
2. Bấm **Save** — từ giờ bạn mở web trên điện thoại 24/7, đăng nhập Google bằng `tkh22042010@gmail.com` là vào thẳng quyền **Admin ✓**!
