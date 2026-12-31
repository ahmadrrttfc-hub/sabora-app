-- ترقية «حصة»: دور «الأدمن» (staff) — الإدارة هي اللي بتعمله الحساب وتحدد مدرسينه وصلاحياته
-- كل الأوامر هنا آمنة تتشغّل أكتر من مرة، ومابتلمسش أي بيانات أو سياسات شغالة إلا بالإضافة.
-- شغّلها مرة واحدة في Supabase > SQL Editor.

-- ===== 1) الدور الجديد + إيقاف الحساب =====
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('admin','teacher','student','staff'));

alter table public.profiles add column if not exists suspended boolean not null default false;

-- ===== 2) جدول صلاحيات الأدمن =====
-- كل صف = مدرس مسموح للأدمن ده، وصلاحياته عليه.
create table if not exists public.staff_grants (
  staff_id uuid not null references public.profiles(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  can_videos boolean not null default false,
  can_exams boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (staff_id, teacher_id)
);
create index if not exists staff_grants_teacher_idx on public.staff_grants (teacher_id);

alter table public.staff_grants enable row level security;
revoke all on public.staff_grants from anon, authenticated;
grant select on public.staff_grants to authenticated;
grant all on public.staff_grants to service_role;

drop policy if exists read_staff_grants on public.staff_grants;
create policy read_staff_grants on public.staff_grants for select to authenticated
  using (staff_id = auth.uid() or public.my_role() = 'admin');

-- ===== 3) الدوال المساعدة =====
-- staff_can: هل الأدمن الحالي مسموح له بالمدرس ده في الصلاحية دي؟
create or replace function public.staff_can(p_teacher uuid, p_cap text)
returns boolean language sql stable security definer set search_path = '' as
$$ select exists(
     select 1
       from public.staff_grants g
       join public.profiles s on s.id = g.staff_id
      where g.staff_id = auth.uid()
        and g.teacher_id = p_teacher
        and g.active
        and s.role = 'staff'
        and not s.suspended
        and case p_cap
              when 'videos' then g.can_videos
              when 'exams'  then g.can_exams
              else false
            end
   ) $$;

-- مسار ملف الفيديو: اسم الفولدر لازم يبقى مدرس مسموح للأدمن ده
create or replace function public.staff_path_ok(p_name text)
returns boolean language sql stable security definer set search_path = '' as
$$ select case
     when (storage.foldername(p_name))[1] ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       then public.staff_can(((storage.foldername(p_name))[1])::uuid, 'videos')
     else false end $$;

-- التحقق + التنفيذ باسم المدرس (مستخدمة جوه الدوال اللي تحت بس)
create or replace function public.staff_require(p_teacher uuid, p_cap text)
returns void language plpgsql stable security definer set search_path = '' as
$$ begin
     if auth.uid() is null then raise exception 'سجّل الدخول الأول'; end if;
     if not public.staff_can(p_teacher, p_cap) then raise exception 'مالكش صلاحية على المدرس ده'; end if;
   end $$;

create or replace function public.staff_become(p_teacher uuid)
returns void language plpgsql security definer set search_path = '' as
$$ begin
     perform set_config('request.jwt.claim.sub', p_teacher::text, true);
     perform set_config('request.jwt.claims',
       jsonb_build_object('sub', p_teacher, 'role', 'authenticated')::text, true);
   end $$;

revoke all on function public.staff_become(uuid) from public;
revoke all on function public.staff_require(uuid, text) from public;

-- ===== 4) الفيديوهات: الأدمن يرفع/يعدّل/يحذف لفيديو المدرس المسموح له =====
drop policy if exists add_video on public.videos;
create policy add_video on public.videos for insert to authenticated
  with check ((teacher_id = auth.uid() and public.my_role() = 'teacher')
              or public.staff_can(teacher_id, 'videos'));

drop policy if exists read_videos on public.videos;
create policy read_videos on public.videos for select to authenticated
  using (teacher_id = auth.uid() or public.my_role() = 'admin'
         or public.can_watch_video(teacher_id, grade) or public.staff_can(teacher_id, 'videos'));

drop policy if exists edit_video on public.videos;
create policy edit_video on public.videos for update to authenticated
  using (teacher_id = auth.uid() or public.my_role() = 'admin' or public.staff_can(teacher_id, 'videos'))
  with check (teacher_id = auth.uid() or public.my_role() = 'admin' or public.staff_can(teacher_id, 'videos'));

drop policy if exists edit_video_grade on public.videos;
create policy edit_video_grade on public.videos for update to authenticated
  using (teacher_id = auth.uid() or public.my_role() = 'admin' or public.staff_can(teacher_id, 'videos'))
  with check (teacher_id = auth.uid() or public.my_role() = 'admin' or public.staff_can(teacher_id, 'videos'));

