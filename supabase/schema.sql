-- Run this file in Supabase SQL editor.
-- It creates tables and RLS policies for the MVP.

create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  join_code text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.companies add column if not exists join_code text;

create or replace function public.generate_join_code()
returns text
language sql
as $$
  select upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
$$;

alter table public.companies alter column join_code set default public.generate_join_code();
update public.companies set join_code = public.generate_join_code() where join_code is null;
create unique index if not exists idx_companies_join_code on public.companies(join_code);

create table if not exists public.memberships (
  id bigserial primary key,
  company_id uuid not null references public.companies(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'manager', 'member')),
  created_at timestamptz not null default now(),
  unique (company_id, user_id)
);

create table if not exists public.shifts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  worker_name text not null,
  shift_date date not null,
  shift_type text not null,
  overtime_hours numeric(6,2) not null default 0,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies(id) on delete cascade,
  shift_id uuid references public.shifts(id) on delete set null,
  area text not null,
  severity text not null default 'medium' check (severity in ('low', 'medium', 'high')),
  description text not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.report_attachments (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  file_path text not null,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_memberships_user_id on public.memberships(user_id);
create index if not exists idx_memberships_company_id on public.memberships(company_id);
create index if not exists idx_shifts_company_date on public.shifts(company_id, shift_date desc);
create index if not exists idx_reports_company_created on public.reports(company_id, created_at desc);

alter table public.companies enable row level security;
alter table public.memberships enable row level security;
alter table public.shifts enable row level security;
alter table public.reports enable row level security;
alter table public.report_attachments enable row level security;
alter table public.profiles enable row level security;

create or replace function public.current_user_is_owner_of_company(p_company_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.memberships m
    where m.company_id = p_company_id
      and m.user_id = auth.uid()
      and m.role = 'owner'
  );
$$;

drop policy if exists companies_select on public.companies;
create policy companies_select on public.companies
for select to authenticated
using (
  created_by = auth.uid()
  or id in (
    select m.company_id
    from public.memberships m
    where m.user_id = auth.uid()
  )
);

drop policy if exists companies_insert on public.companies;
create policy companies_insert on public.companies
for insert to authenticated
with check (created_by = auth.uid());

drop policy if exists companies_update on public.companies;
create policy companies_update on public.companies
for update to authenticated
using (
  id in (
    select m.company_id
    from public.memberships m
    where m.user_id = auth.uid()
      and m.role = 'owner'
  )
)
with check (
  id in (
    select m.company_id
    from public.memberships m
    where m.user_id = auth.uid()
      and m.role = 'owner'
  )
);

drop policy if exists memberships_select on public.memberships;
create policy memberships_select on public.memberships
for select to authenticated
using (
  user_id = auth.uid()
  or public.current_user_is_owner_of_company(company_id)
);

drop policy if exists memberships_insert on public.memberships;
create policy memberships_insert on public.memberships
for insert to authenticated
with check (
  user_id = auth.uid()
  and company_id in (
    select c.id
    from public.companies c
    where c.created_by = auth.uid()
  )
);

drop policy if exists memberships_update on public.memberships;
create policy memberships_update on public.memberships
for update to authenticated
using (
  public.current_user_is_owner_of_company(company_id)
)
with check (
  public.current_user_is_owner_of_company(company_id)
  and role in ('manager', 'member')
);

drop policy if exists shifts_select on public.shifts;
create policy shifts_select on public.shifts
for select to authenticated
using (
  company_id in (
    select m.company_id
    from public.memberships m
    where m.user_id = auth.uid()
  )
);

drop policy if exists shifts_insert on public.shifts;
create policy shifts_insert on public.shifts
for insert to authenticated
with check (
  created_by = auth.uid()
  and company_id in (
    select m.company_id
    from public.memberships m
    where m.user_id = auth.uid()
      and m.role in ('owner', 'manager')
  )
);

drop policy if exists shifts_update on public.shifts;
create policy shifts_update on public.shifts
for update to authenticated
using (
  company_id in (
    select m.company_id
    from public.memberships m
    where m.user_id = auth.uid()
      and m.role in ('owner', 'manager')
  )
)
with check (
  company_id in (
    select m.company_id
    from public.memberships m
    where m.user_id = auth.uid()
      and m.role in ('owner', 'manager')
  )
);

drop policy if exists shifts_delete on public.shifts;
create policy shifts_delete on public.shifts
for delete to authenticated
using (
  company_id in (
    select m.company_id
    from public.memberships m
    where m.user_id = auth.uid()
      and m.role in ('owner', 'manager')
  )
);

drop policy if exists reports_select on public.reports;
create policy reports_select on public.reports
for select to authenticated
using (
  company_id in (
    select m.company_id
    from public.memberships m
    where m.user_id = auth.uid()
  )
);

drop policy if exists reports_insert on public.reports;
create policy reports_insert on public.reports
for insert to authenticated
with check (
  created_by = auth.uid()
  and company_id in (
    select m.company_id
    from public.memberships m
    where m.user_id = auth.uid()
  )
);

drop policy if exists reports_delete on public.reports;
create policy reports_delete on public.reports
for delete to authenticated
using (
  company_id in (
    select m.company_id
    from public.memberships m
    where m.user_id = auth.uid()
      and m.role in ('owner', 'manager')
  )
);

drop policy if exists attachments_select on public.report_attachments;
create policy attachments_select on public.report_attachments
for select to authenticated
using (
  report_id in (
    select r.id
    from public.reports r
    where r.company_id in (
      select m.company_id
      from public.memberships m
      where m.user_id = auth.uid()
    )
  )
);

drop policy if exists attachments_insert on public.report_attachments;
create policy attachments_insert on public.report_attachments
for insert to authenticated
with check (
  uploaded_by = auth.uid()
  and report_id in (
    select r.id
    from public.reports r
    where r.company_id in (
      select m.company_id
      from public.memberships m
      where m.user_id = auth.uid()
    )
  )
);

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
for select to authenticated
using (
  user_id = auth.uid()
  or exists (
    select 1
    from public.memberships my_membership
    join public.memberships target_membership
      on target_membership.company_id = my_membership.company_id
    where my_membership.user_id = auth.uid()
      and target_membership.user_id = profiles.user_id
  )
);

drop policy if exists profiles_insert on public.profiles;
create policy profiles_insert on public.profiles
for insert to authenticated
with check (user_id = auth.uid());

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles
for update to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create or replace function public.join_company_by_code(p_join_code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid;
  v_company_id uuid;
begin
  v_user_id := auth.uid();
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select c.id
    into v_company_id
  from public.companies c
  where upper(c.join_code) = upper(trim(p_join_code))
  limit 1;

  if v_company_id is null then
    return null;
  end if;

  insert into public.memberships (company_id, user_id, role)
  values (v_company_id, v_user_id, 'member')
  on conflict (company_id, user_id) do nothing;

  return v_company_id;
end;
$$;

revoke all on function public.join_company_by_code(text) from public;
grant execute on function public.join_company_by_code(text) to authenticated;

-- Storage setup (run once):
-- 1) Create bucket named `report-photos` in Supabase Storage.
-- 2) Then run policy below.

insert into storage.buckets (id, name, public)
values ('report-photos', 'report-photos', false)
on conflict (id) do nothing;

drop policy if exists report_photos_read on storage.objects;
create policy report_photos_read on storage.objects
for select to authenticated
using (
  bucket_id = 'report-photos'
  and split_part(name, '/', 1) = auth.uid()::text
);

drop policy if exists report_photos_insert on storage.objects;
create policy report_photos_insert on storage.objects
for insert to authenticated
with check (
  bucket_id = 'report-photos'
  and split_part(name, '/', 1) = auth.uid()::text
);
