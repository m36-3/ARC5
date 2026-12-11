/* ==========================================================================
   صفحة المساهمين — منصة المسارات البحثية
   --------------------------------------------------------------------------
   كل بيانات الصفحة في المصفوفات الثلاث أدناه. لإضافة شخص أو تعديله،
   عدّل المصفوفة فقط — الصفحة تبني نفسها تلقائياً.

   شكل السجل:
     { name: 'الاسم الكامل', field: 'التخصص', email: 'name@example.com' }

   ملاحظة عن البريد: كل العناوين وهمية تحت نطاق example.com المحجوز
   للأمثلة (RFC 2606)، وهي غير فعّالة ولا تصل إليها رسائل. عند توفّر
   العناوين الحقيقية استبدلها هنا.
   ========================================================================== */

/* ---- ١) المساهمون في إعداد المحتوى ---- */
const CONTRIBUTORS = [
  { name: 'زينب عبدالله',       field: 'الطب',                            email: 'zainab.abdullah@example.com' },
  { name: 'مصطفى إبراهيم حسن',  field: 'تقنيات التخدير والعناية المركزة', email: 'mustafa.ibrahim@example.com' },
  { name: 'بلال صلاح علي',      field: 'الأشعة',                          email: 'bilal.salah@example.com' },
  { name: 'آية باسم فاضل',      field: 'الطب العام',                      email: 'aya.basim@example.com' },
  { name: 'ريتا بشار جميل',     field: 'طب الأسنان',                      email: 'rita.bashar@example.com' },
  { name: 'جعفر علي كاظم',      field: 'الصيدلة',                         email: 'jaafar.ali@example.com' },
  { name: 'إيمان مشعان صبر',    field: 'تقنيات الأشعة',                   email: 'iman.mishaan@example.com' },
  { name: 'جنات ثامر خليل',     field: 'الصف الخامس العلمي',              email: 'jannat.thamir@example.com' },
  { name: 'نبأ نبيل عبود',      field: 'التخدير',                         email: 'naba.nabeel@example.com' },
  { name: 'إستبرق حسين سعدون',  field: 'علوم الحاسوب',                    email: 'istabraq.hussein@example.com' },
  { name: 'فاطمة علي محمد',     field: 'الهندسة المعمارية',               email: 'fatima.ali@example.com' },
  { name: 'أنفال علي حسين',     field: 'المختبرات الطبية',                email: 'anfal.ali@example.com' },
  { name: 'عادل عمار عادل',     field: 'تقنيات المختبرات الطبية',         email: 'adil.ammar@example.com' },
  { name: 'نورا شوقي لويس',     field: 'التخدير',                         email: 'nora.shawqi@example.com' },
  { name: 'تبارك محمد',         field: 'التمريض — فرع العناية الطارئة',   email: 'tabarak.mohammed@example.com' },
  { name: 'غدير رحيم',          field: 'الصف السادس العلمي',              email: 'ghadeer.raheem@example.com' },
  { name: 'بنين خليل',          field: 'المختبرات الطبية',                email: 'baneen.khalil@example.com' },
  { name: 'فاطمة هاشم حسين',    field: 'الكيمياء',                        email: 'fatima.hashim@example.com' },
  { name: 'تولين محمد',         field: 'الصف الخامس العلمي',              email: 'tuleen.mohammed@example.com' },
  { name: 'فاطمة ميثم عودة',    field: 'الفيزياء',                        email: 'fatima.maytham@example.com' },
  { name: 'زهراء ضياء',         field: 'الصف السادس المهني',              email: 'zahraa.dhiaa@example.com' },
  { name: 'ريم راكان',          field: 'المختبرات الطبية',                email: 'reem.rakan@example.com' },
];

/* ---- ٢) مشرفو التدقيق العلمي ----
   لم تُسلَّم الأسماء بعد. أضف السجلات هنا بالشكل نفسه، مثال:
     { name: 'الاسم', field: 'الاختصاص', email: 'name@example.com' },
   عدد المقاعد الفارغة التي تظهر ما دامت القائمة فارغة: RESERVED_SLOTS. */
