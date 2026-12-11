-- =====================================================================
-- منصة المسارات البحثية — مخطط قاعدة البيانات (PostgreSQL / Supabase)
-- الافتراض: الخادم المستهدف Supabase (Postgres + Auth + RLS).
-- المبدأ: البريد الإلكتروني ورقم الحساب لا يظهران لأي مستخدم آخر أبداً.
--   - البريد يعيش في auth.users (يديره Supabase Auth) ولا يُنسخ إلى جداول عامة.
--   - كل تفاعل عام يستخدم public_id (12 خانة عشوائية) بدل البريد/المعرّف الداخلي.
--   - كلمات المرور لا تُخزَّن في جداولنا إطلاقاً (Supabase Auth يخزّن bcrypt).
-- شغّله في: Supabase → SQL Editor. آمن للتشغيل مرة واحدة على مشروع فارغ.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- أنواع ----------
create type user_role   as enum ('student','researcher','faculty','developer','admin');
create type req_goal    as enum ('partner','supervisor','study');
create type req_status  as enum ('pending','accepted','declined','cancelled');
create type report_status as enum ('open','reviewed','dismissed','actioned');

-- ---------- دوال مساعدة ----------
create or replace function gen_public_id() returns text
language sql volatile as $$ select encode(gen_random_bytes(6),'hex') $$;

create or replace function set_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

-- =====================================================================
-- 1) الحسابات والملف الشخصي   (يقابل: ResearchTracksDB.users + UserData 'profile')
-- =====================================================================
create table profiles (
  id            uuid primary key references auth.users(id) on delete cascade, -- داخلي، لا يُعرض
  public_id     text not null unique default gen_public_id(),                  -- المعرّف العام الوحيد
  role          user_role not null default 'student',
  full_name     text,
  avatar        text,
  country       text default 'IQ',
  university    text,
  college       text,
  department    text,
  specialization text,
  academic_level text,
  research_interest text,
  interests     text[] not null default '{}',
  bio           text,
  links         jsonb not null default '{}'::jsonb,   -- orcid/scholar/researchgate/linkedin
  -- خصوصية يتحكم بها المستخدم نفسه
  is_public     boolean not null default false,       -- يظهر في دليل الباحثين
  show_links    boolean not null default true,
  phone         text,                                 -- خاص دائماً، لا يدخل أي view عام
  achievements  int not null default 0,
  published_papers int not null default 0,
  projects_count   int not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create trigger trg_profiles_upd before update on profiles for each row execute function set_updated_at();

-- إنشاء ملف تلقائي عند التسجيل (لا يأخذ إلا الاسم الاختياري من بيانات التسجيل)
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id, full_name) values (new.id, nullif(new.raw_user_meta_data->>'full_name',''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- العرض العام: لا بريد، لا id داخلي، لا هاتف. يظهر فقط من فعّل is_public.
create view public_profiles with (security_invoker = false) as
  select public_id, full_name, avatar, role, university, college, department,
         specialization, academic_level, interests, bio,
         case when show_links then links else '{}'::jsonb end as links
  from profiles
  where is_public and full_name is not null;

-- =====================================================================
-- 2) التقدّم التعليمي   (يقابل: educational_unit_2.2_progress / research_articles_progress / research_quiz_results)
-- =====================================================================
create table unit_progress (
  user_id uuid not null references profiles(id) on delete cascade,
  unit_key text not null,                       -- مثال: 'unit1'
  current_active_id int,
  completed_ids int[] not null default '{}',
  updated_at timestamptz not null default now(),
  primary key (user_id, unit_key)
);
create table article_progress (
  user_id uuid not null references profiles(id) on delete cascade,
  article_file text not null,                   -- مثال: 'LEVEL1/lesson-1-1-1.html'
  completed boolean not null default false,
  scroll_position int not null default 0,
  bookmarked boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, article_file)
);
create table quiz_results (
  id bigint generated always as identity primary key,
  user_id uuid not null references profiles(id) on delete cascade,
  article_file text not null,
  score int not null, total int not null,
  taken_at timestamptz not null default now()
);
create index on quiz_results(user_id, article_file);

