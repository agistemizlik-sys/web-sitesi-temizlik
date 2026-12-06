// ============================================================================
// RELAXAX — Güvenli Müşteri Hesabı Modülü (XSS-Safe, Düz Metin Şifresiz)
// ============================================================================

import { escapeHTML, showToast, openModal } from './ui.js';

const SESSION_KEY = 'relaxax_user_session_v2';
const ADDRESSES_KEY = 'relaxax_saved_addresses_v2';
const ORDERS_KEY = 'relaxax_orders';

function getStoredSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.email) return null;
    // Strip any accidental password field
    delete parsed.password;
    return parsed;
  } catch {
    return null;
  }
}

function saveSession(user) {
  const safeUser = {
    name: String(user.name || '').trim(),
    email: String(user.email || '').trim().toLowerCase(),
    phone: String(user.phone || '').trim(),
    token: String(user.token || ''),
    role: 'customer',
  };
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(safeUser));
  } catch {
    // Safe ignore
  }
  return safeUser;
}

function getAddresses(email) {
  try {
    const map = JSON.parse(localStorage.getItem(ADDRESSES_KEY) || '{}');
    return Array.isArray(map[email]) ? map[email] : [];
  } catch {
    return [];
  }
}

function saveAddresses(email, list) {
  try {
    const map = JSON.parse(localStorage.getItem(ADDRESSES_KEY) || '{}');
    map[email] = list.slice(0, 10);
    localStorage.setItem(ADDRESSES_KEY, JSON.stringify(map));
  } catch {
    // Safe ignore
  }
}