const REVIEWERS = [];

/* ---- ٣) المبرمجون والمطورون ----
   لم تُسلَّم الأسماء بعد. أضف السجلات هنا بالشكل نفسه. */
const DEVELOPERS = [];

/* عدد المقاعد الشاغرة المعروضة في القسم الفارغ */
const RESERVED_SLOTS = 3;

/* ========================================================================== */

(function () {
  'use strict';

  function esc(v) {
    const d = document.createElement('div');
    d.textContent = v == null ? '' : String(v);
    return d.innerHTML;
  }

  /* الحرف الأول من الاسم، مع تجاوز "ال" التعريف وأل الهمزات */
  function monogram(name) {
    const clean = String(name || '').trim();
    if (!clean) return '؟';
    const first = clean.split(/\s+/)[0];
    return (first.startsWith('ال') && first.length > 2 ? first[2] : first[0]) || '؟';
  }

  /* بطاقة شخص */
  function personCard(p, i) {
    const mail = p.email
      ? '<span class="pc-mail" dir="ltr" title="' + esc(p.email) + '">' +
        '<i class="fa-regular fa-envelope" aria-hidden="true"></i>' +
        '<bdi>' + esc(p.email) + '</bdi></span>'
      : '';
    return (
      '<article class="pcard" style="--i:' + i + '">' +
        '<div class="pc-top">' +
          '<span class="pc-avatar" aria-hidden="true">' + esc(monogram(p.name)) + '</span>' +
          '<div class="pc-id">' +
            '<h3 class="pc-name">' + esc(p.name) + '</h3>' +
            (p.field ? '<span class="pc-field">' + esc(p.field) + '</span>' : '') +
          '</div>' +
        '</div>' +
        mail +
      '</article>'
    );
  }

  /* مقعد شاغر، للأقسام التي لم تصل أسماؤها بعد */
  function emptySlot(i) {
    return (
      '<article class="pcard pcard-empty" style="--i:' + i + '" aria-label="مقعد شاغر">' +
        '<div class="pc-top">' +
          '<span class="pc-avatar pc-avatar-empty" aria-hidden="true">' +
            '<i class="fa-regular fa-user"></i>' +
          '</span>' +
          '<div class="pc-id">' +
            '<h3 class="pc-name">مقعد شاغر</h3>' +
            '<span class="pc-field">في انتظار الاسم والتخصص</span>' +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  function renderSection(gridId, countId, list) {
    const grid = document.getElementById(gridId);
    if (!grid) return;

    if (list.length) {
      grid.innerHTML = list.map(personCard).join('');
    } else {
      let html = '';
      for (let i = 0; i < RESERVED_SLOTS; i++) html += emptySlot(i);
      grid.innerHTML = html;
      grid.classList.add('grid-reserved');
    }

    const badge = document.getElementById(countId);
    if (badge) {
      badge.textContent = list.length
        ? (list.length === 1 ? 'عضو واحد'
          : list.length === 2 ? 'عضوان'
          : list.length + (list.length <= 10 ? ' أعضاء' : ' عضواً'))
        : 'قيد الاستكمال';
      if (!list.length) badge.classList.add('sec-badge-soft');
    }
  }

  function init() {
    renderSection('grid-contributors', 'count-contributors', CONTRIBUTORS);
    renderSection('grid-reviewers',    'count-reviewers',    REVIEWERS);
    renderSection('grid-developers',   'count-developers',   DEVELOPERS);

    /* ظهور تدريجي عند التمرير — يُلغى لمن يفضّل تقليل الحركة */
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) return;

    /* المحتوى ظاهر افتراضياً؛ لا نخفيه إلا بعد التأكد من قدرتنا على إظهاره */
    document.body.classList.add('js-anim');
    const cards = document.querySelectorAll('.pcard, .sec-head, .sponsor-frame');
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -40px 0px', threshold: 0.06 });
    cards.forEach((c) => io.observe(c));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
