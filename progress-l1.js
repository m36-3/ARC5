/* =============================================================
   progress-l1.js — حساب تقدم مقالات المستوى الأول من تخزين المتصفح
   يقرأ research_articles_progress (يكتبه UNIT01/article.js عند إنهاء الدرس).
   يحتاج articles-data.js (window.ARTICLES_L1) وstorage-key.js.
   ============================================================= */
(function () {
  'use strict';
  function key() {
    return window.rpKey ? window.rpKey('research_articles_progress') : 'research_articles_progress';
  }
  function completed() {
    try {
      var p = JSON.parse(localStorage.getItem(key()) || 'null');
      return new Set(p && Array.isArray(p.completedArticles) ? p.completedArticles : []);
    } catch (e) { return new Set(); }
  }
  function stats(list) {
    var set = completed();
    var done = list.filter(function (a) { return set.has(a.file); }).length;
    return { total: list.length, done: done, percent: list.length ? Math.round(done / list.length * 100) : 0 };
  }
  window.L1Progress = {
    completed: completed,
    unit: function (idx) {
      return stats((window.ARTICLES_L1 || []).filter(function (a) { return a.unitIndex === idx; }));
    },
    level: function () { return stats(window.ARTICLES_L1 || []); }
  };
})();
