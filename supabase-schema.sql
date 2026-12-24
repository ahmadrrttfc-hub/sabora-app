-- منصة سبورة: شغّل الملف ده مرة واحدة في Supabase > SQL Editor
-- نسخة مُصلحة: كل الأوامر آمنة تتشغّل أكتر من مرة (if not exists / or replace / drop policy if exists)
-- عشان لو أي أمر فشل في النص تقدر تصلحه وتعيد التشغيل من غير ما تمسح المشروع.

-- ===== الجداول =====
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  role text not null default 'student' check (role in ('admin','teacher','student')),
  name text not null check (char_length(name) between 1 and 80),
  subject text not null default '',
  photo_url text check (photo_url like 'https://%')
);
create table if not exists public.contacts (
  id uuid primary key references public.profiles on delete cascade,
  email text not null
);
create table if not exists public.subscriptions (
  student_id uuid references public.profiles on delete cascade,
  teacher_id uuid references public.profiles on delete cascade,
  primary key (student_id, teacher_id)
);
create table if not exists public.ratings (
  student_id uuid references public.profiles on delete cascade,
  teacher_id uuid references public.profiles on delete cascade,
  stars int not null check (stars between 1 and 5),
  primary key (student_id, teacher_id)
);
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles on delete cascade,
  body text not null check (char_length(body) between 1 and 3000),
  created_at timestamptz not null default now()
);
create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles on delete cascade,
  title text not null check (char_length(title) between 1 and 150),
  path text not null,
  created_at timestamptz not null default now(),
  check (path like teacher_id::text || '/%')
);
create table if not exists public.live (
  teacher_id uuid primary key references public.profiles on delete cascade,
  room text not null check (room ~ '^sabora-[a-z0-9]+$'),
  started_at timestamptz not null default now()
);
-- لو الجدول كان متعمل قبل كده من غير started_at
alter table public.live add column if not exists started_at timestamptz not null default now();

create index if not exists subscriptions_teacher_idx on public.subscriptions (teacher_id);
create index if not exists ratings_teacher_idx on public.ratings (teacher_id);
create index if not exists videos_teacher_idx on public.videos (teacher_id);
create index if not exists posts_created_idx on public.posts (created_at desc);

-- ===== دوال مساعدة =====
create or replace function public.my_role() returns text
language sql stable security definer set search_path = '' as
$$ select role from public.profiles where id = auth.uid() $$;

create or replace function public.is_teacher(t uuid) returns boolean
language sql stable security definer set search_path = '' as
$$ select exists(select 1 from public.profiles where id = t and role = 'teacher') $$;

create or replace function public.can_watch(t uuid) returns boolean
language sql stable security definer set search_path = '' as
$$ select t = auth.uid()
      or exists(select 1 from public.profiles where id = auth.uid() and role = 'admin')
      or exists(select 1 from public.subscriptions where student_id = auth.uid() and teacher_id = t) $$;

-- أرقام كل مدرس من غير ما الطالب يشوف مين المشتركين
create or replace function public.teacher_stats() returns table (teacher_id uuid, subs bigint, votes bigint, average numeric)
language sql stable security definer set search_path = '' as
$$ select p.id,
     (select count(*) from public.subscriptions s where s.teacher_id = p.id),
     (select count(*) from public.ratings r where r.teacher_id = p.id),
     (select coalesce(avg(r.stars), 0) from public.ratings r where r.teacher_id = p.id)
   from public.profiles p where p.role = 'teacher' and auth.uid() is not null $$;

-- أي حساب جديد بيبقى طالب. تغيير الدور للإدارة فقط
create or replace function public.on_new_user() returns trigger
language plpgsql security definer set search_path = '' as
$$ begin
  insert into public.profiles (id, name)
  values (new.id, left(coalesce(nullif(trim(new.raw_user_meta_data->>'name'), ''), 'طالب'), 80))
  on conflict (id) do nothing;
  insert into public.contacts (id, email) values (new.id, coalesce(new.email, ''))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_new_user on auth.users;
create trigger on_new_user after insert on auth.users for each row execute function public.on_new_user();

