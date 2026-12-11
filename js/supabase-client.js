/* ==========================================================================
   Khang Hy Robux — Zero-Dependency Supabase Cloud Client (PostgreSQL + OAuth)
   Uses official Supabase REST (/rest/v1) & GoTrue Auth (/auth/v1) APIs
   ========================================================================== */

(function (global) {
  const CFG_STORAGE_KEY = 'khanghy_supabase_cfg_v1';
  const SESSION_STORAGE_KEY = 'khanghy_supabase_jwt_v1';

  // Đã kết nối sẵn trực tiếp tới dự án Supabase Cloud của bạn (Khanghyrblx)
  const DEFAULT_CONFIG = {
    url: 'https://mfpuhxgkysnuzsgzkixp.supabase.co',
    anonKey: 'sb_publishable__bmlNM4Sf6MKeob4NTO52g_Jo6nrXPW'
  };

  function getConfig() {
    try {
      const raw = localStorage.getItem(CFG_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.disconnected) {
          return { url: '', anonKey: '' };
        }
        if (parsed.url && parsed.anonKey) {
          return {
            url: String(parsed.url).trim().replace(/\/+$/, ''),
            anonKey: String(parsed.anonKey).trim()
          };
        }
      }
    } catch {}
    if (DEFAULT_CONFIG.url && DEFAULT_CONFIG.anonKey) {
      return { url: DEFAULT_CONFIG.url.replace(/\/+$/, ''), anonKey: DEFAULT_CONFIG.anonKey.trim() };
    }
    return { url: '', anonKey: '' };
  }

  function isConfigured() {
    const cfg = getConfig();
    return Boolean(cfg.url && cfg.anonKey && /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(cfg.url));
  }

  function saveConfig(url, anonKey) {
    const cleanUrl = String(url || '').trim().replace(/\/+$/, '');
    const cleanKey = String(anonKey || '').trim();
    if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(cleanUrl)) {
      return { ok: false, error: 'Project URL phải có dạng https://<project-ref>.supabase.co' };
    }
    if (cleanKey.length < 20) {
      return { ok: false, error: 'Anon / Publishable Key không hợp lệ.' };
    }
    localStorage.setItem(CFG_STORAGE_KEY, JSON.stringify({ url: cleanUrl, anonKey: cleanKey }));
    return { ok: true };
  }

  function clearConfig() {
    localStorage.setItem(CFG_STORAGE_KEY, JSON.stringify({ disconnected: true }));
    localStorage.removeItem(SESSION_STORAGE_KEY);
  }

  function getStoredJwt() {
    try {
      const raw = localStorage.getItem(SESSION_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveJwt(session) {
    if (!session) {
      localStorage.removeItem(SESSION_STORAGE_KEY);
      return;
    }
    localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  }

  function buildHeaders(useAuth = true, extra = {}) {
    const cfg = getConfig();
    const jwt = getStoredJwt();
    const headers = {
      apikey: cfg.anonKey,
      'Content-Type': 'application/json',
      ...extra
    };
    if (useAuth && jwt && jwt.access_token) {
      headers.Authorization = `Bearer ${jwt.access_token}`;
    } else if (cfg.anonKey && cfg.anonKey.startsWith('eyJ')) {
      headers.Authorization = `Bearer ${cfg.anonKey}`;
    }
    return headers;
  }

  async function apiFetch(path, options = {}, useAuth = true) {
    const cfg = getConfig();
    if (!cfg.url || !cfg.anonKey) {
      return { ok: false, error: 'Chưa cấu hình Supabase Cloud.' };
    }

    try {
      const resp = await fetch(`${cfg.url}${path}`, {
        ...options,
        headers: buildHeaders(useAuth, options.headers || {})
      });
      const text = await resp.text();
      let data = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = text;
      }

      if (!resp.ok) {
        let msg =
          (data && (data.msg || data.message || data.error_description || data.error)) ||
          `Supabase HTTP ${resp.status}`;
        if (/invalid login credentials/i.test(msg)) {
          msg = 'Email hoặc mật khẩu không đúng (nếu bạn từng tạo nick bằng Google trước đó và chưa đặt mật khẩu, hãy bấm "Quên mật khẩu?" để tạo mật khẩu mới).';
        } else if (/email not confirmed/i.test(msg)) {
          msg = 'Email chưa được xác nhận. Vui lòng kiểm tra hộp thư Gmail để xác nhận tài khoản.';
        } else if (/user already registered/i.test(msg)) {
          msg = 'Email này đã tồn tại. Hãy chuyển sang tab Đăng nhập (hoặc bấm Quên mật khẩu nếu chưa có mật khẩu).';
        }
        return { ok: false, status: resp.status, error: msg, data };
      }
      return { ok: true, status: resp.status, data };
    } catch (e) {
      return { ok: false, error: 'Không thể kết nối tới máy chủ Supabase. Kiểm tra Project URL hoặc mạng.' };
    }
  }

  // Test connection & check whether schema tables exist
  async function testConnection(urlOverride, anonKeyOverride) {
    const prev = getConfig();
    if (urlOverride && anonKeyOverride) {
      const res = saveConfig(urlOverride, anonKeyOverride);
      if (!res.ok) return res;
    }

    const check = await apiFetch('/rest/v1/packages?select=id&limit=1', { method: 'GET' }, false);
    if (!check.ok) {
      // Restore previous config if testing new invalid credentials
      if (urlOverride && anonKeyOverride) {
        if (prev.url && prev.anonKey) saveConfig(prev.url, prev.anonKey);
        else clearConfig();
      }
      if (check.status === 404 || (check.error && check.error.includes('packages'))) {
        return {
          ok: false,
          error: 'Kết nối được Supabase nhưng chưa thấy bảng `packages`. Hãy chạy file supabase/schema.sql trong SQL Editor trước!'
        };
      }
      return check;
    }

    return { ok: true, message: 'Kết nối Supabase PostgreSQL thành công! Sẵn sàng đồng bộ Cloud.' };
  }

  // Capture Google OAuth callback hash (#access_token=...&refresh_token=...)
  function captureOAuthHashIfPresent() {
    if (!window.location.hash) return false;
    const params = new URLSearchParams(window.location.hash.slice(1));
    const errDesc = params.get('error_description') || params.get('error');
    if (errDesc) {
      window.history.replaceState(null, document.title, window.location.pathname + window.location.search);
      console.warn('OAuth callback error:', errDesc);
      return { error: errDesc };
    }
    const access_token = params.get('access_token');
    const refresh_token = params.get('refresh_token');
    const expires_in = Number(params.get('expires_in') || 3600);
    const type = params.get('type') || '';
    if (access_token) {
      saveJwt({
        access_token,
        refresh_token: refresh_token || '',
        expires_at: Date.now() + expires_in * 1000
      });
      // Clean sensitive token from browser address bar immediately
      window.history.replaceState(null, document.title, window.location.pathname + window.location.search);
      return type === 'recovery' ? { recovery: true } : true;
    }
    return false;
  }

  // Launch REAL Google OAuth 2.0 via Supabase GoTrue
  // Uses http://localhost:3000/ when running locally on localhost so it always matches Supabase Site URL
  function startGoogleOAuthRedirect() {
    const cfg = getConfig();
    if (!cfg.url) return false;
    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const redirectTo = isLocal
      ? 'http://localhost:3000/'
      : window.location.origin + window.location.pathname;
    window.location.href = `${cfg.url}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(redirectTo)}`;
    return true;
  }

  async function signUpEmail(email, password, displayName, robloxUsername) {
    const res = await apiFetch(
      '/auth/v1/signup',
      {
        method: 'POST',
        body: JSON.stringify({
          email,
          password,
          data: { full_name: displayName, roblox_username: robloxUsername || '' }
        })
      },
      false
    );
    if (!res.ok) return res;
    if (res.data && res.data.access_token) {
      saveJwt({
        access_token: res.data.access_token,
        refresh_token: res.data.refresh_token || '',
        expires_at: Date.now() + Number(res.data.expires_in || 3600) * 1000
      });
    }
    return { ok: true, needsEmailConfirm: !(res.data && res.data.access_token), data: res.data };
  }

  async function signInEmail(email, password) {
    const res = await apiFetch(
      '/auth/v1/token?grant_type=password',
      {
        method: 'POST',
        body: JSON.stringify({ email, password })
      },
      false
    );
    if (!res.ok) return res;
    if (res.data && res.data.access_token) {
      saveJwt({
        access_token: res.data.access_token,
        refresh_token: res.data.refresh_token || '',
        expires_at: Date.now() + Number(res.data.expires_in || 3600) * 1000
      });
    }
    return { ok: true, data: res.data };
  }

  async function signOut() {
    if (getStoredJwt()) {
      await apiFetch('/auth/v1/logout', { method: 'POST' }, true);
    }
    saveJwt(null);
  }

  // Forgot Password Step 1: Send Recovery OTP to Gmail via Supabase Auth
  async function sendPasswordResetOtp(email) {
    const isLocal = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const redirectTo = isLocal ? 'https://new-robux.vercel.app/' : window.location.origin + '/';
    const res = await apiFetch(
      `/auth/v1/recover?redirect_to=${encodeURIComponent(redirectTo)}`,
      {
        method: 'POST',
        body: JSON.stringify({ email })
      },
      false
    );
    if (!res.ok) return res;
    return { ok: true };
  }

  // Forgot Password Step 2: Verify 6-digit OTP & set new password
  async function verifyResetOtpAndSetPassword(email, otpCode, newPassword) {
    const verifyRes = await apiFetch(
      '/auth/v1/verify',
      {
        method: 'POST',
        body: JSON.stringify({
          email,
          token: String(otpCode || '').trim(),
          type: 'recovery'
        })
      },
      false
    );
    if (!verifyRes.ok || !verifyRes.data || !verifyRes.data.access_token) {
      return {
        ok: false,
        error: (verifyRes && verifyRes.error) || 'Mã OTP không đúng hoặc đã hết hạn.'
      };
    }

    const token = verifyRes.data.access_token;
    saveJwt({
      access_token: token,
      refresh_token: verifyRes.data.refresh_token || '',
      expires_at: Date.now() + Number(verifyRes.data.expires_in || 3600) * 1000
    });

    const updateRes = await apiFetch(
      '/auth/v1/user',
      {
        method: 'PUT',
        body: JSON.stringify({ password: newPassword })
      },
      true
    );
    if (!updateRes.ok) {
      return { ok: false, error: updateRes.error || 'Không thể cập nhật mật khẩu mới.' };
    }
    return { ok: true };
  }

  async function getCurrentProfile() {
    const jwt = getStoredJwt();
    if (!jwt || !jwt.access_token) return null;

    const uRes = await apiFetch('/auth/v1/user', { method: 'GET' }, true);
    if (!uRes.ok || !uRes.data || !uRes.data.id) {
      saveJwt(null);
      return null;
    }

    const authUser = uRes.data;
    const pRes = await apiFetch(`/rest/v1/profiles?id=eq.${authUser.id}&select=*`, { method: 'GET' }, true);
    const prof = pRes.ok && Array.isArray(pRes.data) && pRes.data[0] ? pRes.data[0] : null;
    const provider =
      (authUser.app_metadata && authUser.app_metadata.provider) || 'email';

    return {
      id: authUser.id,
      email: (prof && prof.email) || authUser.email || '',
      name: (prof && prof.display_name) || (authUser.user_metadata && authUser.user_metadata.full_name) || authUser.email,
      robloxUsername: (prof && prof.roblox_username) || '',
      role: (prof && prof.role) || 'customer',
      walletBalance: prof ? Number(prof.wallet_balance || 0) : 0,
      provider,
      signedInAt: new Date().toLocaleString('vi-VN')
    };
  }

  async function updateRobloxUsername(userId, robloxUsername) {
    return apiFetch(
      `/rest/v1/profiles?id=eq.${encodeURIComponent(userId)}`,
      {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ roblox_username: robloxUsername })
      },
      true
    );
  }

  // Database Operations
  async function fetchPackages() {
    const res = await apiFetch('/rest/v1/packages?select=*&order=sold.desc', { method: 'GET' }, true);
    if (!res.ok || !Array.isArray(res.data)) return null;
    return res.data.map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      robux: Number(p.robux),
      bonus: Number(p.bonus || 0),
      price: Number(p.price),
      originalPrice: Number(p.original_price || 0),
      deliveryTime: p.delivery_time,
      badge: p.badge,
      badgeType: p.badge_type || 'pink',
      featured: Boolean(p.featured),
      sold: Number(p.sold || 0),
      description: p.description || ''
    }));
  }

  async function fetchOrders() {
    const jwt = getStoredJwt();
    if (!jwt || !jwt.access_token) return [];
    const res = await apiFetch('/rest/v1/shop_orders?select=*&order=created_at.desc&limit=100', { method: 'GET' }, true);
    if (!res.ok || !Array.isArray(res.data)) return null;
    return res.data.map((o) => ({
      id: o.id,
      createdAt: o.created_at ? new Date(o.created_at).toLocaleString('vi-VN') : '',
      username: o.roblox_username,
      email: o.email || '',
      gamepassUrl: o.gamepass_url || '',
      paymentMethod: o.payment_method,
      status: o.status,
      items: Array.isArray(o.items) ? o.items : [],
      subtotal: Number(o.subtotal || 0),
      discount: Number(o.discount || 0),
      voucherCode: o.voucher_code || '',
      total: Number(o.total || 0),
      totalRobux: Number(o.total_robux || 0),
      gamepassPriceRequired: Number(o.gamepass_price_required || 0),
      giftCodes: Array.isArray(o.gift_codes) ? o.gift_codes : []
    }));
  }

  async function createSecureOrder({ username, email, gamepassUrl, paymentMethod, items, voucherCode }) {
    const res = await apiFetch(
      '/rest/v1/rpc/kh_create_secure_order',
      {
        method: 'POST',
        body: JSON.stringify({
          p_roblox_username: username,
          p_email: email || '',
          p_gamepass_url: gamepassUrl || '',
          p_payment_method: paymentMethod,
          p_items: items,
          p_voucher_code: voucherCode || ''
        })
      },
      true
    );
    if (!res.ok) return res;
    const o = res.data;
    return {
      ok: true,
      order: {
        id: o.id,
        createdAt: o.created_at ? new Date(o.created_at).toLocaleString('vi-VN') : '',
        username: o.roblox_username,
        email: o.email || '',
        gamepassUrl: o.gamepass_url || '',
        paymentMethod: o.payment_method,
        status: o.status,
        items: Array.isArray(o.items) ? o.items : items,
        subtotal: Number(o.subtotal || 0),
        discount: Number(o.discount || 0),
        voucherCode: o.voucher_code || '',
        total: Number(o.total || 0),
        totalRobux: Number(o.total_robux || 0),
        gamepassPriceRequired: Number(o.gamepass_price_required || 0),
        giftCodes: Array.isArray(o.gift_codes) ? o.gift_codes : []
      }
    };
  }

  async function adminUpdateOrderStatus(orderId, newStatus) {
    return apiFetch(
      '/rest/v1/rpc/kh_admin_update_order_status',
      {
        method: 'POST',
        body: JSON.stringify({ p_order_id: orderId, p_new_status: newStatus })
      },
      true
    );
  }

  async function adminAddPackage(pkg) {
    return apiFetch(
      '/rest/v1/packages',
      {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          id: pkg.id,
          name: pkg.name,
          category: pkg.category,
          robux: pkg.robux,
          bonus: pkg.bonus || 0,
          price: pkg.price,
          original_price: pkg.originalPrice || 0,
          delivery_time: pkg.deliveryTime,
          badge: pkg.badge || 'MỚI',
          badge_type: pkg.badgeType || 'pink',
          featured: Boolean(pkg.featured),
          description: pkg.description || ''
        })
      },
      true
    );
  }

  async function adminDeletePackage(pkgId) {
    return apiFetch(`/rest/v1/packages?id=eq.${encodeURIComponent(pkgId)}`, { method: 'DELETE' }, true);
  }

  async function adminCreditWallet(targetEmail, amount, note) {
    return apiFetch(
      '/rest/v1/rpc/kh_admin_credit_wallet',
      {
        method: 'POST',
        body: JSON.stringify({
          p_target_email: targetEmail,
          p_amount: Number(amount),
          p_note: note || 'Nạp tiền VietQR'
        })
      },
      true
    );
  }

  async function updatePasswordDirect(newPassword) {
    const res = await apiFetch(
      '/auth/v1/user',
      {
        method: 'PUT',
        body: JSON.stringify({ password: newPassword })
      },
      true
    );
    if (!res.ok) return { ok: false, error: res.error || 'Không thể cập nhật mật khẩu mới.' };
    return { ok: true };
  }

  // Live Support Chat with Read Receipts ("Đã xem")
  async function fetchChatMessages(threadId) {
    const res = await apiFetch(
      `/rest/v1/kh_support_messages?thread_id=eq.${encodeURIComponent(threadId)}&select=*&order=created_at.asc&limit=100`,
      { method: 'GET' },
      true
    );
    return res.ok && Array.isArray(res.data) ? res.data : [];
  }

  async function fetchAllChatMessagesAdmin() {
    const res = await apiFetch(
      '/rest/v1/kh_support_messages?select=*&order=created_at.asc&limit=300',
      { method: 'GET' },
      true
    );
    return res.ok && Array.isArray(res.data) ? res.data : [];
  }

  async function sendChatMessage({ threadId, userId, senderRole, senderName, message }) {
    return apiFetch(
      '/rest/v1/kh_support_messages',
      {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          thread_id: threadId,
          user_id: userId || null,
          sender_role: senderRole,
          sender_name: senderName || 'Khách hàng',
          message: String(message || '').trim()
        })
      },
      true
    );
  }

  async function adminMarkChatSeen(threadId) {
    return apiFetch(
      '/rest/v1/rpc/kh_admin_mark_chat_seen',
      {
        method: 'POST',
        body: JSON.stringify({ p_thread_id: threadId })
      },
      true
    );
  }

  // VietQR Auto Top-Up Requests
  async function createTopupRequest(userId, transferCode, expectedAmount) {
    return apiFetch(
      '/rest/v1/kh_topup_requests',
      {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({
          user_id: userId,
          transfer_code: transferCode,
          expected_amount: Number(expectedAmount),
          status: 'pending'
        })
      },
      true
    );
  }

  async function checkTopupStatus(transferCode) {
    const res = await apiFetch(
      `/rest/v1/kh_topup_requests?transfer_code=eq.${encodeURIComponent(transferCode)}&select=status,actual_amount,completed_at&limit=1`,
      { method: 'GET' },
      true
    );
    if (res.ok && Array.isArray(res.data) && res.data[0]) {
      return res.data[0];
    }
    return null;
  }

  global.KhangHySupabase = {
    getConfig,
    isConfigured,
    saveConfig,
    clearConfig,
    testConnection,
    captureOAuthHashIfPresent,
    startGoogleOAuthRedirect,
    signUpEmail,
    signInEmail,
    signOut,
    sendPasswordResetOtp,
    verifyResetOtpAndSetPassword,
    updatePasswordDirect,
    getCurrentProfile,
    updateRobloxUsername,
    fetchPackages,
    fetchOrders,
    createSecureOrder,
    adminUpdateOrderStatus,
    adminAddPackage,
    adminDeletePackage,
    adminCreditWallet,
    fetchChatMessages,
    fetchAllChatMessagesAdmin,
    sendChatMessage,
    adminMarkChatSeen,
    createTopupRequest,
    checkTopupStatus
  };
})(window);
