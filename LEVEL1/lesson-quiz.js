/* lesson-quiz.js — اختبار «اختبر فهمك» لمقالات المستوى الأول
   نفس نافذة وتصميم اختبار المستوى الصفري (../UNIT01/quiz.css).
   أسئلة الاختيار من متعدد تُصحَّح تلقائياً؛ الأسئلة المفتوحة تُعرض لها الإجابة النموذجية
   ثم يقيّم الطالب نفسه. النتيجة تُحفظ في research_quiz_results باسم ملف الدرس. */
(function () {
  'use strict';
  var data = window.LESSON_QUIZ;
  if (!data || !data.questions || !data.questions.length) return;

  var KEY = window.rpKey ? window.rpKey('research_quiz_results') : 'research_quiz_results';
  var file = (location.pathname.split('/').pop() || '').toLowerCase();
  var LETTERS = ['أ', 'ب', 'ج', 'د'];
  var panel = null, st = null;

  function esc(s) { var d = document.createElement('div'); d.textContent = String(s == null ? '' : s); return d.innerHTML; }
  function readAll() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
  function save(score, total) {
    try { var all = readAll(); all[file] = { score: score, total: total, at: new Date().toISOString() }; localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) {}
  }

  function build() {
    panel = document.createElement('div');
    panel.className = 'quiz-overlay';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'اختبار فهم الدرس');
    panel.innerHTML =
      '<div class="quiz-panel"><header class="quiz-header"><div><h2 class="quiz-title">اختبر فهمك</h2>' +
      '<p class="quiz-subtitle">' + esc(data.title) + '</p></div>' +
      '<button class="quiz-close" type="button" aria-label="إغلاق الاختبار">&times;</button></header>' +
      '<div class="quiz-progress"><div class="quiz-progress-fill"></div></div>' +
      '<div class="quiz-body"></div><footer class="quiz-footer"></footer></div>';
    document.body.appendChild(panel);
    panel.querySelector('.quiz-close').addEventListener('click', close);
    panel.addEventListener('click', function (e) { if (e.target === panel) close(); });
    document.addEventListener('keydown', onEsc);
  }
  function onEsc(e) { if (e.key === 'Escape') close(); }
  function close() {
    if (!panel) return;
    panel.remove(); panel = null;
    document.removeEventListener('keydown', onEsc);
    document.body.classList.remove('quiz-open');
    refreshLast();
  }

  function advance(isLast) {
    if (isLast) result(); else { st.i++; render(); }
  }

  function render() {
    var q = data.questions[st.i], total = data.questions.length, isLast = st.i === total - 1;
    var body = panel.querySelector('.quiz-body'), foot = panel.querySelector('.quiz-footer');
    panel.querySelector('.quiz-progress-fill').style.width = Math.round(st.i / total * 100) + '%';
    foot.innerHTML = '';
    var head = '<div class="quiz-step">السؤال ' + (st.i + 1) + ' من ' + total + '</div>';

    if (q.type === 'mcq') {
      body.innerHTML = head + '<h3 class="quiz-question">' + esc(q.q) + '</h3><ul class="quiz-options">' +
        q.options.map(function (o, i) {
          return '<li><button class="quiz-option" type="button" data-i="' + i + '"><span class="quiz-option-marker">' +
            LETTERS[i] + '</span><span class="quiz-option-text">' + esc(o) + '</span></button></li>';
        }).join('') + '</ul><div class="quiz-feedback" hidden></div>';
      var btns = body.querySelectorAll('.quiz-option'), done = false;
      btns.forEach(function (b) {
        b.addEventListener('click', function () {
          if (done) return; done = true;
          var c = +b.dataset.i, ok = c === q.answer;
          if (ok) st.score++; else st.missed.push(q.q);
          btns.forEach(function (x, i) { x.disabled = true; if (i === q.answer) x.classList.add('is-correct'); else if (i === c) x.classList.add('is-wrong'); });
          var fb = body.querySelector('.quiz-feedback'); fb.hidden = false;
          fb.className = 'quiz-feedback ' + (ok ? 'is-correct' : 'is-wrong');
          fb.innerHTML = '<strong>' + (ok ? 'إجابة صحيحة' : 'إجابة غير صحيحة') + '</strong>' + (q.why ? '<p>' + esc(q.why) + '</p>' : '');
          foot.innerHTML = '<button class="quiz-btn quiz-btn-primary" type="button" id="quiz-next">' + (isLast ? 'عرض النتيجة' : 'السؤال التالي') + '</button>';
          foot.querySelector('#quiz-next').addEventListener('click', function () { advance(isLast); });
        });
      });
    } else {
      body.innerHTML = head + '<span class="quiz-ai-badge quiz-ai-badge--static">سؤال مفتوح — أجب في ذهنك أو على ورقة</span>' +
        '<h3 class="quiz-question">' + esc(q.q) + '</h3><div class="quiz-feedback" hidden></div>';
      foot.innerHTML = '<button class="quiz-btn quiz-btn-primary" type="button" id="quiz-reveal">أظهر الإجابة النموذجية</button>';
      foot.querySelector('#quiz-reveal').addEventListener('click', function () {
        var fb = body.querySelector('.quiz-feedback'); fb.hidden = false; fb.className = 'quiz-feedback';
        fb.innerHTML = '<strong>الإجابة النموذجية</strong><p>' + esc(q.model) + '</p><p><em>قارن إجابتك بها بصدق:</em></p>';
        foot.innerHTML = '<button class="quiz-btn quiz-btn-secondary" type="button" id="quiz-no">أحتاج مراجعة</button>' +
          '<button class="quiz-btn quiz-btn-primary" type="button" id="quiz-yes">أجبت بشكل صحيح</button>';
        foot.querySelector('#quiz-yes').addEventListener('click', function () { st.score++; advance(isLast); });
        foot.querySelector('#quiz-no').addEventListener('click', function () { st.missed.push(q.q); advance(isLast); });
      });
    }
  }

  function result() {
    var total = data.questions.length, pct = Math.round(st.score / total * 100), cls, verdict;
    if (pct >= 80) { cls = 'great'; verdict = 'ممتاز — استوعبت الدرس جيداً'; }
    else if (pct >= 60) { cls = 'ok'; verdict = 'جيد — راجع النقاط التي تحتاج مراجعة'; }
    else { cls = 'low'; verdict = 'يُنصح بإعادة قراءة الدرس قبل الانتقال'; }
    save(st.score, total);
    panel.querySelector('.quiz-progress-fill').style.width = '100%';
    var miss = st.missed.length ? '<div class="quiz-feedback is-wrong" style="margin-top:14px;text-align:right"><strong>أسئلة تحتاج مراجعة</strong><ul style="margin:6px 18px 0;padding:0">' +
      st.missed.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul></div>' : '';
    panel.querySelector('.quiz-body').innerHTML = '<div class="quiz-result quiz-result--' + cls + '"><div class="quiz-score">' + st.score + ' / ' + total +
      '</div><div class="quiz-score-pct">' + pct + '%</div><p class="quiz-verdict">' + verdict + '</p></div>' + miss;
    var foot = panel.querySelector('.quiz-footer');
    foot.innerHTML = '<button class="quiz-btn quiz-btn-secondary" type="button" id="quiz-retry">إعادة الاختبار</button><button class="quiz-btn quiz-btn-primary" type="button" id="quiz-done">إنهاء</button>';
    foot.querySelector('#quiz-retry').addEventListener('click', start);
    foot.querySelector('#quiz-done').addEventListener('click', close);
  }

  function start() {
    if (!panel) build();
    document.body.classList.add('quiz-open');
    st = { i: 0, score: 0, missed: [] };
    render();
  }

  function refreshLast() {
    var p = readAll()[file]; if (!p) return;
    var n = document.querySelector('.quiz-last-result');
    if (!n) { var host = document.getElementById('article-quiz-slot'); if (!host) return; n = document.createElement('span'); n.className = 'quiz-last-result'; host.appendChild(n); }
    n.textContent = 'آخر نتيجة: ' + p.score + ' / ' + p.total;
  }

  function mount() {
    var host = document.getElementById('article-quiz-slot'); if (!host) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'btn btn-primary quiz-launch-btn'; b.id = 'btn-open-quiz';
    b.innerHTML = '<i class="fas fa-circle-question"></i> اختبر فهمك للمقال';
    b.addEventListener('click', start);
    host.appendChild(b);
    var ask = document.createElement('a');
    ask.className = 'btn quiz-launch-btn'; ask.style.cssText = 'margin-inline-start:10px;text-decoration:none;display:inline-block';
    ask.href = '../community.html?ask=1&lesson=' + encodeURIComponent('LEVEL1/' + file);
    ask.innerHTML = '<i class="fas fa-comments"></i> اسأل المجتمع عن هذا الدرس';
    host.appendChild(ask);
    var p = readAll()[file];
    if (p) { var s = document.createElement('span'); s.className = 'quiz-last-result'; s.textContent = 'آخر نتيجة: ' + p.score + ' / ' + p.total; host.appendChild(s); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
})();
