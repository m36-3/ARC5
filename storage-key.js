/* =============================================================
   storage-key.js — يربط مفاتيح التخزين بالمستخدم المسجَّل
   -------------------------------------------------------------
   الخلل الذي يعالجه: كانت مفاتيح التقدّم عامة (مفتاح واحد للجهاز
   كله)، فأي حساب يُفتح على نفس المتصفح يرث تقدّم من سبقه.
   الآن لكل مستخدم مفتاحه الخاص: "المفتاح::بريد-المستخدم".
   ============================================================= */
(function (g) {
  'use strict';
  function activeUser() {
    try {
      return (sessionStorage.getItem('activeUserEmail') ||
        localStorage.getItem('active_user_email') ||
        localStorage.getItem('remembered_research_user') || '').toLowerCase().trim();
    } catch (e) { return ''; }
  }
  /* يعيد المفتاح مربوطاً بالمستخدم الحالي، أو مفتاح الزائر إن لم يسجّل أحد */
  g.rpKey = function (base) {
    const u = activeUser();
    return u ? base + '::' + u : base + '::guest';
  };
  g.rpActiveUser = activeUser;
})(window);
