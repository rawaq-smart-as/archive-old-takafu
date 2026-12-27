revoke all on public.tenants, public.tenant_members, public.invitations from anon, authenticated;
grant select on public.tenants, public.tenant_members, public.invitations to authenticated;

create table public.students (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null default public.my_tenant_id() references public.tenants(id) on delete cascade,
  teacher_id uuid not null default auth.uid(),
  student_ref text not null check (char_length(student_ref) between 1 and 100),
  name text not null check (char_length(btrim(name)) between 1 and 200),
  grade text not null default '',
  user_id uuid,
  created_at timestamptz not null default now(),
  unique (teacher_id, student_ref)
);
create index students_tenant_idx on public.students (tenant_id);
create index students_user_idx on public.students (user_id);

revoke all on public.students from anon, authenticated;
grant select on public.students to authenticated;
grant insert (student_ref, name, grade) on public.students to authenticated;
grant update (student_ref, name, grade) on public.students to authenticated;
grant all on public.students to service_role;

alter table public.students enable row level security;

create policy "Students visible to teacher, supervisor or self" on public.students
  for select to authenticated
  using (
    teacher_id = (select auth.uid())
    or user_id = (select auth.uid())
    or (tenant_id = (select public.my_tenant_id()) and (select public.my_role()) = 'supervisor')
  );

create policy "Teacher adds own students" on public.students
  for insert to authenticated
  with check (
    teacher_id = (select auth.uid())
    and tenant_id = (select public.my_tenant_id())
    and (select public.my_role()) in ('admin', 'teacher')
  );

create policy "Teacher edits own students" on public.students
  for update to authenticated
  using (teacher_id = (select auth.uid()) and (select public.my_role()) in ('admin', 'teacher'))
  with check (
    teacher_id = (select auth.uid())
    and tenant_id = (select public.my_tenant_id())
    and (select public.my_role()) in ('admin', 'teacher')
  );

alter table public.invitations add column email text;

drop function public.create_invitation(public.app_role, integer, text, text);
create function public.create_invitation(_type public.app_role, _days integer, _student_ref text, _note text, _email text)
returns public.invitations language plpgsql security definer set search_path = public as $$
declare
  _uid uuid := auth.uid();
  _me public.tenant_members;
  _row public.invitations;
  _mail text := nullif(lower(btrim(coalesce(_email, ''))), '');
begin
  if _uid is null then raise exception 'not_signed_in'; end if;
  select * into _me from public.tenant_members where user_id = _uid;
  if not found then raise exception 'no_tenant'; end if;
  if _days is null or _days < 1 or _days > 90 then raise exception 'bad_days'; end if;
  if _mail is not null and (_mail !~ '^\S+@\S+\.\S+$' or char_length(_mail) > 254) then raise exception 'bad_email'; end if;
  if _type in ('teacher', 'supervisor') then
    if _me.role <> 'admin' then raise exception 'forbidden'; end if;
    insert into public.invitations (type, tenant_id, created_by, expires_at, note, email)
      values (_type, _me.tenant_id, _uid, now() + make_interval(days => _days), left(coalesce(_note, ''), 200), _mail)
      returning * into _row;
  elsif _type = 'student' then
    if _me.role not in ('admin', 'teacher') then raise exception 'forbidden'; end if;
    if char_length(coalesce(_student_ref, '')) not between 1 and 100 then raise exception 'bad_student'; end if;
    insert into public.invitations (type, tenant_id, teacher_id, student_ref, created_by, expires_at, note, email)
      values ('student', _me.tenant_id, _uid, _student_ref, _uid, now() + make_interval(days => _days), left(coalesce(_note, ''), 200), _mail)
      returning * into _row;
  else
    raise exception 'forbidden';
  end if;
  return _row;
end $$;
revoke execute on function public.create_invitation(public.app_role, integer, text, text, text) from public, anon;
grant execute on function public.create_invitation(public.app_role, integer, text, text, text) to authenticated, service_role;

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
  if _inv.email is not null and _inv.email is distinct from lower(coalesce(auth.jwt() ->> 'email', '')) then
    raise exception 'invite_other_email';
  end if;
  if exists (select 1 from public.tenant_members where user_id = _uid) then raise exception 'already_member'; end if;
  insert into public.tenant_members (user_id, tenant_id, role, teacher_id, student_ref, full_name)
    values (_uid, _inv.tenant_id, _inv.type, _inv.teacher_id, _inv.student_ref, left(btrim(coalesce(_full_name, '')), 120));
  update public.invitations set status = 'used', used_by = _uid, used_at = now() where id = _inv.id;
  if _inv.type = 'teacher' then
    update public.teacher_backups set tenant_id = _inv.tenant_id where user_id = _uid and tenant_id is null;
  elsif _inv.type = 'student' then
    update public.students set user_id = _uid
     where teacher_id = _inv.teacher_id and student_ref = _inv.student_ref and user_id is null;
  end if;
  return _inv.type;
end $$;

