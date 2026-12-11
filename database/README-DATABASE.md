# قاعدة بيانات منصة المسارات البحثية — دليل الربط بخادم

> **الحالة:** المخطط `schema.sql` مكتوب لـ **Supabase (PostgreSQL)** — هذا افتراض؛ يمكن نقله لأي Postgres.
> تحقّقتُ من **صحة صياغة** SQL فقط (82 أمراً)، ولم أشغّله على قاعدة فعلية. شغّله أولاً على مشروع تجريبي.
> الموقع اليوم **لا يتصل بأي خادم**: كل شيء في متصفح المستخدم.

## 1) خريطة: ما يخزّنه الموقع الآن ← الجدول المقابل

| اليوم (المتصفح) | الجدول في الخادم |
|---|---|
| IndexedDB `ResearchTracksDB.users` (`database.js`) | `auth.users` (الدخول) + `profiles` |
| `UserData` مفتاح `profile` | `profiles` (+ `is_public`, `show_links`) |
| `UserData` مفتاح `progress` + `educational_unit_2.2_progress` | `unit_progress` |
| `research_articles_progress` | `article_progress` |
| `research_quiz_results` | `quiz_results` |
| `ResearchTracksDB.tracks` / `levels-data.js` / `articles-data.js` | `tracks` / `levels` / `units` / `lessons` |
| `ResearchTracksDB.projects` | `projects` |
| `ResearchTracksDB.notifications` | `notifications` |
| `rp_community_board_v2` → `qs` | `community_questions` + `community_answers` |
| … → `reqs` | `community_requests` |
| … → `rooms` + `avail` | `room_members` (`seeking_study_partner`) |
| زر «إبلاغ» (جديد) | `community_reports` |

## 2) تصميم حماية البيانات

| الخطر | الحل |
|---|---|
| كشف البريد/رقم الحساب | البريد يبقى في `auth.users` فقط. الواجهة ترى `public_id` (12 خانة عشوائية) عبر العروض `public_profiles`, `v_questions`, `v_answers`, `v_room_mates`, `v_my_requests`. |
| كلمات المرور | لا عمود كلمة مرور في جداولنا. Supabase Auth يخزّنها مُجزَّأة (bcrypt). |
| قراءة بيانات الآخرين | RLS مفعّل على كل الجداول؛ كل مستخدم يرى صفوفه فقط. |
| رفع الصلاحية | سياسة `profiles_self_update` تمنع تغيير `role` ذاتياً. |
| الهاتف | عمود `phone` لا يدخل أي عرض عام. |
| ظهور الباحث في الدليل | افتراضياً **مخفي**؛ يظهر فقط إذا فعّل `is_public`. |
| طلبات التواصل | تُرسل/تُقبل عبر `send_request` / `respond_request` بـ `public_id` فقط. |
| إساءة المحتوى | `community_reports` + `hidden` تُدار من لوحة المشرف (service role). |

**الوضع الحالي على الجهاز (تم تطبيقه):** كلمات مرور الحسابات التجريبية مُخزَّنة كـ SHA-256 + ملح (`privacy.js`)، والمجتمع يستخدم `pid` مشتقاً بدل البريد. هذا يمنع التخزين النصي والعرض فقط، **ولا يغني عن مصادقة الخادم**: أي شخص يملك المتصفح يستطيع تعديل بياناته المحلية.

## 3) خطوات الربط (بالترتيب)

1. أنشئ مشروعاً في supabase.com (الطبقة المجانية تكفي للبداية).
2. SQL Editor ← الصق `schema.sql` ← Run.
3. Authentication ← فعّل البريد وكلمة المرور؛ **عطّل** التسجيل الحر إن أردت دعوات فقط.
4. انسخ `Project URL` و`anon key` (المفتاح العام فقط؛ **لا تضع `service_role` في الموقع أبداً**).
5. أضف ملف `supabase-config.js` يحمل الرابط والمفتاح العام، وحمّل مكتبة `@supabase/supabase-js` من CDN.
6. استبدل نقاط الاتصال (بيانات محدودة، كل نقطة في ملف واحد):
   - **الدخول:** `login.js` ← `supabase.auth.signInWithPassword` (يُحذف مقارنة التجزئة المحلية).
   - **الملف الشخصي والتقدّم:** `user-data.js` (دوال `read`/`write` فقط) ← جداول `profiles`/`unit_progress`.
   - **المجتمع:** `community.js` الدالتان `loadBoard`/`saveBoard` ← استعلامات على العروض `v_*` ودوال RPC.
   - **المحتوى المرجعي:** `levels-data.js`/`articles-data.js` يبقيان محلياً، ويُرفعان لاحقاً إلى `levels/units/lessons`.
7. **ترحيل الحسابات التجريبية:** لا تنقل التجزئات المحلية؛ أنشئ الحسابات عبر لوحة Auth أو `admin.createUser` وأعد تعيين كلمات مرور جديدة.
8. اختبر بحسابين: لا يظهر أي بريد في استجابات الشبكة (`Network` ← ابحث عن `@`)، ولا يقرأ أحدهما صفوف الآخر.

## 4) ما لا يغطيه هذا العمل (للشفافية)

- لا توجد طبقة اتصال فعلية بعد (الخطوة 6 لم تُنفَّذ بعد).
- ملفات PDF/صور المرفوعة تحتاج Supabase Storage وسياسات مستقلة (لا يرفع الموقع ملفات اليوم).
- عنوان IP والسجلات عند مزوّد الخدمة خارج نطاق المخطط؛ راجع سياسة الخصوصية للمزوّد وقوانين حماية البيانات المحلية قبل جمع بيانات حقيقية.