drop policy if exists del_video on public.videos;
create policy del_video on public.videos for delete to authenticated
  using (teacher_id = auth.uid() or public.my_role() = 'admin' or public.staff_can(teacher_id, 'videos'));

-- ملفات التخزين: نفس الصلاحية على فولدر المدرس
drop policy if exists video_upload on storage.objects;
create policy video_upload on storage.objects for insert to authenticated with check (
  bucket_id = 'videos' and (
    ((storage.foldername(name))[1] = auth.uid()::text and public.my_role() = 'teacher')
    or (public.my_role() = 'staff' and public.staff_path_ok(name))
  ));

drop policy if exists video_read on storage.objects;
create policy video_read on storage.objects for select to authenticated using (
  (bucket_id = 'videos' and exists(select 1 from public.videos v where v.path = name and public.can_watch_video(v.teacher_id, v.grade)))
  or (bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text)
  or (bucket_id = 'videos' and public.my_role() = 'admin')
  or (bucket_id = 'videos' and public.my_role() = 'staff' and public.staff_path_ok(name)));

drop policy if exists video_delete on storage.objects;
create policy video_delete on storage.objects for delete to authenticated using (
  (bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text)
  or (bucket_id = 'videos' and public.my_role() = 'admin')
  or (bucket_id = 'videos' and public.my_role() = 'staff' and public.staff_path_ok(name)));

-- ===== 5) الامتحانات: الأدمن يعمل/يفتح/يشوف نتايج/يحذف امتحان للمدرس المسموح له =====
-- الدوال دي بتتحقق من الصلاحية الأول، وبعدها بتنفّذ نفس دالة المدرس الأصلية زي ما هي.
create or replace function public.staff_exam_list() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare g record; v_all jsonb := '[]'::jsonb;
begin
  if auth.uid() is null then raise exception 'سجّل الدخول الأول'; end if;
  for g in select teacher_id from public.staff_grants
            where staff_id = auth.uid() and active and can_exams
  loop
    perform public.staff_become(g.teacher_id);
    v_all := v_all || coalesce(public.exam_list(), '[]'::jsonb);
  end loop;
  return v_all;
end $$;

create or replace function public.staff_exam_save(p_teacher uuid, p_title text, p_grade text,
  p_duration integer, p_questions jsonb, p_open_hours integer default 24,
  p_starts_at timestamptz default null)
returns uuid language plpgsql security definer set search_path = '' as $$
begin
  perform public.staff_require(p_teacher, 'exams');
  perform public.staff_become(p_teacher);
  return public.exam_save(p_title, p_grade, p_duration, p_questions, p_open_hours, p_starts_at);
end $$;

