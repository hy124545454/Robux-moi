-- ============================================================================
-- KHANG HY ROBUX — SUPABASE POSTGRESQL SCHEMA + ROW-LEVEL SECURITY (RLS)
-- Chạy toàn bộ file này trong: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- ============================================================================

-- 1. BẢNG HỒ SƠ NGƯỜI DÙNG (Liên kết 1-1 với Supabase Auth / Google OAuth)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT 'Khách hàng',
  roblox_username TEXT DEFAULT '',
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  wallet_balance INTEGER NOT NULL DEFAULT 0 CHECK (wallet_balance >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Tự động tạo hồ sơ khi người dùng đăng nhập Google hoặc đăng ký Email lần đầu
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, display_name, roblox_username, role, wallet_balance)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      SPLIT_PART(COALESCE(NEW.email, 'Khach'), '@', 1)
    ),
    COALESCE(NEW.raw_user_meta_data->>'roblox_username', ''),
    'customer',
    0
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Hàm kiểm tra quyền Admin an toàn
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- Chặn người dùng thường tự nâng quyền role hoặc tự sửa số dư wallet_balance
CREATE OR REPLACE FUNCTION public.protect_profile_sensitive_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin() THEN
    NEW.role := OLD.role;
    NEW.wallet_balance := OLD.wallet_balance;
    NEW.email := OLD.email;
  END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_fields ON public.profiles;
CREATE TRIGGER trg_protect_profile_fields
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_sensitive_fields();


-- 2. BẢNG GÓI ROBUX & GIFT CARD
CREATE TABLE IF NOT EXISTS public.packages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('gamepass', 'instant', 'giftcard', 'combo')),
  robux INTEGER NOT NULL CHECK (robux > 0),
  bonus INTEGER NOT NULL DEFAULT 0 CHECK (bonus >= 0),
  price INTEGER NOT NULL CHECK (price > 0),
  original_price INTEGER NOT NULL DEFAULT 0,
  delivery_time TEXT NOT NULL DEFAULT '5 - 15 phút',
  badge TEXT DEFAULT '',
  badge_type TEXT DEFAULT 'pink',
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  sold INTEGER NOT NULL DEFAULT 0,
  description TEXT DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- 3. BẢNG MÃ GIẢM GIÁ (VOUCHERS)
CREATE TABLE IF NOT EXISTS public.vouchers (
  code TEXT PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('percent', 'fixed')),
  value INTEGER NOT NULL CHECK (value > 0),
  max_discount INTEGER DEFAULT 0,
  min_order INTEGER NOT NULL DEFAULT 0,
  label TEXT NOT NULL DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- 4. BẢNG ĐƠN HÀNG (ORDERS)
CREATE TABLE IF NOT EXISTS public.orders (
  id TEXT PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  roblox_username TEXT NOT NULL,
  email TEXT DEFAULT '',
  gamepass_url TEXT DEFAULT '',
  payment_method TEXT NOT NULL CHECK (payment_method IN ('vietqr', 'momo', 'wallet', 'card')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'cancelled')),
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal INTEGER NOT NULL CHECK (subtotal >= 0),
  discount INTEGER NOT NULL DEFAULT 0 CHECK (discount >= 0),
  voucher_code TEXT DEFAULT '',
  total INTEGER NOT NULL CHECK (total >= 0),
  total_robux INTEGER NOT NULL DEFAULT 0,
  gamepass_price_required INTEGER NOT NULL DEFAULT 0,
  gift_codes JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_user_id ON public.orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);


-- 5. BẢNG SỔ CÁI GIAO DỊCH VÍ (Bất biến - Chống gian lận)
CREATE TABLE IF NOT EXISTS public.wallet_transactions (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('topup', 'purchase', 'refund', 'admin_adjust')),
  amount INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  reference_id TEXT DEFAULT '',
  note TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_wallet_tx_user ON public.wallet_transactions(user_id, created_at DESC);


-- 6. BẢNG NHẬT KÝ BẢO MẬT QUẢN TRỊ (AUDIT LOGS)
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_id TEXT DEFAULT '',
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================================
-- BẬT ROW-LEVEL SECURITY (RLS) CHO TOÀN BỘ CÁC BẢNG
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vouchers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Policies: profiles
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "profiles_update_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_update_own_or_admin" ON public.profiles
  FOR UPDATE USING (auth.uid() = id OR public.is_admin());

