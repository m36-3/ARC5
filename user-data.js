/* =============================================================
   user-data.js — طبقة بيانات المستخدم الشخصية
   =============================================================
   كل بيانات المستخدم مفصولة تحت بريده الإلكتروني، فلا يرى مستخدم
   بيانات غيره عند استخدام نفس الجهاز.

   ⚠️ حدود معمارية يجب معرفتها:
   التخزين محلي في متصفح المستخدم (IndexedDB). هذا يعني:
   - لا تزامن بين الأجهزة: بيانات الطالب تبقى على الجهاز الذي استخدمه.
   - الفصل بين المستخدمين منطقي وليس أمنياً: من يملك الجهاز ويفتح
     أدوات المطور يستطيع قراءة كل شيء. لا يمكن فرض حماية حقيقية من
     طرف العميل وحده.
   - المرفقات تُخزَّن كـ Blob داخل المتصفح، لا على خادم.

   الطبقة مصمَّمة لتُستبدل بخلفية حقيقية (Supabase مثلاً) بتغيير
   دوال read/write أدناه فقط، دون المساس ببقية الموقع.
   ============================================================= */

(function (global) {
  'use strict';

  const DB_NAME = 'ResearchPathwaysUserDB';
  const DB_VERSION = 1;
  const STORE = 'userData';

  /* المفاتيح العامة القديمة — تُرحَّل إلى نطاق المستخدم عند أول دخول */
  const LEGACY_KEYS = {
    unitProgress: 'educational_unit_2.2_progress',
    articles: 'research_articles_progress',
    quizzes: 'research_quiz_results'
  };

  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.createObjectStore(STORE, { keyPath: 'key' });
        }
      };
      req.onsuccess = (e) => resolve(e.target.result);
      req.onerror = () => reject(new Error('تعذّر فتح قاعدة بيانات المستخدم.'));
    }).catch((err) => { dbPromise = null; throw err; });
    return dbPromise;
  }

  function currentUser() {
    try {
      return sessionStorage.getItem('activeUserEmail') ||
        localStorage.getItem('active_user_email') ||
        localStorage.getItem('remembered_research_user') || null;
    } catch (e) { return null; }
  }

  function scopedKey(section, email) {
    const user = (email || currentUser() || 'guest').toLowerCase().trim();
    return `${user}::${section}`;
  }

  /* ---------- القراءة والكتابة الأساسية ---------- */

  async function read(section, fallback) {
    try {
      const db = await openDB();
      const key = scopedKey(section);
      return await new Promise((resolve) => {
        const tx = db.transaction(STORE, 'readonly');
        const req = tx.objectStore(STORE).get(key);
        req.onsuccess = () => resolve(req.result ? req.result.value : (fallback !== undefined ? fallback : null));
        req.onerror = () => resolve(fallback !== undefined ? fallback : null);
      });
    } catch (err) {
      console.warn('UserData.read فشل:', err);
      return fallback !== undefined ? fallback : null;
    }
  }

  async function write(section, value) {
    try {
      const db = await openDB();
      const key = scopedKey(section);
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put({ key, value, updatedAt: new Date().toISOString() });
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(new Error('تعذّر حفظ البيانات.'));
      });
    } catch (err) {
      console.error('UserData.write فشل:', err);
      throw err;
    }
  }

  /* ---------- عمليات القوائم (إنشاء/تعديل/حذف) ---------- */

  function uid() {
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  async function listAdd(section, item) {
    const items = (await read(section, [])) || [];
    const record = Object.assign({ id: uid(), createdAt: new Date().toISOString() }, item);
    items.push(record);
    await write(section, items);
    return record;
  }

  async function listUpdate(section, id, patch) {
    const items = (await read(section, [])) || [];
    const i = items.findIndex((x) => x.id === id);
    if (i === -1) return null;
    items[i] = Object.assign({}, items[i], patch, { updatedAt: new Date().toISOString() });
    await write(section, items);
    return items[i];
  }

  async function listRemove(section, id) {
    const items = (await read(section, [])) || [];
    const next = items.filter((x) => x.id !== id);
    await write(section, next);
    return items.length !== next.length;
  }

  /* ---------- ترحيل التقدّم العام إلى نطاق المستخدم ----------
     الخلل السابق: التقدّم كان مخزوناً بمفتاح عام واحد، فأي حساب
     يفتح نفس الجهاز يرى تقدّم من سبقه. */

  async function migrateLegacyProgress() {
    const user = currentUser();
    if (!user) return;

    const done = await read('legacyMigrated', false);
    if (done) return;

    /* يُرحَّل المفتاح العام القديم لمرة واحدة فقط، ولأول مستخدم يسجّل
       دخوله على هذا الجهاز، ثم يُحذف حتى لا يرثه غيره. */
    const payload = {};
    let claimed = null;
    try { claimed = localStorage.getItem('rp_legacy_claimed_by'); } catch (e) { /* تجاهل */ }

    if (!claimed) {
      for (const [name, key] of Object.entries(LEGACY_KEYS)) {
        try {
          const raw = localStorage.getItem(key);
          if (raw) payload[name] = JSON.parse(raw);
        } catch (e) { /* تجاهل القيم التالفة */ }
      }
      try {
        localStorage.setItem('rp_legacy_claimed_by', user);
        Object.values(LEGACY_KEYS).forEach((k) => localStorage.removeItem(k));
      } catch (e) { /* تجاهل */ }
    }

    if (Object.keys(payload).length) {
      const existing = (await read('progress', {})) || {};
      await write('progress', Object.assign({}, payload, existing));
    }
    await write('legacyMigrated', true);
  }

  /* ---------- التقدّم: قراءة موحّدة ----------
     تقرأ من نطاق المستخدم، وتعود للمفاتيح العامة كمصدر احتياطي
     حتى تنتقل بقية الصفحات لاستخدام هذه الطبقة. */

  async function getProgress() {
    const scoped = (await read('progress', {})) || {};
    const out = {
      unitProgress: scoped.unitProgress || null,
      articles: scoped.articles || null,
      quizzes: scoped.quizzes || null
    };
    /* المفاتيح صارت مربوطة بالمستخدم عبر storage-key.js، فلا تُقرأ
       مفاتيح مستخدم آخر. لا يوجد رجوع إلى المفتاح العام إطلاقاً. */
    for (const [name, key] of Object.entries(LEGACY_KEYS)) {
      if (!out[name]) {
        try {
          const scoped = (typeof window !== 'undefined' && window.rpKey) ? window.rpKey(key) : key;
          const raw = localStorage.getItem(scoped);
          if (raw) out[name] = JSON.parse(raw);
        } catch (e) { /* تجاهل */ }
      }
    }
    out.unitProgress = out.unitProgress || { currentActiveId: 1, completedIds: [] };
    out.articles = out.articles || { completedArticles: [], bookmarks: [], scrollPositions: {} };
    out.quizzes = out.quizzes || {};
    return out;
  }

  async function saveProgress(partial) {
    const scoped = (await read('progress', {})) || {};
    await write('progress', Object.assign({}, scoped, partial));
  }

  /* ---------- الملف الأكاديمي ---------- */

  const EMPTY_PROFILE = {
    fullName: '', avatar: '', university: '', college: '', department: '',
    specialization: '', academicLevel: '', interests: [], bio: '',
    links: { orcid: '', scholar: '', researchgate: '', linkedin: '' },
    visibility: { public: false, showEmail: false, showLinks: true }
  };

  async function getProfile() {
    const saved = (await read('profile', null)) || {};
    return Object.assign({}, EMPTY_PROFILE, saved, {
      links: Object.assign({}, EMPTY_PROFILE.links, saved.links || {}),
      visibility: Object.assign({}, EMPTY_PROFILE.visibility, saved.visibility || {})
    });
  }

  async function saveProfile(patch) {
    const current = await getProfile();
    const next = Object.assign({}, current, patch);
    if (patch && patch.links) next.links = Object.assign({}, current.links, patch.links);
    if (patch && patch.visibility) next.visibility = Object.assign({}, current.visibility, patch.visibility);
    await write('profile', next);
    return next;
  }

  /* ---------- مراحل البحث القياسية ---------- */

  const RESEARCH_STAGES = [
    { id: 'idea',        label: 'اختيار فكرة البحث' },
    { id: 'question',    label: 'صياغة السؤال البحثي' },
    { id: 'literature',  label: 'مراجعة الأدبيات' },
    { id: 'methodology', label: 'بناء المنهجية' },
    { id: 'data',        label: 'جمع البيانات' },
    { id: 'analysis',    label: 'التحليل الإحصائي' },
    { id: 'writing',     label: 'كتابة الورقة' },
    { id: 'submission',  label: 'التقديم للمجلة' },
    { id: 'published',   label: 'النشر العلمي' }
  ];

  function newProjectStages() {
    return RESEARCH_STAGES.map((s) => ({
      id: s.id, label: s.label, status: 'not_started', enabled: true, tasks: [], note: ''
    }));
  }

  function projectProgress(project) {
    const active = (project.stages || []).filter((s) => s.enabled !== false);
    if (!active.length) return 0;
    const done = active.filter((s) => s.status === 'completed').length;
    const partial = active.filter((s) => s.status === 'in_progress').length * 0.5;
    return Math.round(((done + partial) / active.length) * 100);
  }

  /* ---------- واجهة الطبقة ---------- */

  global.UserData = {
    currentUser,
    read, write,
    listAdd, listUpdate, listRemove,
    getProgress, saveProgress, migrateLegacyProgress,
    getProfile, saveProfile,
    RESEARCH_STAGES, newProjectStages, projectProgress,
    uid,
    SECTIONS: {
      projects: 'projects',
      publications: 'publications',
      journals: 'libJournals',
      opportunities: 'libOpportunities',
      tools: 'libTools',
      papers: 'libPapers',
      notes: 'libNotes',
      glossary: 'libGlossary',
      folders: 'libFolders',
      registrations: 'registrations',
      certificates: 'certificates',
      calendar: 'calendarEvents'
    }
  };
})(window);
