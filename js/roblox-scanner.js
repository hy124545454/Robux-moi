/* ==========================================================================
   Khang Hy Robux — Live Roblox Account, Games & Gamepasses Auto-Scanner
   Calls local read-only proxy (/api/roblox/scan & /api/roblox/gamepasses)
   ========================================================================== */

(function (global) {
  const Sec = global.KhangHySecurity;
  const userCache = new Map();
  const gamepassCache = new Map();
  const gameSearchCache = new Map();
  const gameLinkCache = new Map();

  function isGameLinkOrPlaceId(text) {
    const t = String(text || '').trim();
    return /^\d{4,15}$/.test(t) || /roblox\.com\/games\/\d{4,15}/i.test(t);
  }

  async function searchGamesByName(query) {
    const clean = String(query || '').trim();
    if (clean.length < 2) {
      return { ok: false, error: 'Vui lòng nhập tên game (tối thiểu 2 ký tự).' };
    }
    const key = clean.toLowerCase();
    if (gameSearchCache.has(key)) return gameSearchCache.get(key);

    try {
      const resp = await fetch(`/api/roblox/search-games?q=${encodeURIComponent(clean)}`);
      const data = await resp.json();
      if (data && data.ok) gameSearchCache.set(key, data);
      return data;
    } catch {
      return { ok: false, error: 'Không kết nối được API tìm kiếm game Roblox.' };
    }
  }

  async function resolveGameByLink(input) {
    const clean = String(input || '').trim();
    const key = clean.toLowerCase();
    if (gameLinkCache.has(key)) return gameLinkCache.get(key);

    try {
      const resp = await fetch(`/api/roblox/resolve-game?input=${encodeURIComponent(clean)}`);
      const data = await resp.json();
      if (data && data.ok) {
        gameLinkCache.set(key, data);
        if (data.game && data.game.universeId) {
          gamepassCache.set(String(data.game.universeId), {
            ok: true,
            universeId: data.game.universeId,
            gamePasses: data.gamePasses || []
          });
        }
      }
      return data;
    } catch {
      return { ok: false, error: 'Không thể phân tích link game Roblox này.' };
    }
  }

  async function scanRobloxAccount(username) {
    const check = Sec.validateRobloxUsername(username);
    if (!check.valid) {
      return { ok: false, error: check.message };
    }
    const key = check.value.toLowerCase();
    if (userCache.has(key)) {
      return userCache.get(key);
    }

    try {
      const resp = await fetch(`/api/roblox/scan?username=${encodeURIComponent(check.value)}`);
      const data = await resp.json();
      if (data && data.ok) {
        userCache.set(key, data);
      }
      return data;
    } catch (e) {
      return {
        ok: false,
        error: 'Không kết nối được API quét Roblox. Hãy chạy web qua server http://localhost:8080.'
      };
    }
  }

  async function scanGamepasses(universeId) {
    const key = String(universeId || '');
    if (!/^\d{1,15}$/.test(key)) {
      return { ok: false, error: 'Universe ID không hợp lệ.' };
    }
    if (gamepassCache.has(key)) {
      return gamepassCache.get(key);
    }

    try {
      const resp = await fetch(`/api/roblox/gamepasses?universeId=${encodeURIComponent(key)}`);
      const data = await resp.json();
      if (data && data.ok) {
        gamepassCache.set(key, data);
      }
      return data;
    } catch (e) {
      return {
        ok: false,
        error: 'Không thể tải danh sách Gamepass từ Roblox.'
      };
    }
  }

  function formatCompactNumber(num) {
    const n = Number(num || 0);
    if (n >= 1000000000) return (n / 1000000000).toFixed(1) + 'B';
    if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
    if (n >= 1000) return (n / 1000).toFixed(1) + 'K';
    return String(n);
  }

  function formatYear(isoStr) {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    return isNaN(d.getTime()) ? '' : String(d.getFullYear());
  }

  /**
   * Mounts an interactive Roblox Account -> Games -> Gamepasses scanner widget
   * inside any container element.
   */
  function mountScannerWidget({
    container,
    requiredPrice = 0,
    initialUsername = '',
    compact = false,
    onAccountFound,
    onGamepassSelected
  }) {
    if (!container) return;

    let currentScan = null;
    let selectedUniverseId = null;
    let selectedGamepassId = null;

    container.innerHTML = `
      <div class="scanner-box ${compact ? 'scanner-compact' : ''}">
        <div class="scanner-status" data-scanner-status></div>
        <div class="scanner-profile-slot" data-scanner-profile></div>
        <div class="scanner-games-slot" data-scanner-games></div>
        <div class="scanner-gp-slot" data-scanner-gp></div>
      </div>
    `;

    const statusEl = container.querySelector('[data-scanner-status]');
    const profileEl = container.querySelector('[data-scanner-profile]');
    const gamesEl = container.querySelector('[data-scanner-games]');
    const gpEl = container.querySelector('[data-scanner-gp]');

    function setStatus(html, type = 'info') {
      if (!html) {
        statusEl.innerHTML = '';
        statusEl.style.display = 'none';
        return;
      }
      statusEl.style.display = 'flex';
      statusEl.className = `scanner-status scanner-status-${type}`;
      statusEl.innerHTML = html;
    }

    async function loadGamepassesFor(game) {
      selectedUniverseId = game.universeId;
      gamesEl.querySelectorAll('.game-pill-card').forEach((card) => {
        card.classList.toggle('active', Number(card.dataset.universeId) === Number(game.universeId));
      });

      gpEl.innerHTML = `
        <div class="scanner-loading">
          <span class="kitty-spinner"></span>
          <span>Đang quét danh sách Gamepass của game <strong>${Sec.escapeHtml(game.name)}</strong>...</span>
        </div>
      `;

      const res = await scanGamepasses(game.universeId);
      if (!res.ok) {
        gpEl.innerHTML = `<div class="scanner-empty">${Sec.escapeHtml(res.error)}</div>`;
        return;
      }

      const passes = Array.isArray(res.gamePasses) ? res.gamePasses : [];
      if (passes.length === 0) {
        gpEl.innerHTML = `
          <div class="scanner-empty">
            Game <strong>${Sec.escapeHtml(game.name)}</strong> chưa có Gamepass công khai nào.
            ${requiredPrice > 0 ? `Hãy tạo Gamepass giá <strong>${requiredPrice.toLocaleString('vi-VN')} R$</strong> rồi bấm quét lại nhé!` : 'Hãy chọn game khác hoặc tạo Gamepass trên create.roblox.com.'}
          </div>
        `;
        return;
      }

      // Sort exact price matches first if requiredPrice > 0
      const sorted = [...passes].sort((a, b) => {
        if (requiredPrice > 0) {
          const aMatch = a.isForSale && a.price === requiredPrice ? 1 : 0;
          const bMatch = b.isForSale && b.price === requiredPrice ? 1 : 0;
          if (aMatch !== bMatch) return bMatch - aMatch;
        }
        return (b.isForSale ? 1 : 0) - (a.isForSale ? 1 : 0);
      });

      gpEl.innerHTML = `
        <div class="scanner-subhead">
          <span>🎫 Gamepass trong <strong>${Sec.escapeHtml(game.name)}</strong> (${sorted.length})</span>
          ${requiredPrice > 0 ? `<span class="badge badge-sky">Giá cần đặt: ${requiredPrice.toLocaleString('vi-VN')} R$</span>` : ''}
        </div>
        <div class="gp-grid">
          ${sorted
            .map((gp) => {
              const isMatch = requiredPrice > 0 && gp.isForSale && gp.price === requiredPrice;
              const isSelected = Number(selectedGamepassId) === Number(gp.id);
              return `
                <button type="button" class="gp-card ${isMatch ? 'match' : ''} ${isSelected ? 'selected' : ''}" data-gp-id="${gp.id}">
                  <div class="gp-icon-wrap">
                    ${
                      gp.iconUrl
                        ? `<img src="${Sec.escapeHtml(gp.iconUrl)}" alt="${Sec.escapeHtml(gp.name)}" loading="lazy" />`
                        : `<span>🎫</span>`
                    }
                  </div>
                  <div class="gp-info">
                    <div class="gp-name" title="${Sec.escapeHtml(gp.name)}">${Sec.escapeHtml(gp.name)}</div>
                    <div class="gp-price-line">
                      ${
                        gp.isForSale
                          ? `<strong class="gp-price">${gp.price.toLocaleString('vi-VN')} R$</strong>`
                          : `<span class="badge badge-amber">Chưa mở bán</span>`
                      }
                      ${isMatch ? `<span class="badge badge-mint">✓ Đúng giá!</span>` : ''}
                    </div>
                  </div>
                </button>
              `;
            })
            .join('')}
        </div>
      `;

      gpEl.querySelectorAll('.gp-card').forEach((btn) => {
        btn.addEventListener('click', () => {
          const gp = sorted.find((x) => Number(x.id) === Number(btn.dataset.gpId));
          if (!gp) return;
          selectedGamepassId = gp.id;
          gpEl.querySelectorAll('.gp-card').forEach((b) => b.classList.remove('selected'));
          btn.classList.add('selected');
          if (onGamepassSelected) {
            onGamepassSelected(gp, game, currentScan ? currentScan.user : null);
          }
        });
      });

      // Auto-select exact price match if found!
      if (requiredPrice > 0) {
        const exact = sorted.find((gp) => gp.isForSale && gp.price === requiredPrice);
        if (exact) {
          selectedGamepassId = exact.id;
          const matchBtn = gpEl.querySelector(`.gp-card[data-gp-id="${exact.id}"]`);
          if (matchBtn) matchBtn.classList.add('selected');
          if (onGamepassSelected) onGamepassSelected(exact, game, currentScan ? currentScan.user : null);
        }
      }
    }

    async function runScan(username) {
      const clean = String(username || '').trim();
      if (!clean) {
        setStatus('');
        profileEl.innerHTML = '';
        gamesEl.innerHTML = '';
        gpEl.innerHTML = '';
        return;
      }

      setStatus('<span class="kitty-spinner"></span> <span>Đang quét tài khoản Roblox & danh sách game công khai...</span>', 'loading');
      profileEl.innerHTML = '';
      gamesEl.innerHTML = '';
      gpEl.innerHTML = '';

      const res = await scanRobloxAccount(clean);
      if (!res.ok) {
        setStatus(`<span>⚠️ ${Sec.escapeHtml(res.error)}</span>`, 'error');
        return;
      }

      currentScan = res;
      const u = res.user;
      const games = Array.isArray(res.games) ? res.games : [];
      const joinedYear = formatYear(u.created);

      setStatus('');

      profileEl.innerHTML = `
        <div class="roblox-profile-card">
          <div class="roblox-avatar-wrap">
            ${
              u.avatarUrl
                ? `<img src="${Sec.escapeHtml(u.avatarUrl)}" alt="${Sec.escapeHtml(u.name)}" />`
                : `<span>${Sec.escapeHtml(u.name.slice(0, 2).toUpperCase())}</span>`
            }
          </div>
          <div style="flex: 1; min-width: 0;">
            <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
              <strong style="font-size: 1rem;">${Sec.escapeHtml(u.displayName)}</strong>
              ${u.hasVerifiedBadge ? '<span class="badge badge-sky">✓ Verified</span>' : ''}
              <span class="badge badge-mint">✓ Đã tìm thấy Acc</span>
            </div>
            <div style="font-size: 0.8rem; font-weight: 700; color: var(--text-secondary); font-family: var(--font-mono);">
              @${Sec.escapeHtml(u.name)} • ID: ${u.id}${joinedYear ? ` • Tạo năm ${joinedYear}` : ''}
            </div>
          </div>
        </div>
      `;

      if (onAccountFound) onAccountFound(u, games);

      if (games.length === 0) {
        gamesEl.innerHTML = `
          <div class="scanner-empty">
            Tài khoản <strong>@${Sec.escapeHtml(u.name)}</strong> chưa có Game (Experience) nào ở chế độ Công khai (Public).
          </div>
        `;
        return;
      }

      gamesEl.innerHTML = `
        <div class="scanner-subhead">
          <span>🎮 Danh sách Game công khai (${games.length}) — Chọn game để quét Gamepass:</span>
        </div>
        <div class="games-list-grid">
          ${games
            .map(
              (g) => `
            <button type="button" class="game-pill-card" data-universe-id="${g.universeId}">
              <div class="game-thumb">
                ${
                  g.iconUrl
                    ? `<img src="${Sec.escapeHtml(g.iconUrl)}" alt="${Sec.escapeHtml(g.name)}" loading="lazy" />`
                    : `<span>🎮</span>`
                }
              </div>
              <div class="game-meta">
                <div class="game-title" title="${Sec.escapeHtml(g.name)}">${Sec.escapeHtml(g.name)}</div>
                <div class="game-sub">👁️ ${formatCompactNumber(g.visits)} lượt chơi • Place #${g.rootPlaceId}</div>
              </div>
            </button>
          `
            )
            .join('')}
        </div>
      `;

      gamesEl.querySelectorAll('.game-pill-card').forEach((card) => {
        card.addEventListener('click', () => {
          const g = games.find((x) => Number(x.universeId) === Number(card.dataset.universeId));
          if (g) loadGamepassesFor(g);
        });
      });

      // Automatically scan Gamepasses of the most visited game first!
      const topGame = [...games].sort((a, b) => (b.visits || 0) - (a.visits || 0))[0];
      if (topGame) {
        loadGamepassesFor(topGame);
      }
    }

    if (initialUsername) {
      runScan(initialUsername);
    }

    return { runScan };
  }

  global.KhangHyRobloxScanner = {
    scanRobloxAccount,
    scanGamepasses,
    searchGamesByName,
    resolveGameByLink,
    isGameLinkOrPlaceId,
    formatCompactNumber,
    mountScannerWidget
  };
})(window);