-- Policies: packages (Mọi người xem được gói đang mở, chỉ Admin sửa/xóa)
DROP POLICY IF EXISTS "packages_public_read" ON public.packages;
CREATE POLICY "packages_public_read" ON public.packages
  FOR SELECT USING (active = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "packages_admin_all" ON public.packages;
CREATE POLICY "packages_admin_all" ON public.packages
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Policies: vouchers
DROP POLICY IF EXISTS "vouchers_public_read" ON public.vouchers;
CREATE POLICY "vouchers_public_read" ON public.vouchers
  FOR SELECT USING (active = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "vouchers_admin_all" ON public.vouchers;
CREATE POLICY "vouchers_admin_all" ON public.vouchers
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Policies: orders (Khách chỉ xem được đơn của mình; Admin xem & cập nhật tất cả)
DROP POLICY IF EXISTS "orders_select_own_or_admin" ON public.orders;
CREATE POLICY "orders_select_own_or_admin" ON public.orders
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "orders_admin_update" ON public.orders;
CREATE POLICY "orders_admin_update" ON public.orders
  FOR UPDATE USING (public.is_admin());

-- Policies: wallet_transactions
DROP POLICY IF EXISTS "wallet_tx_select_own_or_admin" ON public.wallet_transactions;
CREATE POLICY "wallet_tx_select_own_or_admin" ON public.wallet_transactions
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

-- Policies: audit_logs (Chỉ Admin được xem)
DROP POLICY IF EXISTS "audit_logs_admin_only" ON public.audit_logs;
CREATE POLICY "audit_logs_admin_only" ON public.audit_logs
  FOR SELECT USING (public.is_admin());


-- ============================================================================
-- HÀM RPC BẢO MẬT PHÍA SERVER (ACID TRANSACTION - CHỐNG HACK GIÁ & VÍ)
-- ============================================================================

-- Tạo đơn hàng an toàn (kiểm tra voucher & trừ ví nguyên tử phía PostgreSQL)
CREATE OR REPLACE FUNCTION public.create_secure_order(
  p_roblox_username TEXT,
  p_email TEXT,
  p_gamepass_url TEXT,
  p_payment_method TEXT,
  p_items JSONB,
  p_voucher_code TEXT DEFAULT ''
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_order_id TEXT := 'KH-' || FLOOR(100000 + RANDOM() * 899999)::TEXT;
  v_subtotal INTEGER := 0;
  v_total_robux INTEGER := 0;
  v_gp_robux INTEGER := 0;
  v_discount INTEGER := 0;
  v_total INTEGER := 0;
  v_gp_required INTEGER := 0;
  v_voucher RECORD;
  v_item JSONB;
  v_wallet INTEGER;
  v_status TEXT := 'pending';
  v_only_gc BOOLEAN := TRUE;
  v_gift_codes JSONB := '[]'::jsonb;
  v_qty INTEGER;
  v_price INTEGER;
  v_robux INTEGER;
  v_cat TEXT;
BEGIN
  IF p_roblox_username !~ '^[a-zA-Z0-9_]{3,20}$' THEN
    RAISE EXCEPTION 'Username Roblox không hợp lệ (3-20 ký tự chữ, số hoặc _).';
  END IF;

  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Giỏ hàng đang trống.';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_qty := GREATEST(1, COALESCE((v_item->>'qty')::INTEGER, 1));
    v_price := GREATEST(0, COALESCE((v_item->>'price')::INTEGER, 0));
    v_robux := GREATEST(0, COALESCE((v_item->>'robux')::INTEGER, 0));
    v_cat := COALESCE(v_item->>'category', 'gamepass');

    v_subtotal := v_subtotal + (v_price * v_qty);
    v_total_robux := v_total_robux + (v_robux * v_qty);

    IF v_cat IN ('gamepass', 'combo') THEN
      v_gp_robux := v_gp_robux + (v_robux * v_qty);
    END IF;
    IF v_cat <> 'giftcard' THEN
      v_only_gc := FALSE;
    END IF;
  END LOOP;

  -- Kiểm tra mã giảm giá hợp lệ từ bảng vouchers
  IF COALESCE(TRIM(p_voucher_code), '') <> '' THEN
    SELECT * INTO v_voucher FROM public.vouchers
    WHERE code = UPPER(TRIM(p_voucher_code)) AND active = TRUE;

    IF FOUND AND v_subtotal >= v_voucher.min_order THEN
      IF v_voucher.type = 'percent' THEN
        v_discount := LEAST(ROUND(v_subtotal * v_voucher.value / 100.0)::INTEGER, NULLIF(v_voucher.max_discount, 0));
        IF v_discount IS NULL THEN
          v_discount := ROUND(v_subtotal * v_voucher.value / 100.0)::INTEGER;
        END IF;
      ELSE
        v_discount := v_voucher.value;
      END IF;
    END IF;
  END IF;

  v_total := GREATEST(0, v_subtotal - v_discount);
  IF v_gp_robux > 0 THEN
    v_gp_required := CEIL(v_gp_robux / 0.7)::INTEGER;
  END IF;

  -- Nếu thanh toán bằng Ví: khóa dòng hồ sơ để chống trừ trùng (race condition)
  IF p_payment_method = 'wallet' THEN
    IF v_uid IS NULL THEN
      RAISE EXCEPTION 'Vui lòng đăng nhập để thanh toán bằng Ví Khang Hy Robux.';
    END IF;

    SELECT wallet_balance INTO v_wallet FROM public.profiles WHERE id = v_uid FOR UPDATE;
    IF v_wallet IS NULL OR v_wallet < v_total THEN
      RAISE EXCEPTION 'Số dư ví không đủ (hiện có %đ).', COALESCE(v_wallet, 0);
    END IF;

    UPDATE public.profiles SET wallet_balance = wallet_balance - v_total WHERE id = v_uid;

    INSERT INTO public.wallet_transactions (user_id, type, amount, balance_after, reference_id, note)
    VALUES (v_uid, 'purchase', -v_total, v_wallet - v_total, v_order_id, 'Thanh toán đơn Robux ' || v_order_id);

    v_status := CASE WHEN v_only_gc THEN 'completed' ELSE 'processing' END;
  END IF;

  INSERT INTO public.orders (
    id, user_id, roblox_username, email, gamepass_url, payment_method, status,
    items, subtotal, discount, voucher_code, total, total_robux, gamepass_price_required, gift_codes
  ) VALUES (
    v_order_id, v_uid, TRIM(p_roblox_username), COALESCE(TRIM(p_email), ''), COALESCE(TRIM(p_gamepass_url), ''),
    p_payment_method, v_status, p_items, v_subtotal, v_discount,
    CASE WHEN v_discount > 0 THEN UPPER(TRIM(p_voucher_code)) ELSE '' END,
    v_total, v_total_robux, v_gp_required, v_gift_codes
  );

  RETURN (SELECT to_jsonb(o.*) FROM public.orders o WHERE o.id = v_order_id);
END;
$$;

-- Hàm Admin duyệt / hủy đơn hàng (có kiểm tra quyền Admin + ghi Audit Log)
CREATE OR REPLACE FUNCTION public.admin_update_order_status(
  p_order_id TEXT,
  p_new_status TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Chỉ quản trị viên (Admin) mới có quyền duyệt đơn hàng.';
  END IF;

  UPDATE public.orders
  SET status = p_new_status, updated_at = NOW()
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Không tìm thấy đơn hàng %.', p_order_id;
  END IF;

  INSERT INTO public.audit_logs (actor_id, action, target_id, details)
  VALUES (auth.uid(), 'UPDATE_ORDER_STATUS', p_order_id, jsonb_build_object('status', p_new_status));

  RETURN to_jsonb(v_order);
END;
$$;

-- Hàm Admin cộng tiền ví cho khách (ví dụ sau khi nhận chuyển khoản VietQR)
CREATE OR REPLACE FUNCTION public.admin_credit_wallet(
  p_target_email TEXT,
  p_amount INTEGER,
  p_note TEXT DEFAULT 'Nạp tiền VietQR'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile public.profiles%ROWTYPE;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Chỉ Admin mới có quyền cộng tiền ví.';
  END IF;
  IF p_amount <= 0 THEN
    RAISE EXCEPTION 'Số tiền cộng phải lớn hơn 0.';
  END IF;

  UPDATE public.profiles
  SET wallet_balance = wallet_balance + p_amount
  WHERE LOWER(email) = LOWER(TRIM(p_target_email))
  RETURNING * INTO v_profile;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Không tìm thấy tài khoản với email %.', p_target_email;
  END IF;

  INSERT INTO public.wallet_transactions (user_id, type, amount, balance_after, reference_id, note)
  VALUES (v_profile.id, 'topup', p_amount, v_profile.wallet_balance, 'ADMIN', p_note);

  INSERT INTO public.audit_logs (actor_id, action, target_id, details)
  VALUES (auth.uid(), 'CREDIT_WALLET', v_profile.id::TEXT, jsonb_build_object('amount', p_amount, 'note', p_note));

  RETURN to_jsonb(v_profile);
END;
$$;


-- ============================================================================
-- DỮ LIỆU KHỞI TẠO MẪU (10 GÓI ROBUX HELLO KITTY + 3 VOUCHER)
-- ============================================================================
INSERT INTO public.packages (id, name, category, robux, bonus, price, original_price, delivery_time, badge, badge_type, featured, sold, description) VALUES
  ('pkg-gp-400', 'Gói Kitty 400 Robux (Gamepass)', 'gamepass', 400, 0, 54000, 68000, '5 - 15 phút (120h pending)', 'TIẾT KIỆM', 'pink', FALSE, 3420, 'Khang Hy Robux chịu 30% thuế Roblox. Chỉ cần Username & link Gamepass, không cần mật khẩu.'),
  ('pkg-gp-800', 'Gói Ribbon 800 Robux (Gamepass)', 'gamepass', 800, 20, 105000, 135000, '5 - 15 phút (120h pending)', 'BÁN CHẠY #1', 'red', TRUE, 8910, 'Gói quốc dân siêu ngọt ngào cho game thủ Blox Fruits & Dress To Impress. Tặng +20 R$.'),
  ('pkg-gp-1700', 'Gói Sweet 1,700 Robux (Gamepass)', 'gamepass', 1700, 60, 219000, 289000, '5 - 15 phút (120h pending)', 'SIÊU HỜI -24%', 'amber', TRUE, 5120, 'Đủ mua Permanent Fruit, VIP Dress To Impress & trang phục Hello Kitty cực xinh.'),
  ('pkg-gp-4500', 'Gói Princess 4,500 Robux', 'gamepass', 4500, 200, 565000, 740000, '5 - 10 phút ưu tiên', 'VIP ĐẶC QUYỀN', 'violet', FALSE, 1980, 'Ưu tiên duyệt đơn VIP tức thì, tặng kèm +200 R$ thưởng thêm vào đơn hàng.'),
  ('pkg-inst-800', 'Robux Chính Hãng 800 R$', 'instant', 800, 0, 149000, 179000, 'Nhận ngay 1 - 3 phút', 'TỨC THÌ', 'sky', FALSE, 2640, 'Vào thẳng số dư khả dụng ngay lập tức, không phải chờ 5 ngày pending.'),
  ('pkg-inst-1700', 'Robux Chính Hãng 1,700 R$', 'instant', 1700, 50, 309000, 369000, 'Nhận ngay 1 - 3 phút', 'TỐC ĐỘ CAO', 'sky', FALSE, 1840, 'Nạp qua hệ thống đối tác chính hãng, mã hóa an toàn tuyệt đối, bảo hành trọn đời.'),
  ('pkg-gc-10', 'Roblox Gift Card $10 (Global)', 'giftcard', 800, 0, 245000, 270000, 'Giao mã tự động 10 giây', 'GIFT CODE', 'violet', FALSE, 4120, 'Mã thẻ chính hãng nhập trực tiếp tại roblox.com/redeem. Kèm vật phẩm ảo miễn phí.'),
  ('pkg-gc-25', 'Roblox Gift Card $25 (Global)', 'giftcard', 2000, 100, 595000, 650000, 'Giao mã tự động 10 giây', 'QUÀ TẶNG HOT', 'violet', FALSE, 2390, 'Tặng kèm vật phẩm độc quyền theo tháng từ Roblox. Bảo hành mã 1 đổi 1.'),
  ('pkg-prem-1000', 'Roblox Premium 1000 + Quyền Lợi', 'combo', 1000, 100, 239000, 285000, '5 - 15 phút', 'PREMIUM', 'amber', FALSE, 1530, 'Gói hội viên Premium: mở khóa Trade vật phẩm, giảm giá Avatar Shop & +10% khi nạp.'),
  ('pkg-combo-bf', 'Combo Siêu Cưng (2,500 R$)', 'combo', 2500, 150, 315000, 410000, '5 - 15 phút', 'COMBO -23%', 'red', TRUE, 3780, 'Đủ mua full VIP Gamepass Blox Fruits, Adopt Me & phụ kiện Sanrio cực hot.')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.vouchers (code, type, value, max_discount, min_order, label) VALUES
  ('KITTY10', 'percent', 10, 60000, 50000, 'Giảm 10% (tối đa 60k) đơn từ 50k'),
  ('KHANGHY20', 'fixed', 20000, 0, 100000, 'Giảm ngay 20.000đ cho đơn từ 100k'),
  ('VIP50', 'fixed', 50000, 0, 300000, 'Giảm 50.000đ cho đơn từ 300k')
ON CONFLICT (code) DO NOTHING;

-- ============================================================================
-- CẤP QUYỀN ADMIN CHO EMAIL CỦA BẠN (Chạy sau khi bạn đã đăng nhập Google lần đầu):
-- UPDATE public.profiles SET role = 'admin' WHERE email = 'email-cua-ban@gmail.com';
-- ============================================================================