create or replace function public.staff_exam_toggle(p_exam uuid, p_open boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_t uuid;
begin
  select teacher_id into v_t from public.exams where id = p_exam;
  if v_t is null then raise exception 'الامتحان مش موجود'; end if;
  perform public.staff_require(v_t, 'exams');
  perform public.staff_become(v_t);
  return public.exam_toggle(p_exam, p_open);
end $$;

create or replace function public.staff_exam_results(p_exam uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_t uuid;
begin
  select teacher_id into v_t from public.exams where id = p_exam;
  if v_t is null then raise exception 'الامتحان مش موجود'; end if;
  perform public.staff_require(v_t, 'exams');
  perform public.staff_become(v_t);
  return public.exam_results(p_exam);
end $$;

create or replace function public.staff_exam_delete(p_exam uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_t uuid;
begin
  select teacher_id into v_t from public.exams where id = p_exam;
  if v_t is null then raise exception 'الامتحان مش موجود'; end if;
  perform public.staff_require(v_t, 'exams');
  perform public.staff_become(v_t);
  return public.exam_delete(p_exam);
end $$;

-- ===== 6) دوال الإدارة: ترقية حساب لأدمن، حفظ صلاحياته، إيقافه =====
create or replace function public.staff_set_grants(p_staff uuid, p_grants jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare it jsonb; v_t text;
begin
  if auth.uid() is null or public.my_role() <> 'admin' then raise exception 'للإدارة فقط'; end if;
  if not exists(select 1 from public.profiles where id = p_staff and role = 'staff') then
    raise exception 'الحساب ده مش أدمن';
  end if;
  delete from public.staff_grants where staff_id = p_staff;
  if p_grants is not null and jsonb_typeof(p_grants) = 'array' then
    for it in select * from jsonb_array_elements(p_grants) loop
      v_t := coalesce(it->>'teacher_id','');
      if v_t ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
         and exists(select 1 from public.profiles where id = v_t::uuid and role = 'teacher') then
        insert into public.staff_grants (staff_id, teacher_id, can_videos, can_exams)
        values (p_staff, v_t::uuid,
                coalesce((it->>'videos')::boolean, false),
                coalesce((it->>'exams')::boolean, false))
        on conflict (staff_id, teacher_id) do update
          set can_videos = excluded.can_videos, can_exams = excluded.can_exams, active = true;
      end if;
    end loop;
  end if;
end $$;

-- ترقية حساب جديد (اتعمل من صفحة الإدارة) لأدمن + حفظ صلاحياته في خطوة واحدة
create or replace function public.staff_promote(p_email text, p_grants jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_role text;
begin
  if auth.uid() is null or public.my_role() <> 'admin' then raise exception 'للإدارة فقط'; end if;
  select p.id, p.role into v_id, v_role
    from public.profiles p
    join public.contacts c on c.id = p.id
    join auth.users u on u.id = p.id
   where lower(c.email) = lower(btrim(coalesce(p_email,'')))
     and u.created_at > now() - interval '1 hour'
   order by u.created_at desc
   limit 1;
  if v_id is null then raise exception 'الحساب الجديد مش موجود — أضفه الأول من نفس الصفحة'; end if;
  if v_role <> 'student' then raise exception 'الإيميل ده لحساب قديم — استخدم إيميل تاني'; end if;
  update public.profiles set role = 'staff', suspended = false where id = v_id;
  perform public.staff_set_grants(v_id, p_grants);
  return v_id;
end $$;

create or replace function public.staff_suspend(p_id uuid, p_on boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or public.my_role() <> 'admin' then raise exception 'للإدارة فقط'; end if;
  if not exists(select 1 from public.profiles where id = p_id and role = 'staff') then
    raise exception 'الحساب ده مش أدمن';
  end if;
  update public.profiles set suspended = coalesce(p_on, false) where id = p_id;
  return true;
end $$;

-- ===== 7) الصلاحيات على الدوال =====
revoke execute on function public.staff_can(uuid, text) from anon;
revoke execute on function public.staff_path_ok(text) from anon;
revoke execute on function public.staff_exam_list() from anon;
revoke execute on function public.staff_exam_save(uuid, text, text, integer, jsonb, integer, timestamptz) from anon;
revoke execute on function public.staff_exam_toggle(uuid, boolean) from anon;
revoke execute on function public.staff_exam_results(uuid) from anon;
revoke execute on function public.staff_exam_delete(uuid) from anon;
revoke execute on function public.staff_set_grants(uuid, jsonb) from anon;
revoke execute on function public.staff_promote(text, jsonb) from anon;
revoke execute on function public.staff_suspend(uuid, boolean) from anon;

grant execute on function public.staff_can(uuid, text) to authenticated;
grant execute on function public.staff_path_ok(text) to authenticated;
grant execute on function public.staff_exam_list() to authenticated;
grant execute on function public.staff_exam_save(uuid, text, text, integer, jsonb, integer, timestamptz) to authenticated;
grant execute on function public.staff_exam_toggle(uuid, boolean) to authenticated;
grant execute on function public.staff_exam_results(uuid) to authenticated;
grant execute on function public.staff_exam_delete(uuid) to authenticated;
grant execute on function public.staff_set_grants(uuid, jsonb) to authenticated;
grant execute on function public.staff_promote(text, jsonb) to authenticated;
grant execute on function public.staff_suspend(uuid, boolean) to authenticated;

-- ===== 8) الأدمن مايشوفش غير مدرسينه =====
-- نفس سياسة قراءة البروفايلات زي ما هي للطلاب والمدرسين والإدارة،
-- والفرق الوحيد: حساب «أدمن» ميشوفش بروفايل مدرس مش متسجل له.
create or replace function public.staff_has_any(p_teacher uuid)
returns boolean language sql stable security definer set search_path = '' as
$$ select exists(
     select 1 from public.staff_grants g
       join public.profiles s on s.id = g.staff_id
      where g.staff_id = auth.uid()
        and g.teacher_id = p_teacher
        and g.active
        and s.role = 'staff'
        and not s.suspended
   ) $$;

drop policy if exists read_profiles on public.profiles;
create policy read_profiles on public.profiles for select to authenticated using (
  id = auth.uid()
  or public.my_role() = 'admin'
  or role = 'admin'
  or (role = 'teacher' and (public.my_role() is distinct from 'staff' or public.staff_has_any(id)))
  or exists(select 1 from public.subscriptions s
             where s.student_id = profiles.id and s.teacher_id = auth.uid())
);

revoke execute on function public.staff_has_any(uuid) from anon;
grant execute on function public.staff_has_any(uuid) to authenticated;
