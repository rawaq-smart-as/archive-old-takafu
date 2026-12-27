create type public.app_role as enum ('admin', 'supervisor', 'teacher', 'student');

create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  created_by uuid not null,
  created_at timestamptz not null default now()
);

create table public.tenant_members (
  user_id uuid primary key,
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  role public.app_role not null,
  teacher_id uuid,
  student_ref text,
  full_name text not null default '',
  created_at timestamptz not null default now()
);
create index tenant_members_tenant_idx on public.tenant_members (tenant_id, role);
create index tenant_members_teacher_idx on public.tenant_members (teacher_id);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  token text not null unique default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  type public.app_role not null check (type <> 'admin'),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  teacher_id uuid,
  student_ref text,
  note text not null default '',
  created_by uuid not null,
  expires_at timestamptz not null,
  status text not null default 'active' check (status in ('active', 'used', 'expired', 'revoked')),
  used_by uuid,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index invitations_tenant_idx on public.invitations (tenant_id, created_at desc);
create index invitations_teacher_idx on public.invitations (teacher_id);

grant select on public.tenants, public.tenant_members, public.invitations to authenticated;
grant all on public.tenants, public.tenant_members, public.invitations to service_role;

alter table public.tenants enable row level security;
alter table public.tenant_members enable row level security;
alter table public.invitations enable row level security;

create or replace function public.my_tenant_id()
returns uuid language sql stable security definer set search_path = public as $$
  select tenant_id from public.tenant_members where user_id = auth.uid()
$$;

create or replace function public.my_role()
returns public.app_role language sql stable security definer set search_path = public as $$
  select role from public.tenant_members where user_id = auth.uid()
$$;

revoke execute on function public.my_tenant_id() from public, anon;
revoke execute on function public.my_role() from public, anon;
grant execute on function public.my_tenant_id() to authenticated, service_role;
grant execute on function public.my_role() to authenticated, service_role;

create policy "Members read own tenant" on public.tenants
  for select to authenticated
  using (id = (select public.my_tenant_id()));

create policy "Members read permitted members" on public.tenant_members
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or teacher_id = (select auth.uid())
    or (
      tenant_id = (select public.my_tenant_id())
      and (select public.my_role()) in ('admin', 'supervisor')
      and role in ('admin', 'supervisor', 'teacher')
    )
  );

create policy "Invitations visible to their manager" on public.invitations
  for select to authenticated
  using (
    (type in ('teacher', 'supervisor')
      and tenant_id = (select public.my_tenant_id())
      and (select public.my_role()) = 'admin')
    or (type = 'student' and teacher_id = (select auth.uid()))
  );

-- نسخ المعلمات: الجهة تُسجَّل تلقائياً، والمشرفة والطالبة لا تحفظان.
alter table public.teacher_backups add column tenant_id uuid default public.my_tenant_id();
create index teacher_backups_tenant_idx on public.teacher_backups (tenant_id);
create index if not exists teacher_backups_user_saved_idx on public.teacher_backups (user_id, saved_at desc);

drop policy "Teacher adds own backups" on public.teacher_backups;
create policy "Teacher adds own backups" on public.teacher_backups
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and tenant_id is not distinct from (select public.my_tenant_id())
    and coalesce((select public.my_role())::text, 'teacher') in ('admin', 'teacher')
  );

