/* =============================================================
   site-header.js — يحقن الترويسة الموحدة (شعار + قائمة + حساب) في الصفحات
   التي لا تحمل ترويسة مكتوبة يدوياً: المقالات، الفرص، النشر، فضاء الوحدة.
   يوضع مباشرة بعد <body> وقبل site-nav.js، فهو الذي يملأ حالة الحساب.
   ============================================================= */
(function () {
  'use strict';
  if (document.getElementById('main-header')) return;
  var me = document.currentScript;
  var src = (me && me.getAttribute('src')) || 'site-header.js';
  var p = src.replace(/site-header\.js.*$/, '');   // '' أو '../'
  var html =
    '<header id="main-header" class="site-header"><div id="header-container" class="container">' +
    '<a id="logo-wrapper" class="logo-area" href="' + p + 'index.html"><img id="site-logo" src="' + p + 'logo.png" alt="شعار منصة المسارات البحثية"><span id="logo-text">منصة المسارات البحثية</span></a>' +
    '<button id="nav-mobile-toggle" class="nav-toggle" type="button" aria-expanded="false" aria-controls="desktop-nav" aria-label="فتح قائمة التنقل"><span aria-hidden="true">&#9776;</span></button>' +
    '<nav id="desktop-nav" class="nav-menu" aria-label="التنقل الرئيسي"><ul id="nav-list">' +
    '<li><a data-nav-link="index.html" href="' + p + 'index.html">الرئيسية</a></li>' +
    '<li><a data-nav-link="levels.html" href="' + p + 'levels.html">المسارات البحثية</a></li>' +
    '<li><a data-nav-link="mgala.html" href="' + p + 'mgala.html">دليل النشر</a></li>' +
    '<li><a data-nav-link="forsa.html" href="' + p + 'forsa.html">الفرص وورش العمل</a></li>' +
    '<li><a data-nav-link="tools.html" href="' + p + 'tools.html">الأدوات المساعدة</a></li>' +
    '<li><a data-nav-link="community.html" href="' + p + 'community.html">مجتمع الباحثين</a></li></ul></nav>' +
    '<div id="auth-actions" class="auth-buttons"><div id="auth-nav-container"><a href="' + p + 'login.html" id="btn-login" class="btn btn-link">تسجيل الدخول</a></div></div>' +
    '</div></header>';
  if (me && me.parentNode) me.insertAdjacentHTML('beforebegin', html);
  else document.body.insertAdjacentHTML('afterbegin', html);
})();
