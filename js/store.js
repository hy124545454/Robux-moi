/* ==========================================================================
   Khang Hy Robux — Reactive Store + Encrypted Auth Vault (AES-GCM & PBKDF2)
   ========================================================================== */

(function (global) {
  const STORAGE_KEY = 'khanghy_robux_state_v2';
  const AUTH_VAULT_KEY = 'khanghy_robux_auth_vault_v2';
  const USERS_DB_KEY = 'khanghy_robux_users_v2';

  const Data = global.KhangHyData;
  const Sec = global.KhangHySecurity;
  const Supa = global.KhangHySupabase;

  function formatVND(amount) {
    return new Intl.NumberFormat('vi-VN').format(Math.round(amount || 0)) + 'đ';
  }

  function formatNumber(num) {
    return new Intl.NumberFormat('vi-VN').format(Math.round(num || 0));
  }

  function calcGamepassPrice(robuxNet) {
    if (!robuxNet || robuxNet <= 0) return 0;
    return Math.ceil(robuxNet / (1 - Data.RATES.robloxTaxRate));
  }

  function generateGiftCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const seg = () =>
      Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
    return `RBX-${seg()}-${seg()}-${seg()}`;
  }

  function generateOrderId() {
    return 'KH-' + Math.floor(100000 + Math.random() * 899999);
  }

  function getNowTimestamp() {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
  }

  function loadInitialState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          packages: Array.isArray(parsed.packages) && parsed.packages.length ? parsed.packages : [...Data.DEFAULT_PACKAGES],
          orders: Array.isArray(parsed.orders) ? parsed.orders : [...Data.DEFAULT_ORDERS],
          cart: Array.isArray(parsed.cart) ? parsed.cart : [],
          walletBalance: typeof parsed.walletBalance === 'number' ? parsed.walletBalance : 250000,
          rates: parsed.rates || { ...Data.RATES },
          appliedVoucher: parsed.appliedVoucher || '',
          currentUser: null,
          vaultEncrypted: Sec.hasSubtleCrypto(),
          cloudMode: Boolean(Supa && Supa.isConfigured())
        };
      }
    } catch (e) {
      console.warn('Could not read localStorage, using seed state:', e);
    }
    return {
      packages: [...Data.DEFAULT_PACKAGES],
      orders: [...Data.DEFAULT_ORDERS],
      cart: [],
      walletBalance: 250000,
      rates: { ...Data.RATES },
      appliedVoucher: '',
      currentUser: null,
      vaultEncrypted: Sec.hasSubtleCrypto(),
      cloudMode: Boolean(Supa && Supa.isConfigured())
    };
  }

  const state = loadInitialState();
  const listeners = new Set();

  function savePublicState() {
    try {
      const { currentUser, vaultEncrypted, ...publicPart } = state;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(publicPart));
    } catch (e) {
      console.warn('Could not persist public state:', e);
    }
  }

  async function saveEncryptedSession(userObj) {
    if (!userObj) {
      localStorage.removeItem(AUTH_VAULT_KEY);
      return;
    }
    try {
      const envelope = await Sec.encryptJSON(userObj);
      localStorage.setItem(AUTH_VAULT_KEY, JSON.stringify(envelope));
    } catch (e) {
      console.warn('Failed to encrypt session:', e);
    }
  }

  function loadUsersDb() {
    try {
      const raw = localStorage.getItem(USERS_DB_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveUsersDb(users) {
    try {
      localStorage.setItem(USERS_DB_KEY, JSON.stringify(users));
    } catch (e) {
      console.warn('Failed to save users db:', e);
    }
  }

  function notify() {
    savePublicState();
    listeners.forEach((fn) => fn(state));
  }

  const Store = {
    formatVND,
    formatNumber,
    calcGamepassPrice,
    generateGiftCode,

    async initAuthSession() {
      state.cloudMode = Boolean(Supa && Supa.isConfigured());
      if (state.cloudMode) {
        const hashRes = Supa.captureOAuthHashIfPresent();
        if (hashRes && hashRes.recovery) {
          state.pendingPasswordRecovery = true;
        }
        await this.syncFromCloud();
        return;
      }

      try {
        const raw = localStorage.getItem(AUTH_VAULT_KEY);
        if (!raw) return;
        const envelope = JSON.parse(raw);
        const decrypted = await Sec.decryptJSON(envelope);
        if (decrypted && decrypted.email) {
          state.currentUser = decrypted;
          state.vaultEncrypted = Boolean(envelope.encrypted);
          notify();
        }
      } catch (e) {
        console.warn('Could not decrypt stored session, clearing vault:', e);
        localStorage.removeItem(AUTH_VAULT_KEY);
      }
    },

    async syncFromCloud() {
      if (!Supa || !Supa.isConfigured()) {
        state.cloudMode = false;
        notify();
        return { ok: false, error: 'Chưa cấu hình Supabase Cloud.' };
      }

      state.cloudMode = true;
      const [profile, cloudPkgs, cloudOrders] = await Promise.all([
        Supa.getCurrentProfile(),
        Supa.fetchPackages(),
        Supa.fetchOrders()
      ]);

      if (profile) {
        const initials = (profile.name || 'KH')
          .split(/\s+/)
          .map((w) => w[0])
          .join('')
          .toUpperCase()
          .slice(0, 2);
        state.currentUser = {
          id: profile.id,
          provider: profile.provider,
          name: profile.name,
          email: profile.email,
          robloxUsername: profile.robloxUsername,
          role: profile.role,
          initials: initials || 'KH',
          sessionToken: 'supabase_jwt_verified',
          signedInAt: profile.signedInAt,
          encryption: 'Supabase Auth JWT + RLS PostgreSQL'
        };
        state.walletBalance = profile.walletBalance;
      } else {
        state.currentUser = null;
        state.walletBalance = 0;
      }

      if (Array.isArray(cloudPkgs) && cloudPkgs.length > 0) {
        state.packages = cloudPkgs;
      }
      if (Array.isArray(cloudOrders)) {
        state.orders = cloudOrders;
      }
      notify();
      return { ok: true };
    },

    async connectSupabaseCloud(url, anonKey) {
      const check = await Supa.testConnection(url, anonKey);
      if (!check.ok) return check;
      state.cloudMode = true;
      await this.syncFromCloud();
      return check;
    },

    async disconnectSupabaseCloud() {
      if (Supa) {
        await Supa.signOut();
        Supa.clearConfig();
      }
      state.cloudMode = false;
      state.currentUser = null;
      const fresh = loadInitialState();
      state.packages = fresh.packages;
      state.orders = fresh.orders;
      state.walletBalance = fresh.walletBalance;
      notify();
    },

    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },

    getState() {
      return state;
    },

    // ======================================================================
    // SECURE AUTHENTICATION (Google OAuth + PBKDF2-SHA256 Email/Password)
    // ======================================================================
    async loginWithGoogle({ name, email, robloxUsername }) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanName = String(name || '').trim() || cleanEmail.split('@')[0];
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return { ok: false, error: 'Email Google không hợp lệ.' };
      }

      const initials = cleanName
        .split(/\s+/)
        .map((w) => w[0])
        .join('')
        .toUpperCase()
        .slice(0, 2);

      const sessionUser = {
        id: 'google_' + cleanEmail,
        provider: 'google',
        name: cleanName,
        email: cleanEmail,
        robloxUsername: robloxUsername || '',
        initials: initials || 'GG',
        sessionToken: Sec.generateSessionToken(),
        signedInAt: getNowTimestamp(),
        encryption: Sec.hasSubtleCrypto() ? 'AES-GCM-256 + Google OAuth 2.0' : 'Google OAuth 2.0'
      };

      state.currentUser = sessionUser;
      await saveEncryptedSession(sessionUser);
      notify();
      return { ok: true, user: sessionUser };
    },

    async registerWithEmail({ name, email, password, robloxUsername }) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanName = String(name || '').trim();
      if (!cleanName || cleanName.length < 2) {
        return { ok: false, error: 'Vui lòng nhập tên hiển thị (tối thiểu 2 ký tự).' };
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return { ok: false, error: 'Địa chỉ email không hợp lệ.' };
      }
      if (!password || password.length < 8) {
        return { ok: false, error: 'Mật khẩu phải có tối thiểu 8 ký tự để đảm bảo an toàn.' };
      }

      if (state.cloudMode && Supa) {
        const res = await Supa.signUpEmail(cleanEmail, password, cleanName, String(robloxUsername || '').trim());
        if (!res.ok) return res;
        if (res.needsEmailConfirm) {
          return {
            ok: true,
            needsEmailConfirm: true,
            user: { name: cleanName, email: cleanEmail }
          };
        }
        await this.syncFromCloud();
        return { ok: true, user: state.currentUser || { name: cleanName, email: cleanEmail } };
      }

      const users = loadUsersDb();
      if (users.some((u) => u.email === cleanEmail)) {
        return { ok: false, error: 'Email này đã được đăng ký. Vui lòng chuyển sang Đăng nhập.' };
      }

      // Hash password with salted PBKDF2-SHA256 (100,000 iterations) — plaintext is NEVER stored
      const hashed = await Sec.hashPassword(password);
      const record = {
        id: 'local_' + Date.now(),
        name: cleanName,
        email: cleanEmail,
        robloxUsername: String(robloxUsername || '').trim(),
        passwordSalt: hashed.salt,
        passwordHash: hashed.hash,
        hashAlgo: hashed.algo,
        createdAt: getNowTimestamp()
      };
      users.push(record);
      saveUsersDb(users);

      const sessionUser = {
        id: record.id,
        provider: 'email',
        name: record.name,
        email: record.email,
        robloxUsername: record.robloxUsername,
        initials: record.name.slice(0, 2).toUpperCase(),
        sessionToken: Sec.generateSessionToken(),
        signedInAt: getNowTimestamp(),
        encryption: `${hashed.algo} + AES-GCM-256`
      };

      state.currentUser = sessionUser;
      await saveEncryptedSession(sessionUser);
      notify();
      return { ok: true, user: sessionUser };
    },

    async loginWithEmail({ email, password }) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (state.cloudMode && Supa) {
        const res = await Supa.signInEmail(cleanEmail, password);
        if (!res.ok) return res;
        await this.syncFromCloud();
        return { ok: true, user: state.currentUser || { name: cleanEmail, email: cleanEmail } };
      }

      const users = loadUsersDb();
      const found = users.find((u) => u.email === cleanEmail);
      if (!found) {
        return { ok: false, error: 'Email hoặc mật khẩu không chính xác.' };
      }

      const matched = await Sec.verifyPassword(password, found.passwordSalt, found.passwordHash);
      if (!matched) {
        return { ok: false, error: 'Email hoặc mật khẩu không chính xác.' };
      }

      const sessionUser = {
        id: found.id,
        provider: 'email',
        name: found.name,
        email: found.email,
        robloxUsername: found.robloxUsername || '',
        initials: found.name.slice(0, 2).toUpperCase(),
        sessionToken: Sec.generateSessionToken(),
        signedInAt: getNowTimestamp(),
        encryption: `${found.hashAlgo} + AES-GCM-256`
      };

      state.currentUser = sessionUser;
      await saveEncryptedSession(sessionUser);
      notify();
      return { ok: true, user: sessionUser };
    },

    async updateProfileRobloxUsername(robloxUsername) {
      if (!state.currentUser) return { ok: false, error: 'Bạn chưa đăng nhập.' };
      const check = Sec.validateRobloxUsername(robloxUsername);
      if (!check.valid) return { ok: false, error: check.message };

      if (state.cloudMode && Supa) {
        const res = await Supa.updateRobloxUsername(state.currentUser.id, check.value);
        if (!res.ok) return res;
      }

      state.currentUser.robloxUsername = check.value;
      if (!state.cloudMode) {
        await saveEncryptedSession(state.currentUser);
      }
      notify();
      return { ok: true };
    },

    async logout() {
      if (state.cloudMode && Supa) {
        await Supa.signOut();
        state.walletBalance = 0;
      }
      state.currentUser = null;
      await saveEncryptedSession(null);
      notify();
    },

    async requestPasswordResetOtp(email) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        return { ok: false, error: 'Địa chỉ Gmail / Email không hợp lệ.' };
      }

      if (state.cloudMode && Supa) {
        const res = await Supa.sendPasswordResetOtp(cleanEmail);
        if (!res.ok) return res;
        return { ok: true, mode: 'cloud' };
      }

      // Local Demo fallback OTP
      const users = loadUsersDb();
      const found = users.find((u) => u.email === cleanEmail);
      if (!found) {
        return { ok: false, error: 'Không tìm thấy tài khoản với email này.' };
      }
      const demoOtp = String(Math.floor(100000 + Math.random() * 900000));
      sessionStorage.setItem('khanghy_demo_otp', JSON.stringify({ email: cleanEmail, otp: demoOtp, exp: Date.now() + 300000 }));
      return { ok: true, mode: 'demo', demoOtp };
    },

    async confirmPasswordResetOtp(email, otpCode, newPassword) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanOtp = String(otpCode || '').trim();
      if (!cleanOtp || cleanOtp.length < 6) {
        return { ok: false, error: 'Vui lòng nhập đủ mã OTP gồm 6 chữ số.' };
      }
      if (!newPassword || newPassword.length < 8) {
        return { ok: false, error: 'Mật khẩu mới phải có tối thiểu 8 ký tự.' };
      }

      if (state.cloudMode && Supa) {
        const res = await Supa.verifyResetOtpAndSetPassword(cleanEmail, cleanOtp, newPassword);
        if (!res.ok) return res;
        await this.syncFromCloud();
        return { ok: true };
      }

      // Local Demo fallback verification
      try {
        const saved = JSON.parse(sessionStorage.getItem('khanghy_demo_otp') || '{}');
        if (saved.email !== cleanEmail || saved.otp !== cleanOtp || Date.now() > saved.exp) {
          return { ok: false, error: 'Mã OTP không đúng hoặc đã hết hạn.' };
        }
        const users = loadUsersDb();
        const found = users.find((u) => u.email === cleanEmail);
        if (!found) return { ok: false, error: 'Không tìm thấy tài khoản.' };
        const hashed = await Sec.hashPassword(newPassword);
        found.passwordSalt = hashed.salt;
        found.passwordHash = hashed.hash;
        found.hashAlgo = hashed.algo;
        saveUsersDb(users);
        sessionStorage.removeItem('khanghy_demo_otp');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Không thể xác minh mã OTP.' };
      }
    },

    async wipeAllPersonalData() {
      localStorage.removeItem(AUTH_VAULT_KEY);
      localStorage.removeItem(USERS_DB_KEY);
      localStorage.removeItem('khanghy_vault_key_v1');
      state.currentUser = null;
      state.cart = [];
      state.appliedVoucher = '';
      notify();
    },

    // ======================================================================
    // CART OPERATIONS
    // ======================================================================
    addToCart(item) {
      const existing = state.cart.find((c) => c.id === item.id);
      if (existing) {
        existing.qty += 1;
      } else {
        state.cart.push({
          id: item.id,
          name: item.name,
          category: item.category,
          robux: item.robux + (item.bonus || 0),
          price: item.price,
          gameName: item.gameName || '',
          gamepassUrl: item.gamepassUrl || '',
          iconUrl: item.iconUrl || '',
          qty: 1
        });
      }
      notify();
    },

    updateCartQty(id, delta) {
      const idx = state.cart.findIndex((c) => c.id === id);
      if (idx === -1) return;
      state.cart[idx].qty += delta;
      if (state.cart[idx].qty <= 0) {
        state.cart.splice(idx, 1);
      }
      notify();
    },

    removeFromCart(id) {
      state.cart = state.cart.filter((c) => c.id !== id);
      notify();
    },

    clearCart() {
      state.cart = [];
      state.appliedVoucher = '';
      notify();
    },

    getCartTotals(voucherCodeOverride) {
      const subtotal = state.cart.reduce((sum, item) => sum + item.price * item.qty, 0);
      const totalRobux = state.cart.reduce((sum, item) => sum + item.robux * item.qty, 0);
      const totalQty = state.cart.reduce((sum, item) => sum + item.qty, 0);
      const gamepassRobux = state.cart
        .filter((i) => i.category === 'gamepass' || i.category === 'combo')
        .reduce((sum, item) => sum + item.robux * item.qty, 0);
      const hasGiftCard = state.cart.some((i) => i.category === 'giftcard');
      const hasGamepass = gamepassRobux > 0;
      const hasGamepassGift = state.cart.some((i) => i.category === 'gamepass_gift');

      const code = (voucherCodeOverride !== undefined ? voucherCodeOverride : state.appliedVoucher || '')
        .trim()
        .toUpperCase();

      let discount = 0;
      let voucherValid = false;
      let voucherMessage = '';

      if (code) {
        const v = Data.VOUCHERS.find((x) => x.code === code);
        if (!v) {
          voucherMessage = 'Mã giảm giá không tồn tại.';
        } else if (subtotal < v.minOrder) {
          voucherMessage = `Đơn tối thiểu ${formatVND(v.minOrder)} để dùng mã ${v.code}.`;
        } else {
          voucherValid = true;
          if (v.type === 'percent') {
            discount = Math.min(Math.round((subtotal * v.value) / 100), v.maxDiscount || Infinity);
          } else {
            discount = v.value;
          }
          voucherMessage = `Đã áp dụng ${v.code}: -${formatVND(discount)}`;
        }
      }

      const total = Math.max(0, subtotal - discount);
      return {
        subtotal,
        discount,
        total,
        totalRobux,
        totalQty,
        hasGiftCard,
        hasGamepass,
        hasGamepassGift,
        gamepassPriceRequired: calcGamepassPrice(gamepassRobux),
        voucherCode: voucherValid ? code : '',
        voucherValid,
        voucherMessage
      };
    },

    setVoucher(code) {
      state.appliedVoucher = (code || '').trim().toUpperCase();
      notify();
    },

    topUpWallet(amount) {
      if (!amount || amount <= 0) return;
      state.walletBalance += amount;
      notify();
    },

    // ======================================================================
    // ORDER OPERATIONS
    // ======================================================================
    async createOrder({ username, email, gamepassUrl, paymentMethod }) {
      const totals = this.getCartTotals();
      if (state.cart.length === 0) {
        return { ok: false, error: 'Giỏ hàng đang trống.' };
      }

      const userCheck = Sec.validateRobloxUsername(username);
      if (!userCheck.valid) {
        return { ok: false, error: userCheck.message };
      }

      const urlCheck = Sec.validateGamepassUrl(gamepassUrl);
      if (!urlCheck.valid) {
        return { ok: false, error: urlCheck.message };
      }

      // Chỉ cho phép thanh toán bằng số dư hiện có trong tài khoản (wallet)
      const effectiveMethod = 'wallet';

      // Cloud Mode: Execute ACID RPC create_secure_order on Supabase PostgreSQL!
      if (state.cloudMode && Supa) {
        const rpcRes = await Supa.createSecureOrder({
          username: userCheck.value,
          email: (email || (state.currentUser ? state.currentUser.email : '')).trim(),
          gamepassUrl: urlCheck.value,
          paymentMethod: effectiveMethod,
          items: state.cart.map((i) => ({ ...i })),
          voucherCode: totals.voucherCode
        });
        if (!rpcRes.ok) return rpcRes;
        state.cart = [];
        state.appliedVoucher = '';
        // Automatically push new order to Discord Bot 1 (with 3 interactive buttons) & Bot 2 (log channel)
        fetch('/api/discord/notify-order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ order: rpcRes.order })
        }).catch(() => {});
        await this.syncFromCloud();
        return { ok: true, order: rpcRes.order };
      }

      if (state.walletBalance < totals.total) {
        return {
          ok: false,
          error: `Số dư tài khoản không đủ (hiện có ${formatVND(state.walletBalance)}, cần ${formatVND(totals.total)}). Vui lòng nạp thêm qua Ngân hàng hoặc Thẻ cào!`
        };
      }

      const isPaidImmediately = true;
      const giftCodes = [];

      if (isPaidImmediately) {
        state.walletBalance -= totals.total;
        state.cart.forEach((item) => {
          if (item.category === 'giftcard') {
            for (let i = 0; i < item.qty; i++) {
              giftCodes.push(generateGiftCode());
            }
          }
        });
      }

      // Mọi đơn hàng mới tạo luôn ở trạng thái "Chưa xử lý" (pending) chờ Admin duyệt trên Discord/Web
      const initialStatus = 'pending';

      const order = {
        id: generateOrderId(),
        createdAt: getNowTimestamp(),
        username: userCheck.value,
        email: (email || (state.currentUser ? state.currentUser.email : '')).trim(),
        accountEmail: state.currentUser ? state.currentUser.email : '',
        gamepassUrl: urlCheck.value,
        paymentMethod,
        status: initialStatus,
        items: state.cart.map((i) => ({ ...i })),
        subtotal: totals.subtotal,
        discount: totals.discount,
        voucherCode: totals.voucherCode,
        total: totals.total,
        totalRobux: totals.totalRobux,
        gamepassPriceRequired: totals.gamepassPriceRequired,
        giftCodes
      };

      state.orders.unshift(order);

      order.items.forEach((item) => {
        const pkg = state.packages.find((p) => p.id === item.id);
        if (pkg) pkg.sold = (pkg.sold || 0) + item.qty;
      });

      state.cart = [];
      state.appliedVoucher = '';
      notify();

      // Push new order to Discord Bot 1 & Bot 2
      fetch('/api/discord/notify-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ order })
      }).catch(() => {});

      return { ok: true, order };
    },

    confirmOrderPayment(orderId) {
      const order = state.orders.find((o) => o.id === orderId);
      if (!order || order.status !== 'pending') return null;

      const isOnlyGiftCard = order.items.every((i) => i.category === 'giftcard');
      if (isOnlyGiftCard) {
        order.status = 'completed';
        order.giftCodes = [];
        order.items.forEach((item) => {
          for (let i = 0; i < item.qty; i++) {
            order.giftCodes.push(generateGiftCode());
          }
        });
      } else {
        order.status = 'processing';
      }
      notify();
      return order;
    },

    async updateOrderStatus(orderId, newStatus) {
      if (state.cloudMode && Supa) {
        const res = await Supa.adminUpdateOrderStatus(orderId, newStatus);
        if (res.ok) await this.syncFromCloud();
        return res;
      }
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) return { ok: false, error: 'Không tìm thấy đơn hàng.' };
      order.status = newStatus;
      if (newStatus === 'completed' && order.giftCodes.length === 0) {
        order.items.forEach((item) => {
          if (item.category === 'giftcard') {
            for (let i = 0; i < item.qty; i++) {
              order.giftCodes.push(generateGiftCode());
            }
          }
        });
      }
      notify();
      return { ok: true };
    },

    // Admin Package CRUD
    async addPackage(pkgInput) {
      const newPkg = {
        id: 'pkg-custom-' + Date.now(),
        name: pkgInput.name.trim(),
        category: pkgInput.category,
        robux: Number(pkgInput.robux),
        bonus: Number(pkgInput.bonus || 0),
        price: Number(pkgInput.price),
        originalPrice: Number(pkgInput.originalPrice || Math.round(pkgInput.price * 1.18)),
        deliveryTime:
          pkgInput.category === 'giftcard'
            ? 'Giao mã tự động 10 giây'
            : pkgInput.category === 'instant'
            ? 'Nhận ngay 1 - 3 phút'
            : '5 - 15 phút (120h pending)',
        badge: pkgInput.badge || 'MỚI',
        badgeType: pkgInput.category === 'giftcard' ? 'violet' : pkgInput.category === 'instant' ? 'sky' : 'pink',
        featured: Boolean(pkgInput.featured),
        sold: 0,
        description: pkgInput.description || 'Gói Robux chính hãng an toàn, bảo hành 100% tại Khang Hy Robux.'
      };
      if (state.cloudMode && Supa) {
        const res = await Supa.adminAddPackage(newPkg);
        if (!res.ok) return res;
        await this.syncFromCloud();
        return { ok: true, pkg: newPkg };
      }
      state.packages.unshift(newPkg);
      notify();
      return { ok: true, pkg: newPkg };
    },

    async deletePackage(pkgId) {
      if (state.cloudMode && Supa) {
        const res = await Supa.adminDeletePackage(pkgId);
        if (!res.ok) return res;
        await this.syncFromCloud();
        return { ok: true };
      }
      state.packages = state.packages.filter((p) => p.id !== pkgId);
      notify();
      return { ok: true };
    },

    resetDemoData() {
      localStorage.removeItem(STORAGE_KEY);
      state.packages = [...Data.DEFAULT_PACKAGES];
      state.orders = [...Data.DEFAULT_ORDERS];
      state.cart = [];
      state.walletBalance = 250000;
      state.appliedVoucher = '';
      notify();
    }
  };

  global.KhangHyStore = Store;
})(window);