do $$
declare
  a1 uuid := gen_random_uuid(); a2 uuid := gen_random_uuid(); a3 uuid := gen_random_uuid();
  b1 uuid := gen_random_uuid(); b3 uuid := gen_random_uuid(); s1 uuid := gen_random_uuid();
  ta uuid; tb uuid; n integer; ok boolean; r public.app_role; inv public.invitations; who uuid;
begin
  begin
    insert into public.tenants (name, created_by) values ('جهة أ', a1) returning id into ta;
    insert into public.tenants (name, created_by) values ('جهة ب', b1) returning id into tb;
    insert into public.tenant_members (user_id, tenant_id, role, full_name) values
      (a1, ta, 'admin', 'a1'), (a2, ta, 'teacher', 'a2'), (a3, ta, 'supervisor', 'a3'),
      (b1, tb, 'teacher', 'b1'), (b3, tb, 'supervisor', 'b3');
    set local role authenticated;

    perform set_config('request.jwt.claims', json_build_object('sub', a2, 'role', 'authenticated')::text, true);
    insert into public.students (student_ref, name, grade) values ('stu1', 'طالبة تجريبية', 'أول');
    ok := false; begin insert into public.students (student_ref, name, teacher_id) values ('x', 'x', a1); exception when insufficient_privilege then ok := true; end;
    if not ok then raise exception 'FAIL teacher spoofed teacher_id'; end if;
    ok := false; begin update public.students set user_id = a2; exception when insufficient_privilege then ok := true; end;
    if not ok then raise exception 'FAIL teacher set user_id'; end if;
    ok := false; begin insert into public.tenant_members (user_id, tenant_id, role) values (a2, tb, 'supervisor'); exception when insufficient_privilege then ok := true; end;
    if not ok then raise exception 'FAIL member self-insert'; end if;
    ok := false; begin update public.tenant_members set role = 'admin'; exception when insufficient_privilege then ok := true; end;
    if not ok then raise exception 'FAIL role self-update'; end if;
    inv := public.create_invitation('student', 7, 'stu1', '', 'girl@example.com');
    ok := false; begin update public.invitations set status = 'active'; exception when insufficient_privilege then ok := true; end;
    if not ok then raise exception 'FAIL invitation direct update'; end if;

    perform set_config('request.jwt.claims', json_build_object('sub', a1, 'role', 'authenticated')::text, true);
    insert into public.students (student_ref, name) values ('stu9', 'طالبة المديرة');
    select count(*) into n from public.students; if n <> 1 then raise exception 'FAIL a1 sees % students', n; end if;
    update public.students set name = 'x' where student_ref = 'stu1'; get diagnostics n = row_count;
    if n <> 0 then raise exception 'FAIL a1 edited a2 student'; end if;

    perform set_config('request.jwt.claims', json_build_object('sub', b1, 'role', 'authenticated')::text, true);
    insert into public.students (student_ref, name) values ('stu1', 'طالبة ب');
    select count(*) into n from public.students; if n <> 1 then raise exception 'FAIL b1 sees % students', n; end if;

    perform set_config('request.jwt.claims', json_build_object('sub', a3, 'role', 'authenticated')::text, true);
    select count(*) into n from public.students; if n <> 2 then raise exception 'FAIL a3 sees % students', n; end if;
    ok := false; begin insert into public.students (student_ref, name) values ('z', 'z'); exception when insufficient_privilege then ok := true; end;
    if not ok then raise exception 'FAIL supervisor inserted student'; end if;
    update public.students set name = 'x'; get diagnostics n = row_count;
    if n <> 0 then raise exception 'FAIL supervisor edited students'; end if;
    ok := false; begin delete from public.students; exception when insufficient_privilege then ok := true; end;
    if not ok then raise exception 'FAIL supervisor could delete'; end if;

    perform set_config('request.jwt.claims', json_build_object('sub', b3, 'role', 'authenticated')::text, true);
    select count(*) into n from public.students; if n <> 1 then raise exception 'FAIL b3 sees % students', n; end if;

    perform set_config('request.jwt.claims', json_build_object('sub', s1, 'role', 'authenticated', 'email', 'other@example.com')::text, true);
    ok := false; begin perform public.accept_invitation(inv.token, 's1'); exception when others then ok := sqlerrm = 'invite_other_email'; end;
    if not ok then raise exception 'FAIL wrong email accepted'; end if;
    perform set_config('request.jwt.claims', json_build_object('sub', s1, 'role', 'authenticated', 'email', 'Girl@Example.com')::text, true);
    r := public.accept_invitation(inv.token, 's1'); if r <> 'student' then raise exception 'FAIL student accept'; end if;
    select count(*) into n from public.students; if n <> 1 then raise exception 'FAIL student sees % rows', n; end if;
    select user_id into who from public.students; if who is distinct from s1 then raise exception 'FAIL student not linked'; end if;

    reset role;
    raise exception 'ISOLATION_OK';
  exception when others then
    if sqlerrm <> 'ISOLATION_OK' then raise; end if;
  end;
end $$;