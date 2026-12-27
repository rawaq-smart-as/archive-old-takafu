/**
 * سحابة المنصة بحساب المعلمة: كل حفظ يضيف نسخة جديدة من حالة المنصة ولا يمسح السابقة،
 * والملفات المرفقة تُرفع إلى مجلدها الخاص. يستورده المسار فقط، لا المكوّنات.
 */
import { useEffect, useMemo, useState } from "react";

import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

import { allAttachments } from "./logic";
import { normalizeState } from "./store";
import type { AppState, CloudApi, CloudCopy, RestoredCopy } from "./types";

const BUCKET = "teacher-files";
/** معرّف الملف يصنع اسمه في التخزين؛ نقبل الحروف والأرقام والشرطات فقط حتى لا يخرج المسار من مجلد المعلمة. */
const SAFE_FILE_ID = /^[A-Za-z0-9_-]{1,100}$/;
const DOWNLOAD_CONCURRENCY = 4;

function storagePath(userId: string, fileId: string): string | null {
  return SAFE_FILE_ID.test(fileId) ? `${userId}/${fileId}` : null;
}

function authMessage(message: string): string {
  if (/invalid login/i.test(message)) return "البريد أو كلمة المرور غير صحيحة.";
  if (/not confirmed/i.test(message))
    return "البريد لم يُؤكَّد بعد. افتحي رسالة التأكيد في بريدكِ ثم سجّلي الدخول.";
  if (/already registered|already been registered/i.test(message))
    return "لهذا البريد حساب سابق. اختاري «تسجيل الدخول».";
  if (/password/i.test(message))
    return "كلمة المرور ضعيفة أو قصيرة. اختاري كلمة أطول (8 أحرف على الأقل) وغير شائعة.";
  if (/rate|too many/i.test(message)) return "محاولات كثيرة. انتظري قليلاً ثم أعيدي المحاولة.";
  return "تعذّر الدخول الآن. تأكدي من الإنترنت ثم أعيدي المحاولة.";
}

async function cloudNames(userId: string): Promise<Set<string>> {
  const names = new Set<string>();
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .list(userId, { limit: 1000, offset });
    if (error) throw error;
    for (const item of data) names.add(item.name);
    if (data.length < 1000) return names;
  }
}

async function currentUserId(): Promise<string | null> {
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

export function useCloud(): CloudApi {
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

  return useMemo<CloudApi>(
    () => ({
      ready,
      email,
      signIn: async (mail, password) => {
        const { error } = await supabase.auth.signInWithPassword({ email: mail, password });
        return error ? authMessage(error.message) : null;
      },
      signUp: async (mail, password) => {
        const { data, error } = await supabase.auth.signUp({
          email: mail,
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth` },
        });
        if (error) return { error: authMessage(error.message), confirm: false };
        return { error: null, confirm: !data.session };
      },
      google: async () => {
        const result = await lovable.auth.signInWithOAuth("google", {
          redirect_uri: `${window.location.origin}/auth`,
        });
        return result.error ? "تعذّر الدخول بحساب Google. أعيدي المحاولة." : null;
      },
      emailLink: async (mail) => {
        const { error } = await supabase.auth.signInWithOtp({
          email: mail,
          options: { emailRedirectTo: `${window.location.origin}/auth`, shouldCreateUser: false },
        });
        return error ? authMessage(error.message) : null;
      },
      signOut: async () => {
        await supabase.auth.signOut();
      },
      load: async (): Promise<AppState | null> => {
        const { data, error } = await supabase
          .from("teacher_backups")
          .select("state")
          .order("saved_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (error) throw error;
        if (!data) return null;
        const state = normalizeState(data.state);
        if (!state) throw new Error("النسخة المحفوظة غير صالحة.");
        return state;
      },
      latest: async (): Promise<CloudCopy | null> => {
        const { data, error } = await supabase
          .from("teacher_backups")
          .select("saved_at, students, files")
          .order("saved_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (error) throw error;
        return data ? { savedAt: data.saved_at, students: data.students, files: data.files } : null;
      },
      save: async (state: AppState, onProgress) => {
        try {
          const userId = await currentUserId();
          if (!userId) return { error: "انتهت جلسة الدخول. سجّلي الدخول من جديد.", missing: 0 };
          const account = await supabase.auth.getUser();
          if (account.data.user?.email !== email)
            return { error: "تغيّر الحساب؛ أُوقف الحفظ لحماية بياناتكِ.", missing: 0 };
          const files = allAttachments(state);
          const existing = await cloudNames(userId);
          let missing = 0;
          let done = 0;
          onProgress(0, files.length);
          for (const file of files) {
            if (!storagePath(userId, file.id))
              return {
                error: `تعذّر التحقق من «${file.name}»: معرّف الملف غير صالح. لم تُحفظ النسخة؛ أعيدي إرفاقه.`,
                missing,
              };
            if (!existing.has(file.id)) missing += 1;
            done += 1;
            onProgress(done, files.length);
          }
          // ملف ناقص لا يمنع حفظ ما كتبته المعلمة: تُحفظ الحالة ويُبلَّغ عن الناقص ليُعاد إرفاقه
          if ((await currentUserId()) !== userId)
            return { error: "تغيّر الحساب؛ أُوقف الحفظ لحماية بياناتكِ.", missing };
          const { error } = await supabase.from("teacher_backups").insert({
            state: JSON.parse(JSON.stringify(state)) as NonNullable<Json>,
            students: state.students.length,
            files: files.length - missing,
          });
          if (error)
            return { error: "تعذّر حفظ بيانات المنصة. أعيدي المحاولة.", missing };
          return { error: null, missing };
        } catch {
          return {
            error: "تعذّر الاتصال بالسحابة. تأكدي من الإنترنت ثم أعيدي المحاولة.",
            missing: 0,
          };
        }
      },
      restore: async (onProgress): Promise<RestoredCopy | { error: string }> => {
        try {
          const userId = await currentUserId();
          if (!userId) return { error: "انتهت جلسة الدخول. سجّلي الدخول من جديد." };
          const { data, error } = await supabase
            .from("teacher_backups")
            .select("state")
            .order("saved_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (error) return { error: "تعذّر قراءة النسخة من السحابة. أعيدي المحاولة." };
          if (!data) return { error: "لا توجد نسخة محفوظة في السحابة لهذا الحساب بعد." };
          const state = normalizeState(data.state);
          if (!state) return { error: "النسخة المحفوظة غير صالحة؛ لم تتغير بياناتكِ." };
          const manifest = allAttachments(state);
          const results: ({ id: string; blob: Blob } | null)[] = Array.from(
            { length: manifest.length },
            () => null,
          );
          onProgress(0, manifest.length);
          for (let start = 0; start < manifest.length; start += DOWNLOAD_CONCURRENCY) {
            const batch = manifest.slice(start, start + DOWNLOAD_CONCURRENCY);
            await Promise.all(
              batch.map(async (item, offset) => {
                const path = storagePath(userId, item.id);
                if (!path) return;
                const file = await supabase.storage.from(BUCKET).download(path);
                if (!file.error && file.data)
                  results[start + offset] = { id: item.id, blob: file.data };
              }),
            );
            onProgress(start + batch.length, manifest.length);
          }
          const files = results.filter(
            (entry): entry is { id: string; blob: Blob } => entry !== null,
          );
          return { state, files, missing: manifest.length - files.length };
        } catch {
          return { error: "تعذّر الاتصال بالسحابة. تأكدي من الإنترنت ثم أعيدي المحاولة." };
        }
      },
    }),
    [ready, email],
  );
}