-- =====================================================================
-- 3) المحتوى المرجعي   (يقابل: tracks / levels-data.js / articles-data.js)
-- =====================================================================
create table tracks (
  id text primary key, title text not null, category text, keywords text[] default '{}',
  data jsonb not null default '{}'::jsonb
);
create table levels   (level_no int primary key, title text not null, data jsonb not null default '{}'::jsonb);
create table units    (id text primary key, level_no int references levels(level_no), idx int not null, title text not null);
create table lessons  (
  file text primary key, unit_id text references units(id), unit_index int, ord int,
  headline text not null, contributor text, duration_min int, data jsonb default '{}'::jsonb
);

-- =====================================================================
-- 4) المشاريع والإشعارات والمكتبة   (يقابل: projects / notifications)
-- =====================================================================
create table projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  title text not null, status text default 'draft', data jsonb default '{}'::jsonb,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create trigger trg_projects_upd before update on projects for each row execute function set_updated_at();
create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  message text not null, read boolean not null default false,
  created_at timestamptz not null default now()
);
create index on notifications(user_id, read);

-- =====================================================================
-- 5) مجتمع الباحثين   (يقابل: rp_community_board_v2 = {qs, reqs, rooms, avail})
--    كل المراجع إلى الأشخاص عبر user_id داخلياً؛ الواجهة لا ترى إلا public_id عبر views.
-- =====================================================================
create table community_questions (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references profiles(id) on delete cascade,
  title text not null check (char_length(title) between 8 and 200),
  body text,
  topic_idx int, unit_idx int check (unit_idx between 0 and 6), lesson_file text,
  best_answer_id uuid,
  hidden boolean not null default false,           -- يُخفى بعد الإبلاغ/المراجعة
  created_at timestamptz not null default now()
);
create table community_answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references community_questions(id) on delete cascade,
  author_id uuid not null references profiles(id) on delete cascade,
  body text not null check (char_length(body) between 2 and 5000),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
alter table community_questions
  add constraint fk_best_answer foreign key (best_answer_id) references community_answers(id) on delete set null;

create table community_requests (               -- شريك/مشرف/مذاكرة
  id uuid primary key default gen_random_uuid(),
  from_id uuid not null references profiles(id) on delete cascade,
  to_id   uuid not null references profiles(id) on delete cascade,
  goal req_goal not null, message text, status req_status not null default 'pending',
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  check (from_id <> to_id)
);
create unique index uq_open_request on community_requests(from_id, to_id, goal) where status = 'pending';
create trigger trg_req_upd before update on community_requests for each row execute function set_updated_at();

create table room_members (
  unit_idx int not null check (unit_idx between 0 and 6),
  user_id uuid not null references profiles(id) on delete cascade,
  seeking_study_partner boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (unit_idx, user_id)
);
create table community_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references profiles(id) on delete cascade,
  target_type text not null check (target_type in ('question','answer','user')),
  target_id text not null, reason text, status report_status not null default 'open',
  created_at timestamptz not null default now(),
  unique (reporter_id, target_type, target_id)
);

-- عروض عامة: المؤلف يظهر بـ public_id والاسم المسموح فقط (لا بريد، لا id داخلي)
create view v_questions as
  select q.id, q.title, q.body, q.topic_idx, q.unit_idx, q.lesson_file, q.best_answer_id, q.created_at,
         p.public_id as author_pid, p.full_name as author_name, p.role as author_role, p.university as author_uni
  from community_questions q join profiles p on p.id = q.author_id
  where not q.hidden;
create view v_answers as
  select a.id, a.question_id, a.body, a.created_at,
         p.public_id as author_pid, p.full_name as author_name, p.role as author_role, p.university as author_uni
  from community_answers a join profiles p on p.id = a.author_id
  where not a.hidden;
create view v_room_mates as
  select m.unit_idx, m.seeking_study_partner, p.public_id, p.full_name, p.university
  from room_members m join profiles p on p.id = m.user_id;

-- طلبات التواصل: تُرسل وتُقبل عبر دوال تقبل public_id (لا يعرف العميل الـ uuid الداخلي)
create or replace function send_request(to_pid text, g req_goal, msg text) returns uuid
language plpgsql security definer set search_path = public as $$
declare tid uuid; rid uuid;
begin
  select id into tid from profiles where public_id = to_pid;
  if tid is null or tid = auth.uid() then raise exception 'invalid target'; end if;
  insert into community_requests(from_id, to_id, goal, message) values (auth.uid(), tid, g, left(msg, 1000)) returning id into rid;
  insert into notifications(user_id, message) values (tid, 'وصلك طلب جديد في مجتمع الباحثين');
  return rid;
