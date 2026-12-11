/* =============================================================
   community.js — مجتمع الباحثين (مرتبط بحسابات المنصة وتقدّم الطالب)
   -------------------------------------------------------------
   مصادر الربط:
   - الهوية: DatabaseEngine (الحساب) + UserData.getProfile (الهوية الأكاديمية)
   - التقدّم: L1Progress + ARTICLES_L1 + LEVELS_DATA (وحدات ودروس المستوى الأول)
   - التخزين: لوحة مشتركة على هذا الجهاز (rp_community_board_v2) لأن الموقع
     ثابت بلا خادم؛ وبيانات كل مستخدم الخاصة تحت rpKey('community_me').
   حد معماري: ما يُكتب هنا يراه من يستخدم نفس المتصفح فقط. المشاركة بين
   الأجهزة تحتاج خلفية (Supabase مثلاً) بتبديل load/save أدناه.
   ============================================================= */
(function () {
  'use strict';

  var BOARD_KEY = 'rp_community_board_v2';
  /* خصوصية: اللوحة القديمة (v1) كانت تحوي البريد الإلكتروني؛ تُحذف ولا تُنقل */
  try { localStorage.removeItem('rp_community_board_v1'); } catch (e) { /* تجاهل */ }
  var ROLE_AR = { Student: 'طالب', Researcher: 'باحث', Faculty: 'تدريسي', Developer: 'مطوّر', User: 'عضو' };

  var TOPICS = [
    ['منهجية البحث وتصميم الدراسة', ['منهجية', 'منهج', 'تصميم', 'عينة', 'عيّنة', 'فرضية', 'سؤال بحثي', 'أخلاقيات', 'البحث العلمي', 'الإشراف']],
    ['الإحصاء وتحليل البيانات', ['إحصاء', 'احصاء', 'تحليل', 'spss', 'اختبار', 'دلالة']],
    ['الكتابة الأكاديمية والتوثيق', ['كتابة', 'توثيق', 'استشهاد', 'انتحال', 'مقدمة']],
    ['النشر والمجلات', ['نشر', 'مجلة', 'تحكيم', 'فهرسة', 'doaj']],
    ['المراجعات المنهجية', ['مراجعة', 'مراجعات', 'prisma', 'فرز', 'تلوي']],
    ['التخدير والعناية المركزة', ['تخدير', 'عناية', 'سريري', 'سريرية']],
    ['سلامة المريض', ['سلامة']],
    ['التعليم الطبي', ['تعليم', 'تعلم', 'تعلّم']]
  ];

  var L1 = (window.LEVELS_DATA || []).filter(function (l) { return l.badge === 'المستوى الأول'; })[0] || { units: [] };
  var UNITS = L1.units.map(function (u) { return u.ar || u.en; });
  var LESSONS = window.ARTICLES_L1 || [];

  var SAMPLE_PEOPLE = [
    { key: 's1', name: 'باحثة إحصاء (مثال)', stage: 'تدريسي', uni: 'جامعة بغداد', topics: [1, 0], sup: true, h: 3, bio: 'الإحصاء الحيوي وتصميم الدراسات' },
    { key: 's2', name: 'مشرف أكاديمي (مثال)', stage: 'تدريسي', uni: 'جامعة الموصل', topics: [0, 2], sup: true, h: 2, bio: 'منهجية البحث والكتابة العلمية' },
    { key: 's3', name: 'طالب ماجستير (مثال)', stage: 'ماجستير', uni: 'جامعة البصرة', topics: [4, 3], sup: false, h: 6, bio: 'المراجعات المنهجية' },
    { key: 's4', name: 'طالبة دكتوراه (مثال)', stage: 'دكتوراه', uni: 'الجامعة المستنصرية', topics: [5, 6], sup: true, h: 4, bio: 'التخدير الموضعي وسلامة المريض' },
    { key: 's5', name: 'طالبة بكالوريوس (مثال)', stage: 'طالب بكالوريوس', uni: 'جامعة النهرين', topics: [0, 4], sup: false, h: 5, bio: 'تبحث عن فريق لمشروع التخرج' },
    { key: 's6', name: 'طالب بكالوريوس (مثال)', stage: 'طالب بكالوريوس', uni: 'جامعة ذي قار', topics: [5, 6], sup: false, h: 5, bio: 'أبحاث التخدير السريرية' }
  ];

  var $ = function (i) { return document.getElementById(i); };
  function esc(s) { var d = document.createElement('div'); d.textContent = s == null ? '' : String(s); return d.innerHTML; }
  function toast(m) { var t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('on'); }, 2400); }
  function ago(ts) {
    var m = Math.round((Date.now() - ts) / 60000);
    if (m < 2) return 'الآن'; if (m < 60) return 'قبل ' + m + ' دقيقة';
    var h = Math.round(m / 60); if (h < 24) return 'قبل ' + h + ' ساعة';
    var d = Math.round(h / 24); return d === 1 ? 'أمس' : 'قبل ' + d + ' أيام';
  }
  function pl(n, a, b) { return n + ' ' + (n === 1 ? a : b); }

  /* ---------- اللوحة المشتركة ---------- */
  function seedBoard() {
    var H = 3600000, now = Date.now();
    var A = function (n, r, u) { return { name: n, role: r, uni: u, sample: true }; };
    return {
      seeded: 1,
      qs: [
        { id: 1, ti: 'متى أستخدم Mann-Whitney بدل اختبار t؟', b: 'مجموعتان مستقلتان وn=14 لكل مجموعة.', x: 'جرّبت Shapiro-Wilk فكانت p=0.04.', fo: 1, un: -1, les: '', au: A('طالب بكالوريوس (مثال)', 'طالب', 'جامعة ذي قار'), ts: now - 30 * H,
          ans: [{ au: A('باحثة إحصاء (مثال)', 'تدريسي', 'جامعة بغداد'), t: 'مع عينة صغيرة وانحراف عن الطبيعية فـ Mann-Whitney أنسب، وأبلغ عن الوسيط والمدى الربيعي.', ts: now - 28 * H, best: 1 }] },
        { id: 2, ti: 'كيف أحدد حجم العيّنة لدراسة وصفية؟', b: 'أريد دراسة التزام فريق التخدير بقائمة التحقق.', x: 'قرأت عن معادلة كوكران ولم أفهم الخطأ المسموح.', fo: 0, un: 5, les: 'LEVEL1/lesson-1-6-8.html', au: A('طالبة بكالوريوس (مثال)', 'طالب', 'جامعة النهرين'), ts: now - 50 * H, ans: [] },
        { id: 3, ti: 'كيف أتحقق أن المجلة غير مفترسة؟', b: 'وصلتني دعوة للنشر برسوم.', x: 'بحثت في DOAJ ولم أجدها.', fo: 3, un: -1, les: '', au: A('طالب ماجستير (مثال)', 'ماجستير', 'جامعة البصرة'), ts: now - 120 * H,
          ans: [{ au: A('مشرف أكاديمي (مثال)', 'تدريسي', 'جامعة الموصل'), t: 'غياب المجلة من DOAJ والدعوات غير المطلوبة مؤشران للحذر؛ تحقق من هيئة التحرير ووضوح التحكيم.', ts: now - 100 * H, best: 0 }] },
        { id: 4, ti: 'ما الفرق بين الفرضية والسؤال البحثي؟', b: 'أخلط بينهما عند كتابة المقدمة.', x: 'قرأت درس مقدمة البحث العلمي.', fo: 0, un: 4, les: '', au: A('طالبة بكالوريوس (مثال)', 'طالب', 'جامعة النهرين'), ts: now - 70 * H, ans: [] }
      ],
      reqs: [], rooms: {}, avail: {}
    };
  }
  function loadBoard() {
    try { var b = JSON.parse(localStorage.getItem(BOARD_KEY)); if (b && b.qs) { b.reports = b.reports || []; return b; } } catch (e) { /* تجاهل */ }
    var sb = seedBoard(); sb.reports = []; return sb;
  }
  var board = loadBoard();
  function saveBoard() { try { localStorage.setItem(BOARD_KEY, JSON.stringify(board)); } catch (e) { /* تجاهل */ } }

  /* ---------- بيانات المستخدم الخاصة ---------- */
  function meKey() { return window.rpKey ? window.rpKey('community_me') : 'community_me'; }
  function loadMine() { try { return Object.assign({ seen: 0 }, JSON.parse(localStorage.getItem(meKey())) || {}); } catch (e) { return { seen: 0 }; } }
  function saveMine() { try { localStorage.setItem(meKey(), JSON.stringify(mine)); } catch (e) { /* تجاهل */ } }
  var mine = { seen: 0 };

  function mapTopics(text) {
    var l = String(text || '').toLowerCase(), out = [];
    TOPICS.forEach(function (t, i) { if (t[1].some(function (k) { return l.indexOf(k) > -1; })) out.push(i); });
    return out;
  }

  /* ---------- الهوية من حساب المنصة ---------- */
  var me = null;
  async function loadMe() {
    var email = window.UserData && window.UserData.currentUser ? window.UserData.currentUser() : null;
    if (!email) return null;
    var user = null;
    try { user = await window.DatabaseEngine.getUserByEmail(email); } catch (e) { /* تجاهل */ }
    if (!user) return null;
    var p = {};
    try { p = await window.UserData.getProfile(); } catch (e) { /* تجاهل */ }
    var interestText = [].concat(p.interests || [], [p.specialization || '', user.researchInterest || '']).join(' ');
    return {
      pid: await window.RPPrivacy.pid(user.email),
      name: p.fullName || user.name || 'عضو جديد',
      role: ROLE_AR[user.role] || 'عضو',
      stage: p.academicLevel || ROLE_AR[user.role] || 'عضو',
      uni: p.university || user.university || '',
      topics: mapTopics(interestText),
      guessed: !!interestText.trim()
    };
  }
  function authorOf() { return { pid: me.pid, name: me.name, role: me.role, uni: me.uni }; }
  function vb(au) {
    if (au.sample) return '<span class="cm-vb v-s"><i class="fas fa-flask"></i> مثال</span>';
    return au.uni ? '<span class="cm-vb v-d"><i class="fas fa-circle-check"></i> انتماء معلن</span>' : '<span class="cm-vb v-n"><i class="far fa-circle-question"></i> بلا انتماء</span>';
  }
  function requireLogin() {
    if (me) return true;
    $('form').innerHTML = '<h2>سجّل الدخول للمشاركة</h2><p class="cm-meta">يمكنك التصفّح بحرية، أما السؤال والإجابة والمراسلة فتحتاج حساباً حتى يُنسب العمل إليك.</p>' +
      '<a class="cm-btn cm-b" href="login.html?next=community.html" style="display:inline-block">تسجيل الدخول</a> <button type="button" class="cm-btn cm-g" id="cx">لاحقاً</button>';
    $('ov').classList.add('on'); $('cx').onclick = function () { $('ov').classList.remove('on'); };
    $('form').onsubmit = function (e) { e.preventDefault(); };
    return false;
  }

  /* ---------- سياق التعلّم ---------- */
  function unitStat(i) { try { return window.L1Progress.unit(i); } catch (e) { return { total: 0, done: 0, percent: 0 }; } }
  function currentUnit() {
    for (var i = 0; i < UNITS.length; i++) { var s = unitStat(i); if (s.total && s.percent < 100) return i; }
    return -1;
  }
  function lessonTitle(file) { var l = LESSONS.filter(function (x) { return x.file === file; })[0]; return l ? l.headline : ''; }

  /* ---------- الإشعارات ---------- */
  function notes() {
    if (!me) return [];
    var out = [];
    board.qs.forEach(function (q) {
      if (q.au.pid === me.pid) q.ans.forEach(function (a) { if (!a.au.pid || a.au.pid !== me.pid) out.push({ t: 'إجابة جديدة على سؤالك «' + q.ti + '»', k: 'a', ts: a.ts, q: q.id }); });
    });
    board.reqs.forEach(function (r) {
      if (r.to.pid === me.pid && r.status === 'pending') out.push({ t: 'طلب ' + goalLbl(r.goal) + ' من ' + r.from.name, k: 'r', ts: r.ts, go: 'inbox' });
      if (r.from.pid === me.pid && r.status !== 'pending') out.push({ t: (r.status === 'accepted' ? 'تم قبول طلبك لدى ' : 'تعذّر قبول طلبك لدى ') + r.to.name, k: 'r', ts: r.ts2 || r.ts, go: 'inbox' });
    });
    return out.sort(function (a, b) { return b.ts - a.ts; });
  }
  function goalLbl(g) { return g === 'sup' ? 'إشراف' : g === 'study' ? 'مذاكرة' : 'تعاون'; }
  function unread() { return notes().filter(function (n) { return n.ts > (mine.seen || 0); }).length; }
  function updDot() { var n = unread(); $('cm-dot').hidden = !n; $('cm-dot').textContent = n; }

  /* ---------- التنقل ---------- */
  function show(v) {
    ['home', 'ask', 'match', 'rooms', 'inbox'].forEach(function (x) { $('v-' + x).classList.toggle('on', x === v); });
    document.querySelectorAll('#cm-tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.v === v); });
    window.scrollTo(0, 0);
    if (v === 'home') renderHome();
    if (v === 'inbox') { renderInbox(); mine.seen = Date.now(); saveMine(); updDot(); }
    if (v === 'rooms') { $('rone').hidden = true; $('rlist').hidden = false; renderRooms(); }
  }

  /* ---------- البداية ---------- */
  function renderHome() {
    var cu = currentUnit();
    if (me) {
      $('h-title').textContent = (me.name === 'عضو جديد' ? 'أهلاً بك' : 'أهلاً ' + me.name.split(' ')[0]) + '، ماذا تحتاج اليوم؟';
      if (me.uni) $('h-sub').textContent = me.stage + ' — ' + me.uni; else $('h-sub').innerHTML = 'أكمل <a href="account.html#identity" style="color:#fff;text-decoration:underline">هويتك الأكاديمية</a> (الاسم والجامعة والاهتمامات) لتظهر لزملائك ولتتحسن المطابقة.';
      var c = $('h-ctx'); c.hidden = false;
      if (cu > -1) { c.innerHTML = '<i class="fas fa-location-dot"></i> أنت الآن في: المستوى الأول — الوحدة ' + (cu + 1) + ' «' + esc(UNITS[cu]) + '» (' + unitStat(cu).percent + '%)'; }
      else if (window.L1Progress && window.L1Progress.level().done === 0) c.innerHTML = '<i class="fas fa-location-dot"></i> لم تبدأ دروس المستوى الأول بعد — <a href="levels.html" style="color:#fff;text-decoration:underline">ابدأ من هنا</a>';
      else c.innerHTML = '<i class="fas fa-circle-check"></i> أنهيت دروس المستوى الأول المتاحة';
    } else {
      $('h-title').textContent = 'أهلاً بك في مجتمع الباحثين';
      $('h-sub').innerHTML = 'التصفّح مفتوح. <a href="login.html?next=community.html" style="color:#fff;text-decoration:underline">سجّل الدخول</a> لتسأل وتجيب وتراسل.';
      $('h-ctx').hidden = true;
    }
    var n = notes().slice(0, 4);
    $('h-inbox').innerHTML = !me ? '<div class="cm-empty">سجّل الدخول لتصلك الإشعارات.</div>' : n.length ? n.map(function (x) {
      return '<div class="cm-item"><span class="ico" style="background:' + (x.k === 'a' ? 'var(--green)' : 'var(--purple)') + '"><i class="fas ' + (x.k === 'a' ? 'fa-comment-dots' : 'fa-handshake') + '"></i></span><div>' + esc(x.t) + '<small>' + ago(x.ts) + '</small></div></div>';
    }).join('') : '<div class="cm-empty">لا جديد الآن.</div>';
    var open = board.qs.filter(function (q) { return !q.ans.length && !(me && q.au.pid === me.pid); });
    open.sort(function (a, b) { return (b.un === cu ? 1 : 0) - (a.un === cu ? 1 : 0) || b.ts - a.ts; });
    $('h-open').innerHTML = open.slice(0, 3).length ? open.slice(0, 3).map(function (q) {
      return '<div class="cm-item"><div><b>' + esc(q.ti) + '</b><small>' + esc(TOPICS[q.fo][0]) + (q.un === cu && cu > -1 ? ' • من وحدتك' : '') + ' • ' + ago(q.ts) + '</small></div><button class="cm-link go" data-open="' + q.id + '">أجب</button></div>';
    }).join('') : '<div class="cm-empty">لا أسئلة بلا إجابة.</div>';
  }

  /* ---------- الأسئلة ---------- */
  var wstep = 1, atab = 'all', pendingLesson = '';
  function steps() { var s = ['١. اكتب سؤالك', '٢. أكمل التفاصيل', '٣. انتظر الإجابات']; $('steps').innerHTML = s.map(function (t, i) { return '<div class="cm-step ' + (wstep === i + 1 ? 'on' : wstep > i + 1 ? 'done' : '') + '">' + t + '</div>'; }).join(''); }
  function tok(s) { return s.toLowerCase().replace(/[^؀-ۿa-z0-9 ]/g, ' ').split(/\s+/).map(function (w) { return w.replace(/^ال/, ''); }).filter(function (w) { return w.length > 2; }); }
  function similar(t) { var a = tok(t); if (a.length < 2) return []; return board.qs.map(function (q) { var b = tok(q.ti + ' ' + q.b), c = a.filter(function (w) { return b.indexOf(w) > -1; }).length; return { q: q, c: c }; }).filter(function (x) { return x.c >= 2; }).sort(function (x, y) { return y.c - x.c; }).slice(0, 3); }
  function suggestTopic(t) { var l = t.toLowerCase(), best = -1, bs = 0; TOPICS.forEach(function (x, i) { var s = x[1].filter(function (k) { return l.indexOf(k) > -1; }).length; if (s > bs) { bs = s; best = i; } }); return best; }
  function status(q) { return q.ans.length ? '<span class="cm-badge s-done"><i class="fas fa-check"></i> تمت الإجابة</span>' : '<span class="cm-badge s-open"><i class="fas fa-hourglass-half"></i> بلا إجابة</span>'; }
  function setLesson(file) {
    pendingLesson = file || '';
    $('qlesson').hidden = !pendingLesson;
    if (pendingLesson) $('qltitle').textContent = lessonTitle(pendingLesson) || pendingLesson;
  }

  function renderTabs() {
    var t = [['all', 'الكل'], ['open', 'بلا إجابة'], ['done', 'تمت الإجابة']];
    if (me) t.push(['unit', 'من وحدتي']);
    t = t.concat(TOPICS.map(function (x, i) { return ['f' + i, x[0]]; }));
    $('qtabs').innerHTML = t.map(function (a) { return '<button class="cm-tab ' + (atab === a[0] ? 'on' : '') + '" data-tab="' + a[0] + '">' + esc(a[1]) + '</button>'; }).join('');
  }
  function isReported(t, id) { return !!(me && (board.reports || []).some(function (r) { return r.by === me.pid && r.t === t && String(r.id) === String(id); })); }
  function renderQs(open) {
    var cu = currentUnit();
    var l = board.qs.filter(function (q) { return !isReported('q', q.id); }).filter(function (q) { return atab === 'all' || (atab === 'open' && !q.ans.length) || (atab === 'done' && q.ans.length) || (atab === 'unit' && q.un === cu && cu > -1) || (atab.charAt(0) === 'f' && q.fo === +atab.slice(1)); })
      .sort(function (a, b) { return b.ts - a.ts; });
    $('qlist').innerHTML = l.length ? l.map(function (q) {
      var own = me && q.au.pid === me.pid;
      return '<div class="cm-card cm-q ' + (open === q.id ? 'open' : '') + '" data-q="' + q.id + '">' + status(q) + ' <span class="cm-tag">' + esc(TOPICS[q.fo][0]) + '</span>' +
        (q.un > -1 ? ' <span class="cm-tag t">وحدة: ' + esc(UNITS[q.un] || '') + '</span>' : '') +
        '<h3>' + esc(q.ti) + '</h3><p>' + esc(q.b) + '</p>' +
        '<div class="cm-meta">جرّب: ' + esc(q.x) + '<br>' + (q.les ? '<i class="fas fa-book-open"></i> من درس: <a href="' + esc(q.les) + '">' + esc(lessonTitle(q.les) || 'الدرس') + '</a><br>' : '') +
        esc(q.au.name) + ' ' + vb(q.au) + ' • ' + ago(q.ts) + (own ? ' • <button class="cm-link" data-delq="1">حذف سؤالي</button>' : (me && !q.au.sample ? ' • <button class="cm-link" data-rep="q">إبلاغ</button>' : '')) + '</div>' +
        '<div class="cm-alist">' + q.ans.map(function (a, i) {
          if (isReported('a', q.id + ':' + i)) return '';
          return '<div class="cm-ans ' + (a.best ? 'best' : '') + '"><b>' + esc(a.au.name) + ' ' + vb(a.au) + (a.best ? ' — أفضل إجابة' : '') + '</b><br>' + esc(a.t) + (own && !a.best ? ' <button class="cm-link" data-best="' + i + '">اختر كأفضل إجابة</button>' : '') + (me && a.au.pid === me.pid ? ' <button class="cm-link" data-dela="' + i + '">حذف إجابتي</button>' : (!a.au.sample ? ' <button class="cm-link" data-rep="a|' + i + '">إبلاغ</button>' : '')) + '</div>';
        }).join('') + '</div>' +
        '<div class="cm-aform"><textarea placeholder="اكتب إجابة مفيدة وأرفق المصدر إن وُجد…" aria-label="إجابتك"></textarea><div class="cm-hint">إجابة بلا مبرّر أو مصدر لن تُعتمد كأفضل إجابة.</div><button class="cm-btn cm-b" data-send="1">إرسال الإجابة</button></div>' +
        '<div style="margin-top:8px"><button class="cm-btn cm-o" data-toggle="1">' + (q.ans.length ? pl(q.ans.length, 'إجابة', 'إجابات') + ' / أضف إجابتك' : 'كن أول من يجيب') + '</button></div></div>';
    }).join('') : '<div class="cm-card cm-empty">لا أسئلة مطابقة.</div>';
  }

  /* ---------- المطابقة ---------- */
  var goal = 'partner';
  async function realPeople() {
    var out = [];
    try {
      var store = await window.DatabaseEngine.connectionManager.getStore('users', 'readonly');
      var all = await new Promise(function (res, rej) { var r = store.getAll(); r.onsuccess = function () { res(r.result || []); }; r.onerror = rej; });
      for (var ui = 0; ui < all.length; ui++) {
        var u = all[ui], em = String(u.email || '').toLowerCase();
        if (!em || em.slice(-12) === '@example.com' || u.role === 'Developer' || !u.name) continue;
        var pid = await window.RPPrivacy.pid(em);
        if (me && pid === me.pid) continue;
        if (!ROLE_AR[u.role] || u.role === 'User') continue;
        out.push({ key: pid, pid: pid, real: true, name: u.name, stage: ROLE_AR[u.role], uni: u.university || '', topics: mapTopics(u.researchInterest), sup: u.role === 'Faculty', h: 4, bio: u.researchInterest || '' });
      }
    } catch (e) { /* تجاهل */ }
    return out;
  }
  async function runMatch() {
    var f = +$('mf').value, stg = $('ms').value, h = +$('mh').value;
    var people = (await realPeople()).concat(SAMPLE_PEOPLE);
    var l = people.map(function (p) {
      var s = 0, w = [];
      if (goal === 'sup' && !p.sup) return null; if (goal === 'partner' && p.sup && p.stage === 'تدريسي') return null;
      if (p.topics.indexOf(f) > -1) { s += 3; w.push('يهتم بمجال «' + TOPICS[f][0] + '»'); }
      if (goal === 'partner') { if (p.stage === stg) { s += 2; w.push('في مرحلتك نفسها'); } if (Math.abs(p.h - h) <= 2) { s += 1; w.push('وقته الأسبوعي قريب من وقتك'); } }
      else { s += 1; w.push('يتسع وقته لمتابعة أسبوعية'); }
      if (me && me.uni && p.uni === me.uni) { s += 1; w.push('من جامعتك نفسها'); }
      return { p: p, s: s, w: w };
    }).filter(function (x) { return x && x.s >= 3; }).sort(function (a, b) { return b.s - a.s; });
    $('mres').innerHTML = l.length ? '<h2>' + l.length + ' مطابقة مرتبة من الأنسب</h2>' + l.map(function (x) {
      var sent = me && board.reqs.some(function (r) { return r.from.pid === me.pid && r.to.key === x.p.key; });
      return '<div class="cm-card cm-mc"><div class="cm-av">' + esc(x.p.name.charAt(0)) + '</div><div><b>' + esc(x.p.name) + '</b> <span class="cm-score ' + (x.s >= 5 ? 'sc-h' : 'sc-m') + '">' + (x.s >= 5 ? 'تطابق عالٍ' : 'تطابق جيد') + '</span> ' + (x.p.real ? '<span class="cm-vb v-d"><i class="fas fa-user-check"></i> عضو في المنصة</span>' : vb({ sample: true })) +
        '<div class="cm-meta">' + esc(x.p.stage) + (x.p.uni ? ' • ' + esc(x.p.uni) : '') + (x.p.bio ? ' — ' + esc(x.p.bio) : '') + '</div><ul class="cm-why">' + x.w.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul></div>' +
        '<div><button class="cm-btn ' + (sent ? 'cm-g' : 'cm-b') + '" data-req="' + esc(x.p.key) + '" ' + (sent ? 'disabled' : '') + '>' + (sent ? 'أُرسل الطلب' : 'أرسل طلباً') + '</button></div></div>';
    }).join('') : '<div class="cm-card cm-empty">لا مطابقات كافية لهذا الاختيار. جرّب مجالاً آخر.</div>';
    window._cmPeople = people;
  }
  function openReq(to, g, ctx) {
    if (!requireLogin()) return;
    var text = 'السلام عليكم' + (to.name && to.name !== 'عضو جديد' ? ' ' + to.name.replace(' (مثال)', '') : '') + '، أنا ' + (me.name === 'عضو جديد' ? 'عضو في المنصة' : me.name) + ' (' + me.stage + (me.uni ? ' — ' + me.uni : '') + ').' + (ctx || '') + ' أودّ التواصل معكم' + (g === 'sup' ? ' بخصوص الإشراف على مشروع بحثي.' : g === 'study' ? ' لنذاكر هذه الوحدة معاً.' : ' للتعاون في دراسة.') + ' هل يناسبكم؟';
    $('form').innerHTML = '<h2>طلب ' + goalLbl(g) + ' إلى ' + esc(to.name) + '</h2><p class="cm-meta">رسالة تعريفية واضحة ترفع فرصة الرد. عدّلها كما تشاء.</p>' +
      '<div class="cm-f"><textarea id="rm" rows="6" maxlength="500">' + esc(text) + '</textarea></div><button class="cm-btn cm-b" type="submit">إرسال</button> <button class="cm-btn cm-g" type="button" id="cx">إلغاء</button>';
    $('ov').classList.add('on'); $('cx').onclick = function () { $('ov').classList.remove('on'); };
    $('form').onsubmit = function (e) {
      e.preventDefault(); var v = $('rm').value.trim(); if (v.length < 30) { toast('الرسالة قصيرة جداً'); return; }
      board.reqs.push({ id: Date.now(), from: authorOf(), to: { key: to.key, name: to.name, pid: to.pid || to.key, real: !!to.real }, goal: g, msg: v, ts: Date.now(), status: 'pending' });
      saveBoard(); $('ov').classList.remove('on'); toast('تم إرسال الطلب — تابعه في «نشاطي»');
      if ($('v-match').classList.contains('on')) runMatch(); if ($('v-rooms').classList.contains('on') && roomOpen > -1) openRoom(roomOpen);
    };
  }

  /* ---------- الغرف ---------- */
  var roomOpen = -1;
  function members(i) { return Object.keys(board.rooms[i] || {}).length; }
  function renderRooms() {
    $('rgrid').innerHTML = UNITS.map(function (u, i) {
      var s = unitStat(i), qn = board.qs.filter(function (q) { return q.un === i; }).length, joined = me && board.rooms[i] && board.rooms[i][me.pid];
      return '<button class="cm-room" data-room="' + i + '"><span class="n">الوحدة ' + (i + 1) + (joined ? ' • أنت منضم' : '') + '</span><b>' + esc(u) + '</b>' +
        (me && s.total ? '<div class="cm-bar"><i style="width:' + s.percent + '%"></i></div><small>تقدّمك: ' + s.done + ' من ' + s.total + ' دروس</small>' : '<small>' + (s.total ? s.total + ' دروس' : 'الدروس قيد الإعداد') + '</small>') +
        '<small>' + pl(members(i), 'منضم', 'منضمين') + ' • ' + pl(qn, 'نقاش', 'نقاشات') + '</small></button>';
    }).join('');
  }
  var PROMPTS = ['ما أهم فكرة خرجت بها من هذه الوحدة؟', 'ما الجزء الذي وجدته صعباً وتحتاج شرحه؟', 'هل لديك مثال من تخصصك يوضح الوحدة؟'];
  function openRoom(i) {
    roomOpen = i; $('rlist').hidden = true; var r = $('rone'); r.hidden = false;
    var qs = board.qs.filter(function (q) { return q.un === i; }), done = window.L1Progress ? window.L1Progress.completed() : new Set();
    var ls = LESSONS.filter(function (a) { return a.unitIndex === i; }).sort(function (a, b) { return a.order - b.order; });
    var joined = me && board.rooms[i] && board.rooms[i][me.pid], av = board.avail[i] || {}, mineAv = me && av[me.pid];
    var mates = Object.keys(av).filter(function (e) { return !me || e !== me.pid; }).map(function (e) { return { key: e, pid: e, real: true, name: av[e].name, uni: av[e].uni }; });
    r.innerHTML = '<button class="cm-back" data-back="1">← كل الغرف</button><div class="cm-card pad"><h1>الوحدة ' + (i + 1) + ': ' + esc(UNITS[i]) + '</h1><p class="cm-sub">غرفة نقاش وزملاء مرتبطون بدروس هذه الوحدة.</p>' +
      '<button class="cm-btn ' + (joined ? 'cm-g' : 'cm-b') + '" data-join="' + i + '">' + (joined ? 'منضم — إلغاء الانضمام' : 'انضم إلى الغرفة') + '</button> ' +
      '<button class="cm-btn cm-o" data-avail="' + i + '">' + (mineAv ? '<i class="fas fa-check"></i> متاح لشريك مذاكرة' : 'أبحث عن شريك مذاكرة') + '</button></div>' +
      '<div class="cm-card pad" style="margin-top:14px"><h2>دروس الوحدة</h2>' + (ls.length ? ls.map(function (a) {
        return '<div class="cm-lesson"><i class="fas ' + (done.has(a.file) ? 'fa-circle-check' : 'fa-circle') + '" style="color:' + (done.has(a.file) ? 'var(--green)' : '#cbd5e1') + '"></i><a class="t" href="' + esc(a.file) + '">' + esc(a.headline) + '</a><button class="cm-link" data-ask-lesson="' + esc(a.file) + '">اسأل عن الدرس</button></div>';
      }).join('') : '<div class="cm-empty">دروس هذه الوحدة قيد الإعداد.</div>') + '</div>' +
      (mates.length ? '<div class="cm-card pad" style="margin-top:14px"><h2>زملاء متاحون لمذاكرة هذه الوحدة</h2>' + mates.map(function (m) { return '<div class="cm-item"><div><b>' + esc(m.name) + '</b><small>' + esc(m.uni || '') + '</small></div><button class="cm-btn cm-o go" data-study="' + esc(m.key) + '|' + esc(m.name) + '">راسله</button></div>'; }).join('') + '</div>' : '') +
      '<h2 style="margin-top:18px">أسئلة النقاش المقترحة</h2>' + PROMPTS.map(function (p, k) { return '<div class="cm-prompt"><i class="fas fa-comments"></i>' + esc(p) + '<button class="cm-btn cm-o" data-pq="' + i + '|' + k + '" style="padding:3px 12px">شارك رأيك</button></div>'; }).join('') +
      '<h2 style="margin-top:18px">نقاشات الغرفة (' + qs.length + ')</h2>' + (qs.length ? qs.map(function (q) { return '<div class="cm-card cm-q"><h3>' + esc(q.ti) + '</h3><div class="cm-meta">' + status(q) + ' ' + esc(q.au.name) + ' • ' + ago(q.ts) + '</div><button class="cm-link" data-open="' + q.id + '">افتح النقاش ←</button></div>'; }).join('') : '<div class="cm-card cm-empty">لا نقاشات بعد — ابدأ أول نقاش.</div>');
  }

  /* ---------- نشاطي ---------- */
  function renderInbox() {
    if (!me) { $('i-q').innerHTML = $('i-r').innerHTML = '<div class="cm-empty"><a href="login.html?next=community.html">سجّل الدخول</a> لترى نشاطك.</div>'; $('i-v').innerHTML = ''; return; }
    var mq = board.qs.filter(function (q) { return q.au.pid === me.pid; });
    $('i-q').innerHTML = mq.length ? mq.map(function (q) { return '<div class="cm-item"><div><b>' + esc(q.ti) + '</b><small>' + (q.ans.length ? pl(q.ans.length, 'إجابة', 'إجابات') : 'بلا إجابة بعد') + ' • ' + ago(q.ts) + '</small></div><button class="cm-link go" data-open="' + q.id + '">افتح</button></div>'; }).join('') : '<div class="cm-empty">لم تطرح أسئلة بعد.</div>';
    var inc = board.reqs.filter(function (r) { return r.to.pid === me.pid; }), out = board.reqs.filter(function (r) { return r.from.pid === me.pid; });
    var h = '';
    if (inc.length) h += '<h4>واردة إليك</h4>' + inc.map(function (r) {
      return '<div class="cm-item"><div><b>' + esc(r.from.name) + '</b><small>' + goalLbl(r.goal) + ' • ' + ago(r.ts) + '<br>' + esc(r.msg.slice(0, 90)) + '…</small></div>' +
        (r.status === 'pending' ? '<span class="go"><button class="cm-btn cm-b" data-ans-req="' + r.id + '|accepted">قبول</button> <button class="cm-btn cm-g" data-ans-req="' + r.id + '|declined">اعتذار</button></span>' : '<span class="cm-badge ' + (r.status === 'accepted' ? 's-done' : 's-open') + ' go">' + (r.status === 'accepted' ? 'قبلت' : 'اعتذرت') + '</span>') + '</div>';
    }).join('');
    if (out.length) h += '<h4>مرسلة منك</h4>' + out.map(function (r) {
      return '<div class="cm-item"><div><b>' + esc(r.to.name) + '</b><small>' + goalLbl(r.goal) + ' • ' + ago(r.ts) + '</small></div>' +
        (r.status === 'pending' ? (r.to.real ? '<span class="cm-badge s-open go">بانتظار الرد</span>' : '<button class="cm-link go" data-sim="' + r.id + '">محاكاة ردّ العيّنة</button>') : '<span class="cm-badge ' + (r.status === 'accepted' ? 's-done' : 's-open') + ' go">' + (r.status === 'accepted' ? 'قُبل' : 'اعتُذر') + '</span>') + '</div>';
    }).join('');
    $('i-r').innerHTML = h || '<div class="cm-empty">لا طلبات.</div>';
    $('i-v').innerHTML = '<p style="margin:0 0 6px"><span class="cm-vb ' + (me.uni ? 'v-d' : 'v-n') + '">' + (me.uni ? '<i class="fas fa-circle-check"></i> انتماء معلن: ' + esc(me.uni) : 'لم تُدخل جامعتك') + '</span></p>' +
      '<p class="cm-meta" style="margin:0">الانتماء المعلن يؤخذ من <a href="account.html#identity">هويتك الأكاديمية</a>. الاعتماد من القسم أو المشرف يتطلب خادماً ولم يُفعَّل بعد؛ لذلك لا تظهر شارة «معتمد».</p>';
  }

  /* ---------- الأحداث ---------- */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return; var d = b.dataset;
    if (d.v && b.closest('#cm-tabs')) { show(d.v); return; }
    if (d.go) { show(d.go); if (d.tab) { atab = d.tab; renderTabs(); renderQs(); } return; }
    if (d.tab) { atab = d.tab; renderTabs(); renderQs(); return; }
    if (d.open) { var id = +d.open; show('ask'); atab = 'all'; renderTabs(); renderQs(id); var n = document.querySelector('[data-q="' + id + '"]'); if (n) n.scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    var q = b.closest('[data-q]'), qq = q ? board.qs.filter(function (x) { return x.id === +q.dataset.q; })[0] : null;
    if (d.toggle && q) { q.classList.toggle('open'); return; }
    if (d.send && qq) { if (!requireLogin()) return; var v = q.querySelector('textarea').value.trim(); if (v.length < 20) { toast('اكتب إجابة أوضح (٢٠ حرفاً على الأقل)'); return; } qq.ans.push({ au: authorOf(), t: v, ts: Date.now() }); saveBoard(); renderQs(qq.id); updDot(); toast('تم نشر إجابتك'); return; }
    if (d.delq && qq) { if (!requireLogin() || qq.au.pid !== me.pid) return; if (!confirm('حذف سؤالك وإجاباته نهائياً؟')) return; board.qs = board.qs.filter(function (x) { return x !== qq; }); saveBoard(); renderQs(); renderHome(); updDot(); toast('تم حذف السؤال'); return; }
    if (d.dela !== undefined && qq) { var ai = +d.dela, an = qq.ans[ai]; if (!requireLogin() || !an || an.au.pid !== me.pid) return; if (!confirm('حذف إجابتك؟')) return; qq.ans.splice(ai, 1); saveBoard(); renderQs(qq.id); renderHome(); toast('تم حذف الإجابة'); return; }
    if (d.rep && qq) { if (!requireLogin()) return; var rp = d.rep.split('|'); var tt = rp[0], tid = tt === 'q' ? qq.id : qq.id + ':' + rp[1]; if (!confirm('إبلاغ عن هذا المحتوى؟ سيُخفى عنك فوراً وتُراجعه الإدارة عند توفر الخادم.')) return; board.reports.push({ by: me.pid, t: tt, id: tid, ts: Date.now() }); saveBoard(); renderQs(); toast('تم الإبلاغ وإخفاء المحتوى عنك'); return; }
    if (d.best !== undefined && qq) { qq.ans.forEach(function (a, i) { a.best = i === +d.best ? 1 : 0; }); saveBoard(); renderQs(qq.id); toast('تم اختيار أفضل إجابة'); return; }
    if (d.req) { var p = (window._cmPeople || []).filter(function (x) { return x.key === d.req; })[0]; if (p) openReq(p, goal, ' مهتم بمجال «' + TOPICS[+$('mf').value][0] + '».'); return; }
    if (d.room !== undefined) { openRoom(+d.room); return; }
    if (d.back) { roomOpen = -1; $('rone').hidden = true; $('rlist').hidden = false; renderRooms(); return; }
    if (d.join !== undefined) { if (!requireLogin()) return; var i = +d.join; board.rooms[i] = board.rooms[i] || {}; if (board.rooms[i][me.pid]) delete board.rooms[i][me.pid]; else board.rooms[i][me.pid] = { name: me.name, ts: Date.now() }; saveBoard(); openRoom(i); return; }
    if (d.avail !== undefined) { if (!requireLogin()) return; var j = +d.avail; board.avail[j] = board.avail[j] || {}; if (board.avail[j][me.pid]) delete board.avail[j][me.pid]; else board.avail[j][me.pid] = { name: me.name, uni: me.uni, ts: Date.now() }; saveBoard(); openRoom(j); toast(board.avail[j][me.pid] ? 'سيظهر اسمك لزملاء الوحدة' : 'أُلغي الإعلان'); return; }
    if (d.study) { var sp = d.study.split('|'); openReq({ key: sp[0], pid: sp[0], real: true, name: sp[1] }, 'study', ' أدرس وحدة «' + UNITS[roomOpen] + '».'); return; }
    if (d.pq) { if (!requireLogin()) return; var pp = d.pq.split('|'); board.qs.unshift({ id: Date.now(), ti: PROMPTS[+pp[1]], b: 'نقاش في غرفة وحدة «' + UNITS[+pp[0]] + '».', x: '—', fo: 0, un: +pp[0], les: '', au: authorOf(), ts: Date.now(), ans: [] }); saveBoard(); openRoom(+pp[0]); toast('بدأت نقاشاً في الغرفة'); return; }
    if (d.askLesson) { goAsk(d.askLesson, roomOpen); return; }
    if (d.ansReq) { var ar = d.ansReq.split('|'); var rq = board.reqs.filter(function (x) { return x.id === +ar[0]; })[0]; if (rq) { rq.status = ar[1]; rq.ts2 = Date.now(); saveBoard(); renderInbox(); toast('تم إرسال ردّك'); } return; }
    if (d.sim) { var r2 = board.reqs.filter(function (x) { return x.id === +d.sim; })[0]; if (r2) { r2.status = 'accepted'; r2.ts2 = Date.now(); saveBoard(); renderInbox(); updDot(); } return; }
  });
  function goAsk(file, unit) {
    show('ask'); wstep = 1; $('w1').hidden = false; $('w2').hidden = true; var dn = $('done'); if (dn) dn.remove(); steps();
    setLesson(file);
    var l = LESSONS.filter(function (x) { return x.file === file; })[0]; $('qu').value = String(l ? l.unitIndex : (unit > -1 ? unit : -1));
    $('qt').focus();
  }

  $('seg').addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; goal = b.dataset.g; this.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); }); $('mres').innerHTML = ''; });
  $('mgo').onclick = runMatch;
  $('qt').addEventListener('input', function () {
    var v = this.value.trim(), s = similar(v); $('n1').disabled = v.length < 10;
    $('sim').innerHTML = s.length ? '<div class="cm-similar"><h4><i class="fas fa-lightbulb"></i> أسئلة مشابهة — قد تجد إجابتك هنا</h4>' + s.map(function (x) { return '<div class="cm-sim"><span style="flex:1">' + esc(x.q.ti) + '</span>' + status(x.q) + '<button type="button" class="cm-link" data-open="' + x.q.id + '">افتح</button></div>'; }).join('') + '</div>' : '';
  });
  $('n1').onclick = function () { wstep = 2; $('w1').hidden = true; $('w2').hidden = false; var i = suggestTopic($('qt').value); if (i > -1) { $('qf').value = i; $('qfh').textContent = 'اقترحنا الموضوع من كلماتك — غيّره إن أردت.'; } else $('qfh').textContent = ''; steps(); };
  $('b2').onclick = function () { wstep = 1; $('w1').hidden = false; $('w2').hidden = true; steps(); };
  $('qlclr').onclick = function () { setLesson(''); };
  $('n2').onclick = function () {
    if (!requireLogin()) return;
    var b = $('qb').value.trim(), x = $('qx').value.trim(); if (b.length < 15 || x.length < 10) { toast('أكمل التفاصيل وما جرّبته'); return; }
    var q = { id: Date.now(), ti: $('qt').value.trim(), b: b, x: x, fo: +$('qf').value, un: +$('qu').value, les: pendingLesson, au: authorOf(), ts: Date.now(), ans: [] };
    board.qs.unshift(q); saveBoard();
    $('qt').value = ''; $('qb').value = ''; $('qx').value = ''; $('sim').innerHTML = ''; $('n1').disabled = true; setLesson(''); wstep = 3; $('w1').hidden = true; $('w2').hidden = true;
    $('wiz').insertAdjacentHTML('beforeend', '<div id="done" class="cm-empty"><i class="fas fa-circle-check" style="font-size:2rem;color:var(--green)"></i><p><b>تم نشر سؤالك.</b> ستجده في «نشاطي» وسيصلك إشعار عند أول إجابة.</p><button class="cm-btn cm-b" id="again">اسأل سؤالاً آخر</button></div>');
    steps(); renderQs(); updDot();
    $('again').onclick = function () { $('done').remove(); wstep = 1; $('w1').hidden = false; steps(); };
  };
  $('ov').addEventListener('click', function (e) { if (e.target === $('ov')) $('ov').classList.remove('on'); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') $('ov').classList.remove('on'); });

  /* ---------- التهيئة ---------- */
  async function init() {
    try { if (window.UserData && window.UserData.migrateLegacyProgress) await window.UserData.migrateLegacyProgress(); } catch (e) { /* تجاهل */ }
    me = await loadMe(); mine = loadMine();
    $('cm-banner').innerHTML = 'المجتمع يعمل الآن على هذا الجهاز: ما تكتبه يراه من يستخدم هذا المتصفح (جرّب حسابَين مختلفين). <span class="cm-bx">المشاركة بين الأجهزة تحتاج خادماً — قيد التطوير.</span> العناصر المعلَّمة «مثال» توضيحية.';
    $('qf').innerHTML = TOPICS.map(function (t, i) { return '<option value="' + i + '">' + esc(t[0]) + '</option>'; }).join('');
    $('mf').innerHTML = $('qf').innerHTML;
    $('qu').innerHTML = '<option value="-1">— لا ينطبق —</option>' + UNITS.map(function (u, i) { return '<option value="' + i + '">' + (i + 1) + '. ' + esc(u) + '</option>'; }).join('');
    if (me) {
      if (me.topics.length) { $('mf').value = me.topics[0]; $('mfh').textContent = 'اخترنا مجالك من هويتك الأكاديمية — غيّره إن أردت.'; }
      var cu = currentUnit(); if (cu > -1) $('qu').value = String(cu);
      ['ماجستير', 'دكتوراه'].forEach(function (s) { if (me.stage.indexOf(s) > -1) $('ms').value = s; });
    } else {
      var m = document.createElement('div'); m.className = 'cm-login'; m.innerHTML = '<i class="fas fa-lock"></i> تتصفّح كزائر. <a href="login.html?next=community.html">سجّل الدخول</a> لتسأل وتجيب وتراسل ولتُربط مشاركاتك بحسابك.';
      document.querySelector('.cm-main').insertBefore(m, document.querySelector('.cm-main').firstChild);
    }
    steps(); renderTabs(); renderQs(); renderRooms(); renderHome(); updDot();
    var qs = new URLSearchParams(location.search);
    if (qs.get('ask')) { var f = qs.get('lesson') || ''; var u = parseInt(qs.get('unit'), 10); goAsk(f, isNaN(u) ? -1 : u); }
    else if (qs.get('v') && ['home', 'ask', 'match', 'rooms', 'inbox'].indexOf(qs.get('v')) > -1) show(qs.get('v'));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
