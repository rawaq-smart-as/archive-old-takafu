/** قواعد حفظ تقارير الطالبة في مجلد Drive الخاص بالمعلمة؛ كود خالص بلا اتصال. */
import { CASE_FORMS, isIepForm } from "./caseForms";
import type { Attachment } from "./types";

export interface DriveFolderInfo {
  url: string;
  /** المجلد غير مشارك مع أي شخص غير مالكته. */
  restricted: boolean;
  /** معرّف المرفق في المنصة ← رابطه في Drive. */
  links: Record<string, string>;
}

export interface DriveApi {
  /** مجلد الطالبة إن وُجد لهذا الحساب؛ null إن لم يُنشأ أو لم يكن Drive متاحاً. */
  folder: (studentId: string) => Promise<DriveFolderInfo | null>;
  /** يحفظ نسخة من تقرير واحد في مجلد الطالبة ويعيد رابطه. */
  sync: (studentId: string, fileId: string, name: string) => Promise<string>;
}

export interface DriveAccess {
  shared?: boolean | undefined;
  permissions?: { type?: string | undefined; role?: string | undefined }[] | undefined;
}

/** المجلد مقيّد إذا لم يكن مشاركاً وكل صلاحياته للمالكة فقط؛ غياب المعلومة يُعد غير مقيّد. */
export function isRestricted(file: DriveAccess): boolean {
  if (file.shared !== false) return false;
  return (file.permissions ?? []).every((p) => p.type === "user" && p.role === "owner");
}

/** التقارير = مرفقات نماذج ملف الحالة فقط؛ لا الخطط ولا ملفات الدروس ولا الواجبات ولا التسجيلات. */
export function reportAttachments(files: Record<string, Attachment[]>): Attachment[] {
  const seen = new Set<string>();
  const out: Attachment[] = [];
  for (const form of CASE_FORMS) {
    if (isIepForm(form.id)) continue;
    for (const item of files[form.id] ?? []) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      out.push(item);
    }
  }
  return out;
}

export const SAFE_DRIVE_ID = /^[A-Za-z0-9_-]{1,100}$/;

/** قيمة داخل استعلام Drive: تُهرَّب الشرطة المائلة وعلامة الاقتباس. */
export function driveQueryValue(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}
