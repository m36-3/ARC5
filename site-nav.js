/* =============================================================
   site-nav.js — سلوك شريط التنقل الموحد لكل صفحات المنصة
   - تحديد الرابط النشط تلقائياً حسب الصفحة الحالية
   - عرض حالة الدخول (زائر / مستخدم مسجل) في الترويسة
   - تفعيل زر الخروج وقائمة الموبايل
   ملاحظة: الملف آمن للتحميل في أي صفحة؛ يتجاهل العناصر غير الموجودة.
   ============================================================= */
(function () {
  'use strict';

  const currentFile = (function () {
    const path = window.location.pathname.split('/').pop() || 'index.html';
    return path.toLowerCase();
  })();
  // صفحات فرعية تُفعّل رابطاً رئيسياً في القائمة
  const NAV_ALIAS = { 'level-units.html': 'levels.html', 'unit-lessons.html': 'levels.html' };
  const navFile = NAV_ALIAS[currentFile] || currentFile;

  /* ---------- 1. تحديد الرابط النشط ---------- */
  function markActiveLink() {
    const links = document.querySelectorAll('[data-nav-link]');
    links.forEach(function (link) {
      const target = (link.getAttribute('data-nav-link') || '').toLowerCase();
      const isActive = target === navFile ||
        (currentFile === '' && target === 'index.html');
      link.classList.toggle('active', isActive);
      if (isActive) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  /* ---------- 2. حالة الهوية في الترويسة ---------- */
  function getActiveEmail() {
    try {
      return sessionStorage.getItem('activeUserEmail') ||
        localStorage.getItem('active_user_email') ||
        localStorage.getItem('remembered_research_user') ||
        null;
    } catch (err) {
      return null;
    }
  }

  function logout() {
    try {
      sessionStorage.removeItem('activeUserEmail');
      localStorage.removeItem('active_user_email');
      localStorage.removeItem('remembered_research_user');
    } catch (err) { /* تجاهل */ }
    window.location.href = prefix() + 'index.html';
  }

  // تحديد البادئة الصحيحة للمسارات (الصفحات داخل UNIT01 تحتاج ../)
  function prefix() {
    var lp = window.location.pathname.toLowerCase();
    return (lp.indexOf('/unit01/') !== -1 || lp.indexOf('/level1/') !== -1) ? '../' : '';
  }

  async function renderAuthState() {
    const container = document.getElementById('auth-nav-container');
    if (!container) return;

    const email = getActiveEmail();
    const p = prefix();

    if (!email) {
      container.innerHTML =
        '<a href="' + p + 'login.html" id="btn-login" class="btn btn-link">تسجيل الدخول</a>';
      return;
    }

    let displayName = 'حسابي', avatar = '', guest = false;
    try {
      if (window.DatabaseEngine && typeof window.DatabaseEngine.getUserByEmail === 'function') {
        const user = await window.DatabaseEngine.getUserByEmail(email);
        if (user && user.name) { displayName = user.name; avatar = user.avatar || ''; }
        else if (user === null || user === undefined) { guest = true; }
      }
    } catch (err) { /* يبقى الاسم الافتراضي */ }

    if (guest) {   // جلسة بلا مستخدم في قاعدة البيانات: نفس سلوك الصفحة الرئيسية (عرض الدخول)
      container.innerHTML = '<a href="' + p + 'login.html" id="btn-login" class="btn btn-link">تسجيل الدخول</a>';
      return;
    }
    const safe = function (t) { const d = document.createElement('div'); d.textContent = t; return d.innerHTML; };
    const letter = avatar || safe(displayName.charAt(0).toUpperCase());
    // نفس كتلة الحساب في الصفحة الرئيسية حرفياً: صورة رمزية + الاسم + خروج
    container.innerHTML =
      '<div class="user-profile-nav" id="btn-nav-profile-context" style="display:flex;align-items:center;gap:12px;cursor:pointer;" role="button" tabindex="0" aria-label="عرض الملف الشخصي">' +
        '<div class="user-profile-badge" style="display:flex;align-items:center;gap:10px;">' +
          '<div class="user-nav-avatar" style="width:35px;height:35px;background-color:var(--primary-color,#0f4c81);color:#fff;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:bold;font-size:15px;border:2px solid rgba(255,255,255,0.2);">' + letter + '</div>' +
          '<span class="user-nav-name" id="nav-user-name" style="font-weight:500;color:var(--text-color,#333);font-size:0.95rem;">' + safe(displayName) + '</span>' +
          '<button id="btn-logout" class="btn btn-link" type="button" style="font-size:0.85rem;color:#ff4d4d;cursor:pointer;border:none;background:none;padding:0 5px;">خروج</button>' +
        '</div></div>';

    const goProfile = function (e) {
      if (e.target && e.target.id === 'btn-logout') return;
      window.location.href = p + 'account.html';
    };
    const box = document.getElementById('btn-nav-profile-context');
    box.addEventListener('click', goProfile);
    box.addEventListener('keydown', function (e) { if (e.key === 'Enter') goProfile(e); });
    const logoutBtn = document.getElementById('btn-logout');
    if (logoutBtn) logoutBtn.addEventListener('click', function (e) { e.stopPropagation(); logout(); });
  }

  /* ---------- 3. قائمة الموبايل ---------- */
  function setupMobileToggle() {
    const toggle = document.getElementById('nav-mobile-toggle');
    const menu = document.getElementById('desktop-nav');
    if (!toggle || !menu) return;
    toggle.addEventListener('click', function () {
      const open = menu.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }

  /* ---------- التشغيل ---------- */
  function init() {
    markActiveLink();
    setupMobileToggle();
    renderAuthState();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