-- ===== الصلاحيات =====
alter table public.profiles      enable row level security;
alter table public.contacts      enable row level security;
alter table public.subscriptions enable row level security;
alter table public.ratings       enable row level security;
alter table public.posts         enable row level security;
alter table public.videos        enable row level security;
alter table public.live          enable row level security;

revoke all on public.profiles, public.contacts, public.subscriptions, public.ratings,
  public.posts, public.videos, public.live from anon, authenticated;
grant select on public.profiles, public.contacts to authenticated;
grant update (name, photo_url) on public.profiles to authenticated;
-- شبكة أمان: لو التريجر اللي بيعمل البروفايل مااشتغلش، الحساب يقدر يعمل صفه بنفسه
grant insert (id, name) on public.profiles to authenticated;
grant select, insert, delete on public.subscriptions, public.posts, public.videos to authenticated;
grant select, insert, update, delete on public.ratings, public.live to authenticated;
grant all on public.profiles, public.contacts, public.subscriptions, public.ratings,
  public.posts, public.videos, public.live to service_role;
revoke execute on function public.teacher_stats() from anon, public;
grant execute on function public.teacher_stats() to authenticated;

-- ===== السياسات =====
drop policy if exists read_profiles on public.profiles;
create policy read_profiles on public.profiles for select to authenticated using (
  role in ('admin','teacher') or id = auth.uid() or public.my_role() = 'admin'
  or exists(select 1 from public.subscriptions s where s.student_id = profiles.id and s.teacher_id = auth.uid()));
drop policy if exists edit_self on public.profiles;
create policy edit_self on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists insert_self on public.profiles;
create policy insert_self on public.profiles for insert to authenticated
  with check (id = auth.uid() and role = 'student');

drop policy if exists read_contacts on public.contacts;
create policy read_contacts on public.contacts for select to authenticated
  using (id = auth.uid() or public.my_role() = 'admin');

drop policy if exists read_subs on public.subscriptions;
create policy read_subs on public.subscriptions for select to authenticated
  using (student_id = auth.uid() or teacher_id = auth.uid() or public.my_role() = 'admin');
drop policy if exists add_sub on public.subscriptions;
create policy add_sub on public.subscriptions for insert to authenticated
  with check (student_id = auth.uid() and public.my_role() = 'student' and public.is_teacher(teacher_id));
drop policy if exists del_sub on public.subscriptions;
create policy del_sub on public.subscriptions for delete to authenticated using (student_id = auth.uid());

drop policy if exists read_rating on public.ratings;
create policy read_rating on public.ratings for select to authenticated
  using (student_id = auth.uid() or public.my_role() = 'admin');
drop policy if exists add_rating on public.ratings;
create policy add_rating on public.ratings for insert to authenticated
  with check (student_id = auth.uid() and public.my_role() = 'student' and public.is_teacher(teacher_id));
drop policy if exists edit_rating on public.ratings;
create policy edit_rating on public.ratings for update to authenticated
  using (student_id = auth.uid())
  with check (student_id = auth.uid() and public.is_teacher(teacher_id));

drop policy if exists read_posts on public.posts;
create policy read_posts on public.posts for select to authenticated using (true);
drop policy if exists add_post on public.posts;
create policy add_post on public.posts for insert to authenticated
  with check (author_id = auth.uid() and public.my_role() in ('admin','teacher'));
drop policy if exists del_post on public.posts;
create policy del_post on public.posts for delete to authenticated
  using (author_id = auth.uid() or public.my_role() = 'admin');

drop policy if exists read_videos on public.videos;
create policy read_videos on public.videos for select to authenticated using (public.can_watch(teacher_id));
drop policy if exists add_video on public.videos;
create policy add_video on public.videos for insert to authenticated
  with check (teacher_id = auth.uid() and public.my_role() = 'teacher');
drop policy if exists del_video on public.videos;
create policy del_video on public.videos for delete to authenticated
  using (teacher_id = auth.uid() or public.my_role() = 'admin');

drop policy if exists read_live on public.live;
create policy read_live on public.live for select to authenticated using (public.can_watch(teacher_id));
drop policy if exists add_live on public.live;
create policy add_live on public.live for insert to authenticated
  with check (teacher_id = auth.uid() and public.my_role() = 'teacher');
