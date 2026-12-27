/** المرفقات في حاوية Lovable Cloud الخاصة، داخل مجلد حساب المعلمة؛ لا تخزين دائم على الجهاز. */
import { supabase } from "@/integrations/supabase/client";

const BUCKET = "teacher-files";
const SAFE_FILE_ID = /^[A-Za-z0-9_-]{1,100}$/;
const memory = new Map<string, Blob>();

async function ownerId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("انتهت جلسة الدخول. سجّلي الدخول من جديد.");
  return data.user.id;
}

function path(userId: string, id: string): string {
  if (!SAFE_FILE_ID.test(id)) throw new Error("معرّف الملف غير صالح.");
  return `${userId}/${id}`;
}

export async function saveFile(id: string, file: Blob): Promise<void> {
  const userId = await ownerId();
  const key = path(userId, id);
  const { error } = await supabase.storage.from(BUCKET).upload(key, file, {
    contentType: file.type || "application/octet-stream",
    upsert: false,
  });
  if (error) throw error;
  memory.set(key, file);
}

/** Stable private storage reference, not a public or expiring signed URL. */
export async function privateFileUrl(id: string): Promise<string> {
  return `${BUCKET}/${path(await ownerId(), id)}`;
}

export async function loadFile(id: string): Promise<Blob | null> {
  const userId = await ownerId();
  const key = path(userId, id);
  const cached = memory.get(key);
  if (cached) return cached;
  const { data, error } = await supabase.storage.from(BUCKET).download(key);
  if (error) return null;
  memory.set(key, data);
  return data;
}

/** لا تُحذف النسخة السحابية عند إزالة المرفق من القائمة؛ تبقى ضمن النسخ السابقة. */
export async function deleteFile(id: string): Promise<void> {
  void id;
}
