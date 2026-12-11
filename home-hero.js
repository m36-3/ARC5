/* =============================================================
   home-hero.js — يبدّل صدر الصفحة بين حالة الزائر وحالة المستخدم
   العائد، ويملأ التقدّم من نشاط المستخدم الفعلي (لا أرقام ثابتة).
   ============================================================= */
(function () {
  'use strict';

  /* أنشطة وحدة المستوى التمهيدي، مطابقة لبطاقات unit1.html */
  const UNIT1_ACTIVITIES = [
    { id: 1, title: 'كيف يتعلم الدماغ؟', desc: 'افهم ما يحدث داخل دماغك عند اكتساب معلومة جديدة.', minutes: 8 },
    { id: 2, title: 'التعلم النشط والاسترجاع', desc: 'لماذا يثبّت الاسترجاع المعلومة أكثر من إعادة القراءة.', minutes: 9 },
    { id: 3, title: 'استراتيجية التكرار المتباعد', desc: 'وزّع مراجعتك على فترات متزايدة لتثبّت المعلومة بجهد أقل.', minutes: 7 },
    { id: 4, title: 'خرائط المفاهيم', desc: 'نظّم معرفتك بصرياً واربط الأفكار ببعضها.', minutes: 8 },
    { id: 5, title: 'فن تدوين الملاحظات', desc: 'أساليب تدوين تزيد الفهم بدل النسخ الحرفي.', minutes: 7 },
    { id: 6, title: 'إدارة الوقت وبناء العادات', desc: 'حوّل الدراسة من قرار يومي إلى عادة تلقائية.', minutes: 8 },
    { id: 7, title: 'حل المشكلات والتفكير التأملي', desc: 'مهارات التشخيص الدقيق للمشكلة قبل حلّها.', minutes: 9 },
    { id: 8, title: 'مكافأة الإتقان الأكاديمي', desc: 'اختم الوحدة وثبّت ما تعلّمته.', minutes: 4 }
  ];

  function isLoggedIn() {
    try {
      return !!(sessionStorage.getItem('activeUserEmail') ||
        localStorage.getItem('active_user_email') ||
        localStorage.getItem('remembered_research_user'));
    } catch (e) { return false; }
  }

  async function readProgress() {
    if (window.UserData && typeof window.UserData.getProgress === 'function') {
      try { return await window.UserData.getProgress(); } catch (e) { /* يتابع للبديل */ }
    }
    let unitProgress = { completedIds: [] };
    try {
      const raw = localStorage.getItem('educational_unit_2.2_progress');
      if (raw) unitProgress = JSON.parse(raw) || unitProgress;
    } catch (e) { /* تجاهل */ }
    return { unitProgress };
  }

  function show(el, visible) {
    if (el) el.hidden = !visible;
  }

  async function init() {
    const guest = document.getElementById('hero-guest');
    const user = document.getElementById('hero-user');
    const sideGuest = document.getElementById('hero-side-guest');
    const sideUser = document.getElementById('hero-side-user');
    if (!guest || !user) return;

    if (!isLoggedIn()) {
      show(guest, true); show(sideGuest, true);
      show(user, false); show(sideUser, false);
      return;
    }

    if (window.UserData && typeof window.UserData.migrateLegacyProgress === 'function') {
      try { await window.UserData.migrateLegacyProgress(); } catch (e) { /* تجاهل */ }
    }

    const progress = await readProgress();
    const completed = Array.isArray(progress.unitProgress && progress.unitProgress.completedIds)
      ? progress.unitProgress.completedIds.filter((n) => Number(n) >= 1 && Number(n) <= UNIT1_ACTIVITIES.length)
      : [];

    const total = UNIT1_ACTIVITIES.length;
    const doneCount = completed.length;
    const pct = Math.round((doneCount / total) * 100);

    const next = UNIT1_ACTIVITIES.find((a) => !completed.includes(a.id));
    const remainingMin = UNIT1_ACTIVITIES
      .filter((a) => !completed.includes(a.id))
      .reduce((sum, a) => sum + a.minutes, 0);

    const titleEl = document.getElementById('hero-next-title');
    const descEl = document.getElementById('hero-next-desc');
    const linkEl = document.getElementById('hero-next-link');
    const levelEl = document.getElementById('hero-level-label');

    if (next) {
      if (titleEl) titleEl.textContent = 'التالي: ' + next.title;
      if (descEl) descEl.textContent = next.desc;
      if (linkEl) linkEl.innerHTML = 'ابدأ النشاط <span aria-hidden="true">←</span>';
      if (levelEl) levelEl.textContent = 'المستوى التمهيدي · الوحدة الأولى';
    } else {
      if (titleEl) titleEl.textContent = 'أتممت وحدة المستوى التمهيدي';
      if (descEl) descEl.textContent = 'راجع ما أنجزته، أو تابع تقدّمك في خريطة التعلّم.';
      if (linkEl) linkEl.innerHTML = 'راجع الوحدة <span aria-hidden="true">←</span>';
      if (levelEl) levelEl.textContent = 'المستوى التمهيدي · مكتمل';
    }

    const pctEl = document.getElementById('hero-pct');
    const countEl = document.getElementById('hero-count');
    const barEl = document.getElementById('hero-bar');
    const remEl = document.getElementById('hero-remaining');

    if (pctEl) pctEl.textContent = pct + '%';
    if (countEl) countEl.textContent = doneCount + ' / ' + total + ' أنشطة';
    if (barEl) barEl.style.width = pct + '%';
    if (remEl) remEl.textContent = remainingMin > 0 ? '~' + remainingMin + ' دقيقة' : 'اكتملت';

    show(guest, false); show(sideGuest, false);
    show(user, true); show(sideUser, true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
  window.addEventListener('pageshow', init);
})();
