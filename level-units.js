/* =============================================================
   level-units.js — صفحة وحدات المستوى (بين خريطة التعلم وصفحة الدروس)
   الرابط: level-units.html?level=N   (N = رقم بطاقة المستوى في levels.html)
   البيانات من levels-data.js. الوحدة الوحيدة المنشورة حالياً:
   المستوى الصفري ← أول وحدة (Learning Skills) ← unit1.html
   ============================================================= */
document.addEventListener('DOMContentLoaded', () => {
  const DATA = window.LEVELS_DATA || [];
  const STORAGE_KEY = (window.rpKey ? window.rpKey('educational_unit_2.2_progress') : 'educational_unit_2.2_progress');
  const UNIT1_TOTAL_ACTIVITIES = 8; // يطابق بطاقات unit1.html
  // كل المستويات والوحدات مفتوحة للتصفح. غيّرها إلى false لإعادة القفل التسلسلي.
  const OPEN_ACCESS = true;
  // الوحدات المنشورة: رقم المستوى (ترتيب البطاقة) ← ترتيب الوحدة ← رابط صفحتها
  const PUBLISHED = {
    1: { 0: 'unit1.html' },
    2: { 0: 'unit-lessons.html?unit=R0-1', 1: 'unit-lessons.html?unit=R0-2', 2: 'unit-lessons.html?unit=R0-3',
         3: 'unit-lessons.html?unit=R0-4', 4: 'unit-lessons.html?unit=R0-5', 5: 'unit-lessons.html?unit=R0-6' }
  };

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KIND_LABEL = { unit: 'وحدة', lab: 'مختبر', project: 'مشروع ختامي' };
  const KIND_ICON = { unit: 'fa-book-open', lab: 'fa-flask', project: 'fa-flag-checkered' };

  const levelNo = parseInt(new URLSearchParams(location.search).get('level'), 10);
  const level = DATA[levelNo - 1];

  if (!level) {
    $('level-missing').style.display = 'block';
    return;
  }
  $('level-content').style.display = 'block';

  // ---------- قراءة التقدم (الوحدة المنشورة فقط) ----------
  const readUnit1Percent = () => {
    let done = 0;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const p = raw ? JSON.parse(raw) : null;
      if (p && Array.isArray(p.completedIds)) {
        done = p.completedIds.filter((id) => Number(id) >= 1 && Number(id) <= UNIT1_TOTAL_ACTIVITIES).length;
      }
    } catch (e) { /* تجاهل */ }
    return Math.max(0, Math.min(100, Math.round((done / UNIT1_TOTAL_ACTIVITIES) * 100)));
  };

  // ---------- الترويسة ----------
  const knownLessons = level.units.reduce((s, u) => s + (u.lessons || 0), 0);
  const pendingCount = level.units.filter((u) => u.lessons == null).length;

  document.title = `${level.title} | وحدات المستوى | منصة المسارات البحثية`;
  $('crumb-level').textContent = `${level.badge}: ${level.title}`;
  $('lu-badge').textContent = level.badge;
  $('lu-title').textContent = level.title;
  $('lu-subtitle').textContent = `${level.count} ${level.count === 1 ? 'وحدة' : 'وحدات'} ضمن هذا المستوى. اختر وحدة لعرض تفاصيلها.`;
  $('lu-meta-units').innerHTML = `<strong>${level.count}</strong> وحدة`;
  $('lu-meta-lessons').innerHTML = `<strong>${knownLessons}</strong> درساً مدرجاً` + (pendingCount ? ` <span title="وحدات لم يُدرج عدد دروسها بعد">(+${pendingCount} بلا عدد)</span>` : '');

  // نفس منطق levels.js عند إعادة القفل: الأول مفتوح، والثاني يُفتح بإكمال الأول، وما بعدهما مغلق
  const locked = !OPEN_ACCESS && levelNo !== 1 && !(levelNo === 2 && readUnit1Percent() >= 100);
  const hasPublished = Boolean(PUBLISHED[levelNo]);
  const notice = $('lu-notice');
  if (locked) {
    notice.style.display = 'flex';
  } else if (!hasPublished) {
    notice.innerHTML = '<i class="fas fa-hourglass-half"></i><span>محتوى وحدات هذا المستوى قيد الإعداد وسيُنشر لاحقاً. يمكنك الاطلاع على المنهج الآن.</span>';
    notice.style.display = 'flex';
  } else {
    notice.style.display = 'none';
  }

  // ---------- بطاقات الوحدات ----------
  const container = $('units-container');
  const noResults = $('no-results');
  const pad = (n) => String(n).padStart(2, '0');

  const unitCardHTML = (u, i) => {
    const href = (PUBLISHED[levelNo] || {})[i];
    const published = Boolean(href);
    let percent = 0;
    if (published) percent = levelNo === 1 ? readUnit1Percent() : window.L1Progress.unit(i).percent;
    const title = u.ar || u.en;
    const titleIsEn = !u.ar;
    const en = u.ar && u.en ? `<span class="unit-en-name">${esc(u.en)}</span>` : '';

    let status = 'locked';
    if (published) status = percent >= 100 ? 'completed' : 'current';

    let badge;
    if (status === 'completed') badge = '<span class="status-badge badge-completed"><i class="fas fa-check-circle"></i> مكتملة</span>';
    else if (status === 'current' && percent === 0 && OPEN_ACCESS) badge = '<span class="status-badge badge-current"><i class="fas fa-lock-open"></i> متاحة</span>';
    else if (status === 'current') badge = '<span class="status-badge badge-current"><i class="fas fa-play-circle"></i> قيد الدراسة</span>';
    else badge = '<span class="status-badge badge-locked"><i class="fas fa-hourglass-half"></i> قيد الإعداد</span>';

    let action;
    if (published && !locked) {
      action = status === 'completed'
        ? `<a href="${href}" class="btn btn-primary-outline">مراجعة الوحدة</a>`
        : `<a href="${href}" class="btn btn-primary">${percent > 0 ? 'استئناف التعلم' : 'ابدأ الوحدة'} <i class="fas fa-arrow-left"></i></a>`;
    } else {
      action = '<button class="btn btn-disabled" type="button" disabled><i class="fas fa-hourglass-half"></i> المحتوى قيد الإعداد</button>';
    }

    const lessons = u.lessons != null
      ? `<strong>${u.lessons}</strong> دروس`
      : '<span class="is-pending">عدد الدروس غير محدد</span>';
    const time = u.time ? `<strong>${esc(u.time)}</strong>` : '<span class="is-pending">الوقت غير محدد</span>';

    const ring = `<div class="uc-ring" style="--p:${percent}"><span>${percent}%</span></div>`;
    return `
      <article class="uc-card kind-${u.kind} st-${status}" data-index="${i}" data-kind="${u.kind}" data-status="${status}">
        <div class="uc-top">
          <span class="uc-num">${pad(i + 1)}</span>
          ${badge}
        </div>
        <span class="uc-kind"><i class="fas ${KIND_ICON[u.kind]}"></i> ${KIND_LABEL[u.kind]}</span>
        <h2 class="uc-title ${titleIsEn ? 'is-en' : ''}">${esc(title)}</h2>
        ${en ? en.replace('unit-en-name', 'uc-en') : ''}
        <ul class="uc-chips">
          <li><i class="fas fa-list-ol"></i> ${lessons}</li>
          <li><i class="fas fa-clock"></i> ${time}</li>
        </ul>
        <div class="uc-foot">
          ${ring}
          <div class="uc-action">${action}</div>
        </div>
      </article>`;
  };

  container.insertAdjacentHTML('afterbegin', level.units.map(unitCardHTML).join(''));
  const cards = Array.from(container.querySelectorAll('.uc-card'));

  // نفس حساب بطاقة المستوى في levels.js
  const levelPercent = levelNo === 1 ? readUnit1Percent()
    : levelNo === 2 ? window.L1Progress.level().percent
    : 0;
  $('lu-percent').textContent = `${levelPercent}%`;
  $('lu-bar').style.width = `${levelPercent}%`;
  
  // ---------- البحث والتصفية ----------
  const searchInput = $('search-input');
  const clearBtn = $('clear-search');
  const kindFilter = $('kind-filter');

  const normalize = (s) => s.toLowerCase().trim();
  const filterUnits = () => {
    const term = normalize(searchInput.value);
    const kind = kindFilter.value;
    let visible = 0;
    cards.forEach((card) => {
      const u = level.units[Number(card.dataset.index)];
      const hay = normalize(`${u.ar || ''} ${u.en || ''}`);
      const ok = (term === '' || hay.includes(term)) && (kind === 'all' || u.kind === kind);
      card.style.display = ok ? '' : 'none';
      if (ok) visible += 1;
    });
    noResults.style.display = visible === 0 ? 'block' : 'none';
  };

  searchInput.addEventListener('input', () => {
    clearBtn.style.display = searchInput.value.length > 0 ? 'block' : 'none';
    filterUnits();
  });
  clearBtn.addEventListener('click', () => {
    searchInput.value = '';
    clearBtn.style.display = 'none';
    searchInput.focus();
    filterUnits();
  });
  kindFilter.addEventListener('change', filterUnits);
  $('reset-filters-btn').addEventListener('click', () => {
    searchInput.value = '';
    clearBtn.style.display = 'none';
    kindFilter.value = 'all';
    filterUnits();
  });

  // ---------- التنقل بين المستويات ----------
  // في RTL: "السابق" يمين، "التالي" يسار (ترتيب العناصر في HTML عكسي عمداً)
  const prev = DATA[levelNo - 2];
  const next = DATA[levelNo];
  if (prev) {
    const a = $('lu-prev');
    a.href = `level-units.html?level=${levelNo - 1}`;
    a.innerHTML = `<i class="fas fa-arrow-right"></i> ${esc(prev.badge)}`;
    a.style.visibility = 'visible';
  }
  if (next) {
    const a = $('lu-next');
    a.href = `level-units.html?level=${levelNo + 1}`;
    a.innerHTML = `${esc(next.badge)} <i class="fas fa-arrow-left"></i>`;
    a.style.visibility = 'visible';
  }

  // تحديث التقدم عند العودة من صفحة الدروس (bfcache)
  window.addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
});
