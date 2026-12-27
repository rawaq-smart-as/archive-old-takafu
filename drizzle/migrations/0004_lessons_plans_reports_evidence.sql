create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['lessons', 'lesson_plans', 'reports', 'evidence'] loop
    execute format($f$
      create table public.%1$I (
        id uuid primary key default gen_random_uuid(),
        tenant_id uuid default public.my_tenant_id() references public.tenants(id) on delete set null,
        teacher_id uuid not null default auth.uid(),
        local_id text not null check (char_length(local_id) between 1 and 200),
        student_ref text,
        title text not null default '',
        data jsonb not null default '{}'::jsonb,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(),
        unique (teacher_id, local_id)
      )$f$, t);
    execute format('create index %I on public.%I (tenant_id)', t || '_tenant_idx', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.touch_updated_at()', t || '_touch', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant insert (local_id, student_ref, title, data) on public.%I to authenticated', t);
    execute format('grant update (local_id, student_ref, title, data) on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('alter table public.%I enable row level security', t);
    execute format($f$
      create policy "Teacher or tenant supervisor reads" on public.%1$I for select to authenticated
      using (
        teacher_id = (select auth.uid())
        or (tenant_id is not null and tenant_id = (select public.my_tenant_id()) and (select public.my_role()) = 'supervisor')
      )$f$, t);
    execute format($f$
      create policy "Teacher adds own rows" on public.%1$I for insert to authenticated
      with check (
        teacher_id = (select auth.uid())
        and tenant_id is not distinct from (select public.my_tenant_id())
        and coalesce((select public.my_role())::text, 'teacher') in ('admin', 'teacher')
      )$f$, t);
    execute format($f$
      create policy "Teacher edits own rows" on public.%1$I for update to authenticated
      using (teacher_id = (select auth.uid()))
      with check (
        teacher_id = (select auth.uid())
        and tenant_id is not distinct from (select public.my_tenant_id())
        and coalesce((select public.my_role())::text, 'teacher') in ('admin', 'teacher')
      )$f$, t);
  end loop;
end $$;

do $$
declare
  a1 uuid := gen_random_uuid(); a2 uuid := gen_random_uuid(); a3 uuid := gen_random_uuid();
  b1 uuid := gen_random_uuid(); b3 uuid := gen_random_uuid(); lone uuid := gen_random_uuid();
  ta uuid; tb uuid; n integer; ok boolean; t text;
begin
  begin
    insert into public.tenants (name, created_by) values ('جهة أ', a1) returning id into ta;
    insert into public.tenants (name, created_by) values ('جهة ب', b1) returning id into tb;
    insert into public.tenant_members (user_id, tenant_id, role, full_name) values
      (a1, ta, 'admin', 'a1'), (a2, ta, 'teacher', 'a2'), (a3, ta, 'supervisor', 'a3'),
      (b1, tb, 'teacher', 'b1'), (b3, tb, 'supervisor', 'b3');
    set local role authenticated;
    foreach t in array array['lessons', 'lesson_plans', 'reports', 'evidence'] loop
      perform set_config('request.jwt.claims', json_build_object('sub', a2, 'role', 'authenticated')::text, true);
      execute format('insert into public.%I (local_id, title) values (''x1'', ''خطة تجريبية'')', t);
      execute format('insert into public.%I (local_id, title) values (''x1'', ''معدّلة'') on conflict (teacher_id, local_id) do update set title = excluded.title', t);
      execute format('select count(*) from public.%I where title = ''معدّلة''', t) into n;
      if n <> 1 then raise exception 'FAIL % upsert', t; end if;
      ok := false; begin execute format('delete from public.%I', t); exception when insufficient_privilege then ok := true; end;
      if not ok then raise exception 'FAIL % teacher delete', t; end if;

      perform set_config('request.jwt.claims', json_build_object('sub', a1, 'role', 'authenticated')::text, true);
      execute format('select count(*) from public.%I', t) into n;
      if n <> 0 then raise exception 'FAIL % admin sees other teacher', t; end if;

      perform set_config('request.jwt.claims', json_build_object('sub', b1, 'role', 'authenticated')::text, true);
      execute format('select count(*) from public.%I', t) into n;
      if n <> 0 then raise exception 'FAIL % tenant B teacher sees A', t; end if;
      execute format('update public.%I set title = ''hack''', t); get diagnostics n = row_count;
      if n <> 0 then raise exception 'FAIL % cross update', t; end if;

      perform set_config('request.jwt.claims', json_build_object('sub', b3, 'role', 'authenticated')::text, true);
      execute format('select count(*) from public.%I', t) into n;
      if n <> 0 then raise exception 'FAIL % tenant B supervisor sees A', t; end if;

      perform set_config('request.jwt.claims', json_build_object('sub', a3, 'role', 'authenticated')::text, true);
      execute format('select count(*) from public.%I', t) into n;
      if n <> 1 then raise exception 'FAIL % supervisor read %', t, n; end if;
      ok := false; begin execute format('insert into public.%I (local_id) values (''s'')', t); exception when insufficient_privilege then ok := true; end;
      if not ok then raise exception 'FAIL % supervisor insert', t; end if;
      execute format('update public.%I set title = ''hack''', t); get diagnostics n = row_count;
      if n <> 0 then raise exception 'FAIL % supervisor update', t; end if;

      perform set_config('request.jwt.claims', json_build_object('sub', lone, 'role', 'authenticated')::text, true);
      execute format('insert into public.%I (local_id) values (''mine'')', t);
      execute format('select count(*) from public.%I', t) into n;
      if n <> 1 then raise exception 'FAIL % lone teacher', t; end if;
    end loop;
    reset role;
    raise exception 'ISOLATION_OK';
  exception when others then
    if sqlerrm <> 'ISOLATION_OK' then raise; end if;
  end;
end $$;