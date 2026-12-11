/* =============================================================
   account.js — مساحة العمل الشخصية
   كل رقم معروض محسوب من نشاط المستخدم الفعلي المخزّن في متصفحه.
   لا توجد أي إحصاءات ثابتة أو تجريبية في هذا الملف.
   ============================================================= */
(function () {
  'use strict';

  const UD = window.UserData;
  const S = UD.SECTIONS;

  /* أنشطة وحدة المستوى التمهيدي (تطابق بطاقات unit1.html) */
  const UNIT1 = [
    'كيف يتعلم الدماغ؟', 'التعلم النشط والاسترجاع', 'استراتيجية التكرار المتباعد',
    'خرائط المفاهيم', 'فن تدوين الملاحظات', 'إدارة الوقت وبناء العادات',
    'حل المشكلات والتفكير التأملي', 'مكافأة الإتقان الأكاديمي'
  ];

  const LEVELS = [
    { n: 1, name: 'المستوى الصفري: التأسيس العام', units: 6, live: true },
    { n: 2, name: 'المستوى الأول: المنهجية والتفكير العلمي', units: 7, live: false },
    { n: 3, name: 'المرحلة الانتقالية: مدخل البحث العلمي', units: 7, live: false },
    { n: 4, name: 'المستوى الثاني: تصميم البحث العلمي والبروتوكول', units: 17, live: false },
    { n: 5, name: 'المستوى الثالث: تنفيذ البحث وإدارة البيانات', units: 17, live: false },
    { n: 6, name: 'المستوى الرابع: الإحصاء الحيوي وتحليل النتائج', units: 17, live: false },
    { n: 7, name: 'التحليل الإحصائي وتفسير النتائج', units: 7, live: false },
    { n: 8, name: 'كتابة الورقة العلمية', units: 7, live: false },
    { n: 9, name: 'النشر العلمي وأخلاقيات البحث', units: 7, live: false }
  ];

  /* نموذج النقاط — موثّق وقابل للمراجعة */
  const XP = { activity: 50, article: 30, quizPass: 20, levelBonus: 100 };

  /* فترات التكرار المتباعد بالأيام */
  const SPACING = [1, 3, 7, 30];

  let state = { user: null, progress: null, profile: null, lib: 'journals', opp: 'saved' };

  /* ---------------- أدوات ---------------- */
  const $ = (id) => document.getElementById(id);
  const esc = (v) => { const d = document.createElement('div'); d.textContent = v == null ? '' : String(v); return d.innerHTML; };
  const fmtDate = (iso) => { try { return new Date(iso).toLocaleDateString('ar-IQ', { year: 'numeric', month: 'short', day: 'numeric' }); } catch (e) { return '—'; } };
  const daysBetween = (a, b) => Math.floor((b - a) / 86400000);

  let toastT = null;
  function toast(msg) {
    const t = $('ac-toast'); if (!t) return;
    t.textContent = msg; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2300);
  }

  function validUrl(v) {
    if (!v) return true;
    try { const u = new URL(v); return u.protocol === 'https:' || u.protocol === 'http:'; } catch (e) { return false; }
  }

  function empty(icon, text, btnLabel, btnId) {
    return '<div class="ac-empty"><div class="ic"><i class="fas ' + icon + '"></i></div><p>' + esc(text) + '</p>' +
      (btnLabel ? '<button class="ac-btn ac-btn-main ac-btn-sm" id="' + btnId + '">' + esc(btnLabel) + '</button>' : '') + '</div>';
  }

  /* ---------------- حساب التعلّم من نشاط حقيقي ---------------- */
  function computeLearning(p) {
    const completed = Array.isArray(p.unitProgress && p.unitProgress.completedIds)
      ? p.unitProgress.completedIds.filter((n) => n >= 1 && n <= UNIT1.length) : [];
    const articles = Array.isArray(p.articles && p.articles.completedArticles) ? p.articles.completedArticles : [];
    const bookmarks = Array.isArray(p.articles && p.articles.bookmarks) ? p.articles.bookmarks : [];
    const quizzes = p.quizzes && typeof p.quizzes === 'object' ? p.quizzes : {};
    const quizList = Object.entries(quizzes).map(([file, r]) => Object.assign({ file }, r));
    const passed = quizList.filter((q) => q.total && (q.score / q.total) >= 0.6);

    const level1Pct = Math.round((completed.length / UNIT1.length) * 100);
    // المستوى الأول (٤٠ درساً): يُحسب من الدروس المكتملة في مجلد LEVEL1
    const level2Pct = Math.min(100, Math.round(articles.filter((a) => /^LEVEL1\//i.test(String(a))).length / 40 * 100));
    const levelsDone = (level1Pct >= 100 ? 1 : 0) + (level2Pct >= 100 ? 1 : 0);
    const overallPct = Math.round((level1Pct + level2Pct) / LEVELS.length);

    const xp = completed.length * XP.activity + articles.length * XP.article +
      passed.length * XP.quizPass + levelsDone * XP.levelBonus;

    const avgScore = quizList.length
      ? Math.round(quizList.reduce((s, q) => s + (q.total ? (q.score / q.total) * 100 : 0), 0) / quizList.length) : 0;

    return { completed, articles, bookmarks, quizList, passed, level1Pct, level2Pct, levelsDone, overallPct, xp, avgScore };
  }

  function computeReviews(quizList) {
    const now = Date.now();
    const out = [];
    quizList.forEach((q) => {
      if (!q.at) return;
      const done = new Date(q.at).getTime();
      const age = daysBetween(done, now);
      const nextGap = SPACING.find((d) => d > age);
      if (nextGap === undefined) return;
      const dueIn = nextGap - age;
      const title = (window.QUIZ_TITLES && window.QUIZ_TITLES[q.file]) || q.file.replace(/\.html$/, '');
      out.push({ title, dueIn, score: q.score, total: q.total });
    });
    return out.sort((a, b) => a.dueIn - b.dueIn);
  }

  function computeWeek(quizList) {
    const days = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    const out = [];
    const today = new Date(); today.setHours(0, 0, 0, 0);
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today); d.setDate(d.getDate() - i);
      const count = quizList.filter((q) => {
        if (!q.at) return false;
        const qd = new Date(q.at); qd.setHours(0, 0, 0, 0);
        return qd.getTime() === d.getTime();
      }).length;
      out.push({ label: days[d.getDay()].slice(0, 3), count });
    }
    return out;
  }

  /* ---------------- لوحة التعلّم ---------------- */
  function renderLearn(L) {
    const name = (state.profile.fullName || (state.user && state.user.name) || 'الباحث').split(' ')[0];
    $('ac-greeting').textContent = 'أهلاً ' + name;
    $('ac-greeting-sub').textContent = L.level1Pct >= 100
      ? 'أتممت وحدة المستوى التمهيدي. تابع تقدّمك في بقية المسار.'
      : 'أنت في المستوى التمهيدي — أكملت ' + L.completed.length + ' من ' + UNIT1.length + ' أنشطة.';
    $('ac-xp').textContent = L.xp.toLocaleString('en-US');

    $('ac-stats').innerHTML = [
      { l: 'إجمالي المنهج', v: L.overallPct + '%', s: L.levelsDone + ' من ' + LEVELS.length + ' مستويات' },
      { l: 'أنشطة مكتملة', v: L.completed.length + ' / ' + UNIT1.length, s: 'المستوى التمهيدي' },
      { l: 'مقالات مقروءة', v: String(L.articles.length), s: L.bookmarks.length + ' محفوظة' },
      { l: 'متوسط الاختبارات', v: L.quizList.length ? L.avgScore + '%' : '—', s: L.quizList.length + ' اختباراً' }
    ].map((s) => '<div class="ac-stat"><div class="lbl">' + s.l + '</div><div class="val lnum">' + s.v + '</div><div class="sub lnum">' + s.s + '</div></div>').join('');

    $('ac-levels').innerHTML = LEVELS.map((lv) => {
      const pct = lv.n === 1 ? L.level1Pct : lv.n === 2 ? L.level2Pct : 0;
      const cls = pct >= 100 ? 'done' : (lv.n === 1 || (lv.n === 2 && L.level1Pct >= 100) ? 'cur' : '');
      const note = lv.live ? '' : ' <span class="ac-tag">قيد الإعداد</span>';
      return '<div class="ac-level-row ' + cls + '"><div class="ac-level-n lnum">' + lv.n + '</div>' +
        '<div class="ac-level-info"><b>' + esc(lv.name) + note + '</b>' +
        '<div class="ac-bar sm"><i style="width:' + pct + '%"></i></div></div>' +
        '<div class="ac-level-pct lnum">' + pct + '%</div></div>';
    }).join('');

    const reviews = computeReviews(L.quizList);
    $('ac-reviews').innerHTML = reviews.length
      ? reviews.slice(0, 5).map((r) => {
          const cls = r.dueIn <= 0 ? 'due-now' : (r.dueIn <= 2 ? 'due-soon' : 'due-later');
          const txt = r.dueIn <= 0 ? 'مستحقة الآن' : 'بعد ' + r.dueIn + ' يوم';
          return '<div class="ac-review"><span class="ac-review-due ' + cls + ' lnum">' + txt + '</span>' +
            '<b>' + esc(r.title) + '</b><span class="lnum" style="font-size:.76rem;color:var(--ac-muted)">' + r.score + '/' + r.total + '</span></div>';
        }).join('') + '<a href="unit1.html" class="ac-btn ac-btn-main ac-btn-sm" style="margin-top:14px"><i class="fas fa-rotate"></i> ابدأ المراجعة</a>'
      : empty('fa-clock-rotate-left', 'لا مراجعات مستحقة بعد. تُجدوَل تلقائياً بعد كل اختبار فهم تكمله.');

    const week = computeWeek(L.quizList);
    const max = Math.max(1, ...week.map((d) => d.count));
    $('ac-week').innerHTML =
      '<div class="ac-week">' + week.map((d) =>
        '<div class="ac-week-day"><b class="lnum">' + (d.count || '') + '</b>' +
        '<div class="ac-week-bar"><i style="height:' + Math.round((d.count / max) * 100) + '%"></i></div>' +
        '<small>' + d.label + '</small></div>').join('') + '</div>' +
      '<p style="margin:13px 0 0;font-size:.78rem;color:var(--ac-muted)">' +
      'أيام نشطة: <b class="lnum">' + week.filter((d) => d.count > 0).length + '</b> من 7 · ' +
      'اختبارات مكتملة: <b class="lnum">' + week.reduce((s, d) => s + d.count, 0) + '</b></p>';

    const badges = [
      { ic: 'fa-shoe-prints', t: 'الخطوة الأولى', d: 'أكمل أول نشاط', ok: L.completed.length >= 1 },
      { ic: 'fa-book-open-reader', t: 'قارئ نشط', d: 'اقرأ 3 مقالات', ok: L.articles.length >= 3 },
      { ic: 'fa-brain', t: 'مُتقن الفهم', d: 'اجتز 3 اختبارات بـ 60% فأكثر', ok: L.passed.length >= 3 },
      { ic: 'fa-trophy', t: 'إتمام الوحدة', d: 'أكمل أنشطة المستوى التمهيدي', ok: L.level1Pct >= 100 }
    ];
    $('ac-badges').innerHTML = badges.map((b) =>
      '<div class="ac-badge ' + (b.ok ? 'earned' : 'locked') + '">' +
      '<div class="bic"><i class="fas ' + (b.ok ? b.ic : 'fa-lock') + '"></i></div>' +
      '<b>' + b.t + '</b><small>' + b.d + '</small></div>').join('');
  }

  /* ---------------- المشاريع ---------------- */
  async function renderProjects() {
    const items = (await UD.read(S.projects, [])) || [];
    $('badge-projects').textContent = items.length;
    const host = $('ac-projects');
    if (!items.length) {
      host.innerHTML = empty('fa-flask', 'لم تنشئ مشروعاً بحثياً بعد. ابدأ بمشروع واحد وتابعه عبر مراحله.', 'أنشئ مشروعك الأول', 'btn-first-project');
      const b = $('btn-first-project'); if (b) b.onclick = () => projectModal();
      return;
    }
    host.innerHTML = items.map((p) => {
      const pct = UD.projectProgress(p);
      const tags = [p.field, p.studyType, p.supervisor].filter(Boolean)
        .map((t) => '<span class="ac-tag">' + esc(t) + '</span>').join('');
      const stages = (p.stages || []).map((st) =>
        '<button class="ac-stage' + (st.enabled === false ? ' off' : '') + '" data-status="' + st.status +
        '" data-proj="' + p.id + '" data-stage="' + st.id + '" type="button" title="اضغط لتغيير الحالة">' + esc(st.label) + '</button>').join('');
      return '<article class="ac-proj"><div class="ac-proj-top"><div>' +
        '<h3>' + esc(p.title) + '</h3><p>' + esc(p.description || 'بلا وصف') + '</p>' +
        (tags ? '<div class="ac-tagrow">' + tags + '</div>' : '') + '</div>' +
        '<div style="display:flex;gap:6px;flex-shrink:0">' +
        '<button class="ac-icon-btn" data-edit-proj="' + p.id + '" title="تعديل"><i class="fas fa-pen"></i></button>' +
        '<button class="ac-icon-btn" data-del-proj="' + p.id + '" title="حذف"><i class="fas fa-trash"></i></button></div></div>' +
        '<div style="display:flex;align-items:center;gap:11px"><div class="ac-bar" style="flex:1;margin:0"><i style="width:' + pct + '%"></i></div>' +
        '<b class="lnum" style="font-size:.82rem">' + pct + '%</b></div>' +
        '<div class="ac-stages">' + stages + '</div></article>';
    }).join('');

    host.querySelectorAll('[data-stage]').forEach((btn) => {
      btn.onclick = async () => {
        const order = ['not_started', 'in_progress', 'completed'];
        const items2 = (await UD.read(S.projects, [])) || [];
        const proj = items2.find((x) => x.id === btn.dataset.proj);
        if (!proj) return;
        const st = (proj.stages || []).find((s) => s.id === btn.dataset.stage);
        if (!st) return;
        st.status = order[(order.indexOf(st.status) + 1) % order.length];
        await UD.listUpdate(S.projects, proj.id, { stages: proj.stages });
        renderProjects(); toast('حُدّثت حالة المرحلة');
      };
    });
    host.querySelectorAll('[data-del-proj]').forEach((b) => {
      b.onclick = async () => {
        if (!confirm('حذف هذا المشروع نهائياً؟')) return;
        await UD.listRemove(S.projects, b.dataset.delProj); renderProjects(); toast('حُذف المشروع');
      };
    });
    host.querySelectorAll('[data-edit-proj]').forEach((b) => {
      b.onclick = async () => {
        const items2 = (await UD.read(S.projects, [])) || [];
        projectModal(items2.find((x) => x.id === b.dataset.editProj));
      };
    });
  }

  function projectModal(existing) {
    const p = existing || {};
    openModal(existing ? 'تعديل المشروع' : 'مشروع بحثي جديد',
      '<div class="ac-field"><label for="m-title">عنوان المشروع *</label><input id="m-title" value="' + esc(p.title || '') + '"><div class="err">العنوان مطلوب</div></div>' +
      '<div class="ac-field"><label for="m-desc">وصف مختصر</label><textarea id="m-desc">' + esc(p.description || '') + '</textarea></div>' +
      '<div class="ac-row2"><div class="ac-field"><label for="m-field">المجال البحثي</label><input id="m-field" value="' + esc(p.field || '') + '"></div>' +
      '<div class="ac-field"><label for="m-type">نوع الدراسة</label><input id="m-type" value="' + esc(p.studyType || '') + '" placeholder="مقطعية / تجريبية / مراجعة"></div></div>' +
      '<div class="ac-row2"><div class="ac-field"><label for="m-sup">المشرف</label><input id="m-sup" value="' + esc(p.supervisor || '') + '"></div>' +
      '<div class="ac-field"><label for="m-team">فريق البحث</label><input id="m-team" value="' + esc(p.team || '') + '" placeholder="افصل بفاصلة"></div></div>' +
      '<div class="ac-row2"><div class="ac-field"><label for="m-start">تاريخ البدء</label><input id="m-start" type="date" value="' + esc(p.startDate || '') + '"></div>' +
      '<div class="ac-field"><label for="m-end">الإنجاز المتوقع</label><input id="m-end" type="date" value="' + esc(p.endDate || '') + '"></div></div>' +
      '<div class="ac-field"><label for="m-notes">ملاحظات</label><textarea id="m-notes">' + esc(p.notes || '') + '</textarea></div>',
      async () => {
        const title = $('m-title').value.trim();
        if (!title) { $('m-title').closest('.ac-field').classList.add('invalid'); return false; }
        const data = {
          title, description: $('m-desc').value.trim(), field: $('m-field').value.trim(),
          studyType: $('m-type').value.trim(), supervisor: $('m-sup').value.trim(),
          team: $('m-team').value.trim(), startDate: $('m-start').value, endDate: $('m-end').value,
          notes: $('m-notes').value.trim()
        };
        if (existing) await UD.listUpdate(S.projects, existing.id, data);
        else await UD.listAdd(S.projects, Object.assign(data, { stages: UD.newProjectStages() }));
        renderProjects(); toast(existing ? 'حُفظت التعديلات' : 'أُنشئ المشروع');
        return true;
      });
  }

  /* ---------------- المنشورات ---------------- */
  async function renderPublications() {
    const items = (await UD.read(S.publications, [])) || [];
    const host = $('ac-publications');
    if (!items.length) {
      host.innerHTML = empty('fa-newspaper', 'لا منشورات مسجّلة بعد.');
      return;
    }
    host.innerHTML = items.map((x) =>
      '<div class="ac-item"><div class="ac-item-body"><b>' + esc(x.title) + '</b>' +
      '<small>' + esc(x.journal || '—') + (x.year ? ' · ' + esc(x.year) : '') + (x.authors ? ' · ' + esc(x.authors) : '') + '</small>' +
      (x.doi ? '<a href="https://doi.org/' + esc(x.doi) + '" target="_blank" rel="noopener" dir="ltr">doi:' + esc(x.doi) + '</a>' : '') +
      '<div class="ac-tagrow"><span class="ac-status st-unverified">غير موثّق</span>' +
      (x.status ? '<span class="ac-tag">' + esc(x.status) + '</span>' : '') + '</div></div>' +
      '<div class="ac-item-acts"><button class="ac-icon-btn" data-del-pub="' + x.id + '"><i class="fas fa-trash"></i></button></div></div>').join('');
    host.querySelectorAll('[data-del-pub]').forEach((b) => {
      b.onclick = async () => { await UD.listRemove(S.publications, b.dataset.delPub); renderPublications(); toast('حُذف المنشور'); };
    });
  }

  function pubModal() {
    openModal('تسجيل بحث منشور',
      '<div class="hint hint-top">هذا السجل خاص بالأبحاث التي نُشرت أو قُدِّمت لمجلة علمية. لمتابعة بحث لم يكتمل بعد، استعمل «مشروع جديد».</div>' +
      '<div class="ac-field"><label for="p-title">عنوان البحث المنشور *</label><input id="p-title"><div class="err">العنوان مطلوب</div></div>' +
      '<div class="ac-row2"><div class="ac-field"><label for="p-journal">المجلة</label><input id="p-journal"></div>' +
      '<div class="ac-field"><label for="p-year">سنة النشر</label><input id="p-year" type="number" min="1950" max="2100" dir="ltr"></div></div>' +
      '<div class="ac-field"><label for="p-authors">المؤلفون المشاركون</label><input id="p-authors" placeholder="افصل بفاصلة"></div>' +
      '<div class="ac-row2"><div class="ac-field"><label for="p-doi">DOI</label><input id="p-doi" dir="ltr" placeholder="10.xxxx/xxxxx"></div>' +
      '<div class="ac-field"><label for="p-status">حالة النشر</label><select id="p-status"><option>منشور</option><option>مقبول</option><option>قيد التحكيم</option><option>مقدَّم</option></select></div></div>' +
      '<div class="ac-field"><label for="p-url">رابط الورقة</label><input id="p-url" type="url" dir="ltr" placeholder="https://..."><div class="err">رابط غير صحيح</div></div>' +
      '<div class="hint">كل منشور تضيفه يظهر بوسم «غير موثّق» إلى أن تتحقق منه إدارة المنصة.</div>',
      async () => {
        const title = $('p-title').value.trim();
        if (!title) { $('p-title').closest('.ac-field').classList.add('invalid'); return false; }
        const url = $('p-url').value.trim();
        if (!validUrl(url)) { $('p-url').closest('.ac-field').classList.add('invalid'); return false; }
        await UD.listAdd(S.publications, {
          title, journal: $('p-journal').value.trim(), year: $('p-year').value,
          authors: $('p-authors').value.trim(), doi: $('p-doi').value.trim(),
          status: $('p-status').value, url, verified: false
        });
        renderPublications(); toast('سُجِّل البحث المنشور'); return true;
      });
  }

  /* ---------------- المكتبة ---------------- */
  const LIB_MAP = {
    journals: { key: S.journals, label: 'مجلة', icon: 'fa-book' },
    papers: { key: S.papers, label: 'ورقة بحثية', icon: 'fa-file-lines' },
    tools: { key: S.tools, label: 'أداة', icon: 'fa-toolbox' },
    notes: { key: S.notes, label: 'ملاحظة', icon: 'fa-note-sticky' },
    glossary: { key: S.glossary, label: 'مصطلح', icon: 'fa-language' }
  };

  async function renderLibrary() {
    const host = $('ac-library');
    const q = ($('lib-search').value || '').toLowerCase().trim();
    const folder = $('lib-folder').value;

    if (state.lib === 'bookmarks') {
      const marks = (state.progress.articles && state.progress.articles.bookmarks) || [];
      host.innerHTML = marks.length
        ? marks.map((m) => '<div class="ac-item"><div class="ac-item-body"><b>' + esc(String(m).replace(/\.html$/, '')) +
            '</b><small>مقال محفوظ من صفحة القراءة</small>' +
            '<a href="UNIT01/' + esc(m) + '">فتح المقال</a></div></div>').join('')
        : empty('fa-bookmark', 'لم تحفظ أي مقال بعد. استخدم زر الحفظ داخل صفحة المقال.');
      updateLibBadge(); return;
    }

    const cfg = LIB_MAP[state.lib];
    let items = (await UD.read(cfg.key, [])) || [];
    if (q) items = items.filter((x) => JSON.stringify(x).toLowerCase().includes(q));
    if (folder) items = items.filter((x) => x.folder === folder);

    host.innerHTML = items.length ? items.map((x) => {
      const sub = state.lib === 'glossary' ? esc(x.definition || '')
        : state.lib === 'notes' ? esc(x.body || '')
        : esc(x.note || x.description || x.specialization || '');
      return '<div class="ac-item"><div class="ac-item-body"><b>' + esc(x.title || x.term || '—') + '</b>' +
        (sub ? '<small>' + sub + '</small>' : '') +
        (x.url ? '<a href="' + esc(x.url) + '" target="_blank" rel="noopener" dir="ltr">' + esc(x.url) + '</a>' : '') +
        (x.folder ? '<div class="ac-tagrow"><span class="ac-tag"><i class="fas fa-folder"></i> ' + esc(x.folder) + '</span></div>' : '') +
        '</div><div class="ac-item-acts"><button class="ac-icon-btn" data-del-lib="' + x.id + '"><i class="fas fa-trash"></i></button></div></div>';
    }).join('') : empty(cfg.icon, 'لا عناصر في هذا القسم بعد.');

    host.querySelectorAll('[data-del-lib]').forEach((b) => {
      b.onclick = async () => { await UD.listRemove(cfg.key, b.dataset.delLib); renderLibrary(); toast('حُذف العنصر'); };
    });
    updateLibBadge();
  }

  async function updateLibBadge() {
    let n = 0;
    for (const k of Object.values(LIB_MAP)) n += ((await UD.read(k.key, [])) || []).length;
    n += ((state.progress.articles && state.progress.articles.bookmarks) || []).length;
    $('badge-library').textContent = n;
  }

  async function loadFolders() {
    const folders = (await UD.read(S.folders, [])) || [];
    const sel = $('lib-folder');
    sel.innerHTML = '<option value="">كل المجلدات</option>' +
      folders.map((f) => '<option value="' + esc(f.name) + '">' + esc(f.name) + '</option>').join('');
    return folders;
  }

  async function libModal() {
    if (state.lib === 'bookmarks') { toast('المقالات تُحفظ من صفحة المقال نفسها'); return; }
    const cfg = LIB_MAP[state.lib];
    const folders = (await UD.read(S.folders, [])) || [];
    const folderOpts = '<option value="">بلا مجلد</option>' + folders.map((f) => '<option>' + esc(f.name) + '</option>').join('');

    const fields = state.lib === 'glossary'
      ? '<div class="ac-field"><label for="l-title">المصطلح *</label><input id="l-title"><div class="err">مطلوب</div></div>' +
        '<div class="ac-field"><label for="l-body">التعريف</label><textarea id="l-body"></textarea></div>'
      : state.lib === 'notes'
      ? '<div class="ac-field"><label for="l-title">عنوان الملاحظة *</label><input id="l-title"><div class="err">مطلوب</div></div>' +
        '<div class="ac-field"><label for="l-body">النص</label><textarea id="l-body"></textarea></div>'
      : '<div class="ac-field"><label for="l-title">الاسم *</label><input id="l-title"><div class="err">مطلوب</div></div>' +
        '<div class="ac-field"><label for="l-url">الرابط</label><input id="l-url" type="url" dir="ltr" placeholder="https://..."><div class="err">رابط غير صحيح</div></div>' +
        '<div class="ac-field"><label for="l-body">ملاحظة أو وصف</label><textarea id="l-body"></textarea></div>';

    openModal('إضافة ' + cfg.label,
      fields + '<div class="ac-field"><label for="l-folder">المجلد</label><select id="l-folder">' + folderOpts + '</select></div>',
      async () => {
        const title = $('l-title').value.trim();
        if (!title) { $('l-title').closest('.ac-field').classList.add('invalid'); return false; }
        const urlEl = $('l-url');
        if (urlEl && !validUrl(urlEl.value.trim())) { urlEl.closest('.ac-field').classList.add('invalid'); return false; }
        const body = $('l-body').value.trim();
        const rec = { folder: $('l-folder').value };
        if (state.lib === 'glossary') { rec.term = title; rec.definition = body; }
        else if (state.lib === 'notes') { rec.title = title; rec.body = body; }
        else { rec.title = title; rec.url = urlEl ? urlEl.value.trim() : ''; rec.note = body; }
        await UD.listAdd(cfg.key, rec);
        renderLibrary(); toast('أُضيف العنصر'); return true;
      });
  }

  /* ---------------- الفرص ---------------- */
  const OPP_TITLES = {
    saved: ['فرص محفوظة', 'تابع كل فرصة من الاكتشاف حتى استلام الشهادة'],
    registrations: ['تسجيلاتي', 'الفعاليات التي سجّلت فيها وحالتها'],
    calendar: ['التقويم الأكاديمي', 'مواعيدك القادمة وآخر مواعيد التقديم'],
    certificates: ['شهادات المشاركة', 'احفظ شهاداتك لتعود إليها لاحقاً']
  };
  const REG_STATUS = ['محفوظة', 'مسجَّل', 'قيد المراجعة', 'مقبول', 'مكتملة', 'غير مقبول', 'منسحب'];
  const STATUS_CLS = { 'محفوظة': 'st-saved', 'مسجَّل': 'st-registered', 'قيد المراجعة': 'st-review', 'مقبول': 'st-accepted', 'مكتملة': 'st-completed', 'غير مقبول': 'st-rejected', 'منسحب': 'st-withdrawn' };

  async function renderOpps() {
    $('opp-title').textContent = OPP_TITLES[state.opp][0];
    $('opp-sub').textContent = OPP_TITLES[state.opp][1];
    const host = $('ac-opps');

    if (state.opp === 'calendar') { renderCalendar(host); return; }

    const key = state.opp === 'saved' ? S.opportunities
      : state.opp === 'registrations' ? S.registrations : S.certificates;
    const items = (await UD.read(key, [])) || [];

    if (!items.length) {
      host.innerHTML = empty('fa-calendar-check', 'لا عناصر هنا بعد.');
      $('badge-opps').textContent = ((await UD.read(S.opportunities, [])) || []).length +
        ((await UD.read(S.registrations, [])) || []).length;
      return;
    }

    host.innerHTML = items.map((x) => {
      const st = x.status ? '<span class="ac-status ' + (STATUS_CLS[x.status] || 'st-saved') + '">' + esc(x.status) + '</span>' : '';
      const meta = [x.org, x.date ? fmtDate(x.date) : '', x.deadline ? 'آخر موعد: ' + fmtDate(x.deadline) : '']
        .filter(Boolean).join(' · ');
      return '<div class="ac-item"><div class="ac-item-body"><b>' + esc(x.title) + '</b>' +
        (meta ? '<small>' + esc(meta) + '</small>' : '') +
        (x.url ? '<a href="' + esc(x.url) + '" target="_blank" rel="noopener" dir="ltr">' + esc(x.url) + '</a>' : '') +
        (st ? '<div class="ac-tagrow">' + st + '</div>' : '') + '</div>' +
        '<div class="ac-item-acts">' +
        (state.opp === 'registrations' ? '<button class="ac-icon-btn" data-cycle="' + x.id + '" title="تغيير الحالة"><i class="fas fa-rotate"></i></button>' : '') +
        '<button class="ac-icon-btn" data-del-opp="' + x.id + '"><i class="fas fa-trash"></i></button></div></div>';
    }).join('');

    host.querySelectorAll('[data-del-opp]').forEach((b) => {
      b.onclick = async () => { await UD.listRemove(key, b.dataset.delOpp); renderOpps(); toast('حُذف العنصر'); };
    });
    host.querySelectorAll('[data-cycle]').forEach((b) => {
      b.onclick = async () => {
        const list = (await UD.read(key, [])) || [];
        const it = list.find((x) => x.id === b.dataset.cycle); if (!it) return;
        const i = REG_STATUS.indexOf(it.status);
        await UD.listUpdate(key, it.id, { status: REG_STATUS[(i + 1) % REG_STATUS.length] });
        renderOpps(); toast('حُدّثت الحالة');
      };
    });
    $('badge-opps').textContent = ((await UD.read(S.opportunities, [])) || []).length +
      ((await UD.read(S.registrations, [])) || []).length;
  }

  async function renderCalendar(host) {
    const saved = (await UD.read(S.opportunities, [])) || [];
    const regs = (await UD.read(S.registrations, [])) || [];
    const events = saved.concat(regs).filter((x) => x.date || x.deadline)
      .map((x) => ({ title: x.title, when: x.date || x.deadline }))
      .sort((a, b) => new Date(a.when) - new Date(b.when));

    const now = new Date();
    const y = now.getFullYear(), m = now.getMonth();
    const first = new Date(y, m, 1).getDay();
    const days = new Date(y, m + 1, 0).getDate();
    const evDays = new Set(events.map((e) => { const d = new Date(e.when); return d.getFullYear() === y && d.getMonth() === m ? d.getDate() : null; }).filter(Boolean));

    let cells = '';
    for (let i = 0; i < first; i++) cells += '<div class="ac-cal-d out"></div>';
    for (let d = 1; d <= days; d++) {
      const today = d === now.getDate() ? ' today' : '';
      cells += '<div class="ac-cal-d' + today + '"><span class="lnum">' + d + '</span>' + (evDays.has(d) ? '<span class="ev"></span>' : '') + '</div>';
    }

    host.innerHTML = '<div class="ac-card"><h3 style="margin:0 0 14px;font-size:.95rem">' +
      now.toLocaleDateString('ar-IQ', { month: 'long', year: 'numeric' }) + '</h3>' +
      '<div class="ac-cal">' + ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت']
        .map((d) => '<div class="ac-cal-h">' + d + '</div>').join('') + cells + '</div></div>' +
      '<div class="ac-sec-head" style="margin-top:22px"><div><h2>المواعيد القادمة</h2></div></div>' +
      (events.length ? events.slice(0, 8).map((e) =>
        '<div class="ac-item"><div class="ac-item-body"><b>' + esc(e.title) + '</b><small class="lnum">' + fmtDate(e.when) + '</small></div></div>').join('')
        : empty('fa-calendar', 'لا مواعيد مسجّلة. أضف فرصة أو تسجيلاً بتاريخ ليظهر هنا.'));
  }

  function oppModal() {
    if (state.opp === 'calendar') { toast('أضف فرصة أو تسجيلاً بتاريخ ليظهر في التقويم'); return; }
    const isCert = state.opp === 'certificates';
    const isReg = state.opp === 'registrations';
    openModal('إضافة ' + (isCert ? 'شهادة' : isReg ? 'تسجيل' : 'فرصة'),
      '<div class="ac-field"><label for="o-title">العنوان *</label><input id="o-title"><div class="err">مطلوب</div></div>' +
      '<div class="ac-field"><label for="o-org">الجهة المنظِّمة</label><input id="o-org"></div>' +
      '<div class="ac-row2"><div class="ac-field"><label for="o-date">تاريخ الفعالية</label><input id="o-date" type="date"></div>' +
      '<div class="ac-field"><label for="o-deadline">آخر موعد للتقديم</label><input id="o-deadline" type="date"></div></div>' +
      '<div class="ac-field"><label for="o-url">الرابط</label><input id="o-url" type="url" dir="ltr" placeholder="https://..."><div class="err">رابط غير صحيح</div></div>' +
      (isCert ? '' : '<div class="ac-field"><label for="o-status">الحالة</label><select id="o-status">' +
        REG_STATUS.map((s) => '<option>' + s + '</option>').join('') + '</select></div>'),
      async () => {
        const title = $('o-title').value.trim();
        if (!title) { $('o-title').closest('.ac-field').classList.add('invalid'); return false; }
        const url = $('o-url').value.trim();
        if (!validUrl(url)) { $('o-url').closest('.ac-field').classList.add('invalid'); return false; }
        const key = isCert ? S.certificates : isReg ? S.registrations : S.opportunities;
        await UD.listAdd(key, {
          title, org: $('o-org').value.trim(), date: $('o-date').value,
          deadline: $('o-deadline').value, url,
          status: isCert ? '' : $('o-status').value
        });
        renderOpps(); toast('أُضيف العنصر'); return true;
      });
  }

  /* ---------------- الهوية ---------------- */
  function fillIdentity(p) {
    $('id-name').value = p.fullName || '';
    $('id-level').value = p.academicLevel || '';
    $('id-university').value = p.university || '';
    $('id-college').value = p.college || '';
    $('id-dept').value = p.department || '';
    $('id-spec').value = p.specialization || '';
    $('id-interests').value = (p.interests || []).join('، ');
    $('id-bio').value = p.bio || '';
    $('id-orcid').value = p.links.orcid || '';
    $('id-scholar').value = p.links.scholar || '';
    $('id-rg').value = p.links.researchgate || '';
    $('id-linkedin').value = p.links.linkedin || '';
    $('id-public').checked = !!p.visibility.public;
    $('id-showlinks').checked = !!p.visibility.showLinks;
  }

  async function saveIdentity(e) {
    e.preventDefault();
    let ok = true;
    [['id-orcid'], ['id-scholar'], ['id-rg'], ['id-linkedin']].forEach(([id]) => {
      const el = $(id); const f = el.closest('.ac-field');
      if (!validUrl(el.value.trim())) { f.classList.add('invalid'); ok = false; } else f.classList.remove('invalid');
    });
    if (!ok) { toast('راجع الروابط غير الصحيحة'); return; }

    state.profile = await UD.saveProfile({
      fullName: $('id-name').value.trim(),
      academicLevel: $('id-level').value.trim(),
      university: $('id-university').value.trim(),
      college: $('id-college').value.trim(),
      department: $('id-dept').value.trim(),
      specialization: $('id-spec').value.trim(),
      interests: $('id-interests').value.split(/[،,]/).map((s) => s.trim()).filter(Boolean),
      bio: $('id-bio').value.trim(),
      links: {
        orcid: $('id-orcid').value.trim(), scholar: $('id-scholar').value.trim(),
        researchgate: $('id-rg').value.trim(), linkedin: $('id-linkedin').value.trim()
      },
      visibility: { public: $('id-public').checked, showLinks: $('id-showlinks').checked }
    });
    /* مزامنة الاسم مع حساب الموقع حتى يظهر في الترويسة وفي المجتمع */
    try {
      const nm = state.profile.fullName;
      if (nm && nm.length >= 2 && window.DatabaseEngine && state.user && state.user.email &&
          (state.user.name !== nm || (!state.user.university && state.profile.university))) {
        const upd = Object.assign({}, state.user, { name: nm, avatar: state.user.avatar || nm.charAt(0), university: state.user.university || state.profile.university || '' });
        await window.DatabaseEngine.updateUser(upd);
        state.user = upd;
        $('ac-username').textContent = nm; $('ac-avatar').textContent = nm.trim().charAt(0);
      }
    } catch (e) { /* تجاهل: يبقى الاسم في الملف الأكاديمي */ }
    toast('حُفظت هويتك الأكاديمية');
    renderLearn(computeLearning(state.progress));
  }

  /* ---------------- النافذة ---------------- */
  let modalSave = null;
  function openModal(title, bodyHtml, onSave) {
    $('modal-title').textContent = title;
    $('modal-body').innerHTML = bodyHtml;
    modalSave = onSave;
    $('ac-modal').classList.add('on');
    const first = $('modal-body').querySelector('input,textarea,select');
    if (first) setTimeout(() => first.focus(), 60);
  }
  function closeModal() { $('ac-modal').classList.remove('on'); modalSave = null; }

  /* ---------------- التشغيل ---------------- */
  async function init() {
    const email = UD.currentUser();
    if (!email) { window.location.href = 'login.html?next=account.html'; return; }

    try { await UD.migrateLegacyProgress(); } catch (e) { /* تجاهل */ }

    let dbUser = null;
    try {
      if (window.DatabaseEngine) dbUser = await window.DatabaseEngine.getUserByEmail(email);
    } catch (e) { /* تجاهل */ }
    state.user = dbUser || { name: email.split('@')[0], email: email };
    state.progress = await UD.getProgress();
    state.profile = await UD.getProfile();

    if (!state.profile.fullName && state.user.name) {
      state.profile = await UD.saveProfile({
        fullName: state.user.name,
        university: state.user.university || '',
        specialization: state.user.researchInterest || ''
      });
    }

    const display = state.profile.fullName || state.user.name || 'حسابي';
    $('ac-username').textContent = display;
    $('ac-avatar').textContent = display.trim().charAt(0);

    renderLearn(computeLearning(state.progress));
    fillIdentity(state.profile);
    await loadFolders();
    await renderProjects();
    await renderPublications();
    await renderLibrary();
    await renderOpps();

    if (location.hash === '#projects') activate('research');
    if (location.hash === '#community') activate('community');
    if (location.hash === '#identity') activate('identity');
  }

  function activate(panel) {
    document.querySelectorAll('.ac-tab').forEach((t) => t.classList.toggle('on', t.dataset.panel === panel));
    document.querySelectorAll('.ac-panel').forEach((p) => p.classList.toggle('on', p.id === 'panel-' + panel));
  }

  function wire() {
    document.querySelectorAll('.ac-tab').forEach((t) => { t.onclick = () => activate(t.dataset.panel); });

    document.querySelectorAll('#lib-tabs .ac-subtab').forEach((b) => {
      b.onclick = () => {
        document.querySelectorAll('#lib-tabs .ac-subtab').forEach((x) => x.classList.remove('on'));
        b.classList.add('on'); state.lib = b.dataset.lib; renderLibrary();
      };
    });
    document.querySelectorAll('#opp-tabs .ac-subtab').forEach((b) => {
      b.onclick = () => {
        document.querySelectorAll('#opp-tabs .ac-subtab').forEach((x) => x.classList.remove('on'));
        b.classList.add('on'); state.opp = b.dataset.opp; renderOpps();
      };
    });

    $('btn-new-project').onclick = () => projectModal();
    $('btn-new-pub').onclick = () => pubModal();
    $('btn-lib-add').onclick = () => libModal();
    $('btn-opp-add').onclick = () => oppModal();
    $('lib-search').oninput = () => renderLibrary();
    $('lib-folder').onchange = () => renderLibrary();

    $('btn-new-folder').onclick = async () => {
      const name = prompt('اسم المجلد الجديد:');
      if (!name || !name.trim()) return;
      await UD.listAdd(S.folders, { name: name.trim() });
      await loadFolders(); toast('أُنشئ المجلد');
    };

    $('form-identity').onsubmit = saveIdentity;
    $('modal-x').onclick = closeModal;
    $('modal-cancel').onclick = closeModal;
    $('modal-save').onclick = async () => { if (modalSave && (await modalSave()) !== false) closeModal(); };
    $('ac-modal').onclick = (e) => { if (e.target.id === 'ac-modal') closeModal(); };
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

    $('ac-logout').onclick = () => {
      try {
        sessionStorage.removeItem('activeUserEmail');
        localStorage.removeItem('active_user_email');
        localStorage.removeItem('remembered_research_user');
      } catch (e) { /* تجاهل */ }
      window.location.href = 'index.html';
    };

    document.addEventListener('input', (e) => {
      const f = e.target.closest && e.target.closest('.ac-field.invalid');
      if (f) f.classList.remove('invalid');
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { wire(); init(); });
  } else { wire(); init(); }
})();
