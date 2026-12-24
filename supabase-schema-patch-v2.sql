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
