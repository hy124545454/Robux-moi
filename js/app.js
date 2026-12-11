/* ==========================================================================
   Khang Hy Robux — Interactive UI Controller (Hello Kitty Theme + Auth)
   ========================================================================== */

(function (global) {
  const Data = global.KhangHyData;
  const Store = global.KhangHyStore;
  const Sec = global.KhangHySecurity;
  const Scanner = global.KhangHyRobloxScanner;
  const Supa = global.KhangHySupabase;

  const uiState = {
    activeView: 'store',
    category: 'all',
    searchQuery: '',
    sortBy: 'popular',
    calcMethod: 'gamepass',
    calcRobux: 1000,
    orderFilterStatus: 'all',
    orderSearch: '',
    checkoutPaymentMethod: 'wallet',
    walletTopupTab: 'bank', // 'bank' | 'card'
    walletBankAmount: 100000,
    activeTopupCode: '',
    topupPollTimer: null,
    authTab: 'login', // 'login' | 'register' | 'google'
    qrCountdownInterval: null,
    selectedScannedUser: '',
    selectedScannedGamepassUrl: '',
    // Any-Game Gamepass Shop state
    gpShopGames: [],
    gpShopSelectedGame: null,
    gpShopPasses: [],
    gpShopFilterText: '',
    gpShopPriceRange: 'all',
    gpShopOnlyForSale: true,
    gpShopSort: 'default',
    homeCatQuery: '',
    topRobuxPeriod: 'month',
    chatOpen: false,
    chatPollTimer: null,
    adminSelectedThreadId: ''
  };

  const BANK_CONFIG = {
    bankId: 'MB', // Mã ngân hàng VietQR (MB, VCB, TCB, ACB, BIDV, TPB...)
    bankName: 'MB Bank (Quân Đội)',
    accountNo: '888866669999',
    accountName: 'KHANG HY ROBUX VN'
  };

  const CATEGORY_LABELS = {
    gamepass: 'Gamepass 120h',
    gamepass_gift: 'Gift Gamepass',
    instant: 'Chính hãng',
    giftcard: 'Gift Card',
    combo: 'Combo / Premium'
  };

  const STATUS_META = {
    pending: { label: 'Chưa xử lý', badge: 'badge-amber' },
    processing: { label: 'Đang xử lý', badge: 'badge-sky' },
    completed: { label: 'Hoàn thành', badge: 'badge-mint' },
    cancelled: { label: 'Đã hủy', badge: 'badge-red' }
  };

  const PAYMENT_LABELS = {
    vietqr: 'Chuyển khoản VietQR',
    momo: 'Ví MoMo',
    wallet: 'Ví Khang Hy Robux',
    card: 'Thẻ cào điện thoại'
  };

  const GOOGLE_LOGO_SVG = `
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
    </svg>
  `;

  function showToast(message, isError = false) {
    const stack = document.getElementById('toastStack');
    const el = document.createElement('div');
    el.className = 'toast' + (isError ? ' error' : '');
    el.innerHTML = `
      <span style="color: ${isError ? '#e11d48' : '#ff2e63'}; font-size: 1.05rem;">${isError ? '✕' : '🎀'}</span>
      <span>${Sec.escapeHtml(message)}</span>
    `;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateY(8px)';
      el.style.transition = 'all 220ms ease';
      setTimeout(() => el.remove(), 240);
    }, 3200);
  }

  async function copyToClipboard(text, label) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      showToast(`Đã sao chép ${label || text}!`);
    } catch {
      showToast(`Mã của bạn: ${text}`);
    }
  }

  function buildQrSvg(seedText) {
    let hash = 2166136261;
    for (let i = 0; i < seedText.length; i++) {
      hash ^= seedText.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const size = 21;
    let rects = '';
    const isFinder = (r, c) =>
      (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        let fill = false;
        if (isFinder(r, c)) {
          const lr = r >= size - 7 ? r - (size - 7) : r;
          const lc = c >= size - 7 ? c - (size - 7) : c;
          fill =
            lr === 0 ||
            lr === 6 ||
            lc === 0 ||
            lc === 6 ||
            (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4);
        } else {
          hash = (Math.imul(hash, 1664525) + 1013904223) >>> 0;
          fill = (hash & 7) < 4;
        }
        if (fill) {
          rects += `<rect x="${c}" y="${r}" width="1" height="1" fill="#3d182b"/>`;
        }
      }
    }
    return `<svg viewBox="0 0 ${size} ${size}" width="172" height="172" shape-rendering="crispEdges">${rects}</svg>`;
  }

  // ========================================================================
  // NAVIGATION & MODALS
  // ========================================================================
  function switchView(viewName) {
    uiState.activeView = viewName;
    document.querySelectorAll('.view-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === 'view-' + viewName);
    });
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.view === viewName);
    });
    document.getElementById('navLinks').classList.remove('mobile-open');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    renderAll();
  }

  function openCartDrawer() {
    document.getElementById('overlay').classList.add('open');
    document.getElementById('cartDrawer').classList.add('open');
    renderCartDrawer();
  }

  function closeAllOverlays() {
    document.getElementById('overlay').classList.remove('open');
    document.getElementById('cartDrawer').classList.remove('open');
    document.querySelectorAll('.modal').forEach((m) => m.classList.remove('open'));
    if (uiState.qrCountdownInterval) {
      clearInterval(uiState.qrCountdownInterval);
      uiState.qrCountdownInterval = null;
    }
    if (uiState.topupPollTimer) {
      clearInterval(uiState.topupPollTimer);
      uiState.topupPollTimer = null;
    }
  }

  function openModal(modalId) {
    document.getElementById('cartDrawer').classList.remove('open');
    document.querySelectorAll('.modal').forEach((m) => m.classList.remove('open'));
    document.getElementById('overlay').classList.add('open');
    document.getElementById(modalId).classList.add('open');
  }

  // ========================================================================
  // RENDERERS
  // ========================================================================
  function renderTicker() {
    const el = document.getElementById('liveTickerInner');
    if (!el) return;
    const items = [...Data.LIVE_TICKER, ...Data.LIVE_TICKER];
    el.innerHTML = items
      .map(
        (t) => `
        <span class="ticker-item">
          <span class="ticker-dot"></span>
          <strong>${Sec.escapeHtml(t.user)}</strong> vừa mua
          <span class="ticker-robux">${Sec.escapeHtml(t.robux)}</span>
          (${Sec.escapeHtml(t.method)}) • ${Sec.escapeHtml(t.time)}
        </span>`
      )
      .join('');
  }

  function renderHeaderState() {
    const state = Store.getState();
    const totals = Store.getCartTotals();
    const navWallet = document.getElementById('navWalletBalance');
    if (navWallet) navWallet.textContent = Store.formatVND(state.walletBalance);
    const modalWallet = document.getElementById('walletModalBalance');
    if (modalWallet) modalWallet.textContent = Store.formatVND(state.walletBalance);
    document.getElementById('cartBadge').textContent = totals.totalQty;

    const authContainer = document.getElementById('navAuthContainer');
    if (state.currentUser) {
      const u = state.currentUser;
      authContainer.innerHTML = `
        <button class="user-pill" id="openProfileBtn" title="Hồ sơ & Trung tâm Bảo mật (${Sec.escapeHtml(Sec.maskEmail(u.email))})">
          <span class="user-avatar-circle">${Sec.escapeHtml(u.initials || 'KH')}</span>
          <span>${Sec.escapeHtml(u.name)}</span>
          ${u.provider === 'google' ? '<span style="font-size: 0.72rem; color: #059669;">✓</span>' : ''}
        </button>
      `;
    } else {
      authContainer.innerHTML = `
        <button class="auth-nav-btn" id="openLoginBtn">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
            <circle cx="12" cy="7" r="4"></circle>
          </svg>
          <span>Đăng nhập</span>
        </button>
      `;
    }
  }

  function renderCalculator() {
    const state = Store.getState();
    const method = uiState.calcMethod === 'giftcard' ? 'instant' : uiState.calcMethod;
    const rate = state.rates[method] || 135;
    const robux = Math.max(100, Math.min(50000, Number(uiState.calcRobux) || 100));
    const totalVnd = robux * rate;
    const gpPrice = Store.calcGamepassPrice(robux);

    const rateTag = document.getElementById('calcRateTag');
    const modeLabel = document.getElementById('calcModeLabel');
    const netOut = document.getElementById('calcNetOut');
    const gpPriceOut = document.getElementById('calcGpPriceOut');
    const totalVndEl = document.getElementById('calcTotalVnd');
    const gpRow = document.getElementById('calcGamepassRow');
    const taxHint = document.getElementById('calcGamepassTaxHint');
    const taxNetInline = document.getElementById('calcTaxNetInline');
    const taxGpInline = document.getElementById('calcTaxGpInline');
    const wsWallet = document.getElementById('wsWalletDisplay');
    const wsUser = document.getElementById('wsReceiptUser');
    const vndInput = document.getElementById('calcVndInput');

    if (rateTag) rateTag.textContent = `${Store.formatNumber(rate * 1000)}đ / 1.000 R$`;
    if (modeLabel) {
      modeLabel.textContent =
        uiState.calcMethod === 'gamepass'
          ? 'Robux 120h'
          : uiState.calcMethod === 'giftcard'
          ? 'Gift Card'
          : 'Chính hãng';
    }
    if (netOut) netOut.textContent = `${Store.formatNumber(robux)} R$`;
    if (gpPriceOut) gpPriceOut.textContent = `${Store.formatNumber(gpPrice)} R$`;
    if (totalVndEl) totalVndEl.textContent = Store.formatVND(totalVnd);
    if (gpRow) gpRow.style.display = uiState.calcMethod === 'gamepass' ? 'flex' : 'none';
    if (taxHint) taxHint.style.display = uiState.calcMethod === 'gamepass' ? 'block' : 'none';
    if (taxNetInline) taxNetInline.textContent = `${Store.formatNumber(robux)} R$`;
    if (taxGpInline) taxGpInline.textContent = `${Store.formatNumber(gpPrice)} R$`;
    if (wsWallet) wsWallet.textContent = Store.formatVND(state.walletBalance);
    if (wsUser) {
      wsUser.textContent =
        uiState.selectedScannedUser ||
        (state.currentUser && state.currentUser.robloxUsername) ||
        'Chưa chọn';
    }
    if (vndInput && !vndInput.matches(':focus')) {
      vndInput.value = totalVnd;
    }

    document.querySelectorAll('[data-calc-method]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.calcMethod === uiState.calcMethod);
    });
  }

  function renderLunarHomeSections() {
    // 1. TOP Depositors
    const topDepEl = document.getElementById('topDepositorsList');
    if (topDepEl && Data.TOP_DEPOSITORS) {
      topDepEl.innerHTML = Data.TOP_DEPOSITORS.map(
        (d) => `
          <div class="rank-row">
            <div style="display: flex; align-items: center; gap: 10px;">
              <span class="rank-badge ${d.rank <= 3 ? 'rank-' + d.rank : 'rank-other'}">${d.rank}</span>
              <span>${Sec.escapeHtml(d.user)}</span>
            </div>
            <strong style="color: var(--kitty-red); font-family: var(--font-mono);">+${Store.formatVND(d.amount)}</strong>
          </div>
        `
      ).join('');
    }

    // 2. 4-Column Robux - Gamepass Category Grid
    const catGrid = document.getElementById('homeCategoriesGrid');
    if (catGrid && Data.HOMEPAGE_CATEGORIES) {
      const q = uiState.homeCatQuery.trim().toLowerCase();
      const cats = Data.HOMEPAGE_CATEGORIES.filter(
        (c) => !q || c.title.toLowerCase().includes(q) || c.subtitle.toLowerCase().includes(q)
      );
      if (!cats.length) {
        catGrid.innerHTML = `
          <div class="empty-state" style="grid-column: 1 / -1;">
            <p style="font-weight: 800;">Không tìm thấy nhóm Robux / Gamepass phù hợp.</p>
          </div>`;
      } else {
        catGrid.innerHTML = cats
          .map(
            (c) => `
            <article class="cat-service-card">
              <div class="cat-card-banner" style="background: ${c.gradient};">
                <span class="badge" style="background: rgba(255,255,255,0.22); color: #fff; width: fit-content;">${Sec.escapeHtml(c.tag)}</span>
                <div style="font-size: 0.78rem; font-weight: 700; opacity: 0.92;">${Sec.escapeHtml(c.sold)}</div>
                <span class="cat-card-banner-icon">${c.icon}</span>
              </div>
              <div class="cat-card-body">
                <div>
                  <h3 style="font-size: 1rem; font-weight: 800; margin-bottom: 4px;">${Sec.escapeHtml(c.title)}</h3>
                  <p style="font-size: 0.78rem; font-weight: 600; color: var(--text-secondary); margin-bottom: 8px;">${Sec.escapeHtml(c.subtitle)}</p>
                  <div class="cat-card-status">● Sẵn Sàng</div>
                </div>
                <button class="btn btn-primary btn-sm btn-block" data-cat-action="${c.actionType}" data-cat-val="${Sec.escapeHtml(c.actionValue)}">
                  XEM TẤT CẢ →
                </button>
              </div>
            </article>
          `
          )
          .join('');
      }
    }

    // 3. Customer Reviews
    const revGrid = document.getElementById('customerReviewsGrid');
    if (revGrid && Data.CUSTOMER_REVIEWS && !revGrid.dataset.rendered) {
      revGrid.dataset.rendered = 'true';
      revGrid.innerHTML = Data.CUSTOMER_REVIEWS.map(
        (r) => `
          <article class="review-card">
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px;">
              <strong>${Sec.escapeHtml(r.user)}</strong>
              <span class="badge badge-mint">✓ Đã mua hàng</span>
            </div>
            <div style="font-size: 0.78rem; color: #d97706;">${'★'.repeat(r.stars)} <span style="color: var(--text-muted);">• ${Sec.escapeHtml(r.time)}</span></div>
            <div style="font-size: 0.78rem; font-weight: 800; color: var(--kitty-red);">Đơn hàng: ${Sec.escapeHtml(r.item)}</div>
            <p style="font-size: 0.83rem; font-weight: 600; color: var(--text-secondary);">"${Sec.escapeHtml(r.comment)}"</p>
          </article>
        `
      ).join('');
    }

    // 4. Dark Activity Panels (Top Robux Buyers + Recent Orders + Recent Topups)
    const topRobuxEl = document.getElementById('topRobuxList');
    if (topRobuxEl && Data.TOP_ROBUX_BUYERS) {
      const list = Data.TOP_ROBUX_BUYERS[uiState.topRobuxPeriod] || Data.TOP_ROBUX_BUYERS.month;
      topRobuxEl.innerHTML = list
        .map(
          (item) => `
          <div class="dark-feed-row">
            <div style="display: flex; align-items: center; gap: 9px;">
              <span class="rank-badge ${item.rank <= 3 ? 'rank-' + item.rank : 'rank-other'}">${item.rank}</span>
              <strong>${Sec.escapeHtml(item.user)}</strong>
            </div>
            <strong style="color: #ff85b3; font-family: var(--font-mono);">${Store.formatNumber(item.robux)} R$</strong>
          </div>
        `
        )
        .join('');
    }

    const recentOrdersEl = document.getElementById('recentOrdersFeed');
    if (recentOrdersEl) {
      const orders = Store.getState().orders.slice(0, 7);
      recentOrdersEl.innerHTML = orders
        .map((o) => {
          const maskedUser = o.username.length > 4 ? o.username.slice(0, 4) + '***' : o.username + '***';
          return `
            <div class="dark-feed-row">
              <div>
                <strong>${Sec.escapeHtml(maskedUser)}</strong>
                <div style="font-size: 0.73rem; color: #f9a8d4;">${Sec.escapeHtml(o.createdAt)}</div>
              </div>
              <div style="text-align: right;">
                <strong style="color: #34d399; font-family: var(--font-mono);">${Store.formatNumber(o.totalRobux)} R$</strong>
                <div style="font-size: 0.72rem; color: #fbcfe8;">${Store.formatVND(o.total)}</div>
              </div>
            </div>
          `;
        })
        .join('');
    }

    const recentTopupsEl = document.getElementById('recentTopupsFeed');
    if (recentTopupsEl && Data.RECENT_TOPUPS) {
      recentTopupsEl.innerHTML = Data.RECENT_TOPUPS.map(
        (t) => `
          <div class="dark-feed-row">
            <div>
              <strong>${Sec.escapeHtml(t.user)}</strong>
              <span class="badge badge-sky" style="margin-left: 5px;">${Sec.escapeHtml(t.method)}</span>
              <div style="font-size: 0.72rem; color: #f9a8d4;">${Sec.escapeHtml(t.time)}</div>
            </div>
            <strong style="color: #34d399; font-family: var(--font-mono);">+${Store.formatVND(t.amount)}</strong>
          </div>
        `
      ).join('');
    }
  }

  function renderPackages() {
    const grid = document.getElementById('packagesGrid');
    const state = Store.getState();
    let list = [...state.packages];

    if (uiState.category !== 'all') {
      list = list.filter((p) => p.category === uiState.category);
    }

    if (uiState.searchQuery.trim()) {
      const q = uiState.searchQuery.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          String(p.robux).includes(q)
      );
    }

    if (uiState.sortBy === 'price-asc') {
      list.sort((a, b) => a.price - b.price);
    } else if (uiState.sortBy === 'price-desc') {
      list.sort((a, b) => b.price - a.price);
    } else if (uiState.sortBy === 'robux-desc') {
      list.sort((a, b) => b.robux + (b.bonus || 0) - (a.robux + (a.bonus || 0)));
    } else {
      list.sort((a, b) => (b.sold || 0) - (a.sold || 0));
    }

    if (!list.length) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <p style="font-size: 1rem; font-weight: 800; margin-bottom: 6px;">Không tìm thấy gói Robux phù hợp</p>
          <p style="font-size: 0.86rem;">Hãy thử từ khóa khác hoặc dùng bộ tính giá tùy chỉnh phía trên nhé!</p>
        </div>`;
      return;
    }

    grid.innerHTML = list
      .map((pkg) => {
        const discountPct =
          pkg.originalPrice && pkg.originalPrice > pkg.price
            ? Math.round(((pkg.originalPrice - pkg.price) / pkg.originalPrice) * 100)
            : 0;
        const unitPrice = Math.round(pkg.price / Math.max(1, pkg.robux + (pkg.bonus || 0)));
        return `
          <article class="pkg-card ${pkg.featured ? 'featured' : ''}">
            <div>
              <div class="pkg-badges">
                <span class="badge badge-${pkg.badgeType || 'pink'}">${Sec.escapeHtml(pkg.badge || CATEGORY_LABELS[pkg.category])}</span>
                ${discountPct > 0 ? `<span class="badge badge-red">-${discountPct}%</span>` : ''}
              </div>

              <div class="pkg-robux-row">
                <div class="robux-coin" aria-hidden="true">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                    <path d="M12 2L20.5 7V17L12 22L3.5 17V7L12 2Z" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>
                    <rect x="9" y="9" width="6" height="6" rx="1" fill="currentColor"/>
                  </svg>
                </div>
                <div>
                  <div class="pkg-robux-amount">${Store.formatNumber(pkg.robux)} R$</div>
                  ${
                    pkg.bonus > 0
                      ? `<div class="pkg-bonus">🎀 + Tặng ${Store.formatNumber(pkg.bonus)} R$</div>`
                      : `<div class="pkg-bonus" style="color: var(--text-muted);">${CATEGORY_LABELS[pkg.category] || 'Robux'}</div>`
                  }
                </div>
              </div>

              <h3 class="pkg-name">${Sec.escapeHtml(pkg.name)}</h3>
              <p class="pkg-desc">${Sec.escapeHtml(pkg.description)}</p>
            </div>

            <div>
              <div class="pkg-meta">
                <span>⚡ ${Sec.escapeHtml(pkg.deliveryTime)}</span>
                <span>~${unitPrice}đ/R$</span>
              </div>

              <div class="pkg-price-row">
                <span class="pkg-price">${Store.formatVND(pkg.price)}</span>
                ${
                  pkg.originalPrice && pkg.originalPrice > pkg.price
                    ? `<span class="pkg-old-price">${Store.formatVND(pkg.originalPrice)}</span>`
                    : ''
                }
              </div>

              <div class="pkg-actions">
                <button class="btn btn-secondary btn-sm" data-add-cart="${pkg.id}" title="Thêm vào giỏ hàng">
                  + Giỏ
                </button>
                <button class="btn btn-primary btn-sm" data-buy-now="${pkg.id}">
                  Mua ngay
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderVouchersBanner() {
    const container = document.getElementById('voucherChipsContainer');
    if (!container) return;
    container.innerHTML = Data.VOUCHERS.map(
      (v) => `
        <button class="voucher-chip" data-copy-voucher="${v.code}" title="${Sec.escapeHtml(v.label)}">
          <span>${v.code}</span>
          <span style="font-size: 0.72rem; color: var(--text-secondary); font-family: var(--font-sans);">(${v.type === 'percent' ? `-${v.value}%` : `-${Store.formatNumber(v.value / 1000)}k`})</span>
        </button>
      `
    ).join('');
  }

  function renderCartDrawer() {
    const state = Store.getState();
    const totals = Store.getCartTotals();
    const container = document.getElementById('cartItemsContainer');
    const voucherInput = document.getElementById('drawerVoucherInput');
    const voucherMsg = document.getElementById('drawerVoucherMsg');

    voucherInput.value = state.appliedVoucher || '';
    if (totals.voucherMessage) {
      voucherMsg.textContent = totals.voucherMessage;
      voucherMsg.style.color = totals.voucherValid ? '#059669' : '#e11d48';
    } else {
      voucherMsg.textContent = 'Gợi ý mã: KITTY10, KHANGHY20, VIP50';
      voucherMsg.style.color = '#7c4862';
    }

    document.getElementById('drawerTotalRobux').textContent = `${Store.formatNumber(totals.totalRobux)} R$`;
    document.getElementById('drawerTotalPrice').textContent = Store.formatVND(totals.total);
    document.getElementById('drawerDiscountRow').style.display = totals.discount > 0 ? 'flex' : 'none';
    document.getElementById('drawerDiscountVal').textContent = `-${Store.formatVND(totals.discount)}`;

    if (state.cart.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="margin-top: 24px;">
          <p style="font-weight: 800; margin-bottom: 6px;">🎀 Giỏ hàng đang trống</p>
          <p style="font-size: 0.84rem; margin-bottom: 16px;">Chọn một gói Robux siêu yêu hoặc dùng bộ tính giá tùy chỉnh nhé.</p>
          <button class="btn btn-outline-emerald btn-sm" id="emptyCartBrowseBtn">Xem các gói Robux</button>
        </div>
      `;
      document.getElementById('proceedCheckoutBtn').disabled = true;
      document.getElementById('proceedCheckoutBtn').style.opacity = '0.5';
      return;
    }

    document.getElementById('proceedCheckoutBtn').disabled = false;
    document.getElementById('proceedCheckoutBtn').style.opacity = '1';

    container.innerHTML = state.cart
      .map(
        (item) => `
        <div class="cart-item">
          <div>
            <div style="font-weight: 800; font-size: 0.92rem; margin-bottom: 3px;">${Sec.escapeHtml(item.name)}</div>
            <div style="font-size: 0.78rem; color: var(--kitty-red); font-family: var(--font-mono); font-weight: 700; margin-bottom: 6px;">
              ${Store.formatNumber(item.robux * item.qty)} R$ • ${Store.formatVND(item.price * item.qty)}
            </div>
            <button style="font-size: 0.75rem; font-weight: 700; color: #e11d48;" data-remove-cart="${item.id}">Xóa</button>
          </div>
          <div style="display: flex; align-items: center;">
            <div class="qty-control">
              <button class="qty-btn" data-qty-id="${item.id}" data-qty-delta="-1">−</button>
              <span style="min-width: 22px; text-align: center; font-weight: 800; font-size: 0.85rem;">${item.qty}</span>
              <button class="qty-btn" data-qty-id="${item.id}" data-qty-delta="1">+</button>
            </div>
          </div>
        </div>
      `
      )
      .join('');
  }

  // ========================================================================
  // AUTH MODAL (GOOGLE SIGN-IN + PBKDF2-SHA256 EMAIL/PASSWORD)
  // ========================================================================
  function openAuthModal(tab = 'login') {
    uiState.authTab = tab;
    renderAuthModalBody();
    openModal('authModal');
  }

  function renderAuthModalBody() {
    const body = document.getElementById('authModalBody');
    const title = document.getElementById('authModalTitle');

    if (uiState.authTab === 'google') {
      title.textContent = 'Đăng nhập bằng Google (OAuth 2.0)';
      body.innerHTML = `
        <div class="safety-alert">
          <span style="font-size: 1.1rem;">🔒</span>
          <div>
            <strong>Google OAuth 2.0 An Toàn:</strong> Khang Hy Robux chỉ nhận <em>Tên hiển thị</em> và <em>Email</em> để đồng bộ lịch sử đơn hàng & bảo hành. Không bao giờ truy cập mật khẩu Google hay Roblox.
          </div>
        </div>

        <p style="font-size: 0.85rem; font-weight: 700; color: var(--text-secondary); margin-bottom: 10px;">
          Chọn nhanh tài khoản Google demo để đăng nhập 1 chạm:
        </p>

        <div>
          ${Data.DEMO_GOOGLE_ACCOUNTS.map(
            (acc, idx) => `
            <button type="button" class="google-account-card" data-google-preset="${idx}">
              <span class="user-avatar-circle" style="width: 38px; height: 38px; font-size: 0.88rem; background: ${acc.avatarBg};">${acc.initials}</span>
              <div style="flex: 1;">
                <div style="font-weight: 800; font-size: 0.92rem; color: var(--text-primary);">${Sec.escapeHtml(acc.name)}</div>
                <div style="font-size: 0.78rem; font-weight: 600; color: var(--text-secondary);">${Sec.escapeHtml(acc.email)}</div>
              </div>
              <span class="badge badge-mint">Tiếp tục →</span>
            </button>
          `
          ).join('')}
        </div>

        <div class="auth-divider">hoặc nhập tài khoản Google của bạn</div>

        <form id="customGoogleForm">
          <div class="form-group">
            <label for="gCustomName">Tên hiển thị Google</label>
            <input type="text" id="gCustomName" class="input-field" placeholder="VD: Nguyễn Khang Hy" required />
          </div>
          <div class="form-group">
            <label for="gCustomEmail">Email Google (@gmail.com)</label>
            <input type="email" id="gCustomEmail" class="input-field" placeholder="ban@gmail.com" required />
          </div>
          <button type="submit" class="btn btn-primary btn-block">
            ${GOOGLE_LOGO_SVG}
            <span>Xác nhận đăng nhập Google</span>
          </button>
        </form>

        <button type="button" class="btn btn-secondary btn-block btn-sm" id="backToAuthBtn" style="margin-top: 10px;">
          ← Quay lại các phương thức đăng nhập
        </button>
      `;

      body.querySelectorAll('[data-google-preset]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const acc = Data.DEMO_GOOGLE_ACCOUNTS[Number(btn.dataset.googlePreset)];
          const res = await Store.loginWithGoogle(acc);
          if (res.ok) {
            closeAllOverlays();
            showToast(`Chào mừng ${res.user.name} đã đăng nhập bằng Google!`);
          }
        });
      });

      body.querySelector('#customGoogleForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = body.querySelector('#gCustomName').value.trim();
        const email = body.querySelector('#gCustomEmail').value.trim();
        const res = await Store.loginWithGoogle({ name, email });
        if (!res.ok) {
          showToast(res.error, true);
          return;
        }
        closeAllOverlays();
        showToast(`Đăng nhập Google thành công (${Sec.maskEmail(res.user.email)})!`);
      });

      body.querySelector('#backToAuthBtn').addEventListener('click', () => {
        uiState.authTab = 'login';
        renderAuthModalBody();
      });
      return;
    }

    if (uiState.authTab === 'forgot') {
      title.textContent = '🔑 Quên mật khẩu — Gửi mã OTP về Gmail';
      body.innerHTML = `
        <div class="safety-alert">
          <span style="font-size: 1.1rem;">📧</span>
          <div>
            <strong>Khôi phục mật khẩu qua Gmail OTP:</strong> Nhập địa chỉ Gmail đã đăng ký để nhận mã xác thực <strong>6 số (OTP)</strong>, sau đó nhập mã và đặt mật khẩu mới ngay tại đây.
          </div>
        </div>

        <form id="forgotSendOtpForm">
          <div class="form-group">
            <label for="forgotEmailInput">Địa chỉ Gmail đã đăng ký *</label>
            <div style="display: flex; gap: 8px;">
              <input type="email" id="forgotEmailInput" class="input-field" placeholder="ban@gmail.com" required style="flex: 1;" />
              <button type="submit" class="btn btn-primary btn-sm" id="sendOtpBtn">Gửi mã OTP</button>
            </div>
          </div>
        </form>

        <div id="forgotOtpStatus" style="font-size: 0.82rem; font-weight: 700; margin-bottom: 12px;"></div>

        <form id="forgotVerifyForm" style="display: none; padding-top: 12px; border-top: 1.5px dashed var(--border-subtle);">
          <div class="form-group">
            <label for="forgotOtpInput">Mã OTP 6 số trong Gmail *</label>
            <input type="text" id="forgotOtpInput" class="input-field" placeholder="VD: 123456" maxlength="8" required style="font-family: var(--font-mono); font-size: 1.05rem; letter-spacing: 0.14em;" />
          </div>
          <div class="form-group">
            <label for="forgotNewPwInput">Mật khẩu mới (tối thiểu 8 ký tự) *</label>
            <input type="password" id="forgotNewPwInput" class="input-field" placeholder="Nhập mật khẩu mới..." required autocomplete="new-password" />
            <div id="forgotPwStrength" style="font-size: 0.76rem; font-weight: 700; margin-top: 5px;"></div>
          </div>
          <button type="submit" class="btn btn-primary btn-block btn-lg" id="confirmResetBtn">
            🎀 Xác nhận OTP &amp; Đổi mật khẩu
          </button>
        </form>

        <button type="button" class="btn btn-secondary btn-block btn-sm" id="backFromForgotBtn" style="margin-top: 12px;">
          ← Quay lại Đăng nhập
        </button>
      `;

      const emailInput = body.querySelector('#forgotEmailInput');
      const sendBtn = body.querySelector('#sendOtpBtn');
      const statusEl = body.querySelector('#forgotOtpStatus');
      const verifyForm = body.querySelector('#forgotVerifyForm');
      const newPwInput = body.querySelector('#forgotNewPwInput');
      const pwMeter = body.querySelector('#forgotPwStrength');

      newPwInput.addEventListener('input', () => {
        const ev = Sec.evaluatePasswordStrength(newPwInput.value);
        pwMeter.textContent = newPwInput.value ? `Độ mạnh mật khẩu: ${ev.label}` : '';
        pwMeter.style.color = ev.color;
      });

      body.querySelector('#forgotSendOtpForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = emailInput.value.trim();
        sendBtn.disabled = true;
        sendBtn.textContent = 'Đang gửi...';
        const res = await Store.requestPasswordResetOtp(email);
        sendBtn.disabled = false;
        sendBtn.textContent = 'Gửi lại OTP';

        if (!res.ok) {
          statusEl.style.color = '#e11d48';
          statusEl.textContent = `✕ ${res.error}`;
          showToast(res.error, true);
          return;
        }

        verifyForm.style.display = 'block';
        statusEl.style.color = '#059669';
        if (res.mode === 'demo' && res.demoOtp) {
          statusEl.textContent = `✓ [Chế độ Demo] Mã OTP của bạn là: ${res.demoOtp}`;
          showToast(`Mã OTP Demo: ${res.demoOtp}`);
        } else {
          statusEl.textContent = `✓ Đã gửi mã OTP về ${email}! Hãy kiểm tra Hộp thư đến (hoặc Spam) trong Gmail nhé.`;
          showToast(`Đã gửi mã OTP về ${email}!`);
        }
      });

      verifyForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = emailInput.value.trim();
        const otp = body.querySelector('#forgotOtpInput').value.trim();
        const newPw = newPwInput.value;
        const confirmBtn = body.querySelector('#confirmResetBtn');
        confirmBtn.disabled = true;
        confirmBtn.textContent = 'Đang xác minh...';

        const res = await Store.confirmPasswordResetOtp(email, otp, newPw);
        confirmBtn.disabled = false;
        confirmBtn.textContent = '🎀 Xác nhận OTP & Đổi mật khẩu';

        if (!res.ok) {
          showToast(res.error, true);
          return;
        }
        closeAllOverlays();
        showToast('Đổi mật khẩu thành công! Bạn đã có thể sử dụng tài khoản bình thường 🎀');
      });

      body.querySelector('#backFromForgotBtn').addEventListener('click', () => {
        uiState.authTab = 'login';
        renderAuthModalBody();
      });
      return;
    }

    const isRegister = uiState.authTab === 'register';
    const isCloud = Boolean(Store.getState().cloudMode);
    title.textContent = isRegister ? '🎀 Tạo tài khoản Khang Hy Robux' : '🎀 Đăng nhập Khang Hy Robux';

    body.innerHTML = `
      <div class="safety-alert">
        <span style="font-size: 1.1rem;">🛡️</span>
        <div>
          <strong>Đăng nhập siêu nhanh &amp; An toàn:</strong> Khuyên dùng <strong>Email &amp; Mật khẩu</strong> (đăng nhập tức thì trong 0.3 giây, không bị giật lag chuyển trang).
        </div>
      </div>

      <div class="method-toggle" style="margin-bottom: 16px;">
        <button type="button" class="method-opt ${!isRegister ? 'active' : ''}" id="switchLoginTabBtn">Đăng nhập</button>
        <button type="button" class="method-opt ${isRegister ? 'active' : ''}" id="switchRegisterTabBtn">Đăng ký mới</button>
      </div>

      <form id="emailAuthForm">
        ${
          isRegister
            ? `
          <div class="form-group">
            <label for="authName">Tên hiển thị *</label>
            <input type="text" id="authName" class="input-field" placeholder="VD: Khang Hy" required />
          </div>`
            : ''
        }
        <div class="form-group">
          <label for="authEmail">Địa chỉ Email *</label>
          <input type="email" id="authEmail" class="input-field" placeholder="you@gmail.com" required autocomplete="email" />
        </div>
        <div class="form-group">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
            <label for="authPassword" style="margin-bottom: 0;">Mật khẩu tài khoản Shop (KHÔNG dùng mật khẩu Roblox!) *</label>
            ${
              !isRegister
                ? '<button type="button" id="openForgotPwBtn" style="font-size: 0.78rem; font-weight: 800; color: var(--kitty-red);">Quên mật khẩu?</button>'
                : ''
            }
          </div>
          <input type="password" id="authPassword" class="input-field" placeholder="Tối thiểu 8 ký tự..." required autocomplete="${isRegister ? 'new-password' : 'current-password'}" />
          ${isRegister ? '<div id="pwStrengthMeter" style="font-size: 0.76rem; font-weight: 700; margin-top: 5px;"></div>' : ''}
        </div>
        ${
          isRegister
            ? `
          <div class="form-group">
            <label for="authRobloxUser">Username Roblox mặc định (tùy chọn)</label>
            <input type="text" id="authRobloxUser" class="input-field" placeholder="VD: KhangHyVN" />
          </div>`
            : ''
        }

        <button type="submit" class="btn btn-primary btn-block btn-lg" id="emailAuthSubmitBtn">
          ${isRegister ? '🎀 Đăng ký &amp; Mã hóa tài khoản' : '🎀 Đăng nhập ngay'}
        </button>
      </form>
    `;

    const forgotBtn = body.querySelector('#openForgotPwBtn');
    if (forgotBtn) {
      forgotBtn.addEventListener('click', () => {
        uiState.authTab = 'forgot';
        renderAuthModalBody();
      });
    }

    body.querySelector('#switchLoginTabBtn').addEventListener('click', () => {
      uiState.authTab = 'login';
      renderAuthModalBody();
    });

    body.querySelector('#switchRegisterTabBtn').addEventListener('click', () => {
      uiState.authTab = 'register';
      renderAuthModalBody();
    });

    if (isRegister) {
      const pwInput = body.querySelector('#authPassword');
      const meter = body.querySelector('#pwStrengthMeter');
      pwInput.addEventListener('input', () => {
        const evalRes = Sec.evaluatePasswordStrength(pwInput.value);
        meter.textContent = pwInput.value ? `Độ mạnh mật khẩu: ${evalRes.label}` : '';
        meter.style.color = evalRes.color;
      });
    }

    body.querySelector('#emailAuthForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = body.querySelector('#authEmail').value.trim();
      const password = body.querySelector('#authPassword').value;

      if (isRegister) {
        const name = body.querySelector('#authName').value.trim();
        const robloxUsername = body.querySelector('#authRobloxUser').value.trim();
        const res = await Store.registerWithEmail({ name, email, password, robloxUsername });
        if (!res.ok) {
          showToast(res.error, true);
          return;
        }
        closeAllOverlays();
        if (res.needsEmailConfirm) {
          showToast('Đăng ký thành công! Vui lòng kiểm tra hộp thư Email để xác nhận tài khoản.');
        } else {
          showToast(`Tạo tài khoản bảo mật thành công! Xin chào ${res.user.name} 🎀`);
        }
      } else {
        const res = await Store.loginWithEmail({ email, password });
        if (!res.ok) {
          showToast(res.error, true);
          return;
        }
        closeAllOverlays();
        showToast(`Chào mừng ${res.user.name} quay lại Khang Hy Robux!`);
      }
    });
  }

  // ========================================================================
  // SECURITY CENTER & USER PROFILE MODAL
  // ========================================================================
  function openSecurityCenterModal() {
    const state = Store.getState();
    const u = state.currentUser;
    const body = document.getElementById('securityModalBody');

    body.innerHTML = `
      ${
        u
          ? `
        <div style="display: flex; align-items: center; gap: 14px; background: #fff6fa; border: 1.5px solid var(--border-strong); border-radius: 18px; padding: 16px; margin-bottom: 16px;">
          <span class="user-avatar-circle" style="width: 48px; height: 48px; font-size: 1.05rem;">${Sec.escapeHtml(u.initials || 'KH')}</span>
          <div style="flex: 1;">
            <div style="font-weight: 800; font-size: 1.02rem; display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
              ${Sec.escapeHtml(u.name)}
              <span class="badge ${u.provider === 'google' ? 'badge-sky' : 'badge-pink'}">
                ${u.provider === 'google' ? 'Google OAuth' : 'Email PBKDF2'}
              </span>
            </div>
            <div style="font-size: 0.82rem; font-weight: 700; color: var(--text-secondary);">
              Email ẩn danh: <span style="font-family: var(--font-mono);">${Sec.escapeHtml(Sec.maskEmail(u.email))}</span>
            </div>
            <div style="font-size: 0.74rem; color: var(--text-muted);">
              Đăng nhập lúc: ${Sec.escapeHtml(u.signedInAt)} • Token phiên: ${Sec.escapeHtml(u.sessionToken.slice(0, 12))}***
            </div>
          </div>
        </div>

        <form id="saveRobloxProfileForm" style="margin-bottom: 18px;">
          <div class="form-group">
            <label for="profileRobloxInput">Username Roblox lưu sẵn (chỉ lưu tên nhân vật, KHÔNG mật khẩu)</label>
            <div style="display: flex; gap: 8px;">
              <input type="text" id="profileRobloxInput" class="input-field" value="${Sec.escapeHtml(u.robloxUsername || '')}" placeholder="VD: KhangHyVN" style="flex: 1;" />
              <button type="submit" class="btn btn-primary btn-sm">Lưu</button>
            </div>
          </div>
        </form>
      `
          : `
        <div style="text-align: center; background: #fff6fa; border: 1.5px dashed var(--border-strong); border-radius: 18px; padding: 18px; margin-bottom: 16px;">
          <p style="font-weight: 800; margin-bottom: 6px;">Bạn chưa đăng nhập tài khoản Khang Hy Robux</p>
          <p style="font-size: 0.84rem; color: var(--text-secondary); margin-bottom: 12px;">
            Đăng nhập nhanh bằng Google để mã hóa hồ sơ & lưu lịch sử đơn hàng an toàn.
          </p>
          <button class="btn btn-primary btn-sm" id="secOpenLoginBtn">Đăng nhập ngay (Google / Email)</button>
        </div>
      `
      }

      <div style="display: flex; flex-direction: column; gap: 10px; margin-bottom: 18px;">
        <h4 style="font-size: 0.92rem; font-weight: 800; color: var(--text-primary);">Trạng thái lớp bảo vệ đang hoạt động:</h4>
        <div class="calc-summary" style="margin-bottom: 0;">
          <div class="calc-row">
            <span>🔐 Mã hóa kho lưu trữ phiên:</span>
            <strong style="color: #059669;">${Sec.hasSubtleCrypto() ? 'AES-GCM-256 (Đang bật)' : 'Base64 Safe Mode'}</strong>
          </div>
          <div class="calc-row">
            <span>🔑 Băm mật khẩu tài khoản Shop:</span>
            <strong style="color: #059669;">PBKDF2-SHA256 (100.000 vòng)</strong>
          </div>
          <div class="calc-row">
            <span>🛡️ Chính sách chống XSS & CSP:</span>
            <strong style="color: #059669;">Đã kích hoạt nghiêm ngặt</strong>
          </div>
          <div class="calc-row">
            <span>🚫 Chính sách mật khẩu Roblox:</span>
            <strong style="color: #059669;">Không bao giờ thu thập</strong>
          </div>
        </div>
      </div>

      <div style="display: flex; gap: 10px; flex-wrap: wrap;">
        ${
          u
            ? `<button class="btn btn-secondary" style="flex: 1;" id="logoutBtn">Đăng xuất an toàn</button>`
            : ''
        }
        <button class="btn btn-danger" style="flex: 1;" id="wipePersonalDataBtn">
          🗑️ Xóa sạch dữ liệu cá nhân trên máy
        </button>
      </div>
    `;

    openModal('securityModal');

    const loginBtn = body.querySelector('#secOpenLoginBtn');
    if (loginBtn) {
      loginBtn.addEventListener('click', () => openAuthModal('login'));
    }

    const profileForm = body.querySelector('#saveRobloxProfileForm');
    if (profileForm) {
      profileForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const val = body.querySelector('#profileRobloxInput').value.trim();
        const res = await Store.updateProfileRobloxUsername(val);
        if (!res.ok) {
          showToast(res.error, true);
          return;
        }
        showToast('Đã lưu & mã hóa Username Roblox mặc định!');
      });
    }

    const logoutBtn = body.querySelector('#logoutBtn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', async () => {
        await Store.logout();
        closeAllOverlays();
        showToast('Đã đăng xuất và hủy phiên mã hóa an toàn.');
      });
    }

    body.querySelector('#wipePersonalDataBtn').addEventListener('click', async () => {
      await Store.wipeAllPersonalData();
      closeAllOverlays();
      showToast('Đã xóa toàn bộ thông tin tài khoản & khóa mã hóa khỏi thiết bị.');
    });
  }

  // ========================================================================
  // WALLET TOP-UP MODAL (NGÂN HÀNG VIETQR + THẺ CÀO ĐIỆN THOẠI)
  // ========================================================================
  function openWalletTopupModal(defaultTab = 'bank') {
    uiState.walletTopupTab = defaultTab;
    uiState.activeTopupCode = '';
    if (uiState.topupPollTimer) {
      clearInterval(uiState.topupPollTimer);
      uiState.topupPollTimer = null;
    }
    renderWalletTopupModal();
    openModal('walletModal');
  }

  function renderWalletTopupModal() {
    const state = Store.getState();
    const u = state.currentUser;
    const body = document.getElementById('walletModalBody');
    if (!body) return;

    const isBank = uiState.walletTopupTab === 'bank';
    const transferCode = uiState.activeTopupCode;
    const vietqrUrl = transferCode
      ? `https://img.vietqr.io/image/${BANK_CONFIG.bankId}-${BANK_CONFIG.accountNo}-compact2.png?amount=${uiState.walletBankAmount}&addInfo=${encodeURIComponent(transferCode)}&accountName=${encodeURIComponent(BANK_CONFIG.accountName)}`
      : '';

    body.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; background: #fff6fa; border: 1.5px solid var(--border-strong); border-radius: 14px; padding: 12px 16px; margin-bottom: 16px;">
        <span style="font-size: 0.86rem; font-weight: 700; color: var(--text-secondary);">Số dư tài khoản hiện tại:</span>
        <strong style="font-family: var(--font-mono); font-size: 1.15rem; color: var(--kitty-red);">${Store.formatVND(state.walletBalance)}</strong>
      </div>

      <div class="method-toggle" style="margin-bottom: 16px;">
        <button type="button" class="method-opt ${isBank ? 'active' : ''}" id="topupTabBankBtn">🏦 VietQR Tự Động (0đ phí)</button>
        <button type="button" class="method-opt ${!isBank ? 'active' : ''}" id="topupTabCardBtn">📱 Nạp Thẻ Cào</button>
      </div>

      ${
        isBank
          ? !u
            ? `
          <div class="empty-state" style="padding: 24px;">
            <p style="font-weight: 800; margin-bottom: 8px;">🔒 Vui lòng đăng nhập để tạo mã VietQR nạp tự động</p>
            <button type="button" class="btn btn-primary btn-sm" id="topupLoginFirstBtn">Đăng nhập ngay</button>
          </div>`
            : !transferCode
            ? `
          <div>
            <div class="form-group">
              <label for="bankAmountInput">Chọn hoặc nhập số tiền muốn nạp (tối thiểu 10.000đ)</label>
              <input type="number" id="bankAmountInput" class="input-field" value="${uiState.walletBankAmount}" min="10000" step="10000" style="font-family: var(--font-mono); font-weight: 800; color: var(--kitty-red);" />
              <div class="preset-chips" style="margin-top: 8px; margin-bottom: 0;">
                <button type="button" class="preset-chip" data-bank-preset="50000">50.000đ</button>
                <button type="button" class="preset-chip" data-bank-preset="100000">100.000đ</button>
                <button type="button" class="preset-chip" data-bank-preset="200000">200.000đ</button>
                <button type="button" class="preset-chip" data-bank-preset="500000">500.000đ</button>
                <button type="button" class="preset-chip" data-bank-preset="1000000">1.000.000đ</button>
              </div>
            </div>
            <button type="button" class="btn btn-primary btn-block btn-lg" id="generateVietQrBtn">
              🎀 Tạo mã VietQR nạp tự động (${Store.formatVND(uiState.walletBankAmount)})
            </button>
          </div>`
            : `
          <div class="qr-panel" style="padding: 16px;">
            <span class="badge badge-mint" style="margin-bottom: 8px;">● Tự động cộng tiền sau 3–5 giây khi chuyển đúng nội dung</span>
            <div style="margin: 10px auto; max-width: 240px; border-radius: 16px; overflow: hidden; border: 2px solid var(--kitty-pink); background: #fff;">
              <img src="${Sec.escapeHtml(vietqrUrl)}" alt="Mã VietQR nạp tự động" style="width: 100%; height: auto; display: block;" />
            </div>
            <div class="bank-info-list" style="margin: 12px 0;">
              <div class="bank-info-row">
                <span style="color: var(--text-secondary);">Ngân hàng:</span>
                <strong>${Sec.escapeHtml(BANK_CONFIG.bankName)}</strong>
              </div>
              <div class="bank-info-row">
                <span style="color: var(--text-secondary);">Số tài khoản:</span>
                <div style="display: flex; align-items: center; gap: 6px;">
                  <strong style="font-family: var(--font-mono);">${Sec.escapeHtml(BANK_CONFIG.accountNo)}</strong>
                  <button type="button" class="btn btn-secondary btn-sm" data-copy-text="${Sec.escapeHtml(BANK_CONFIG.accountNo)}" data-copy-label="số tài khoản">Copy</button>
                </div>
              </div>
              <div class="bank-info-row">
                <span style="color: var(--text-secondary);">Số tiền:</span>
                <strong style="color: var(--kitty-red); font-family: var(--font-mono);">${Store.formatVND(uiState.walletBankAmount)}</strong>
              </div>
              <div class="bank-info-row">
                <span style="color: var(--text-secondary);">Nội dung CK (bắt buộc):</span>
                <div style="display: flex; align-items: center; gap: 6px;">
                  <strong style="color: var(--kitty-sky); font-family: var(--font-mono);">${Sec.escapeHtml(transferCode)}</strong>
                  <button type="button" class="btn btn-secondary btn-sm" data-copy-text="${Sec.escapeHtml(transferCode)}" data-copy-label="mã nạp tiền">Copy</button>
                </div>
              </div>
            </div>
            <div id="vietqrLiveStatus" class="scanner-loading" style="justify-content: center; margin-bottom: 10px;">
              <span class="kitty-spinner"></span>
              <span>Đang chờ tiền về tài khoản (tự động kiểm tra mỗi 3 giây)...</span>
            </div>
            <button type="button" class="btn btn-secondary btn-sm btn-block" id="resetVietQrBtn">← Đổi số tiền khác</button>
          </div>`
          : `
        <form id="cardTopupForm">
          <div class="safety-alert" style="margin-bottom: 14px;">
            <span>📱</span>
            <div>
              <strong>Nạp Thẻ Cào tự động:</strong> Hỗ trợ Viettel, Mobifone, Vinaphone, Zing. Thực nhận <strong>80% giá trị thẻ</strong> vào số dư tài khoản (sai mệnh giá sẽ mất thẻ).
            </div>
          </div>
          <div class="form-row-2">
            <div class="form-group">
              <label for="cardTelco">Nhà mạng *</label>
              <select id="cardTelco" class="select-field" required>
                <option value="VIETTEL">Viettel (Nhận 80%)</option>
                <option value="VINAPHONE">Vinaphone (Nhận 80%)</option>
                <option value="MOBIFONE">Mobifone (Nhận 78%)</option>
                <option value="ZING">Thẻ Zing (Nhận 82%)</option>
              </select>
            </div>
            <div class="form-group">
              <label for="cardAmount">Mệnh giá *</label>
              <select id="cardAmount" class="select-field" required>
                <option value="10000">10.000đ</option>
                <option value="20000">20.000đ</option>
                <option value="50000" selected>50.000đ</option>
                <option value="100000">100.000đ</option>
                <option value="200000">200.000đ</option>
                <option value="500000">500.000đ</option>
              </select>
            </div>
          </div>
          <div class="form-group">
            <label for="cardSerial">Số Seri thẻ *</label>
            <input type="text" id="cardSerial" class="input-field" placeholder="Nhập đúng số Seri trên thẻ..." required />
          </div>
          <div class="form-group">
            <label for="cardPin">Mã thẻ (PIN) *</label>
            <input type="text" id="cardPin" class="input-field" placeholder="Nhập mã thẻ cào..." required />
          </div>
          <button type="submit" class="btn btn-primary btn-block btn-lg">
            📱 Gửi thẻ cào nạp tiền
          </button>
        </form>
      `
      }
    `;

    body.querySelector('#topupTabBankBtn').addEventListener('click', () => {
      uiState.walletTopupTab = 'bank';
      renderWalletTopupModal();
    });
    body.querySelector('#topupTabCardBtn').addEventListener('click', () => {
      uiState.walletTopupTab = 'card';
      if (uiState.topupPollTimer) {
        clearInterval(uiState.topupPollTimer);
        uiState.topupPollTimer = null;
      }
      renderWalletTopupModal();
    });

    const loginFirst = body.querySelector('#topupLoginFirstBtn');
    if (loginFirst) {
      loginFirst.addEventListener('click', () => openAuthModal('login'));
    }

    if (isBank && u && !transferCode) {
      const amtInput = body.querySelector('#bankAmountInput');
      amtInput.addEventListener('change', () => {
        uiState.walletBankAmount = Math.max(10000, Number(amtInput.value) || 50000);
        renderWalletTopupModal();
      });
      body.querySelectorAll('[data-bank-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          uiState.walletBankAmount = Number(btn.dataset.bankPreset);
          renderWalletTopupModal();
        });
      });
      body.querySelector('#generateVietQrBtn').addEventListener('click', async () => {
        const code = 'NAPKH' + Math.floor(100000 + Math.random() * 899999);
        if (Supa && state.cloudMode) {
          const res = await Supa.createTopupRequest(u.id, code, uiState.walletBankAmount);
          if (!res.ok) {
            showToast(res.error || 'Không tạo được mã nạp VietQR.', true);
            return;
          }
        }
        uiState.activeTopupCode = code;
        renderWalletTopupModal();

        // Start 3-second live polling for automatic wallet credit!
        if (uiState.topupPollTimer) clearInterval(uiState.topupPollTimer);
        uiState.topupPollTimer = setInterval(async () => {
          if (!Supa || !Store.getState().cloudMode || !uiState.activeTopupCode) return;
          const st = await Supa.checkTopupStatus(uiState.activeTopupCode);
          if (st && st.status === 'completed') {
            clearInterval(uiState.topupPollTimer);
            uiState.topupPollTimer = null;
            await Store.syncFromCloud();
            const liveEl = document.getElementById('vietqrLiveStatus');
            if (liveEl) {
              liveEl.style.background = '#ecfdf5';
              liveEl.style.borderColor = '#10b981';
              liveEl.style.color = '#065f46';
              liveEl.innerHTML = `✅ Nạp thành công +${Store.formatVND(st.actual_amount || uiState.walletBankAmount)} vào tài khoản!`;
            }
            showToast(`🎉 Nạp VietQR tự động thành công +${Store.formatVND(st.actual_amount || uiState.walletBankAmount)}!`);
          }
        }, 3000);
      });
    } else if (isBank && transferCode) {
      body.querySelector('#resetVietQrBtn').addEventListener('click', () => {
        uiState.activeTopupCode = '';
        if (uiState.topupPollTimer) {
          clearInterval(uiState.topupPollTimer);
          uiState.topupPollTimer = null;
        }
        renderWalletTopupModal();
      });
    } else if (!isBank) {
      body.querySelector('#cardTopupForm').addEventListener('submit', (e) => {
        e.preventDefault();
        if (!u) {
          showToast('Vui lòng đăng nhập tài khoản trước khi nạp thẻ cào!', true);
          openAuthModal('login');
          return;
        }
        const telco = body.querySelector('#cardTelco').value;
        const amount = Number(body.querySelector('#cardAmount').value);
        const serial = body.querySelector('#cardSerial').value.trim();
        const pin = body.querySelector('#cardPin').value.trim();
        if (serial.length < 6 || pin.length < 6) {
          showToast('Số Seri và Mã thẻ phải có tối thiểu 6 ký tự.', true);
          return;
        }
        closeAllOverlays();
        showToast(`Đã gửi thẻ ${telco} ${Store.formatVND(amount)} thành công! Hệ thống đang kiểm tra và cộng vào tài khoản.`);
      });
    }
  }

  // ========================================================================
  // CHECKOUT FLOW (CHỈ THANH TOÁN BẰNG SỐ DƯ TRONG TÀI KHOẢN)
  // ========================================================================
  function openCheckoutFormModal() {
    const state = Store.getState();
    const totals = Store.getCartTotals();
    if (state.cart.length === 0) {
      showToast('Giỏ hàng của bạn đang trống!', true);
      return;
    }

    const u = state.currentUser;
    const isEnoughBalance = state.walletBalance >= totals.total;
    const shortfall = Math.max(0, totals.total - state.walletBalance);
    document.getElementById('checkoutModalTitle').textContent = '🎀 Xác nhận đơn hàng Robux';
    const body = document.getElementById('checkoutModalBody');

    body.innerHTML = `
      <div class="safety-alert">
        <span style="font-size: 1.1rem;">🛡️</span>
        <div>
          <strong>Cam kết bảo mật Khang Hy Robux:</strong> Shop <u>không bao giờ</u> yêu cầu mật khẩu Roblox. Mọi giao dịch chỉ thực hiện trực tiếp bằng <strong>số dư trong tài khoản</strong> của bạn.
        </div>
      </div>

      ${
        !u
          ? `
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; background: #fff1f2; border: 1.5px solid #fda4af; border-radius: 14px; padding: 11px 14px; margin-bottom: 14px; font-size: 0.83rem; font-weight: 700; color: #9f1239;">
          <span>🔒 Bạn cần đăng nhập để thanh toán bằng số dư tài khoản</span>
          <button type="button" class="btn btn-primary btn-sm" id="checkoutQuickLoginBtn">Đăng nhập</button>
        </div>`
          : `
        <div style="font-size: 0.82rem; font-weight: 700; color: #047857; margin-bottom: 12px;">
          ✓ Đang đặt hàng với tài khoản: <strong>${Sec.escapeHtml(u.name)}</strong> (${Sec.escapeHtml(Sec.maskEmail(u.email))})
        </div>`
      }

      <form id="checkoutForm">
        <div class="form-group">
          <label for="coUsername">Tên tài khoản Roblox (Username) * — Tự động quét Acc &amp; Gamepass thật</label>
          <div style="display: flex; gap: 8px;">
            <input type="text" id="coUsername" class="input-field" value="${Sec.escapeHtml(uiState.selectedScannedUser || (u ? u.robloxUsername || '' : ''))}" placeholder="VD: Stickmasterluke" required style="flex: 1;" />
            <button type="button" class="btn btn-outline-emerald btn-sm" id="coScanBtn">🔍 Quét Acc</button>
          </div>
        </div>

        <div id="checkoutScannerContainer"></div>

        ${
          totals.hasGamepassGift
            ? `
          <div style="background: #fff0f6; border: 1.5px solid var(--kitty-pink); border-radius: 14px; padding: 11px 14px; font-size: 0.82rem; font-weight: 700; color: var(--text-primary); margin-bottom: 14px;">
            🎮 <strong>Đơn mua Gamepass trong game:</strong> Khang Hy Robux sẽ tặng trực tiếp Gamepass cho tài khoản Roblox <strong>Username</strong> bạn nhập ở trên — <u>bạn không cần tạo Gamepass</u>!
          </div>`
            : ''
        }

        ${
          totals.hasGamepass
            ? `
          <div class="form-group">
            <label for="coGamepassUrl">Đường dẫn Gamepass (Giá cần đặt: <span style="color: var(--kitty-sky); font-family: var(--font-mono);">${Store.formatNumber(totals.gamepassPriceRequired)} R$</span>)</label>
            <input type="url" id="coGamepassUrl" class="input-field" value="${Sec.escapeHtml(uiState.selectedScannedGamepassUrl || '')}" placeholder="Chọn Gamepass ở trên hoặc dán https://www.roblox.com/game-pass/..." />
          </div>`
            : ''
        }

        <div class="form-group">
          <label for="coEmail">Email nhận biên lai ${totals.hasGiftCard ? '&amp; Mã Gift Card *' : '(tùy chọn)'}</label>
          <input type="email" id="coEmail" class="input-field" value="${Sec.escapeHtml(u ? u.email : '')}" placeholder="you@gmail.com" ${totals.hasGiftCard ? 'required' : ''} />
        </div>

        <div class="calc-summary">
          <div class="calc-row">
            <span>Số sản phẩm:</span>
            <strong>${totals.totalQty} gói (${Store.formatNumber(totals.totalRobux)} R$)</strong>
          </div>
          <div class="calc-row">
            <span>Phương thức thanh toán:</span>
            <strong style="color: var(--kitty-red);">💰 Số dư tài khoản Khang Hy</strong>
          </div>
          <div class="calc-row">
            <span>Số dư hiện có:</span>
            <strong style="color: ${isEnoughBalance ? '#059669' : '#e11d48'};">${Store.formatVND(state.walletBalance)}</strong>
          </div>
          ${
            totals.discount > 0
              ? `<div class="calc-row"><span>Mã giảm giá (${totals.voucherCode}):</span><strong style="color: #059669;">-${Store.formatVND(totals.discount)}</strong></div>`
              : ''
          }
          <div class="calc-row total">
            <span>Tổng thanh toán:</span>
            <strong>${Store.formatVND(totals.total)}</strong>
          </div>
        </div>

        ${
          !isEnoughBalance
            ? `
          <div style="background: #fff1f2; border: 1.5px solid #fda4af; border-radius: 14px; padding: 12px 14px; margin-bottom: 12px; font-size: 0.84rem; font-weight: 700; color: #9f1239; display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap;">
            <span>⚠️ Số dư không đủ (còn thiếu <strong>${Store.formatVND(shortfall)}</strong>)</span>
            <button type="button" class="btn btn-primary btn-sm" id="checkoutNeedTopupBtn">💳 Nạp tiền ngay (Ngân hàng / Card)</button>
          </div>`
            : ''
        }

        <button type="submit" class="btn btn-primary btn-block btn-lg" ${!u || !isEnoughBalance ? 'disabled style="opacity: 0.55; cursor: not-allowed;"' : ''}>
          🎀 Thanh toán bằng số dư tài khoản (${Store.formatVND(totals.total)})
        </button>
      </form>
    `;

    openModal('checkoutModal');

    // Mount live Roblox Account -> Games -> Gamepasses auto-scanner inside Checkout!
    const coUsernameInput = body.querySelector('#coUsername');
    const coScanBtn = body.querySelector('#coScanBtn');
    const coGpUrlInput = body.querySelector('#coGamepassUrl');
    const coScannerHost = body.querySelector('#checkoutScannerContainer');

    if (Scanner && coScannerHost) {
      let debounceTimer = null;
      const checkoutScanner = Scanner.mountScannerWidget({
        container: coScannerHost,
        requiredPrice: totals.hasGamepass ? totals.gamepassPriceRequired : 0,
        compact: true,
        onAccountFound: (robloxUser) => {
          coUsernameInput.value = robloxUser.name;
          uiState.selectedScannedUser = robloxUser.name;
        },
        onGamepassSelected: (gp) => {
          if (coGpUrlInput) {
            coGpUrlInput.value = gp.url;
          }
          uiState.selectedScannedGamepassUrl = gp.url;
          showToast(`Đã chọn Gamepass "${gp.name}" (${Store.formatNumber(gp.price)} R$)!`);
        }
      });

      coScanBtn.addEventListener('click', () => {
        checkoutScanner.runScan(coUsernameInput.value.trim());
      });

      coUsernameInput.addEventListener('input', () => {
        clearTimeout(debounceTimer);
        const val = coUsernameInput.value.trim();
        if (val.length >= 3) {
          debounceTimer = setTimeout(() => {
            checkoutScanner.runScan(val);
          }, 650);
        }
      });

      if (coUsernameInput.value.trim().length >= 3) {
        checkoutScanner.runScan(coUsernameInput.value.trim());
      }
    }

    const quickLogin = body.querySelector('#checkoutQuickLoginBtn');
    if (quickLogin) {
      quickLogin.addEventListener('click', () => openAuthModal('login'));
    }

    const needTopupBtn = body.querySelector('#checkoutNeedTopupBtn');
    if (needTopupBtn) {
      needTopupBtn.addEventListener('click', () => openWalletTopupModal('bank'));
    }

    body.querySelector('#checkoutForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = body.querySelector('#coUsername').value.trim();
      const email = body.querySelector('#coEmail').value.trim();
      const gpEl = body.querySelector('#coGamepassUrl');
      const gamepassUrl = gpEl ? gpEl.value.trim() : '';

      const result = await Store.createOrder({
        username,
        email,
        gamepassUrl,
        paymentMethod: 'wallet'
      });

      if (!result.ok) {
        showToast(result.error, true);
        return;
      }

      showOrderSuccessModal(result.order);
    });
  }

  function showQrPaymentModal(order) {
    if (uiState.qrCountdownInterval) clearInterval(uiState.qrCountdownInterval);

    document.getElementById('checkoutModalTitle').textContent = `Thanh toán đơn ${order.id}`;
    const body = document.getElementById('checkoutModalBody');
    const transferContent = `KHANGHY ${order.id}`;
    let secondsLeft = 15 * 60;

    body.innerHTML = `
      <div class="qr-panel">
        <span class="badge badge-amber" style="margin-bottom: 8px;">Chờ thanh toán • Hết hạn sau <span id="qrTimer">15:00</span></span>
        <h4 style="font-size: 1.05rem; font-weight: 800; margin-bottom: 4px;">Quét mã ${Sec.escapeHtml(PAYMENT_LABELS[order.paymentMethod])}</h4>
        <p style="font-size: 0.82rem; font-weight: 600; color: var(--text-secondary);">Mở ứng dụng ngân hàng hoặc MoMo để quét mã bên dưới</p>

        <div class="qr-frame">${buildQrSvg(order.id + order.total)}</div>

        <div class="bank-info-list">
          <div class="bank-info-row">
            <span style="color: var(--text-secondary);">Ngân hàng:</span>
            <strong>MB Bank (Quân Đội)</strong>
          </div>
          <div class="bank-info-row">
            <span style="color: var(--text-secondary);">Số tài khoản:</span>
            <div style="display: flex; align-items: center; gap: 8px;">
              <strong style="font-family: var(--font-mono);">8888 6666 9999</strong>
              <button class="btn btn-secondary btn-sm" data-copy-text="888866669999" data-copy-label="số tài khoản">Copy</button>
            </div>
          </div>
          <div class="bank-info-row">
            <span style="color: var(--text-secondary);">Chủ tài khoản:</span>
            <strong>KHANG HY ROBUX VN</strong>
          </div>
          <div class="bank-info-row">
            <span style="color: var(--text-secondary);">Số tiền:</span>
            <strong style="color: var(--kitty-red); font-family: var(--font-mono); font-size: 1.05rem;">${Store.formatVND(order.total)}</strong>
          </div>
          <div class="bank-info-row">
            <span style="color: var(--text-secondary);">Nội dung CK:</span>
            <div style="display: flex; align-items: center; gap: 8px;">
              <strong style="color: var(--kitty-sky); font-family: var(--font-mono);">${transferContent}</strong>
              <button class="btn btn-secondary btn-sm" data-copy-text="${transferContent}" data-copy-label="nội dung chuyển khoản">Copy</button>
            </div>
          </div>
        </div>

        <div style="display: flex; flex-direction: column; gap: 10px;">
          <button class="btn btn-primary btn-block btn-lg" id="simulatePayBtn">
            ✓ Mô phỏng thanh toán thành công (Demo)
          </button>
          <button class="btn btn-secondary btn-block" id="viewOrdersLaterBtn">
            Để sau — Xem trong Lịch sử đơn hàng
          </button>
        </div>
      </div>
    `;

    openModal('checkoutModal');

    uiState.qrCountdownInterval = setInterval(() => {
      secondsLeft = Math.max(0, secondsLeft - 1);
      const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
      const secs = String(secondsLeft % 60).padStart(2, '0');
      const timerEl = document.getElementById('qrTimer');
      if (timerEl) timerEl.textContent = `${mins}:${secs}`;
      if (secondsLeft === 0) clearInterval(uiState.qrCountdownInterval);
    }, 1000);

    body.querySelector('#simulatePayBtn').addEventListener('click', () => {
      const updated = Store.confirmOrderPayment(order.id);
      if (updated) {
        showToast(`Thanh toán thành công đơn ${updated.id}!`);
        showOrderSuccessModal(updated);
      }
    });

    body.querySelector('#viewOrdersLaterBtn').addEventListener('click', () => {
      closeAllOverlays();
      switchView('orders');
    });
  }

  function showOrderSuccessModal(order) {
    if (uiState.qrCountdownInterval) {
      clearInterval(uiState.qrCountdownInterval);
      uiState.qrCountdownInterval = null;
    }
    if (uiState.topupPollTimer) {
      clearInterval(uiState.topupPollTimer);
      uiState.topupPollTimer = null;
    }

    document.getElementById('checkoutModalTitle').textContent = '🎀 Đặt hàng thành công!';
    const body = document.getElementById('checkoutModalBody');
    const statusInfo = STATUS_META[order.status];

    body.innerHTML = `
      <div style="text-align: center; padding: 10px 0;">
        <div style="width: 64px; height: 64px; border-radius: 50%; background: #ffe4ef; color: #ff2e63; display: grid; place-items: center; margin: 0 auto 14px; font-size: 1.9rem;">🎀</div>
        <h3 style="font-size: 1.3rem; font-weight: 800; margin-bottom: 6px;">Cảm ơn ${Sec.escapeHtml(order.username)}!</h3>
        <p style="font-size: 0.9rem; font-weight: 600; color: var(--text-secondary); margin-bottom: 16px;">
          Mã đơn <strong style="color: var(--kitty-red); font-family: var(--font-mono);">${order.id}</strong> đã được ghi nhận với trạng thái
          <span class="badge ${statusInfo.badge}">${statusInfo.label}</span>
        </p>

        ${
          order.giftCodes && order.giftCodes.length > 0
            ? `
          <div style="text-align: left; background: #fff0f6; border: 1.5px solid var(--kitty-pink); border-radius: 14px; padding: 14px; margin-bottom: 16px;">
            <div style="font-size: 0.83rem; font-weight: 800; color: var(--kitty-red); margin-bottom: 8px;">🎁 Mã Roblox Gift Card của bạn (Nhập tại roblox.com/redeem):</div>
            ${order.giftCodes
              .map(
                (code) => `
              <div style="display: flex; justify-content: space-between; align-items: center; background: #ffffff; border: 1px dashed var(--kitty-red); padding: 9px 12px; border-radius: 10px; margin-top: 6px; font-family: var(--font-mono); font-weight: 800; color: var(--kitty-red);">
                <span>${code}</span>
                <button class="btn btn-secondary btn-sm" data-copy-text="${code}" data-copy-label="mã Gift Card">Copy mã</button>
              </div>`
              )
              .join('')}
          </div>`
            : ''
        }

        ${
          order.gamepassPriceRequired > 0
            ? `
          <div style="text-align: left; background: #f0f9ff; border: 1.5px solid #7dd3fc; border-radius: 14px; padding: 14px; margin-bottom: 16px; font-size: 0.85rem; color: #0c4a6e;">
            <strong>📌 Nhắc nhở Gamepass:</strong> Đảm bảo Gamepass của bạn được đặt đúng giá
            <strong style="color: #0369a1; font-family: var(--font-mono);">${Store.formatNumber(order.gamepassPriceRequired)} R$</strong>
            để nhận đủ <strong>${Store.formatNumber(order.totalRobux)} R$</strong> sau thuế 30%.
          </div>`
            : ''
        }

        <div style="display: flex; gap: 10px; margin-top: 18px;">
          <button class="btn btn-secondary" style="flex: 1;" data-close-modal="checkoutModal">Tiếp tục mua sắm</button>
          <button class="btn btn-primary" style="flex: 1;" id="goTrackOrdersBtn">Theo dõi đơn hàng</button>
        </div>
      </div>
    `;

    openModal('checkoutModal');

    body.querySelector('#goTrackOrdersBtn').addEventListener('click', () => {
      closeAllOverlays();
      switchView('orders');
    });
  }

  // ========================================================================
  // ORDERS TRACKING VIEW
  // ========================================================================
  function renderOrdersView() {
    const state = Store.getState();
    const listEl = document.getElementById('ordersList');
    let orders = [...state.orders];

    if (uiState.orderFilterStatus !== 'all') {
      orders = orders.filter((o) => o.status === uiState.orderFilterStatus);
    }

    if (uiState.orderSearch.trim()) {
      const q = uiState.orderSearch.trim().toLowerCase();
      orders = orders.filter(
        (o) =>
          o.id.toLowerCase().includes(q) ||
          o.username.toLowerCase().includes(q) ||
          o.items.some((i) => i.name.toLowerCase().includes(q))
      );
    }

    if (!orders.length) {
      listEl.innerHTML = `
        <div class="empty-state">
          <p style="font-weight: 800; margin-bottom: 6px;">Chưa có đơn hàng nào khớp bộ lọc</p>
          <p style="font-size: 0.86rem;">Hãy thử đổi trạng thái hoặc quay lại cửa hàng đặt mua Robux nhé!</p>
        </div>
      `;
      return;
    }

    listEl.innerHTML = orders
      .map((order) => {
        const st = STATUS_META[order.status] || STATUS_META.processing;
        return `
          <article class="order-card">
            <div class="order-top">
              <div style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap;">
                <span class="order-id">${Sec.escapeHtml(order.id)}</span>
                <span class="badge ${st.badge}">${st.label}</span>
                <span style="font-size: 0.8rem; font-weight: 600; color: var(--text-muted);">🕒 ${Sec.escapeHtml(order.createdAt)}</span>
              </div>
              <div style="font-size: 0.84rem; font-weight: 600; color: var(--text-secondary);">
                Thanh toán: <strong style="color: var(--text-primary);">${Sec.escapeHtml(PAYMENT_LABELS[order.paymentMethod] || order.paymentMethod)}</strong>
              </div>
            </div>

            <div class="order-body">
              <div>
                <div class="order-items-mini">
                  ${order.items
                    .map(
                      (item) => `
                    <div class="order-item-line">
                      <span class="badge badge-pink">${item.qty}x</span>
                      <strong>${Sec.escapeHtml(item.name)}</strong>
                      <span style="color: var(--kitty-sky); font-family: var(--font-mono); font-size: 0.82rem; font-weight: 700;">(${Store.formatNumber(item.robux * item.qty)} R$)</span>
                    </div>`
                    )
                    .join('')}
                </div>
                ${
                  order.giftCodes && order.giftCodes.length
                    ? order.giftCodes
                        .map(
                          (code) => `
                        <div class="gift-code-box">
                          <span>🎁 ${code}</span>
                          <button class="btn btn-secondary btn-sm" data-copy-text="${code}" data-copy-label="mã Gift Card">Copy</button>
                        </div>`
                        )
                        .join('')
                    : ''
                }
              </div>

              <div style="font-size: 0.85rem; font-weight: 600; color: var(--text-secondary); display: flex; flex-direction: column; gap: 4px;">
                <div>Roblox User: <strong style="color: var(--text-primary);">${Sec.escapeHtml(order.username)}</strong></div>
                ${
                  order.email
                    ? `<div>Email bảo mật: <strong style="font-family: var(--font-mono); font-size: 0.78rem;">${Sec.escapeHtml(Sec.maskEmail(order.email))}</strong></div>`
                    : ''
                }
                <div>Tổng Robux: <strong style="color: var(--kitty-red); font-family: var(--font-mono);">${Store.formatNumber(order.totalRobux)} R$</strong></div>
                ${
                  order.gamepassPriceRequired > 0
                    ? `<div>Giá Gamepass: <strong style="color: var(--kitty-sky); font-family: var(--font-mono);">${Store.formatNumber(order.gamepassPriceRequired)} R$</strong></div>`
                    : ''
                }
              </div>

              <div style="text-align: right;">
                <div style="font-size: 0.78rem; font-weight: 700; color: var(--text-muted);">Tổng thanh toán</div>
                <div style="font-family: var(--font-mono); font-size: 1.2rem; font-weight: 800; color: var(--kitty-red); margin-bottom: 8px;">
                  ${Store.formatVND(order.total)}
                </div>
                ${
                  order.status === 'pending'
                    ? `<button class="btn btn-primary btn-sm" data-reopen-qr="${order.id}">Thanh toán QR ngay</button>`
                    : ''
                }
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  // ========================================================================
  // FAQ VIEW
  // ========================================================================
  function renderFaq() {
    const el = document.getElementById('faqList');
    if (!el || el.dataset.rendered) return;
    el.dataset.rendered = 'true';
    el.innerHTML = Data.FAQS.map(
      (faq, idx) => `
        <div class="faq-item ${idx === 0 ? 'open' : ''}">
          <button class="faq-question" type="button">
            <span>${Sec.escapeHtml(faq.q)}</span>
            <span class="faq-chevron">▾</span>
          </button>
          <div class="faq-answer">${Sec.escapeHtml(faq.a).replace(/\n/g, '<br/>')}</div>
        </div>
      `
    ).join('');

    el.querySelectorAll('.faq-question').forEach((btn) => {
      btn.addEventListener('click', () => {
        btn.parentElement.classList.toggle('open');
      });
    });
  }

  // ========================================================================
  // ADMIN DASHBOARD VIEW
  // ========================================================================
  function renderAdminView() {
    const state = Store.getState();

    // Sync Cloud Database Panel UI
    const badge = document.getElementById('dbModeBadge');
    const sbUrlInput = document.getElementById('sbUrlInput');
    const sbKeyInput = document.getElementById('sbKeyInput');
    const sbSyncBtn = document.getElementById('sbSyncBtn');
    const sbDisconnectBtn = document.getElementById('sbDisconnectBtn');
    const sbStatusEl = document.getElementById('sbConnectionStatus');
    const creditForm = document.getElementById('adminCreditWalletForm');

    if (Supa && badge) {
      const cfg = Supa.getConfig();
      if (sbUrlInput && !sbUrlInput.matches(':focus')) sbUrlInput.value = cfg.url || '';
      if (sbKeyInput && !sbKeyInput.matches(':focus')) sbKeyInput.value = cfg.anonKey || '';

      if (state.cloudMode) {
        badge.className = 'badge badge-mint';
        badge.textContent = '🟢 Cloud Supabase (PostgreSQL)';
        if (sbSyncBtn) sbSyncBtn.style.display = 'inline-flex';
        if (sbDisconnectBtn) sbDisconnectBtn.style.display = 'inline-flex';
        if (creditForm) creditForm.style.display = 'block';
        if (sbStatusEl) {
          const roleNote =
            state.currentUser && state.currentUser.role === 'admin'
              ? 'Tài khoản hiện tại có quyền ADMIN ✓'
              : 'Lưu ý: Hãy đăng nhập tài khoản có role = admin trên Supabase để duyệt đơn & sửa gói.';
          sbStatusEl.style.color = '#059669';
          sbStatusEl.textContent = `✓ Đang đồng bộ trực tiếp với ${cfg.url} • ${roleNote}`;
        }
      } else {
        badge.className = 'badge badge-amber';
        badge.textContent = '🟡 Local Demo Mode';
        if (sbSyncBtn) sbSyncBtn.style.display = 'none';
        if (sbDisconnectBtn) sbDisconnectBtn.style.display = 'none';
        if (creditForm) creditForm.style.display = 'none';
        if (sbStatusEl) {
          sbStatusEl.style.color = '#7c4862';
          sbStatusEl.textContent =
            'Đang lưu tạm trên trình duyệt (localStorage). Dán Supabase URL & Anon Key ở trên để chuyển sang PostgreSQL Cloud thật!';
        }
      }
    }

    const completedOrders = state.orders.filter((o) => o.status === 'completed');
    const activeOrders = state.orders.filter((o) => o.status === 'pending' || o.status === 'processing');
    const revenue = state.orders
      .filter((o) => o.status === 'completed' || o.status === 'processing')
      .reduce((s, o) => s + o.total, 0);
    const totalRobuxSold = state.orders
      .filter((o) => o.status !== 'cancelled')
      .reduce((s, o) => s + o.totalRobux, 0);

    document.getElementById('adminKpiGrid').innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">Doanh thu ghi nhận</div>
        <div class="kpi-value" style="color: var(--kitty-red);">${Store.formatVND(revenue)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Đơn hoàn thành</div>
        <div class="kpi-value">${completedOrders.length} / ${state.orders.length}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Đơn đang chờ duyệt</div>
        <div class="kpi-value" style="color: #d97706;">${activeOrders.length}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Tổng Robux đã giao dịch</div>
        <div class="kpi-value" style="color: var(--kitty-sky);">${Store.formatNumber(totalRobuxSold)} R$</div>
      </div>
    `;

    document.getElementById('adminOrderCount').textContent = `${state.orders.length} đơn`;

    document.getElementById('adminOrdersTbody').innerHTML = state.orders
      .map((order) => {
        const st = STATUS_META[order.status] || STATUS_META.processing;
        return `
          <tr>
            <td style="font-family: var(--font-mono); font-weight: 800; color: var(--kitty-red);">${Sec.escapeHtml(order.id)}</td>
            <td><strong>${Sec.escapeHtml(order.username)}</strong></td>
            <td style="font-family: var(--font-mono); font-weight: 700;">${Store.formatNumber(order.totalRobux)} R$</td>
            <td style="font-family: var(--font-mono); font-weight: 700;">${Store.formatVND(order.total)}</td>
            <td><span class="badge ${st.badge}">${st.label}</span></td>
            <td>
              <div style="display: flex; gap: 6px; flex-wrap: wrap;">
                ${
                  order.status !== 'completed'
                    ? `<button class="btn btn-outline-emerald btn-sm" data-admin-status="completed" data-order-id="${order.id}">Duyệt xong</button>`
                    : ''
                }
                ${
                  order.status !== 'cancelled' && order.status !== 'completed'
                    ? `<button class="btn btn-danger btn-sm" data-admin-status="cancelled" data-order-id="${order.id}">Hủy</button>`
                    : ''
                }
              </div>
            </td>
          </tr>
        `;
      })
      .join('');

    document.getElementById('adminPackagesList').innerHTML = state.packages
      .map(
        (p) => `
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; background: #fff6fa; padding: 10px 12px; border-radius: 12px; border: 1.5px solid var(--border-subtle);">
          <div>
            <div style="font-weight: 800; font-size: 0.86rem;">${Sec.escapeHtml(p.name)}</div>
            <div style="font-size: 0.76rem; font-weight: 700; color: var(--text-secondary); font-family: var(--font-mono);">
              ${Store.formatNumber(p.robux)} R$ • ${Store.formatVND(p.price)}
            </div>
          </div>
          <button class="btn btn-danger btn-sm" data-admin-del-pkg="${p.id}">Xóa</button>
        </div>
      `
      )
      .join('');
  }

  function renderAll() {
    renderHeaderState();
    renderLunarHomeSections();
    renderCalculator();
    renderPackages();
    renderCartDrawer();
    if (uiState.activeView === 'orders') renderOrdersView();
    if (uiState.activeView === 'guide') renderFaq();
    if (uiState.activeView === 'admin') {
      renderAdminView();
      loadAdminChatInbox(true);
    }
  }

  // ========================================================================
  // EVENT BINDINGS
  // ========================================================================
  function initEvents() {
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    document.getElementById('mobileMenuBtn').addEventListener('click', () => {
      document.getElementById('navLinks').classList.toggle('mobile-open');
    });

    const heroSecBtn = document.getElementById('heroSecurityBtn');
    if (heroSecBtn) heroSecBtn.addEventListener('click', openSecurityCenterModal);
    const bannerSecBtn = document.getElementById('bannerSecurityBtn');
    if (bannerSecBtn) bannerSecBtn.addEventListener('click', openSecurityCenterModal);
    const footerSecBtn = document.getElementById('footerSecurityBtn');
    if (footerSecBtn) footerSecBtn.addEventListener('click', openSecurityCenterModal);

    // Floating Support Chatbox Toggle
    const chatboxEl = document.getElementById('customerChatbox');
    const toggleChatbox = (forceOpen) => {
      if (!chatboxEl) return;
      uiState.chatOpen = typeof forceOpen === 'boolean' ? forceOpen : !uiState.chatOpen;
      chatboxEl.classList.toggle('open', uiState.chatOpen);
      if (uiState.chatOpen) {
        loadCustomerChatMessages();
        if (!uiState.chatPollTimer) {
          uiState.chatPollTimer = setInterval(() => {
            if (uiState.chatOpen) loadCustomerChatMessages(true);
            if (uiState.activeView === 'admin') loadAdminChatInbox(true);
          }, 4000);
        }
      }
    };
    const fab = document.getElementById('openSupportFab');
    if (fab) fab.addEventListener('click', () => toggleChatbox());
    const closeChatBtn = document.getElementById('closeChatboxBtn');
    if (closeChatBtn) closeChatBtn.addEventListener('click', () => toggleChatbox(false));
    const fSup = document.getElementById('footerSupportBtn');
    if (fSup) fSup.addEventListener('click', () => toggleChatbox(true));

    initSupportChatHandlers();

    // TOP Nạp / Nạp nhanh tab switcher
    document.querySelectorAll('[data-dep-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.depTab;
        document.querySelectorAll('[data-dep-tab]').forEach((b) => b.classList.toggle('active', b === btn));
        document.getElementById('depTabTop').style.display = tab === 'top' ? 'flex' : 'none';
        document.getElementById('depTabQuick').style.display = tab === 'quick' ? 'flex' : 'none';
      });
    });

    const topDepCta = document.getElementById('topDepositCtaBtn');
    if (topDepCta) topDepCta.addEventListener('click', () => openWalletTopupModal('bank'));

    const qBankBtn = document.getElementById('quickOpenBankBtn');
    if (qBankBtn) qBankBtn.addEventListener('click', () => openWalletTopupModal('bank'));
    const qCardBtn = document.getElementById('quickOpenCardBtn');
    if (qCardBtn) qCardBtn.addEventListener('click', () => openWalletTopupModal('card'));
    const qTopupBtn = document.getElementById('quickOpenTopupModalBtn');
    if (qTopupBtn) qTopupBtn.addEventListener('click', () => openWalletTopupModal('bank'));

    // Homepage Robux-Gamepass Category live search
    const homeCatFilter = document.getElementById('homeCatFilter');
    if (homeCatFilter) {
      homeCatFilter.addEventListener('input', (e) => {
        uiState.homeCatQuery = e.target.value;
        renderLunarHomeSections();
      });
    }

    // Dark Leaderboard Month/All toggle
    const mBtn = document.getElementById('topRobuxMonthBtn');
    const aBtn = document.getElementById('topRobuxAllBtn');
    if (mBtn && aBtn) {
      const syncRankBtns = () => {
        const isM = uiState.topRobuxPeriod === 'month';
        mBtn.style.background = isM ? 'var(--gradient-brand)' : 'rgba(255,255,255,0.1)';
        mBtn.style.color = isM ? '#fff' : '#fbcfe8';
        aBtn.style.background = !isM ? 'var(--gradient-brand)' : 'rgba(255,255,255,0.1)';
        aBtn.style.color = !isM ? '#fff' : '#fbcfe8';
        renderLunarHomeSections();
      };
      mBtn.addEventListener('click', () => {
        uiState.topRobuxPeriod = 'month';
        syncRankBtns();
      });
      aBtn.addEventListener('click', () => {
        uiState.topRobuxPeriod = 'all';
        syncRankBtns();
      });
    }

    // Global delegated clicks
    document.addEventListener('click', (e) => {
      if (e.target.closest('#openLoginBtn')) {
        openAuthModal('login');
        return;
      }

      if (e.target.closest('#openProfileBtn')) {
        openSecurityCenterModal();
        return;
      }

      const catActionBtn = e.target.closest('[data-cat-action]');
      if (catActionBtn) {
        const actionType = catActionBtn.dataset.catAction;
        const actionVal = catActionBtn.dataset.catVal;
        if (actionType === 'robux-tab') {
          uiState.calcMethod = actionVal || 'gamepass';
          switchView('robux-config');
        } else if (actionType === 'gamepass-query') {
          switchView('gamepass-shop');
          if (actionVal) {
            const inp = document.getElementById('gpShopSearchInput');
            if (inp) inp.value = actionVal;
            runGamepassShopSearch(actionVal);
          }
        }
        return;
      }

      const switchBtn = e.target.closest('[data-switch-view]');
      if (switchBtn) {
        switchView(switchBtn.dataset.switchView);
        return;
      }

      const quickCat = e.target.closest('[data-quick-cat]');
      if (quickCat) {
        uiState.category = quickCat.dataset.quickCat;
        switchView('store');
        document.querySelectorAll('#categoryTabs .filter-tab').forEach((t) => {
          t.classList.toggle('active', t.dataset.category === uiState.category);
        });
        renderPackages();
        return;
      }

      const addCartBtn = e.target.closest('[data-add-cart]');
      if (addCartBtn) {
        const pkg = Store.getState().packages.find((p) => p.id === addCartBtn.dataset.addCart);
        if (pkg) {
          Store.addToCart(pkg);
          showToast(`Đã thêm "${pkg.name}" vào giỏ hàng!`);
        }
        return;
      }

      const buyNowBtn = e.target.closest('[data-buy-now]');
      if (buyNowBtn) {
        const pkg = Store.getState().packages.find((p) => p.id === buyNowBtn.dataset.buyNow);
        if (pkg) {
          Store.addToCart(pkg);
          openCheckoutFormModal();
        }
        return;
      }

      const qtyBtn = e.target.closest('[data-qty-id]');
      if (qtyBtn) {
        Store.updateCartQty(qtyBtn.dataset.qtyId, Number(qtyBtn.dataset.qtyDelta));
        return;
      }

      const rmBtn = e.target.closest('[data-remove-cart]');
      if (rmBtn) {
        Store.removeFromCart(rmBtn.dataset.removeCart);
        return;
      }

      const copyVoucherBtn = e.target.closest('[data-copy-voucher]');
      if (copyVoucherBtn) {
        const code = copyVoucherBtn.dataset.copyVoucher;
        Store.setVoucher(code);
        copyToClipboard(code, `mã giảm giá ${code} (và đã tự động áp vào giỏ)`);
        return;
      }

      const copyTextBtn = e.target.closest('[data-copy-text]');
      if (copyTextBtn) {
        copyToClipboard(copyTextBtn.dataset.copyText, copyTextBtn.dataset.copyLabel);
        return;
      }

      const closeModalBtn = e.target.closest('[data-close-modal]');
      if (closeModalBtn) {
        closeAllOverlays();
        return;
      }

      const reopenQrBtn = e.target.closest('[data-reopen-qr]');
      if (reopenQrBtn) {
        const order = Store.getState().orders.find((o) => o.id === reopenQrBtn.dataset.reopenQr);
        if (order) showQrPaymentModal(order);
        return;
      }

      const adminStatusBtn = e.target.closest('[data-admin-status]');
      if (adminStatusBtn) {
        Store.updateOrderStatus(adminStatusBtn.dataset.orderId, adminStatusBtn.dataset.adminStatus).then((res) => {
          if (res && !res.ok) {
            showToast(res.error || 'Không thể cập nhật đơn hàng.', true);
          } else {
            showToast(`Đã cập nhật trạng thái đơn ${adminStatusBtn.dataset.orderId}!`);
          }
        });
        return;
      }

      const adminDelPkgBtn = e.target.closest('[data-admin-del-pkg]');
      if (adminDelPkgBtn) {
        Store.deletePackage(adminDelPkgBtn.dataset.adminDelPkg).then((res) => {
          if (res && !res.ok) {
            showToast(res.error || 'Không thể xóa gói (cần quyền Admin).', true);
          } else {
            showToast('Đã xóa gói Robux khỏi cửa hàng.');
          }
        });
        return;
      }

      if (e.target.id === 'emptyCartBrowseBtn') {
        closeAllOverlays();
        switchView('store');
      }
    });

    // Cart drawer & overlay controls
    document.getElementById('openCartBtn').addEventListener('click', openCartDrawer);
    document.getElementById('closeCartBtn').addEventListener('click', closeAllOverlays);
    document.getElementById('overlay').addEventListener('click', closeAllOverlays);
    document.getElementById('openWalletBtn').addEventListener('click', () => openWalletTopupModal('bank'));

    document.getElementById('drawerApplyVoucherBtn').addEventListener('click', () => {
      const code = document.getElementById('drawerVoucherInput').value.trim();
      Store.setVoucher(code);
      const totals = Store.getCartTotals();
      if (totals.voucherValid) {
        showToast(totals.voucherMessage);
      } else if (code) {
        showToast(totals.voucherMessage, true);
      }
    });

    document.getElementById('proceedCheckoutBtn').addEventListener('click', openCheckoutFormModal);

    // Custom Calculator Events (2-Way Converter: R$ <-> VNĐ)
    const robuxInput = document.getElementById('calcRobuxInput');
    const vndInput = document.getElementById('calcVndInput');
    const robuxRange = document.getElementById('calcRobuxRange');

    robuxInput.addEventListener('input', () => {
      uiState.calcRobux = Number(robuxInput.value) || 100;
      robuxRange.value = Math.min(20000, Math.max(100, uiState.calcRobux));
      renderCalculator();
    });

    if (vndInput) {
      vndInput.addEventListener('input', () => {
        const method = uiState.calcMethod === 'giftcard' ? 'instant' : uiState.calcMethod;
        const rate = Store.getState().rates[method] || 135;
        const vnd = Number(vndInput.value) || 0;
        const computedRobux = Math.max(100, Math.min(50000, Math.round(vnd / rate)));
        uiState.calcRobux = computedRobux;
        robuxInput.value = computedRobux;
        robuxRange.value = Math.min(20000, computedRobux);
        renderCalculator();
      });
    }

    robuxRange.addEventListener('input', () => {
      uiState.calcRobux = Number(robuxRange.value);
      robuxInput.value = uiState.calcRobux;
      renderCalculator();
    });

    document.querySelectorAll('[data-calc-method]').forEach((btn) => {
      btn.addEventListener('click', () => {
        uiState.calcMethod = btn.dataset.calcMethod;
        renderCalculator();
      });
    });

    document.querySelectorAll('[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        uiState.calcRobux = Number(btn.dataset.preset);
        robuxInput.value = uiState.calcRobux;
        robuxRange.value = Math.min(20000, uiState.calcRobux);
        renderCalculator();
      });
    });

    const buildCustomRobuxPkg = () => {
      const robux = Math.max(100, Math.min(50000, Number(uiState.calcRobux) || 100));
      const method = uiState.calcMethod === 'giftcard' ? 'instant' : uiState.calcMethod;
      const rate = Store.getState().rates[method] || 135;
      return {
        id: `custom-${uiState.calcMethod}-${robux}`,
        name: `Robux Tùy Chỉnh ${Store.formatNumber(robux)} R$ (${uiState.calcMethod === 'gamepass' ? '120h Gamepass' : uiState.calcMethod === 'giftcard' ? 'Gift Card' : 'Chính hãng'})`,
        category: uiState.calcMethod,
        robux,
        bonus: 0,
        price: robux * rate
      };
    };

    document.getElementById('calcBuyNowBtn').addEventListener('click', () => {
      Store.addToCart(buildCustomRobuxPkg());
      openCheckoutFormModal();
    });

    const calcAddCartBtn = document.getElementById('calcAddCartBtn');
    if (calcAddCartBtn) {
      calcAddCartBtn.addEventListener('click', () => {
        const pkg = buildCustomRobuxPkg();
        Store.addToCart(pkg);
        showToast(`Đã thêm "${pkg.name}" vào giỏ hàng!`);
      });
    }

    // Catalog filter & sort
    document.querySelectorAll('#categoryTabs .filter-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        uiState.category = tab.dataset.category;
        document.querySelectorAll('#categoryTabs .filter-tab').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        renderPackages();
      });
    });

    document.getElementById('catalogSearch').addEventListener('input', (e) => {
      uiState.searchQuery = e.target.value;
      renderPackages();
    });

    document.getElementById('catalogSort').addEventListener('change', (e) => {
      uiState.sortBy = e.target.value;
      renderPackages();
    });

    // Order tracking filters
    document.querySelectorAll('#orderStatusTabs .filter-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        uiState.orderFilterStatus = tab.dataset.orderStatus;
        document.querySelectorAll('#orderStatusTabs .filter-tab').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        renderOrdersView();
      });
    });

    document.getElementById('orderSearchInput').addEventListener('input', (e) => {
      uiState.orderSearch = e.target.value;
      renderOrdersView();
    });

    // Admin Add Package Form
    document.getElementById('adminAddPackageForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('pkgNameInput').value.trim();
      const category = document.getElementById('pkgCategoryInput').value;
      const badge = document.getElementById('pkgBadgeInput').value.trim();
      const robux = Number(document.getElementById('pkgRobuxInput').value);
      const bonus = Number(document.getElementById('pkgBonusInput').value || 0);
      const price = Number(document.getElementById('pkgPriceInput').value);
      const originalPrice = Number(document.getElementById('pkgOldPriceInput').value || 0);
      const description = document.getElementById('pkgDescInput').value.trim();

      if (!name || robux < 100 || price < 1000) {
        showToast('Vui lòng nhập đầy đủ tên gói, số Robux (>=100) và giá bán.', true);
        return;
      }

      const res = await Store.addPackage({ name, category, badge, robux, bonus, price, originalPrice, description });
      if (res && !res.ok) {
        showToast(res.error || 'Không thể thêm gói (cần quyền Admin trên Supabase).', true);
        return;
      }
      e.target.reset();
      document.getElementById('pkgBadgeInput').value = 'MỚI';
      showToast(`Đã thêm gói "${name}" vào cửa hàng!`);
    });

    // Cloud Database Management Controls (Supabase Connect / Copy SQL / CSV / Backup JSON)
    // Clear inline Supabase validation error on input
    const sbUrlInput = document.getElementById('sbUrlInput');
    if (sbUrlInput) {
      sbUrlInput.addEventListener('input', () => {
        const statusEl = document.getElementById('sbConnectionStatus');
        if (statusEl && statusEl.textContent.startsWith('✕')) {
          statusEl.textContent = '';
        }
      });
    }

    const sbForm = document.getElementById('supabaseConfigForm');
    if (sbForm) {
      sbForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const url = document.getElementById('sbUrlInput').value.trim();
        const key = document.getElementById('sbKeyInput').value.trim();
        const statusEl = document.getElementById('sbConnectionStatus');
        if (statusEl) {
          statusEl.style.color = '#ff2e63';
          statusEl.textContent = '⏳ Đang kiểm tra kết nối Supabase PostgreSQL...';
        }
        const res = await Store.connectSupabaseCloud(url, key);
        if (!res.ok) {
          if (statusEl) {
            statusEl.style.color = '#e11d48';
            statusEl.textContent = `✕ ${res.error}`;
          }
          showToast(res.error, true);
          return;
        }
        showToast(res.message || 'Kết nối Supabase Cloud thành công!');
      });
    }

    const sbSyncBtn = document.getElementById('sbSyncBtn');
    if (sbSyncBtn) {
      sbSyncBtn.addEventListener('click', async () => {
        const res = await Store.syncFromCloud();
        if (res.ok) showToast('Đã đồng bộ dữ liệu mới nhất từ Supabase Cloud!');
        else showToast(res.error, true);
      });
    }

    const sbDisconnectBtn = document.getElementById('sbDisconnectBtn');
    if (sbDisconnectBtn) {
      sbDisconnectBtn.addEventListener('click', async () => {
        await Store.disconnectSupabaseCloud();
        showToast('Đã ngắt kết nối Cloud và chuyển về chế độ Local Demo.');
      });
    }

    const copySqlBtn = document.getElementById('copySchemaSqlBtn');
    if (copySqlBtn) {
      copySqlBtn.addEventListener('click', async () => {
        try {
          const resp = await fetch('/supabase/schema.sql');
          if (!resp.ok) throw new Error('HTTP ' + resp.status);
          const sqlText = await resp.text();
          await copyToClipboard(sqlText, 'toàn bộ SQL schema.sql (dán vào Supabase SQL Editor -> Run)');
        } catch {
          showToast('Hãy mở trực tiếp file supabase/schema.sql trong thư mục dự án.', true);
        }
      });
    }

    const exportCsvBtn = document.getElementById('exportOrdersCsvBtn');
    if (exportCsvBtn) {
      exportCsvBtn.addEventListener('click', () => {
        const orders = Store.getState().orders;
        const headers = ['MaDon', 'ThoiGian', 'RobloxUsername', 'Email', 'PhuongThuc', 'TrangThai', 'TongRobux', 'GiamGiaVND', 'TongTienVND', 'SanPham'];
        const escCsv = (val) => `"${String(val || '').replace(/"/g, '""')}"`;
        const rows = orders.map((o) => [
          o.id,
          o.createdAt,
          o.username,
          Sec.maskEmail(o.email || ''),
          o.paymentMethod,
          o.status,
          o.totalRobux,
          o.discount,
          o.total,
          (o.items || []).map((i) => `${i.qty}x ${i.name}`).join(' | ')
        ]);
        const csvContent = '\uFEFF' + [headers, ...rows].map((r) => r.map(escCsv).join(',')).join('\r\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `khanghy-robux-orders-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        URL.revokeObjectURL(link.href);
        showToast(`Đã xuất ${orders.length} đơn hàng ra file Excel CSV!`);
      });
    }

    const exportJsonBtn = document.getElementById('exportBackupJsonBtn');
    if (exportJsonBtn) {
      exportJsonBtn.addEventListener('click', () => {
        const st = Store.getState();
        const backup = {
          exportedAt: new Date().toISOString(),
          brand: 'Khang Hy Robux',
          mode: st.cloudMode ? 'supabase' : 'local',
          packages: st.packages,
          orders: st.orders
        };
        const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `khanghy-robux-backup-${new Date().toISOString().slice(0, 10)}.json`;
        link.click();
        URL.revokeObjectURL(link.href);
        showToast('Đã tải xuống file sao lưu dữ liệu JSON!');
      });
    }

    const creditWalletForm = document.getElementById('adminCreditWalletForm');
    if (creditWalletForm) {
      creditWalletForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('creditEmailInput').value.trim();
        const amount = Number(document.getElementById('creditAmountInput').value);
        if (!Supa || !Store.getState().cloudMode) return;
        const res = await Supa.adminCreditWallet(email, amount, 'Admin cộng tiền Ví');
        if (!res.ok) {
          showToast(res.error || 'Không thể cộng tiền (kiểm tra quyền Admin & email).', true);
          return;
        }
        e.target.reset();
        await Store.syncFromCloud();
        showToast(`Đã cộng +${Store.formatVND(amount)} vào ví của ${email}!`);
      });
    }

    document.getElementById('resetDemoBtn').addEventListener('click', () => {
      Store.resetDemoData();
      showToast('Đã khôi phục toàn bộ dữ liệu mẫu ban đầu.');
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeAllOverlays();
    });
  }

  // ========================================================================
  // ANY-GAME GAMEPASS STOREFRONT CONTROLLER (NAME OR LINK -> ALL GAMEPASSES)
  // ========================================================================
  function setGpShopStatus(html, type = 'loading') {
    const el = document.getElementById('gpShopStatus');
    if (!el) return;
    if (!html) {
      el.style.display = 'none';
      el.innerHTML = '';
      return;
    }
    el.style.display = 'flex';
    el.className = `scanner-status scanner-status-${type}`;
    el.innerHTML = html;
  }

  function renderGpShopGames() {
    const section = document.getElementById('gpShopGamesSection');
    const grid = document.getElementById('gpShopGamesGrid');
    const heading = document.getElementById('gpShopGamesHeading');
    if (!uiState.gpShopGames.length) {
      section.style.display = 'none';
      return;
    }

    section.style.display = 'block';
    heading.textContent = `🎮 Tìm thấy ${uiState.gpShopGames.length} game trên Roblox — Chọn game để quét tất cả Gamepass:`;

    grid.innerHTML = uiState.gpShopGames
      .map((g) => {
        const isActive =
          uiState.gpShopSelectedGame && Number(uiState.gpShopSelectedGame.universeId) === Number(g.universeId);
        return `
          <button type="button" class="gp-shop-game-card ${isActive ? 'active' : ''}" data-select-shop-game="${g.universeId}">
            <div class="gp-shop-game-icon">
              ${g.iconUrl ? `<img src="${Sec.escapeHtml(g.iconUrl)}" alt="${Sec.escapeHtml(g.name)}" loading="lazy" />` : '<span>🎮</span>'}
            </div>
            <div class="game-meta">
              <div class="game-title" title="${Sec.escapeHtml(g.name)}">${Sec.escapeHtml(g.name)}</div>
              <div class="game-sub">bởi ${Sec.escapeHtml(g.creatorName || 'Roblox')} ${g.creatorHasVerifiedBadge ? '✓' : ''}</div>
              <div class="game-sub" style="margin-top: 2px;">
                ${g.playerCount > 0 ? `<span style="color: #059669; font-weight: 800;">● ${Scanner.formatCompactNumber(g.playerCount)}</span>` : ''}
                ${g.likeRatio > 0 ? ` • 👍 ${g.likeRatio}%` : ''}
              </div>
            </div>
          </button>
        `;
      })
      .join('');

    grid.querySelectorAll('[data-select-shop-game]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = uiState.gpShopGames.find((x) => Number(x.universeId) === Number(btn.dataset.selectShopGame));
        if (found) loadAllGamepassesForShopGame(found);
      });
    });
  }

  function renderGpShopPasses() {
    const section = document.getElementById('gpShopPassesSection');
    const banner = document.getElementById('gpShopSelectedBanner');
    const grid = document.getElementById('gpShopPassesGrid');
    const game = uiState.gpShopSelectedGame;
    if (!game) {
      section.style.display = 'none';
      return;
    }

    // Update LunarBLX Wizard Preview & Steps Highlight
    const prevImg = document.getElementById('gpWizardPreviewImg');
    const prevTitle = document.getElementById('gpWizardPreviewTitle');
    const prevSub = document.getElementById('gpWizardPreviewSub');
    if (prevImg && game.iconUrl) prevImg.src = game.iconUrl;
    if (prevTitle) prevTitle.textContent = game.name;
    if (prevSub) {
      prevSub.textContent = `${game.creatorName || 'Roblox'} • ${(uiState.gpShopPasses || []).length} Gamepass đã quét`;
    }
    const w2 = document.getElementById('wizStep2');
    if (w2) w2.classList.add('active');

    section.style.display = 'block';
    const rate = Store.getState().rates.gamepassGift || 150;
    const allPasses = uiState.gpShopPasses || [];
    const forSaleCount = allPasses.filter((p) => p.isForSale && p.price > 0).length;

    banner.innerHTML = `
      <div style="display: flex; align-items: center; gap: 14px;">
        <div class="gp-shop-game-icon" style="width: 64px; height: 64px;">
          ${game.iconUrl ? `<img src="${Sec.escapeHtml(game.iconUrl)}" alt="${Sec.escapeHtml(game.name)}" />` : '<span>🎮</span>'}
        </div>
        <div>
          <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
            <h3 style="font-size: 1.2rem; font-weight: 800;">${Sec.escapeHtml(game.name)}</h3>
            <span class="badge badge-pink">${allPasses.length} Gamepass</span>
            <span class="badge badge-mint">${forSaleCount} đang mở bán</span>
          </div>
          <div style="font-size: 0.83rem; font-weight: 700; color: var(--text-secondary); margin-top: 3px;">
            Creator: <strong>${Sec.escapeHtml(game.creatorName || 'Roblox')}</strong> ${game.creatorHasVerifiedBadge ? '✓' : ''}
            ${game.playerCount > 0 ? ` • <span style="color: #059669;">● ${Scanner.formatCompactNumber(game.playerCount)} đang chơi</span>` : ''}
            • Place ID: <span style="font-family: var(--font-mono);">${game.rootPlaceId}</span>
          </div>
        </div>
      </div>
      <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
        <span class="rate-tag">${rate}đ / 1 R$</span>
        <a href="${Sec.escapeHtml(game.gameUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">
          Mở trên Roblox ↗
        </a>
      </div>
    `;

    let list = [...allPasses];
    if (uiState.gpShopOnlyForSale) {
      list = list.filter((p) => p.isForSale && p.price > 0);
    }
    if (uiState.gpShopPriceRange !== 'all') {
      list = list.filter((p) => {
        const vnd = (p.price || 0) * rate;
        if (uiState.gpShopPriceRange === 'under50k') return vnd < 50000;
        if (uiState.gpShopPriceRange === '50k-150k') return vnd >= 50000 && vnd <= 150000;
        if (uiState.gpShopPriceRange === 'over150k') return vnd > 150000;
        return true;
      });
    }
    if (uiState.gpShopFilterText.trim()) {
      const q = uiState.gpShopFilterText.trim().toLowerCase();
      list = list.filter(
        (p) =>
          (p.name || '').toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q)
      );
    }
    if (uiState.gpShopSort === 'price-asc') {
      list.sort((a, b) => (a.price || 0) - (b.price || 0));
    } else if (uiState.gpShopSort === 'price-desc') {
      list.sort((a, b) => (b.price || 0) - (a.price || 0));
    }

    if (!list.length) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <p style="font-weight: 800; margin-bottom: 6px;">Không tìm thấy Gamepass nào phù hợp trong "${Sec.escapeHtml(game.name)}"</p>
          <p style="font-size: 0.85rem;">Thử nhấn "Đặt Lại" hoặc bỏ chọn "Đang mở bán" để xem toàn bộ Gamepass!</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = list
      .map((gp) => {
        const vndPrice = gp.price > 0 ? gp.price * rate : 0;
        const origPrice = gp.price > 0 ? gp.price * 230 : 0;
        const canBuy = gp.isForSale && gp.price > 0;

        return `
          <article class="gp-lunar-card">
            <div class="gp-lunar-art">
              <span class="gp-ms-tag">MS: ${gp.id}</span>
              ${gp.iconUrl ? `<img src="${Sec.escapeHtml(gp.iconUrl)}" alt="${Sec.escapeHtml(gp.name)}" loading="lazy" />` : '<span style="font-size: 2.5rem;">🎫</span>'}
            </div>
            <div class="gp-lunar-title-bar" title="${Sec.escapeHtml(gp.name)}">
              ${Sec.escapeHtml(gp.name)} ${canBuy ? `(${Store.formatNumber(gp.price)} R$)` : ''}
            </div>
            <div class="gp-lunar-foot">
              ${
                canBuy
                  ? `
                <div style="font-size: 0.78rem; color: var(--text-muted); text-decoration: line-through; font-family: var(--font-mono);">${Store.formatVND(origPrice)}</div>
                <button class="btn btn-primary btn-sm btn-block" data-open-gp-modal="${gp.id}">
                  🛒 ${Store.formatVND(vndPrice)}
                </button>`
                  : `<button class="btn btn-secondary btn-sm btn-block" disabled style="opacity: 0.55;">Ngừng bán</button>`
              }
            </div>
          </article>
        `;
      })
      .join('');

    grid.querySelectorAll('[data-open-gp-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const gp = list.find((x) => Number(x.id) === Number(btn.dataset.openGpModal));
        if (gp) openGamepassBuyModal(gp, game, rate);
      });
    });
  }

  // LunarBLX-style Gamepass Buy Modal (Right-aligned fields + Live Roblox Username Check!)
  function openGamepassBuyModal(gp, game, rate) {
    const w3 = document.getElementById('wizStep3');
    if (w3) w3.classList.add('active');

    const vndPrice = gp.price * rate;
    const origPrice = gp.price * 230;
    const u = Store.getState().currentUser;
    const prefillUser = uiState.selectedScannedUser || (u ? u.robloxUsername || '' : '');

    document.getElementById('gpBuyModalTitle').textContent = `Mua Gamepass: ${gp.name} (${Store.formatNumber(gp.price)} R$)`;
    const body = document.getElementById('gpBuyModalBody');

    body.innerHTML = `
      <div class="safety-alert" style="background: #fff1f2; border-color: #fda4af; color: #9f1239;">
        <span style="font-size: 1.1rem;">⚠️</span>
        <div>
          <strong>Lưu ý quan trọng:</strong> Nhập chính xác <strong>Username Roblox</strong> của bạn (nhấn <em>Kiểm tra Acc</em> để đối chiếu đúng Avatar). Shop <u>KHÔNG BAO GIỜ</u> yêu cầu mật khẩu Roblox!
        </div>
      </div>

      <div style="display: flex; align-items: center; gap: 14px; background: #fff6fa; border: 1.5px solid var(--border-subtle); border-radius: 16px; padding: 12px 14px; margin-bottom: 16px;">
        <div class="gp-shop-pass-icon">
          ${gp.iconUrl ? `<img src="${Sec.escapeHtml(gp.iconUrl)}" alt="${Sec.escapeHtml(gp.name)}" />` : '<span>🎫</span>'}
        </div>
        <div style="flex: 1;">
          <div style="font-weight: 800; font-size: 0.96rem;">${Sec.escapeHtml(gp.name)}</div>
          <div style="font-size: 0.8rem; font-weight: 700; color: var(--text-secondary);">Game: ${Sec.escapeHtml(game.name)} • Mã: MS-${gp.id}</div>
          <div style="display: flex; align-items: baseline; gap: 8px; margin-top: 4px;">
            <strong style="color: var(--kitty-red); font-family: var(--font-mono); font-size: 1.1rem;">${Store.formatVND(vndPrice)}</strong>
            <span style="text-decoration: line-through; color: var(--text-muted); font-size: 0.8rem; font-family: var(--font-mono);">${Store.formatVND(origPrice)}</span>
            <span class="badge badge-red">-35%</span>
          </div>
        </div>
      </div>

      <form id="gpBuyModalForm">
        <div class="form-group">
          <label for="gpModalUsername">Tài khoản Roblox nhận quà (Username) *</label>
          <div style="display: flex; gap: 8px;">
            <input type="text" id="gpModalUsername" class="input-field" value="${Sec.escapeHtml(prefillUser)}" placeholder="Nhập Username Roblox..." required style="flex: 1;" />
            <button type="button" class="btn btn-outline-emerald btn-sm" id="gpModalVerifyBtn">🔍 Kiểm tra</button>
          </div>
          <div id="gpModalVerifyPreview" style="margin-top: 8px;"></div>
        </div>

        <div class="form-group">
          <label for="gpModalNote">Ghi chú cho Shop (tùy chọn)</label>
          <input type="text" id="gpModalNote" class="input-field" placeholder="VD: Gift vào buổi tối sau 19h giúp mình nhé!" />
        </div>

        <label style="display: flex; align-items: center; gap: 8px; font-size: 0.84rem; font-weight: 700; color: var(--text-primary); margin-bottom: 16px; cursor: pointer;">
          <input type="checkbox" id="gpModalConfirmCheck" required style="accent-color: var(--kitty-red); width: 17px; height: 17px;" />
          Tôi xác nhận đã nhập đúng Username Roblox nhận Gamepass
        </label>

        <div style="display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap;">
          <button type="button" class="btn btn-secondary btn-sm" data-close-modal="gpBuyModal">Hủy</button>
          <button type="button" class="btn btn-outline-emerald btn-sm" id="gpModalAddCartBtn">🛒 Thêm vào giỏ</button>
          <button type="submit" class="btn btn-primary btn-sm">🎀 Mua ngay</button>
        </div>
      </form>
    `;

    openModal('gpBuyModal');

    const userInput = body.querySelector('#gpModalUsername');
    const verifyBtn = body.querySelector('#gpModalVerifyBtn');
    const verifyPreview = body.querySelector('#gpModalVerifyPreview');

    const doVerify = async () => {
      const uname = userInput.value.trim();
      if (!uname) return;
      verifyPreview.innerHTML = `<div class="scanner-loading"><span class="kitty-spinner"></span> Đang kiểm tra tài khoản Roblox...</div>`;
      const res = await Scanner.scanRobloxAccount(uname);
      if (!res.ok) {
        verifyPreview.innerHTML = `<div class="scanner-status scanner-status-error" style="display:flex;">⚠️ ${Sec.escapeHtml(res.error)}</div>`;
        return;
      }
      uiState.selectedScannedUser = res.user.name;
      userInput.value = res.user.name;
      verifyPreview.innerHTML = `
        <div class="roblox-profile-card" style="padding: 10px 12px;">
          <div class="roblox-avatar-wrap" style="width: 42px; height: 42px;">
            ${res.user.avatarUrl ? `<img src="${Sec.escapeHtml(res.user.avatarUrl)}" alt="${Sec.escapeHtml(res.user.name)}" />` : '<span>OK</span>'}
          </div>
          <div>
            <div style="font-weight: 800; font-size: 0.9rem;">${Sec.escapeHtml(res.user.displayName)} <span class="badge badge-mint">✓ Đúng Acc</span></div>
            <div style="font-size: 0.76rem; color: var(--text-secondary); font-family: var(--font-mono);">@${Sec.escapeHtml(res.user.name)} • ID: ${res.user.id}</div>
          </div>
        </div>
      `;
    };

    verifyBtn.addEventListener('click', doVerify);
    if (prefillUser.length >= 3) doVerify();

    const buildCartPayload = () => ({
      id: `gp-gift-${game.universeId}-${gp.id}`,
      name: `[${game.name}] ${gp.name}`,
      category: 'gamepass_gift',
      robux: gp.price,
      bonus: 0,
      price: vndPrice,
      gameName: game.name,
      gamepassUrl: gp.url,
      iconUrl: gp.iconUrl || ''
    });

    body.querySelector('#gpModalAddCartBtn').addEventListener('click', () => {
      if (userInput.value.trim()) uiState.selectedScannedUser = userInput.value.trim();
      Store.addToCart(buildCartPayload());
      closeAllOverlays();
      showToast(`Đã thêm Gamepass "${gp.name}" vào giỏ hàng!`);
    });

    body.querySelector('#gpBuyModalForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const uname = userInput.value.trim();
      const check = Sec.validateRobloxUsername(uname);
      if (!check.valid) {
        showToast(check.message, true);
        return;
      }
      uiState.selectedScannedUser = check.value;
      Store.addToCart(buildCartPayload());
      closeAllOverlays();
      openCheckoutFormModal();
    });
  }

  async function loadAllGamepassesForShopGame(game) {
    uiState.gpShopSelectedGame = game;
    renderGpShopGames();

    setGpShopStatus(
      `<span class="kitty-spinner"></span> <span>Đang quét tất cả Gamepass của game <strong>${Sec.escapeHtml(game.name)}</strong> từ Roblox...</span>`,
      'loading'
    );

    const res = await Scanner.scanGamepasses(game.universeId);
    if (!res.ok) {
      setGpShopStatus(`<span>⚠️ ${Sec.escapeHtml(res.error)}</span>`, 'error');
      return;
    }

    setGpShopStatus('');
    uiState.gpShopPasses = res.gamePasses || [];
    renderGpShopPasses();
  }

  async function runGamepassShopSearch(rawInput) {
    const query = String(rawInput || '').trim();
    if (!query) {
      showToast('Vui lòng nhập tên game hoặc dán link game Roblox!', true);
      return;
    }

    uiState.gpShopFilterText = '';
    const filterEl = document.getElementById('gpShopFilterInput');
    if (filterEl) filterEl.value = '';

    if (Scanner.isGameLinkOrPlaceId(query)) {
      uiState.gpShopGames = [];
      document.getElementById('gpShopGamesSection').style.display = 'none';
      setGpShopStatus(
        `<span class="kitty-spinner"></span> <span>Đang phân tích link game & quét tất cả Gamepass từ Roblox...</span>`,
        'loading'
      );

      const res = await Scanner.resolveGameByLink(query);
      if (!res.ok) {
        setGpShopStatus(`<span>⚠️ ${Sec.escapeHtml(res.error)}</span>`, 'error');
        return;
      }

      setGpShopStatus('');
      uiState.gpShopSelectedGame = res.game;
      uiState.gpShopPasses = res.gamePasses || [];
      renderGpShopPasses();
      showToast(`Đã quét xong ${uiState.gpShopPasses.length} Gamepass từ "${res.game.name}"!`);
    } else {
      setGpShopStatus(
        `<span class="kitty-spinner"></span> <span>Đang tìm game "<strong>${Sec.escapeHtml(query)}</strong>" trên Roblox...</span>`,
        'loading'
      );

      const res = await Scanner.searchGamesByName(query);
      if (!res.ok || !res.games || res.games.length === 0) {
        setGpShopStatus(
          `<span>⚠️ ${Sec.escapeHtml((res && res.error) || `Không tìm thấy game nào với từ khóa "${query}".`)}</span>`,
          'error'
        );
        return;
      }

      uiState.gpShopGames = res.games;
      renderGpShopGames();
      // Automatically scan all Gamepasses of the #1 matching game!
      await loadAllGamepassesForShopGame(res.games[0]);
    }
  }

  function initGamepassShop() {
    const form = document.getElementById('gpShopSearchForm');
    const input = document.getElementById('gpShopSearchInput');
    const filterInput = document.getElementById('gpShopFilterInput');
    const priceFilter = document.getElementById('gpShopPriceFilter');
    const onlyForSale = document.getElementById('gpShopOnlyForSale');
    const sortSelect = document.getElementById('gpShopSortSelect');
    const resetBtn = document.getElementById('gpShopResetFilterBtn');
    if (!form || !input) return;

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      runGamepassShopSearch(input.value);
    });

    document.querySelectorAll('[data-gp-quick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.dataset.gpQuick;
        input.value = val;
        runGamepassShopSearch(val);
      });
    });

    filterInput.addEventListener('input', (e) => {
      uiState.gpShopFilterText = e.target.value;
      renderGpShopPasses();
    });

    if (priceFilter) {
      priceFilter.addEventListener('change', (e) => {
        uiState.gpShopPriceRange = e.target.value;
        renderGpShopPasses();
      });
    }

    onlyForSale.addEventListener('change', (e) => {
      uiState.gpShopOnlyForSale = e.target.checked;
      renderGpShopPasses();
    });

    sortSelect.addEventListener('change', (e) => {
      uiState.gpShopSort = e.target.value;
      renderGpShopPasses();
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        uiState.gpShopFilterText = '';
        uiState.gpShopPriceRange = 'all';
        uiState.gpShopOnlyForSale = true;
        uiState.gpShopSort = 'default';
        filterInput.value = '';
        if (priceFilter) priceFilter.value = 'all';
        onlyForSale.checked = true;
        sortSelect.value = 'default';
        renderGpShopPasses();
      });
    }
  }

  // ========================================================================
  // ROBUX CONFIGURATOR LIVE ROBLOX SCANNER INIT
  // ========================================================================
  function initHomeScanner() {
    const form = document.getElementById('robuxScannerForm');
    const input = document.getElementById('robuxScannerInput');
    const resultsHost = document.getElementById('robuxScannerResults');
    if (!form || !input || !resultsHost || !Scanner) return;

    let debounceTimer = null;
    const robuxWidget = Scanner.mountScannerWidget({
      container: resultsHost,
      requiredPrice: 0,
      compact: true,
      onAccountFound: (robloxUser) => {
        uiState.selectedScannedUser = robloxUser.name;
        renderCalculator();
      },
      onGamepassSelected: (gp, game, robloxUser) => {
        uiState.selectedScannedUser = robloxUser ? robloxUser.name : input.value.trim();
        uiState.selectedScannedGamepassUrl = gp.url;
        renderCalculator();
        showToast(
          `Đã chọn Gamepass "${gp.name}" (${Store.formatNumber(gp.price)} R$) — sẵn sàng điền tự động khi đặt mua!`
        );
      }
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      robuxWidget.runScan(input.value.trim());
    });

    input.addEventListener('input', () => {
      clearTimeout(debounceTimer);
      const val = input.value.trim();
      if (val.length >= 3) {
        debounceTimer = setTimeout(() => robuxWidget.runScan(val), 700);
      }
    });

    document.querySelectorAll('[data-try-roblox]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const uname = btn.dataset.tryRoblox;
        input.value = uname;
        robuxWidget.runScan(uname);
      });
    });
  }

  // Recovery Link Password Reset Modal (when user clicks Reset Password link in Gmail)
  function openSetNewPasswordModal() {
    document.getElementById('authModalTitle').textContent = '🔑 Đặt mật khẩu mới';
    const body = document.getElementById('authModalBody');
    body.innerHTML = `
      <div class="safety-alert">
        <span style="font-size: 1.1rem;">🎀</span>
        <div>
          <strong>Xác thực Gmail thành công!</strong> Hãy nhập mật khẩu mới cho tài khoản Khang Hy Robux của bạn bên dưới.
        </div>
      </div>
      <form id="directResetPwForm">
        <div class="form-group">
          <label for="directNewPw">Mật khẩu mới (tối thiểu 8 ký tự) *</label>
          <input type="password" id="directNewPw" class="input-field" placeholder="Nhập mật khẩu mới..." required autocomplete="new-password" />
        </div>
        <button type="submit" class="btn btn-primary btn-block btn-lg" id="directResetSaveBtn">
          🎀 Lưu mật khẩu mới
        </button>
      </form>
    `;
    openModal('authModal');

    body.querySelector('#directResetPwForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const pw = body.querySelector('#directNewPw').value;
      if (!pw || pw.length < 8) {
        showToast('Mật khẩu mới phải có tối thiểu 8 ký tự.', true);
        return;
      }
      const btn = body.querySelector('#directResetSaveBtn');
      btn.disabled = true;
      btn.textContent = 'Đang lưu...';
      const res = await Supa.updatePasswordDirect(pw);
      btn.disabled = false;
      btn.textContent = '🎀 Lưu mật khẩu mới';
      if (!res.ok) {
        showToast(res.error, true);
        return;
      }
      Store.getState().pendingPasswordRecovery = false;
      closeAllOverlays();
      showToast('Đổi mật khẩu thành công! Chào mừng bạn quay lại Khang Hy Robux 🎀');
    });
  }

  // ========================================================================
  // LIVE CUSTOMER SUPPORT CHAT + ADMIN INBOX (WITH "✓✓ ĐÃ XEM" READ RECEIPTS)
  // ========================================================================
  function getCustomerThreadId() {
    const u = Store.getState().currentUser;
    if (u && u.email) return 'user_' + u.email.toLowerCase();
    let guestId = localStorage.getItem('khanghy_guest_chat_id');
    if (!guestId) {
      guestId = 'guest_' + Math.random().toString(36).slice(2, 10);
      localStorage.setItem('khanghy_guest_chat_id', guestId);
    }
    return guestId;
  }

  function formatShortTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  }

  async function loadCustomerChatMessages(silent = false) {
    const host = document.getElementById('customerChatMessages');
    if (!host || !Supa || !Store.getState().cloudMode) return;

    const threadId = getCustomerThreadId();
    const msgs = await Supa.fetchChatMessages(threadId);

    if (!msgs.length) {
      host.innerHTML = `
        <div class="chat-bubble-wrap theirs">
          <div class="chat-bubble">🎀 Xin chào! Bạn cần hỗ trợ nạp Robux, tìm Gamepass hay kiểm tra đơn hàng? Nhắn ngay bên dưới nhé!</div>
          <div class="chat-meta">Admin Khang Hy</div>
        </div>
      `;
      return;
    }

    const wasAtBottom = host.scrollHeight - host.scrollTop - host.clientHeight < 60;
    host.innerHTML = msgs
      .map((m) => {
        const isMine = m.sender_role === 'customer';
        const seenHtml = isMine
          ? m.seen_at
            ? `<span class="chat-seen-tag">✓✓ Đã xem (${formatShortTime(m.seen_at)})</span>`
            : `<span>✓ Đã gửi</span>`
          : `<span>🎀 Admin</span>`;
        return `
          <div class="chat-bubble-wrap ${isMine ? 'mine' : 'theirs'}">
            <div class="chat-bubble">${Sec.escapeHtml(m.message)}</div>
            <div class="chat-meta">${formatShortTime(m.created_at)} • ${seenHtml}</div>
          </div>
        `;
      })
      .join('');

    if (!silent || wasAtBottom) {
      host.scrollTop = host.scrollHeight;
    }
  }

  async function loadAdminChatInbox(silent = false) {
    const threadsHost = document.getElementById('adminChatThreadsList');
    const msgsHost = document.getElementById('adminChatMessages');
    const replyForm = document.getElementById('adminChatReplyForm');
    if (!threadsHost || !msgsHost || !Supa || !Store.getState().cloudMode) return;

    const u = Store.getState().currentUser;
    if (!u || u.role !== 'admin') {
      threadsHost.innerHTML = `<div class="empty-state" style="padding: 18px; font-size: 0.82rem;">Hãy đăng nhập bằng tài khoản <strong>Admin</strong> để xem và trả lời tin nhắn khách hàng.</div>`;
      return;
    }

    const allMsgs = await Supa.fetchAllChatMessagesAdmin();
    if (!allMsgs.length) {
      threadsHost.innerHTML = `<div class="empty-state" style="padding: 18px; font-size: 0.82rem;">Chưa có tin nhắn khách hàng nào.</div>`;
      return;
    }

    // Group messages by thread_id
    const threadMap = new Map();
    for (const m of allMsgs) {
      if (!threadMap.has(m.thread_id)) {
        threadMap.set(m.thread_id, { threadId: m.thread_id, name: m.sender_name, msgs: [], unread: 0 });
      }
      const t = threadMap.get(m.thread_id);
      t.msgs.push(m);
      if (m.sender_role === 'customer') {
        t.name = m.sender_name || t.name;
        if (!m.seen_at) t.unread += 1;
      }
    }

    const threads = Array.from(threadMap.values()).sort((a, b) => {
      const aLast = a.msgs[a.msgs.length - 1].created_at;
      const bLast = b.msgs[b.msgs.length - 1].created_at;
      return bLast.localeCompare(aLast);
    });

    threadsHost.innerHTML = threads
      .map((t) => {
        const last = t.msgs[t.msgs.length - 1];
        const isActive = uiState.adminSelectedThreadId === t.threadId;
        return `
          <button type="button" class="admin-thread-item ${isActive ? 'active' : ''}" data-admin-thread="${Sec.escapeHtml(t.threadId)}">
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 6px; margin-bottom: 3px;">
              <strong style="font-size: 0.85rem;">${Sec.escapeHtml(t.name)}</strong>
              ${t.unread > 0 ? `<span class="badge badge-red">${t.unread} mới</span>` : `<span style="font-size: 0.7rem; color: #059669; font-weight: 800;">✓✓ Đã xem</span>`}
            </div>
            <div style="font-size: 0.76rem; color: var(--text-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
              ${Sec.escapeHtml(last.message)}
            </div>
          </button>
        `;
      })
      .join('');

    threadsHost.querySelectorAll('[data-admin-thread]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        uiState.adminSelectedThreadId = btn.dataset.adminThread;
        // Mark all customer messages in this thread as "Đã xem" on Supabase!
        await Supa.adminMarkChatSeen(uiState.adminSelectedThreadId);
        await loadAdminChatInbox(false);
      });
    });

    if (uiState.adminSelectedThreadId && threadMap.has(uiState.adminSelectedThreadId)) {
      const activeThread = threadMap.get(uiState.adminSelectedThreadId);
      if (replyForm) replyForm.style.display = 'flex';
      if (activeThread.unread > 0) {
        await Supa.adminMarkChatSeen(uiState.adminSelectedThreadId);
      }

      msgsHost.innerHTML = activeThread.msgs
        .map((m) => {
          const isAdmin = m.sender_role === 'admin';
          return `
            <div class="chat-bubble-wrap ${isAdmin ? 'mine' : 'theirs'}">
              <div class="chat-bubble">${Sec.escapeHtml(m.message)}</div>
              <div class="chat-meta">${Sec.escapeHtml(m.sender_name)} • ${formatShortTime(m.created_at)}${!isAdmin && m.seen_at ? ' • <span class="chat-seen-tag">✓✓ Đã xem</span>' : ''}</div>
            </div>
          `;
        })
        .join('');
      if (!silent) msgsHost.scrollTop = msgsHost.scrollHeight;
    }
  }

  function initSupportChatHandlers() {
    const custForm = document.getElementById('customerChatForm');
    const custInput = document.getElementById('customerChatInput');
    if (custForm && custInput) {
      custForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const text = custInput.value.trim();
        if (!text) return;
        const u = Store.getState().currentUser;
        custInput.value = '';
        const res = await Supa.sendChatMessage({
          threadId: getCustomerThreadId(),
          userId: u ? u.id : null,
          senderRole: 'customer',
          senderName: u ? u.name : 'Khách ghé thăm',
          message: text
        });
        if (!res.ok) {
          showToast(res.error || 'Không gửi được tin nhắn.', true);
          return;
        }
        await loadCustomerChatMessages(false);
      });
    }

    const adminReplyForm = document.getElementById('adminChatReplyForm');
    const adminReplyInput = document.getElementById('adminChatReplyInput');
    if (adminReplyForm && adminReplyInput) {
      adminReplyForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const text = adminReplyInput.value.trim();
        if (!text || !uiState.adminSelectedThreadId) return;
        const u = Store.getState().currentUser;
        adminReplyInput.value = '';
        const res = await Supa.sendChatMessage({
          threadId: uiState.adminSelectedThreadId,
          userId: u ? u.id : null,
          senderRole: 'admin',
          senderName: 'Admin Khang Hy',
          message: text
        });
        if (!res.ok) {
          showToast(res.error || 'Không gửi được phản hồi.', true);
          return;
        }
        await loadAdminChatInbox(false);
      });
    }

    const refreshBtn = document.getElementById('adminRefreshChatBtn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', () => loadAdminChatInbox(false));
    }
  }

  // Bootstrap App
  document.addEventListener('DOMContentLoaded', async () => {
    renderTicker();
    renderVouchersBanner();
    renderFaq();
    initEvents();
    initHomeScanner();
    initGamepassShop();
    Store.subscribe(renderAll);
    renderAll();
    await Store.initAuthSession();
    renderAll();
    if (Store.getState().pendingPasswordRecovery) {
      openSetNewPasswordModal();
    }
  });
})(window);
