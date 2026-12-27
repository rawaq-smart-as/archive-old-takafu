/**
 * الجهات والدعوات بحساب المستخدمة: كل قراءة وكتابة تمر بقواعد العزل في قاعدة البيانات.
 * يستورده المسار فقط، لا المكوّنات.
 */
import { useEffect, useMemo, useState } from "react";

import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";

import { SEED_LESSONS } from "./lessons";
import { normalizeState } from "./store";
import { teamError, validToken } from "./teamRules";
import type { Invitation, InviteState, InviteType, TeamApi } from "./teamRules";
import type { Lesson } from "./types";

function authMessage(message: string): string {
  if (/invalid login/i.test(message)) return "البريد أو كلمة المرور غير صحيحة.";
  if (/not confirmed/i.test(message)) return "البريد لم يُؤكَّد بعد. افتحي رسالة التأكيد في بريدكِ ثم سجّلي الدخول.";
  if (/already registered|already been registered/i.test(message)) return "لهذا البريد حساب سابق. اختاري «تسجيل الدخول».";
  if (/password/i.test(message)) return "كلمة المرور ضعيفة أو قصيرة. اختاري كلمة أطول (8 أحرف على الأقل) وغير شائعة.";
  if (/rate|too many/i.test(message)) return "محاولات كثيرة. انتظري قليلاً ثم أعيدي المحاولة.";
  return "تعذّر الدخول الآن. تأكدي من الإنترنت ثم أعيدي المحاولة.";
}

interface InvitationRow {
  id: string;
  token: string;
  type: string;
  note: string;
  status: string;
  expires_at: string;
  created_at: string;
}

function toInvitation(row: InvitationRow): Invitation {
  return {
    id: row.id,
    token: row.token,
    type: row.type as InviteType,
    note: row.note,
    status: row.status as InviteState,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
  };
}

const INVITE_COLUMNS = "id, token, type, note, status, expires_at, created_at";

export function useTeam(): TeamApi {
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!live) return;
      setEmail(data.session?.user.email ?? null);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      setEmail(session?.user.email ?? null);
    });
    return () => {
      live = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return useMemo<TeamApi>(
    () => ({
      ready,
      email,
      signIn: async (mail, password) => {
        const { error } = await supabase.auth.signInWithPassword({ email: mail, password });
        return error ? authMessage(error.message) : null;
      },
      signUp: async (mail, password, returnPath) => {
        const { data, error } = await supabase.auth.signUp({
          email: mail,
          password,
          options: { emailRedirectTo: `${window.location.origin}${returnPath}` },
        });
        if (error) return { error: authMessage(error.message), confirm: false };
        return { error: null, confirm: !data.session };
      },
      google: async (returnPath) => {
        const result = await lovable.auth.signInWithOAuth("google", {
          redirect_uri: `${window.location.origin}${returnPath}`,
        });
        return result.error ? "تعذّر الدخول بحساب Google. أعيدي المحاولة." : null;
      },
      emailLink: async (mail, returnPath) => {
        const { error } = await supabase.auth.signInWithOtp({
          email: mail,
          options: { emailRedirectTo: `${window.location.origin}${returnPath}`, shouldCreateUser: false },
        });
        return error ? authMessage(error.message) : null;
      },
      signOut: async () => {
        await supabase.auth.signOut();
      },
      membership: async () => {
        const user = (await supabase.auth.getUser()).data.user;
        if (!user) return null;
        const { data, error } = await supabase
          .from("tenant_members")
          .select("role, full_name, tenant_id")
          .eq("user_id", user.id)
          .maybeSingle();
        if (error) throw error;
        if (!data) return null;
        const tenant = await supabase.from("tenants").select("name").eq("id", data.tenant_id).maybeSingle();
        if (tenant.error) throw tenant.error;
        return { tenantName: tenant.data?.name ?? "", role: data.role, fullName: data.full_name };
      },
      createTenant: async (name, fullName) => {
        const { error } = await supabase.rpc("create_tenant", { _name: name, _full_name: fullName });
        return error ? teamError(error.message) : null;
      },
      invitations: async () => {
        const { data, error } = await supabase
          .from("invitations")
          .select(INVITE_COLUMNS)
          .order("created_at", { ascending: false })
          .order("id")
          .limit(200);
        if (error) throw error;
        return data.map(toInvitation);
      },
      createInvitation: async (type, days, student, note, mail) => {
        if (type === "student" && student) {
          // سطر الطالبة في جدول الطالبات يسبق دعوتها ليُربط حسابها به عند القبول.
          const saved = await supabase
            .from("students")
            .upsert({ student_ref: student.id, name: student.name, grade: student.grade }, { onConflict: "teacher_id,student_ref" });
          if (saved.error) return { error: teamError(saved.error.message) };
        }
        const { data, error } = await supabase.rpc("create_invitation", {
          _type: type,
          _days: days,
          _student_ref: student?.id ?? "",
          _note: note,
          _email: mail,
        });
        if (error) return { error: teamError(error.message) };
        return toInvitation(data as InvitationRow);
      },
      revoke: async (id) => {
        const { error } = await supabase.rpc("revoke_invitation", { _id: id });
        return error ? teamError(error.message) : null;
      },
      preview: async (token) => {
        if (!validToken(token)) return null;
        const { data, error } = await supabase.rpc("invitation_preview", { _token: token });
        if (error) throw error;
        const row = data[0];
        if (!row || row.type === "admin") return null;
        return { tenantName: row.tenant_name, type: row.type, state: row.state as InviteState };
      },
      accept: async (token, fullName) => {
        const { data, error } = await supabase.rpc("accept_invitation", { _token: token, _full_name: fullName });
        if (error) return { error: teamError(error.message) };
        return { role: data };
      },
      teachers: async () => {
        const { data, error } = await supabase.rpc("tenant_teacher_copies");
        if (error) throw error;
        return data.map((row) => ({
          teacherId: row.teacher_id,
          fullName: row.full_name,
          savedAt: row.saved_at,
          students: row.students ?? 0,
        }));
      },
      teacherState: async (teacherId) => {
        const { data, error } = await supabase.rpc("tenant_teacher_state", { _teacher: teacherId });
        if (error) throw error;
        return data ? normalizeState(data) : null;
      },
      myStudents: async () => {
        const user = (await supabase.auth.getUser()).data.user;
        if (!user) return [];
        const { data, error } = await supabase
          .from("teacher_backups")
          .select("state")
          .eq("user_id", user.id)
          .order("saved_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (error) throw error;
        return data ? (normalizeState(data.state)?.students ?? []) : [];
      },
      studentLessons: async () => {
        const { data, error } = await supabase.rpc("student_lessons");
        if (error) throw error;
        const custom = Array.isArray(data) ? (data as unknown as Lesson[]) : [];
        const valid = custom.filter((lesson) => lesson && typeof lesson.id === "string" && typeof lesson.title === "string");
        return [...SEED_LESSONS, ...valid];
      },
    }),
    [ready, email],
  );
}