end $$;
create or replace function respond_request(req_id uuid, accept boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  update community_requests set status = case when accept then 'accepted' else 'declined' end::req_status
   where id = req_id and to_id = auth.uid() and status = 'pending';
end $$;
create view v_my_requests as
  select r.id, r.goal, r.message, r.status, r.created_at,
         (r.from_id = auth.uid()) as outgoing,
         pf.public_id as from_pid, pf.full_name as from_name,
         pt.public_id as to_pid,   pt.full_name as to_name
  from community_requests r
  join profiles pf on pf.id = r.from_id join profiles pt on pt.id = r.to_id
  where auth.uid() in (r.from_id, r.to_id);

-- =====================================================================
-- 6) الأمان على مستوى الصف (RLS) — كل شيء مغلق افتراضياً
-- =====================================================================
alter table profiles            enable row level security;
alter table unit_progress       enable row level security;
alter table article_progress    enable row level security;
alter table quiz_results        enable row level security;
alter table projects            enable row level security;
alter table notifications       enable row level security;
alter table community_questions enable row level security;
alter table community_answers   enable row level security;
alter table community_requests  enable row level security;
alter table room_members        enable row level security;
alter table community_reports   enable row level security;
alter table tracks  enable row level security;
alter table levels  enable row level security;
alter table units   enable row level security;
alter table lessons enable row level security;

-- الملف الشخصي: صاحبه فقط يقرأ/يعدّل صفّه؛ الآخرون عبر public_profiles فقط
create policy profiles_self_select on profiles for select using (id = auth.uid());
create policy profiles_self_update on profiles for update using (id = auth.uid())
  with check (id = auth.uid() and role = (select role from profiles where id = auth.uid())); -- لا يرقّي دوره بنفسه

-- بيانات خاصة بالمستخدم
create policy up_own  on unit_progress    for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy ap_own  on article_progress for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy qr_own  on quiz_results     for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy pj_own  on projects         for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy nt_own_r on notifications   for select using (user_id = auth.uid());
create policy nt_own_u on notifications   for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- المحتوى المرجعي: قراءة للجميع، كتابة من لوحة المشرف (service role) فقط
create policy ref_tracks  on tracks  for select using (true);
create policy ref_levels  on levels  for select using (true);
create policy ref_units   on units   for select using (true);
create policy ref_lessons on lessons for select using (true);

-- المجتمع: قراءة المحتوى غير المخفي للمسجّلين، كتابة/حذف لصاحبه فقط
create policy cq_read   on community_questions for select to authenticated using (not hidden or author_id = auth.uid());
create policy cq_insert on community_questions for insert to authenticated with check (author_id = auth.uid());
create policy cq_update on community_questions for update to authenticated using (author_id = auth.uid()) with check (author_id = auth.uid());
create policy cq_delete on community_questions for delete to authenticated using (author_id = auth.uid());
create policy ca_read   on community_answers   for select to authenticated using (not hidden or author_id = auth.uid());
create policy ca_insert on community_answers   for insert to authenticated with check (author_id = auth.uid());
create policy ca_delete on community_answers   for delete to authenticated using (author_id = auth.uid());
create policy cr_party  on community_requests  for select to authenticated using (auth.uid() in (from_id, to_id));  -- الإنشاء/الرد عبر الدالتين فقط
create policy rm_read   on room_members for select to authenticated using (true);
create policy rm_own    on room_members for all    to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy rp_insert on community_reports for insert to authenticated with check (reporter_id = auth.uid());
create policy rp_read   on community_reports for select to authenticated using (reporter_id = auth.uid());

-- صلاحيات العروض والدوال
revoke all on profiles from anon;
grant select on public_profiles to anon, authenticated;
grant select on v_questions, v_answers, v_room_mates to authenticated;
grant select on v_my_requests to authenticated;
grant execute on function send_request(text, req_goal, text), respond_request(uuid, boolean) to authenticated;
-- الأعمدة الحسّاسة (phone) لا تُعرض إلا لصاحبها عبر سياسة profiles_self_select فقط.
