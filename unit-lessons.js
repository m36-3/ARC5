/* =============================================================
   unit-lessons.js — صفحة دروس الوحدة (مقالات المستوى الأول)
   الرابط: unit-lessons.html?unit=R0-1  (R0-1 … R0-6)
   البيانات: levels-data.js (أسماء الوحدات) + articles-data.js (المقالات).
   التقدم: progress-l1.js. كل الدروس مفتوحة للقراءة بأي ترتيب.
   ============================================================= */
document.addEventListener('DOMContentLoaded', () => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LEVEL = (window.LEVELS_DATA || [])[1]; // المستوى الأول
  const ALL = window.ARTICLES_L1 || [];

  const code = new URLSearchParams(location.search).get('unit') || '';
  const m = /^R0-([1-6])$/.exec(code);
  const idx = m ? Number(m[1]) - 1 : -1;
  const unit = LEVEL && LEVEL.units[idx];
  const lessons = ALL.filter((a) => a.unitIndex === idx).sort((a, b) => a.order - b.order);

  if (!unit || !lessons.length) { $('unit-missing').style.display = 'block'; return; }
  $('unit-content').style.display = 'block';

  const name = unit.ar || unit.en;
  document.title = `${name} | دروس الوحدة | منصة المسارات البحثية`;
  $('crumb-level').textContent = LEVEL.badge;
  $('crumb-unit').textContent = name;
  $('ul-badge').textContent = `${LEVEL.badge} · ${code}`;
  $('ul-title').textContent = name;
  $('ul-subtitle').textContent = `${lessons.length} دروس مفتوحة للقراءة بأي ترتيب.`;
  if (unit.en && unit.ar) { $('ul-en').textContent = unit.en; $('ul-en').style.display = 'block'; }
  const totalMin = lessons.reduce((s, a) => s + (a.readMin || 0), 0);
  $('ul-meta-lessons').innerHTML = `<strong>${lessons.length}</strong> دروس`;
  $('ul-meta-time').innerHTML = `<strong>${totalMin}</strong> دقيقة قراءة`;

  const container = $('lessons-container');
  const noResults = $('no-results');
  const pad = (n) => String(n).padStart(2, '0');

  const render = () => {
    container.querySelectorAll('.uc-card').forEach((c) => c.remove());
    const done = window.L1Progress.completed();
    const html = lessons.map((a, i) => {
      const isDone = done.has(a.file);
      const status = isDone ? 'completed' : 'current';
      const badge = isDone
        ? '<span class="status-badge badge-completed"><i class="fas fa-check-circle"></i> مكتمل</span>'
        : '<span class="status-badge badge-current"><i class="fas fa-lock-open"></i> متاح</span>';
      const diff = /سهل|مبتدئ/.test(a.difficulty) ? 1 : /متوسط/.test(a.difficulty) ? 2 : 3;
      return `
      <article class="uc-card lesson st-${status}" data-index="${i}" data-status="${status}">
        <div class="uc-top">
          <span class="uc-num">${esc(a.id)}</span>
          ${badge}
        </div>
        <h2 class="uc-title">${esc(a.topic)}</h2>
        <p class="uc-desc">${esc(a.headline)}</p>
        <span class="uc-en" dir="ltr">${esc(a.english)}</span>
        <ul class="uc-chips">
          <li><i class="fas fa-clock"></i> <strong>${a.readMin}</strong> دقائق</li>
          <li class="lv-${diff}"><i class="fas fa-signal"></i> ${esc(a.difficulty)}</li>
          <li><i class="fas fa-layer-group"></i> ${esc(a.stage)}</li>
        </ul>
        <div class="uc-foot">
          <a href="${a.file}" class="btn ${isDone ? 'btn-primary-outline' : 'btn-primary'} uc-cta">${isDone ? 'مراجعة الدرس' : 'ابدأ القراءة'} <i class="fas fa-arrow-left"></i></a>
        </div>
      </article>`;
    }).join('');
    container.insertAdjacentHTML('afterbegin', html);
    const p = window.L1Progress.unit(idx);
    $('ul-percent').textContent = `${p.percent}%`;
    $('ul-bar').style.width = `${p.percent}%`;
    filter();
  };

  const searchInput = $('search-input');
  const clearBtn = $('clear-search');
  const statusFilter = $('status-filter');
  function filter() {
    const term = searchInput.value.toLowerCase().trim();
    const st = statusFilter.value;
    let visible = 0;
    container.querySelectorAll('.uc-card').forEach((card) => {
      const a = lessons[Number(card.dataset.index)];
      const hay = `${a.topic} ${a.headline} ${a.english} ${a.id}`.toLowerCase();
      const isDone = card.dataset.status === 'completed';
      const ok = (term === '' || hay.includes(term)) && (st === 'all' || (st === 'done' ? isDone : !isDone));
      card.style.display = ok ? '' : 'none';
      if (ok) visible += 1;
    });
    noResults.style.display = visible === 0 ? 'block' : 'none';
  }
  searchInput.addEventListener('input', () => {
    clearBtn.style.display = searchInput.value ? 'block' : 'none';
    filter();
  });
  clearBtn.addEventListener('click', () => { searchInput.value = ''; clearBtn.style.display = 'none'; searchInput.focus(); filter(); });
  statusFilter.addEventListener('change', filter);
  $('reset-filters-btn').addEventListener('click', () => {
    searchInput.value = ''; clearBtn.style.display = 'none'; statusFilter.value = 'all'; filter();
  });

  // الانتقال بين الوحدات المنشورة (R0-1 … R0-6)
  const prevIdx = idx - 1, nextIdx = idx + 1;
  if (prevIdx >= 0) {
    const a = $('ul-prev'); const u = LEVEL.units[prevIdx];
    a.href = `unit-lessons.html?unit=R0-${prevIdx + 1}`;
    a.innerHTML = `<i class="fas fa-arrow-right"></i> ${esc(u.ar || u.en)}`;
    a.style.visibility = 'visible';
  }
  if (nextIdx <= 5) {
    const a = $('ul-next'); const u = LEVEL.units[nextIdx];
    a.href = `unit-lessons.html?unit=R0-${nextIdx + 1}`;
    a.innerHTML = `${esc(u.ar || u.en)} <i class="fas fa-arrow-left"></i>`;
    a.style.visibility = 'visible';
  }

  render();
  window.addEventListener('pageshow', (e) => { if (e.persisted) render(); });
  window.addEventListener('storage', render);
});
