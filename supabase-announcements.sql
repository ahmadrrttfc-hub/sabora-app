-- إعلانات المنصة (بانر في الصفحة الرئيسية) — شغّله مرة واحدة في Supabase > SQL Editor
-- آمن يتشغّل أكتر من مرة، وإضافي بالكامل: مابيلمسش أي جدول أو دور أو سياسة شغالة.
-- الإدارة بس بتكتب/تعدّل/تحذف. القراءة حسب الجمهور (طلاب/مدرسين/الكل) + الفترة + إنه مفعّل.

-- ===== 1) الجدول =====
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 120),
  body text not null check (char_length(body) between 1 and 2000),
  image_url text check (image_url is null or image_url like 'https://%'),
  link_url text check (link_url is null or link_url like 'https://%'),
  audience text not null default 'all' check (audience in ('students','teachers','all')),
  active boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  created_by uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint announcements_window check (ends_at is null or starts_at is null or ends_at > starts_at)
);
create index if not exists announcements_live_idx on public.announcements (active, starts_at, ends_at);

-- ===== 2) updated_at أوتوماتيك =====
create or replace function public.announcements_touch() returns trigger
language plpgsql set search_path = '' as
$$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists announcements_touch on public.announcements;
create trigger announcements_touch before update on public.announcements
  for each row execute function public.announcements_touch();

-- ===== 3) الصلاحيات + RLS =====
alter table public.announcements enable row level security;
revoke all on public.announcements from anon, authenticated;
grant select, insert, update, delete on public.announcements to authenticated;
grant all on public.announcements to service_role;

-- القراءة: الإدارة تشوف الكل (عشان صفحة الإدارة)، والباقي حسب الجمهور والفترة والحالة
drop policy if exists read_announcements on public.announcements;
create policy read_announcements on public.announcements for select to authenticated using (
  public.my_role() = 'admin'
  or (
    active
    and (starts_at is null or starts_at <= now())
    and (ends_at is null or ends_at >= now())
    and (
      audience = 'all'
      or (audience = 'students' and public.my_role() = 'student')
      or (audience = 'teachers' and public.my_role() in ('teacher','staff'))
    )
  )
);

-- الكتابة: الإدارة بس
drop policy if exists add_announcement on public.announcements;
create policy add_announcement on public.announcements for insert to authenticated
  with check (public.my_role() = 'admin');

drop policy if exists edit_announcement on public.announcements;
create policy edit_announcement on public.announcements for update to authenticated
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

drop policy if exists del_announcement on public.announcements;
create policy del_announcement on public.announcements for delete to authenticated
  using (public.my_role() = 'admin');

-- ===== 4) صور الإعلانات: بكت عام للقراءة، والكتابة للإدارة بس =====
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('announcements', 'announcements', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- البكت عام، فالقراءة بتحصل من اللينك العام (public URL) ومش محتاجة سياسة SELECT.
-- سياسة SELECT واسعة على storage.objects بتخلي أي عميل يقدر يسرد كل الملفات، فمش بنعملها.
drop policy if exists ann_img_read on storage.objects;

drop policy if exists ann_img_add on storage.objects;
create policy ann_img_add on storage.objects for insert to authenticated
  with check (bucket_id = 'announcements' and public.my_role() = 'admin');

drop policy if exists ann_img_edit on storage.objects;
create policy ann_img_edit on storage.objects for update to authenticated
  using (bucket_id = 'announcements' and public.my_role() = 'admin')
  with check (bucket_id = 'announcements' and public.my_role() = 'admin');

drop policy if exists ann_img_del on storage.objects;
create policy ann_img_del on storage.objects for delete to authenticated
  using (bucket_id = 'announcements' and public.my_role() = 'admin');
