/* account-community.js — تبويب «مجتمعي» في صفحة الحساب.
   يقرأ اللوحة المشتركة نفسها التي يكتبها community.js (rp_community_board_v2)
   ويعرض نشاط المستخدم الحالي فقط. */
(function () {
  'use strict';
  var KEY = 'rp_community_board_v2';
  function $(i) { return document.getElementById(i); }
  function esc(s) { var d = document.createElement('div'); d.textContent = s == null ? '' : String(s); return d.innerHTML; }
  function ago(ts) { var m = Math.round((Date.now() - ts) / 60000); if (m < 2) return 'الآن'; if (m < 60) return 'قبل ' + m + ' دقيقة'; var h = Math.round(m / 60); if (h < 24) return 'قبل ' + h + ' ساعة'; var d = Math.round(h / 24); return d === 1 ? 'أمس' : 'قبل ' + d + ' أيام'; }
  function board() { try { var b = JSON.parse(localStorage.getItem(KEY)); if (b && b.qs) return b; } catch (e) { /* تجاهل */ } return { qs: [], reqs: [], rooms: {}, avail: {} }; }
  async function render() {
    var email = (window.UserData && window.UserData.currentUser && window.UserData.currentUser() || '').toLowerCase();
    if (!email || !$('cm-stats') || !window.RPPrivacy) return;
    var me = await window.RPPrivacy.pid(email);
    var b = board(), myq = b.qs.filter(function (q) { return q.au && q.au.pid === me; });
    var myAns = []; b.qs.forEach(function (q) { (q.ans || []).forEach(function (a) { if (a.au && a.au.pid === me) myAns.push({ q: q, a: a }); }); });
    var best = myAns.filter(function (x) { return x.a.best; }).length;
    var reqs = b.reqs.filter(function (r) { return r.from.pid === me || r.to.pid === me; });
    var rooms = Object.keys(b.rooms || {}).filter(function (i) { return b.rooms[i][me]; }).length;
    var st = [['أسئلتي', myq.length, 'طرحتها'], ['إجاباتي', myAns.length, best + ' منها معتمدة'], ['طلباتي', reqs.length, 'تعاون وإشراف'], ['غرفي', rooms, 'وحدات منضم إليها']];
    $('cm-stats').innerHTML = st.map(function (x) { return '<div class="ac-stat"><div class="lbl">' + x[0] + '</div><div class="val">' + x[1] + '</div><div class="sub">' + x[2] + '</div></div>'; }).join('');
    var items = [];
    myq.forEach(function (q) { items.push({ ts: q.ts, h: '<b>سؤال:</b> ' + esc(q.ti) + ' <small style="color:var(--ac-muted)">(' + (q.ans.length ? q.ans.length + ' إجابة' : 'بلا إجابة') + ')</small>' }); });
    myAns.forEach(function (x) { items.push({ ts: x.a.ts, h: '<b>إجابة' + (x.a.best ? ' معتمدة' : '') + ':</b> على «' + esc(x.q.ti) + '»' }); });
    reqs.forEach(function (r) { items.push({ ts: r.ts, h: '<b>طلب ' + (r.goal === 'sup' ? 'إشراف' : r.goal === 'study' ? 'مذاكرة' : 'تعاون') + ':</b> ' + (r.from.pid === me ? 'إلى ' + esc(r.to.name) : 'من ' + esc(r.from.name)) }); });
    items.sort(function (a, b) { return b.ts - a.ts; });
    $('cm-feed').innerHTML = items.length ? items.slice(0, 10).map(function (i) { return '<div style="padding:11px 16px;border-bottom:1px solid #eef2f7;font-size:.9rem">' + i.h + ' <span style="color:var(--ac-muted);font-size:.78rem">• ' + ago(i.ts) + '</span></div>'; }).join('') :
      '<div style="padding:22px;text-align:center;color:var(--ac-muted)">لا نشاط بعد. <a href="community.html">ابدأ بسؤال</a>.</div>';
    var n = $('badge-community'); if (n) n.textContent = myq.length + myAns.length;
  }
  var go = $('cm-to-identity'); if (go) go.addEventListener('click', function (e) { e.preventDefault(); var t = document.querySelector('.ac-tab[data-panel="identity"]'); if (t) t.click(); });
  document.addEventListener('click', function (e) { var t = e.target.closest('.ac-tab[data-panel="community"]'); if (t) render(); });
  window.addEventListener('load', function () { setTimeout(render, 350); });
})();
