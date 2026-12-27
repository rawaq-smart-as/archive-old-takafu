do $$
declare
  a1 uuid := gen_random_uuid(); a2 uuid := gen_random_uuid(); a3 uuid := gen_random_uuid();
  b1 uuid := gen_random_uuid(); b3 uuid := gen_random_uuid();
  c1 uuid := gen_random_uuid(); s1 uuid := gen_random_uuid();
  ta uuid; tb uuid; n integer; ok boolean; r public.app_role; j jsonb; tid uuid;
  inv public.invitations; inv2 public.invitations;
begin
  begin
    insert into public.tenants (name, created_by) values ('جهة أ', a1) returning id into ta;
    insert into public.tenants (name, created_by) values ('جهة ب', b1) returning id into tb;
    insert into public.tenant_members (user_id, tenant_id, role, full_name) values
      (a1, ta, 'admin', 'a1'), (a2, ta, 'teacher', 'a2'), (a3, ta, 'supervisor', 'a3'),
      (b1, tb, 'teacher', 'b1'), (b3, tb, 'supervisor', 'b3');
    insert into public.teacher_backups (user_id, tenant_id, state, students, files) values
      (a1, ta, '{"customLessons":[]}', 1, 0),
      (a2, ta, '{"customLessons":[{"id":"x","ownerId":null},{"id":"y","ownerId":"stu1"},{"id":"z","ownerId":"stu2"}],"students":[{"id":"stu1"},{"id":"stu2"}]}', 2, 0),
      (b1, tb, '{"customLessons":[]}', 3, 0);

    set local role authenticated;

    -- معلمة a2
    perform set_config('request.jwt.claims', json_build_object('sub', a2, 'role', 'authenticated')::text, true);
    select count(*) into n from public.teacher_backups; if n <> 1 then raise exception 'FAIL a2 backups %', n; end if;
    select count(*) into n from public.tenants; if n <> 1 then raise exception 'FAIL a2 tenants %', n; end if;
    select count(*) into n from public.tenant_members; if n <> 1 then raise exception 'FAIL a2 members %', n; end if;
    ok := false; begin perform public.tenant_teacher_state(a1); exception when others then ok := sqlerrm = 'forbidden'; end;
    if not ok then raise exception 'FAIL a2 read a1 state'; end if;
    ok := false; begin perform public.create_invitation('teacher', 7, null, ''); exception when others then ok := sqlerrm = 'forbidden'; end;
    if not ok then raise exception 'FAIL a2 created teacher invite'; end if;
    inv := public.create_invitation('student', 7, 'stu1', '');
    if char_length(inv.token) <> 64 then raise exception 'FAIL token length'; end if;

    -- مديرة الجهة a1
    perform set_config('request.jwt.claims', json_build_object('sub', a1, 'role', 'authenticated')::text, true);
    select count(*) into n from public.teacher_backups; if n <> 1 then raise exception 'FAIL a1 backups %', n; end if;
    select count(*) into n from public.invitations; if n <> 0 then raise exception 'FAIL a1 sees student invite'; end if;
    inv2 := public.create_invitation('teacher', 7, null, '');
    ok := false; begin perform public.tenant_teacher_copies(); exception when others then ok := sqlerrm = 'forbidden'; end;
    if not ok then raise exception 'FAIL admin read copies'; end if;
    ok := false; begin perform public.revoke_invitation(inv.id); exception when others then ok := sqlerrm = 'forbidden'; end;
    if not ok then raise exception 'FAIL a1 revoked a2 invite'; end if;

    -- معلمة الجهة ب
    perform set_config('request.jwt.claims', json_build_object('sub', b1, 'role', 'authenticated')::text, true);
    select count(*) into n from public.teacher_backups; if n <> 1 then raise exception 'FAIL b1 backups %', n; end if;
    select count(*) into n from public.tenants where id = ta; if n <> 0 then raise exception 'FAIL b1 sees tenant A'; end if;
    select count(*) into n from public.tenant_members where tenant_id = ta; if n <> 0 then raise exception 'FAIL b1 sees members A'; end if;
    select count(*) into n from public.invitations; if n <> 0 then raise exception 'FAIL b1 sees invites'; end if;

    -- مشرفة الجهة أ
    perform set_config('request.jwt.claims', json_build_object('sub', a3, 'role', 'authenticated')::text, true);
    select count(*) into n from public.tenant_teacher_copies(); if n <> 2 then raise exception 'FAIL a3 copies %', n; end if;
    j := public.tenant_teacher_state(a2); if j is null then raise exception 'FAIL a3 state a2'; end if;
    ok := false; begin perform public.tenant_teacher_state(b1); exception when others then ok := sqlerrm = 'forbidden'; end;
    if not ok then raise exception 'FAIL a3 read tenant B'; end if;
    select count(*) into n from public.teacher_backups; if n <> 0 then raise exception 'FAIL a3 direct backups %', n; end if;
    select count(*) into n from public.tenant_members; if n <> 3 then raise exception 'FAIL a3 members %', n; end if;
    ok := false; begin insert into public.teacher_backups (state) values ('{}'); exception when insufficient_privilege then ok := true; end;
    if not ok then raise exception 'FAIL supervisor wrote backup'; end if;

    -- مشرفة الجهة ب
    perform set_config('request.jwt.claims', json_build_object('sub', b3, 'role', 'authenticated')::text, true);
    select count(*) into n from public.tenant_teacher_copies(); if n <> 1 then raise exception 'FAIL b3 copies %', n; end if;

    -- معلمة جديدة تقبل الدعوة
    perform set_config('request.jwt.claims', json_build_object('sub', c1, 'role', 'authenticated')::text, true);
    r := public.accept_invitation(inv2.token, 'c1'); if r <> 'teacher' then raise exception 'FAIL accept role'; end if;
    if public.my_tenant_id() <> ta then raise exception 'FAIL c1 tenant'; end if;
    insert into public.teacher_backups (state) values ('{}');
    select tenant_id into tid from public.teacher_backups; if tid is distinct from ta then raise exception 'FAIL c1 backup tenant'; end if;
    ok := false; begin insert into public.teacher_backups (state, tenant_id) values ('{}', tb); exception when insufficient_privilege then ok := true; end;
    if not ok then raise exception 'FAIL tenant spoof'; end if;
    select count(*) into n from public.teacher_backups; if n <> 1 then raise exception 'FAIL c1 backups %', n; end if;

    -- طالبة
    perform set_config('request.jwt.claims', json_build_object('sub', s1, 'role', 'authenticated')::text, true);
    ok := false; begin perform public.accept_invitation(inv2.token, 's1'); exception when others then ok := sqlerrm = 'invite_used'; end;
    if not ok then raise exception 'FAIL invite reused'; end if;
    r := public.accept_invitation(inv.token, 's1'); if r <> 'student' then raise exception 'FAIL student role'; end if;
    j := public.student_lessons(); if jsonb_array_length(j) <> 2 then raise exception 'FAIL student lessons %', j; end if;
    select count(*) into n from public.teacher_backups; if n <> 0 then raise exception 'FAIL student backups'; end if;
    select count(*) into n from public.tenant_members; if n <> 1 then raise exception 'FAIL student members %', n; end if;
    ok := false; begin insert into public.teacher_backups (state) values ('{}'); exception when insufficient_privilege then ok := true; end;
    if not ok then raise exception 'FAIL student wrote backup'; end if;

    reset role;
    raise exception 'ISOLATION_OK';
  exception when others then
    if sqlerrm <> 'ISOLATION_OK' then raise; end if;
  end;
end $$;