export function initAuth({ getDict, onUserChange, onSelectAddress, onTrackOrder }) {
  const loginForm = document.getElementById('authLoginForm');
  const regForm = document.getElementById('authRegisterForm');
  const profilePane = document.getElementById('authProfilePane');
  const tabProfileBtn = document.getElementById('authTabProfile');
  const authBtnLabel = document.getElementById('authBtnLabel');
  const loginFeedback = document.getElementById('loginFeedback');
  const regFeedback = document.getElementById('regFeedback');
  const ordersList = document.getElementById('profileOrdersList');
  const addressList = document.getElementById('profileAddressList');
  const addAddressForm = document.getElementById('addAddressForm');

  let currentUser = getStoredSession();

  function setTab(tab) {
    document.querySelectorAll('#authTabs [data-auth-tab]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.authTab === tab);
    });
    if (loginForm) loginForm.hidden = tab !== 'login';
    if (regForm) regForm.hidden = tab !== 'register';
    if (profilePane) profilePane.hidden = tab !== 'profile';
  }

  function renderProfile() {
    const dict = getDict();
    if (!currentUser) {
      if (tabProfileBtn) tabProfileBtn.hidden = true;
      if (authBtnLabel) authBtnLabel.textContent = dict.nav.account;
      setTab('login');
      return;
    }

    if (tabProfileBtn) tabProfileBtn.hidden = false;
    if (authBtnLabel) authBtnLabel.textContent = currentUser.name.split(' ')[0] || dict.nav.account;

    const nameEl = document.getElementById('profileUserName');
    const emailEl = document.getElementById('profileUserEmail');
    if (nameEl) nameEl.textContent = currentUser.name || 'RELAXAX Üyesi';
    if (emailEl) emailEl.textContent = currentUser.email;

    // Render Orders safely (no inline onclick!)
    if (ordersList) {
      let orders = [];
      try {
        const all = JSON.parse(localStorage.getItem(ORDERS_KEY) || '[]');
        if (Array.isArray(all)) orders = all;
      } catch {
        orders = [];
      }

      if (orders.length === 0) {
        ordersList.innerHTML = `<p class="rx-muted">${escapeHTML(dict.auth.noOrders)}</p>`;
      } else {
        ordersList.innerHTML = orders
          .slice(0, 8)
          .map(
            (o) => `
            <div class="rx-profile-row">
              <div>
                <strong class="rx-mono rx-text-gold">${escapeHTML(o.orderCode)}</strong>
                <div class="rx-muted" style="font-size:12.5px">${escapeHTML(o.service)} · ${escapeHTML(o.date || '')}</div>
              </div>
              <button type="button" class="rx-btn rx-btn--line rx-btn--xs" data-track-order-code="${escapeHTML(o.orderCode)}">TAKİP</button>
            </div>`,
          )
          .join('');
      }
    }

    // Render Saved Addresses safely (no inline onclick!)
    if (addressList) {
      const addrs = getAddresses(currentUser.email);
      if (addrs.length === 0) {
        addressList.innerHTML = `<p class="rx-muted" style="font-size:13px">Henüz kayıtlı adresiniz yok.</p>`;
      } else {
        addressList.innerHTML = addrs
          .map(
            (addr, i) => `
            <div class="rx-profile-row">
              <span>${escapeHTML(addr)}</span>
              <div style="display:flex;gap:6px">
                <button type="button" class="rx-btn rx-btn--line rx-btn--xs" data-use-addr="${i}">SEÇ</button>
                <button type="button" class="rx-btn rx-btn--line rx-btn--xs" data-del-addr="${i}" aria-label="Adresi sil">✕</button>
              </div>
            </div>`,
          )
          .join('');
      }
    }
  }

  document.getElementById('authTabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-auth-tab]');
    if (!btn) return;
    setTab(btn.dataset.authTab);
  });

  ordersList?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-track-order-code]');
    if (!btn) return;
    const code = btn.dataset.trackOrderCode;
    if (code) onTrackOrder?.(code);
  });

  addressList?.addEventListener('click', (e) => {
    if (!currentUser) return;
    const useBtn = e.target.closest('[data-use-addr]');
    if (useBtn) {
      const idx = Number(useBtn.dataset.useAddr);
      const addrs = getAddresses(currentUser.email);
      if (addrs[idx]) {
        onSelectAddress?.(addrs[idx]);
        showToast('Adres rezervasyon formuna aktarıldı');
      }
      return;
    }

    const delBtn = e.target.closest('[data-del-addr]');
    if (delBtn) {
      const idx = Number(delBtn.dataset.delAddr);
      const addrs = getAddresses(currentUser.email).filter((_, i) => i !== idx);
      saveAddresses(currentUser.email, addrs);
      renderProfile();
    }
  });

  addAddressForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!currentUser) return;
    const input = document.getElementById('newAddressInput');
    const val = String(input?.value || '').trim();
    if (val.length < 5) return;
    const next = [val, ...getAddresses(currentUser.email).filter((a) => a !== val)];
    saveAddresses(currentUser.email, next);
    if (input) input.value = '';
    renderProfile();
  });

  loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = String(document.getElementById('loginEmail')?.value || '').trim().toLowerCase();
    const password = String(document.getElementById('loginPassword')?.value || '');
    if (!email || !password) return;

    if (loginFeedback) {
      loginFeedback.textContent = '';
      loginFeedback.className = 'rx-field-hint';
    }

    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', email, password }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        if (loginFeedback) {
          loginFeedback.textContent = data?.error || 'E-posta veya şifre hatalı.';
          loginFeedback.className = 'rx-field-hint is-err';
        }
        return;
      }
      currentUser = saveSession({ ...data.user, token: data.token });
      renderProfile();
      setTab('profile');
      onUserChange?.(currentUser);
      showToast(`Hoş geldiniz, ${currentUser.name}`);
    } catch {
      if (loginFeedback) {
        loginFeedback.textContent = 'Bağlantı kurulamadı. Lütfen tekrar deneyin.';
        loginFeedback.className = 'rx-field-hint is-err';
      }
    }
  });

  regForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = String(document.getElementById('regName')?.value || '').trim();
    const phone = String(document.getElementById('regPhone')?.value || '').trim();
    const email = String(document.getElementById('regEmail')?.value || '').trim().toLowerCase();
    const password = String(document.getElementById('regPassword')?.value || '');

    if (name.length < 2 || !email || password.length < 6) {
      if (regFeedback) {
        regFeedback.textContent = 'Lütfen tüm alanları doldurun (şifre en az 6 karakter).';
        regFeedback.className = 'rx-field-hint is-err';
      }
      return;
    }

    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'register', name, phone, email, password }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        if (regFeedback) {
          regFeedback.textContent = data?.error || 'Kayıt oluşturulamadı.';
          regFeedback.className = 'rx-field-hint is-err';
        }
        return;
      }
      currentUser = saveSession({ ...data.user, token: data.token });
      renderProfile();
      setTab('profile');
      onUserChange?.(currentUser);
      showToast('Hesabınız oluşturuldu');
    } catch {
      if (regFeedback) {
        regFeedback.textContent = 'Sunucuya ulaşılamadı.';
        regFeedback.className = 'rx-field-hint is-err';
      }
    }
  });

  document.getElementById('logoutBtn')?.addEventListener('click', () => {
    currentUser = null;
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
    renderProfile();
    onUserChange?.(null);
    showToast('Oturum kapatıldı');
  });

  if (currentUser) {
    renderProfile();
    setTab('profile');
    onUserChange?.(currentUser);
  }

  return {
    renderProfile,
    getUser: () => currentUser,
    open(tab) {
      if (currentUser) setTab('profile');
      else setTab(tab === 'register' ? 'register' : 'login');
      openModal('authModal');
    },
  };
}