create or replace function public.create_tenant(_name text, _full_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := auth.uid();
  _id uuid;
begin
  if _uid is null then raise exception 'not_signed_in'; end if;
  if exists (select 1 from public.tenant_members where user_id = _uid) then raise exception 'already_member'; end if;
  if char_length(btrim(coalesce(_name, ''))) not between 1 and 120 then raise exception 'bad_name'; end if;
  insert into public.tenants (name, created_by) values (btrim(_name), _uid) returning id into _id;
  insert into public.tenant_members (user_id, tenant_id, role, full_name)
    values (_uid, _id, 'admin', left(btrim(coalesce(_full_name, '')), 120));
  update public.teacher_backups set tenant_id = _id where user_id = _uid and tenant_id is null;
  return _id;
end $$;

create or replace function public.create_invitation(_type public.app_role, _days integer, _student_ref text, _note text)
returns public.invitations language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := auth.uid();
  _me public.tenant_members;
  _row public.invitations;
begin
  if _uid is null then raise exception 'not_signed_in'; end if;
  select * into _me from public.tenant_members where user_id = _uid;
  if not found then raise exception 'no_tenant'; end if;
  if _days is null or _days < 1 or _days > 90 then raise exception 'bad_days'; end if;
  if _type in ('teacher', 'supervisor') then
    if _me.role <> 'admin' then raise exception 'forbidden'; end if;
    insert into public.invitations (type, tenant_id, created_by, expires_at, note)
      values (_type, _me.tenant_id, _uid, now() + make_interval(days => _days), left(coalesce(_note, ''), 200))
      returning * into _row;
  elsif _type = 'student' then
    if _me.role not in ('admin', 'teacher') then raise exception 'forbidden'; end if;
    if char_length(coalesce(_student_ref, '')) not between 1 and 100 then raise exception 'bad_student'; end if;
    insert into public.invitations (type, tenant_id, teacher_id, student_ref, created_by, expires_at, note)
      values ('student', _me.tenant_id, _uid, _student_ref, _uid, now() + make_interval(days => _days), left(coalesce(_note, ''), 200))
      returning * into _row;
  else
    raise exception 'forbidden';
  end if;
  return _row;
end $$;

create or replace function public.revoke_invitation(_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := auth.uid();
  _me public.tenant_members;
begin
  if _uid is null then raise exception 'not_signed_in'; end if;
  select * into _me from public.tenant_members where user_id = _uid;
  if not found then raise exception 'no_tenant'; end if;
  update public.invitations set status = 'revoked'
   where id = _id and status = 'active'
     and ((type in ('teacher', 'supervisor') and tenant_id = _me.tenant_id and _me.role = 'admin')
       or (type = 'student' and teacher_id = _uid));
  if not found then raise exception 'forbidden'; end if;
end $$;

create or replace function public.invitation_preview(_token text)
returns table (tenant_name text, type public.app_role, state text)
language sql stable security definer set search_path = public as $$
  select t.name, i.type,
         case when i.status = 'active' and i.expires_at <= now() then 'expired' else i.status end
    from public.invitations i join public.tenants t on t.id = i.tenant_id
   where i.token = _token and char_length(_token) = 64
$$;

create or replace function public.accept_invitation(_token text, _full_name text)
returns public.app_role language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := auth.uid();
  _inv public.invitations;
begin
  if _uid is null then raise exception 'not_signed_in'; end if;
  select * into _inv from public.invitations where token = _token for update;
  if not found then raise exception 'invite_missing'; end if;
  if _inv.status <> 'active' then raise exception 'invite_%', _inv.status; end if;
  if _inv.expires_at <= now() then raise exception 'invite_expired'; end if;
  if exists (select 1 from public.tenant_members where user_id = _uid) then raise exception 'already_member'; end if;
  insert into public.tenant_members (user_id, tenant_id, role, teacher_id, student_ref, full_name)
    values (_uid, _inv.tenant_id, _inv.type, _inv.teacher_id, _inv.student_ref, left(btrim(coalesce(_full_name, '')), 120));
  update public.invitations set status = 'used', used_by = _uid, used_at = now() where id = _inv.id;
  if _inv.type = 'teacher' then
    update public.teacher_backups set tenant_id = _inv.tenant_id where user_id = _uid and tenant_id is null;
  end if;
  return _inv.type;
end $$;

create or replace function public.tenant_teacher_copies()
returns table (teacher_id uuid, full_name text, saved_at timestamptz, students integer, files integer)
language plpgsql stable security definer set search_path = public as $$
declare
  _me public.tenant_members;
begin
  select * into _me from public.tenant_members where user_id = auth.uid();
  if not found or _me.role <> 'supervisor' then raise exception 'forbidden'; end if;
  return query
    select m.user_id, m.full_name, b.saved_at, b.students, b.files
      from public.tenant_members m
      left join lateral (
        select tb.saved_at, tb.students, tb.files from public.teacher_backups tb
         where tb.user_id = m.user_id order by tb.saved_at desc limit 1
      ) b on true
     where m.tenant_id = _me.tenant_id and m.role in ('admin', 'teacher')
     order by m.full_name, m.user_id;
end $$;

create or replace function public.tenant_teacher_state(_teacher uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  _me public.tenant_members;
  _state jsonb;
begin
  select * into _me from public.tenant_members where user_id = auth.uid();
  if not found or _me.role <> 'supervisor' then raise exception 'forbidden'; end if;
  if not exists (select 1 from public.tenant_members
                  where user_id = _teacher and tenant_id = _me.tenant_id and role in ('admin', 'teacher')) then
    raise exception 'forbidden';
  end if;
  select tb.state into _state from public.teacher_backups tb
   where tb.user_id = _teacher order by tb.saved_at desc limit 1;
  return _state;
end $$;

create or replace function public.student_lessons()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  _me public.tenant_members;
  _state jsonb;
begin
  select * into _me from public.tenant_members where user_id = auth.uid();
  if not found or _me.role <> 'student' or _me.teacher_id is null then raise exception 'forbidden'; end if;
  select tb.state into _state from public.teacher_backups tb
   where tb.user_id = _me.teacher_id order by tb.saved_at desc limit 1;
  return coalesce((
    select jsonb_agg(l) from jsonb_array_elements(
      case when jsonb_typeof(_state -> 'customLessons') = 'array' then _state -> 'customLessons' else '[]'::jsonb end
    ) l
    where l ->> 'ownerId' is null or l ->> 'ownerId' = _me.student_ref
  ), '[]'::jsonb);
end $$;

revoke execute on function public.create_tenant(text, text) from public, anon;
revoke execute on function public.create_invitation(public.app_role, integer, text, text) from public, anon;
revoke execute on function public.revoke_invitation(uuid) from public, anon;
revoke execute on function public.accept_invitation(text, text) from public, anon;
revoke execute on function public.tenant_teacher_copies() from public, anon;
revoke execute on function public.tenant_teacher_state(uuid) from public, anon;
revoke execute on function public.student_lessons() from public, anon;
revoke execute on function public.invitation_preview(text) from public;
grant execute on function public.create_tenant(text, text) to authenticated, service_role;
grant execute on function public.create_invitation(public.app_role, integer, text, text) to authenticated, service_role;
grant execute on function public.revoke_invitation(uuid) to authenticated, service_role;
grant execute on function public.accept_invitation(text, text) to authenticated, service_role;
grant execute on function public.tenant_teacher_copies() to authenticated, service_role;
grant execute on function public.tenant_teacher_state(uuid) to authenticated, service_role;
grant execute on function public.student_lessons() to authenticated, service_role;
grant execute on function public.invitation_preview(text) to anon, authenticated, service_role;