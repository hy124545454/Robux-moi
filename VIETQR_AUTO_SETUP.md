# 🏦 Hướng dẫn bật Nạp VietQR Tự Động Cộng Tiền trong 3 giây (SePay / Casso)

Hệ thống đã có sẵn:
- Mã QR thật quét được bằng mọi app ngân hàng (`img.vietqr.io`) kèm mã giao dịch riêng `NAPKHxxxxxx`.
- Tự động kiểm tra số dư mỗi **3 giây** trên màn hình khách hàng và hiện thông báo **✅ Nạp tiền thành công** ngay khi tiền về.
- Webhook tự động cộng tiền nguyên tử trên Supabase (`kh_process_vietqr_webhook`, chống cộng trùng 100%).

## 3 bước kích hoạt thật với tài khoản ngân hàng của bạn
1. **Điền số tài khoản ngân hàng thật của bạn** trong `js/app.js` (hằng số `BANK_CONFIG`: `bankId` như `'MB'`, `'VCB'`, `'TCB'`, `'ACB'`, `accountNo`, `accountName`).
2. **Tạo tài khoản miễn phí tại [SePay.vn](https://sepay.vn)** (hoặc Casso.vn) → liên kết tài khoản ngân hàng của bạn → tạo **Webhook**:
   - **URL Webhook:** `https://new-robux.vercel.app/api/payment/vietqr-webhook`
   - **Kiểu chứng thực:** `API Key` → đặt 1 chuỗi bí mật bất kỳ (VD: `khanghy_secret_2026`).
3. **Thêm 2 biến trên Vercel** (*Settings → Environment Variables*) rồi Redeploy:
   - `VIETQR_WEBHOOK_SECRET` = chuỗi bí mật bạn vừa đặt ở SePay
   - `SUPABASE_SERVICE_ROLE_KEY` = Service Role Key của Supabase