drop policy if exists edit_live on public.live;
create policy edit_live on public.live for update to authenticated
  using (teacher_id = auth.uid()) with check (teacher_id = auth.uid());
drop policy if exists del_live on public.live;
create policy del_live on public.live for delete to authenticated
  using (teacher_id = auth.uid() or public.my_role() = 'admin');

-- ===== تخزين الفيديوهات (خاص) والصور الشخصية (عامة) =====
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('videos', 'videos', false, 52428800, array['video/*']),
  ('avatars', 'avatars', true, 1048576, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists video_upload on storage.objects;
create policy video_upload on storage.objects for insert to authenticated with check (
  bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text and public.my_role() = 'teacher');
drop policy if exists video_read on storage.objects;
create policy video_read on storage.objects for select to authenticated using (
  (bucket_id = 'videos' and exists(select 1 from public.videos v where v.path = name and public.can_watch(v.teacher_id)))
  or (bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text));
drop policy if exists video_delete on storage.objects;
create policy video_delete on storage.objects for delete to authenticated using (
  bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists avatar_add on storage.objects;
create policy avatar_add on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists avatar_edit on storage.objects;
create policy avatar_edit on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists avatar_read on storage.objects;
create policy avatar_read on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);


-- ===== ترقية: بيانات الطالب في التسجيل (نفس محتوى schema.patch-v2.sql) =====
-- ترقية سبورة: بيانات الطالب في التسجيل (تليفون، رقم احتياطي، الصف الدراسي)
-- آمنة تتشغّل أكتر من مرة، ومابتلمسش الصفوف القديمة (القيم بتفضل NULL / '').

alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists alt_phone text;
alter table public.profiles add column if not exists grade text not null default '';

-- تطبيع رقم التليفون المصري: 01xxxxxxxxx أو +20xxxxxxxxx
create or replace function public.norm_phone(p text) returns text
language sql immutable set search_path = '' as
$$ select case
     when p is null or trim(p) = '' then null
     when regexp_replace(p, '[^0-9]', '', 'g') ~ '^01[0125][0-9]{8}$'
       then regexp_replace(p, '[^0-9]', '', 'g')
     when regexp_replace(p, '[^0-9]', '', 'g') ~ '^201[0125][0-9]{8}$'
       then '0' || substr(regexp_replace(p, '[^0-9]', '', 'g'), 3)
     else null end $$;

alter table public.profiles drop constraint if exists profiles_phone_fmt;
alter table public.profiles add constraint profiles_phone_fmt
  check (phone is null or phone ~ '^01[0125][0-9]{8}$');
alter table public.profiles drop constraint if exists profiles_alt_phone_fmt;
alter table public.profiles add constraint profiles_alt_phone_fmt
  check (alt_phone is null or alt_phone ~ '^01[0125][0-9]{8}$');
alter table public.profiles drop constraint if exists profiles_grade_len;
alter table public.profiles add constraint profiles_grade_len
  check (char_length(grade) <= 40);

-- الحساب الجديد بياخد التليفون والصف من بيانات التسجيل
create or replace function public.on_new_user() returns trigger
language plpgsql security definer set search_path = '' as
$$ begin
  insert into public.profiles (id, name, phone, alt_phone, grade)
  values (
    new.id,
    left(coalesce(nullif(trim(new.raw_user_meta_data->>'name'), ''), 'طالب'), 80),
    public.norm_phone(new.raw_user_meta_data->>'phone'),
    public.norm_phone(new.raw_user_meta_data->>'alt_phone'),
    left(coalesce(new.raw_user_meta_data->>'grade', ''), 40)
  )
  on conflict (id) do nothing;
  insert into public.contacts (id, email) values (new.id, coalesce(new.email, ''))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_new_user on auth.users;
create trigger on_new_user after insert on auth.users for each row execute function public.on_new_user();

-- شبكة الأمان: لو التريجر مااشتغلش، الحساب يقدر يعمل صفه بنفسه
grant insert (id, name, phone, alt_phone, grade) on public.profiles to authenticated;

create index if not exists profiles_grade_idx on public.profiles (grade);
