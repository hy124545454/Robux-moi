/* ==========================================================================
   Khang Hy Robux — Security & Privacy Engine
   - PBKDF2-SHA256 Password Hashing (Web Crypto API)
   - AES-GCM-256 Local Session & Sensitive Data Protection
   - Strict Input / URL / XSS Sanitization & PII Masking
   ========================================================================== */

(function (global) {
  const SECRET_KEY_STORAGE = 'khanghy_vault_key_v1';

  function hasSubtleCrypto() {
    return Boolean(global.crypto && global.crypto.subtle);
  }

  function bufToHex(buffer) {
    return Array.from(new Uint8Array(buffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  function bufToBase64(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  function base64ToBuf(base64) {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes.buffer;
  }

  function randomHex(byteLength) {
    const arr = new Uint8Array(byteLength);
    if (global.crypto && global.crypto.getRandomValues) {
      global.crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < byteLength; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    return bufToHex(arr.buffer);
  }

  // Salted PBKDF2-SHA256 Password Hashing (never store plaintext passwords)
  async function hashPassword(password, existingSaltHex) {
    const saltHex = existingSaltHex || randomHex(16);
    if (!hasSubtleCrypto()) {
      // Fallback hash if opened in non-secure file:// context without subtle crypto
      let h = 2166136261;
      const combined = saltHex + ':' + password;
      for (let i = 0; i < combined.length; i++) {
        h ^= combined.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return { salt: saltHex, hash: 'fallback-' + (h >>> 0).toString(16), algo: 'FNV-Fallback' };
    }

    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      enc.encode(password),
      'PBKDF2',
      false,
      ['deriveBits']
    );

    const saltBytes = new Uint8Array(saltHex.match(/.{1,2}/g).map((b) => parseInt(b, 16)));
    const derivedBits = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: saltBytes,
        iterations: 100000,
        hash: 'SHA-256'
      },
      keyMaterial,
      256
    );

    return {
      salt: saltHex,
      hash: bufToHex(derivedBits),
      algo: 'PBKDF2-SHA256 (100k)'
    };
  }

  async function verifyPassword(password, saltHex, expectedHash) {
    const res = await hashPassword(password, saltHex);
    return res.hash === expectedHash;
  }

  // AES-GCM-256 encryption for persisted user vault data
  async function getOrCreateAesKey() {
    if (!hasSubtleCrypto()) return null;
    let rawB64 = sessionStorage.getItem(SECRET_KEY_STORAGE) || localStorage.getItem(SECRET_KEY_STORAGE);
    if (!rawB64) {
      const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
      const exported = await crypto.subtle.exportKey('raw', key);
      rawB64 = bufToBase64(exported);
      localStorage.setItem(SECRET_KEY_STORAGE, rawB64);
      return key;
    }
    const rawBuf = base64ToBuf(rawB64);
    return crypto.subtle.importKey('raw', rawBuf, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
  }

  async function encryptJSON(obj) {
    const json = JSON.stringify(obj);
    const key = await getOrCreateAesKey();
    if (!key) {
      return { encrypted: false, payload: btoa(unescape(encodeURIComponent(json))) };
    }
    const iv = new Uint8Array(12);
    crypto.getRandomValues(iv);
    const enc = new TextEncoder();
    const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(json));
    return {
      encrypted: true,
      algo: 'AES-GCM-256',
      iv: bufToBase64(iv.buffer),
      payload: bufToBase64(cipherBuf)
    };
  }

  async function decryptJSON(envelope) {
    if (!envelope || !envelope.payload) return null;
    if (!envelope.encrypted) {
      return JSON.parse(decodeURIComponent(escape(atob(envelope.payload))));
    }
    const key = await getOrCreateAesKey();
    if (!key) return null;
    const iv = new Uint8Array(base64ToBuf(envelope.iv));
    const cipherBuf = base64ToBuf(envelope.payload);
    const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipherBuf);
    return JSON.parse(new TextDecoder().decode(plainBuf));
  }

  // Strict Validation & Privacy Masking Helpers
  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function maskEmail(email) {
    if (!email || !email.includes('@')) return '';
    const [local, domain] = email.split('@');
    if (local.length <= 2) return `${local[0] || '*'}***@${domain}`;
    return `${local.slice(0, 2)}***${local.slice(-1)}@${domain}`;
  }

  function validateRobloxUsername(username) {
    const trimmed = String(username || '').trim();
    if (!/^[a-zA-Z0-9_]{3,20}$/.test(trimmed)) {
      return {
        valid: false,
        message: 'Username Roblox chỉ gồm 3–20 ký tự chữ, số hoặc dấu gạch dưới (_).'
      };
    }
    return { valid: true, value: trimmed };
  }

  function validateGamepassUrl(url) {
    const trimmed = String(url || '').trim();
    if (!trimmed) return { valid: true, value: '' };
    try {
      const parsed = new URL(trimmed);
      const allowedHosts = ['www.roblox.com', 'roblox.com', 'web.roblox.com', 'create.roblox.com'];
      if (parsed.protocol !== 'https:' || !allowedHosts.includes(parsed.hostname.toLowerCase())) {
        return {
          valid: false,
          message: 'Link Gamepass phải là đường dẫn HTTPS chính thức từ roblox.com.'
        };
      }
      return { valid: true, value: parsed.toString() };
    } catch {
      return { valid: false, message: 'Đường dẫn Gamepass không đúng định dạng URL.' };
    }
  }

  function evaluatePasswordStrength(pw) {
    const s = String(pw || '');
    let score = 0;
    if (s.length >= 8) score++;
    if (/[A-Z]/.test(s) && /[a-z]/.test(s)) score++;
    if (/\d/.test(s)) score++;
    if (/[^A-Za-z0-9]/.test(s)) score++;
    if (score <= 1) return { score, label: 'Yếu (nên dùng ≥ 8 ký tự có số & chữ hoa)', color: '#e11d48' };
    if (score === 2) return { score, label: 'Trung bình', color: '#d97706' };
    if (score === 3) return { score, label: 'Mạnh', color: '#059669' };
    return { score, label: 'Rất mạnh (An toàn tối đa)', color: '#059669' };
  }

  global.KhangHySecurity = {
    hasSubtleCrypto,
    hashPassword,
    verifyPassword,
    encryptJSON,
    decryptJSON,
    escapeHtml,
    maskEmail,
    validateRobloxUsername,
    validateGamepassUrl,
    evaluatePasswordStrength,
    generateSessionToken: () => 'khy_' + randomHex(20)
  };
})(window);
