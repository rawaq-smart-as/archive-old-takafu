/** قواعد الجهات والدعوات: أدوار وحالات ورسائل، بلا اتصال بالخادم حتى تبقى قابلة للاختبار. */
import type { AppState, Lesson, Student } from "./types";

export type TeamRole = "admin" | "supervisor" | "teacher" | "student";
export type InviteType = Exclude<TeamRole, "admin">;
export type InviteState = "active" | "used" | "expired" | "revoked";

export const ROLE_LABEL: Record<TeamRole, string> = {
  admin: "مديرة الجهة",
  supervisor: "مشرفة (اطلاع فقط)",
  teacher: "معلمة",
  student: "طالبة",
};

export const STATE_LABEL: Record<InviteState, string> = {
  active: "فعّالة",
  used: "مستخدمة",
  expired: "منتهية",
  revoked: "ملغاة",
};

export interface Invitation {
  id: string;
  token: string;
  type: InviteType;
  note: string;
  status: InviteState;
  expiresAt: string;
  createdAt: string;
}

export interface Membership {
  tenantName: string;
  role: TeamRole;
  fullName: string;
}

export interface InvitePreview {
  tenantName: string;
  type: InviteType;
  state: InviteState;
}

export interface TeacherCopy {
  teacherId: string;
  fullName: string;
  savedAt: string | null;
  students: number;
}

/** الدعوة الفعّالة التي مضى موعدها تُعرض منتهية حتى لو لم تُحدَّث حالتها بعد. */
export function inviteState(status: InviteState, expiresAt: string, now: Date): InviteState {
  return status === "active" && new Date(expiresAt).getTime() <= now.getTime() ? "expired" : status;
}

export function inviteLink(origin: string, token: string): string {
  return `${origin}/invite/${token}`;
}

/** الرمز 64 حرفاً ست عشرياً؛ ما عداه لا يُرسل إلى الخادم. */
export function validToken(token: string): boolean {
  return /^[0-9a-f]{64}$/.test(token);
}

/** من يحق لها التعديل والحفظ: المشرفة والطالبة للاطلاع فقط. */
export function canEdit(role: TeamRole | null): boolean {
  return role === null || role === "admin" || role === "teacher";
}

/** أنواع الدعوات التي يحق للدور إنشاؤها. */
export function invitableTypes(role: TeamRole): InviteType[] {
  if (role === "admin") return ["teacher", "supervisor", "student"];
  if (role === "teacher") return ["student"];
  return [];
}

export function teamError(message: string): string {
  if (/invite_used/.test(message)) return "هذه الدعوة استُخدمت من قبل. اطلبي رابطاً جديداً.";
  if (/invite_expired/.test(message)) return "انتهت مدة هذه الدعوة. اطلبي رابطاً جديداً.";
  if (/invite_revoked/.test(message)) return "أُلغيت هذه الدعوة. اطلبي رابطاً جديداً.";
  if (/invite_other_email/.test(message)) return "هذه الدعوة موجّهة إلى بريد آخر. سجّلي الدخول بالبريد الذي دُعيتِ به.";
  if (/bad_email/.test(message)) return "البريد المكتوب في الدعوة غير صحيح.";
  if (/invite_missing/.test(message)) return "رابط الدعوة غير صحيح.";
  if (/already_member/.test(message)) return "هذا الحساب مرتبط بجهة من قبل، ولا يمكن ربطه بجهة ثانية.";
  if (/forbidden/.test(message)) return "ليست لديكِ صلاحية لهذا الإجراء.";
  if (/bad_name/.test(message)) return "اكتبي اسم الجهة (حتى 120 حرفاً).";
  if (/bad_student/.test(message)) return "اختاري الطالبة أولاً.";
  if (/not_signed_in|JWT/.test(message)) return "انتهت جلسة الدخول. سجّلي الدخول من جديد.";
  return "تعذّر تنفيذ الطلب الآن. تأكدي من الإنترنت ثم أعيدي المحاولة.";
}

export interface TeamApi {
  ready: boolean;
  email: string | null;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string, returnPath: string) => Promise<{ error: string | null; confirm: boolean }>;
  google: (returnPath: string) => Promise<string | null>;
  /** يرسل رابط دخول إلى البريد؛ يفتح الحساب مباشرة دون كلمة مرور. */
  emailLink: (email: string, returnPath: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  membership: () => Promise<Membership | null>;
  createTenant: (name: string, fullName: string) => Promise<string | null>;
  invitations: () => Promise<Invitation[]>;
  createInvitation: (type: InviteType, days: number, student: Student | null, note: string, email: string) => Promise<Invitation | { error: string }>;
  revoke: (id: string) => Promise<string | null>;
  preview: (token: string) => Promise<InvitePreview | null>;
  accept: (token: string, fullName: string) => Promise<{ role: TeamRole } | { error: string }>;
  teachers: () => Promise<TeacherCopy[]>;
  teacherState: (teacherId: string) => Promise<AppState | null>;
  myStudents: () => Promise<Student[]>;
  studentLessons: () => Promise<Lesson[]>;
}

/** رابط التقييم: تعرض به المعلمة منصتها كاملة للإدارة والإشراف للاطلاع والتعليق دون حساب. */
export type ReviewLinkState = "active" | "expired" | "revoked";

export const REVIEW_STATE_LABEL: Record<ReviewLinkState, string> = {
  active: "فعّال",
  expired: "منتهٍ",
  revoked: "موقوف",
};

export const REVIEW_DAYS = [3, 7, 14, 30];
export const REVIEW_NAME_MAX = 80;
export const REVIEW_COMMENT_MAX = 2000;

export interface ReviewLink {
  id: string;
  token: string;
  note: string;
  status: "active" | "revoked";
  expiresAt: string;
  createdAt: string;
}

export interface ReviewComment {
  id: string;
  linkId: string;
  reviewer: string;
  section: string;
  body: string;
  createdAt: string;
}

/** الرابط الفعّال الذي مضى موعده يُعرض منتهياً. */
export function reviewLinkState(status: "active" | "revoked", expiresAt: string, now: Date): ReviewLinkState {
  return status === "active" && new Date(expiresAt).getTime() <= now.getTime() ? "expired" : status;
}

export function reviewLink(origin: string, token: string): string {
  return `${origin}/review/${token}`;
}

/** التعليق يحتاج اسماً ونصاً ضمن الحدود؛ يعيد رسالة الخطأ أو null. */
export function reviewCommentProblem(reviewer: string, body: string): string | null {
  const name = reviewer.trim();
  const text = body.trim();
  if (!name) return "اكتبي اسمكِ أو صفتكِ أولاً.";
  if (name.length > REVIEW_NAME_MAX) return `الاسم طويل (حتى ${REVIEW_NAME_MAX} حرفاً).`;
  if (!text) return "اكتبي التعليق أولاً.";
  if (text.length > REVIEW_COMMENT_MAX) return `التعليق طويل (حتى ${REVIEW_COMMENT_MAX} حرف).`;
  return null;
}

export function reviewError(message: string): string {
  if (/review_closed/.test(message)) return "انتهت مدة رابط التقييم أو أوقفته صاحبته.";
  if (/review_full/.test(message)) return "اكتمل عدد التعليقات المسموح على هذا الرابط.";
  if (/bad_comment/.test(message)) return "اكتبي اسمكِ والتعليق ضمن الطول المسموح.";
  if (/bad_days/.test(message)) return "اختاري مدة بين يوم و30 يوماً.";
  return teamError(message);
}

/** ما تحتاجه صفحة الرابط العامة: قراءة النسخة وإضافة تعليق فقط. */
export interface ReviewApi {
  load: (token: string) => Promise<AppState | null>;
  comment: (token: string, reviewer: string, section: string, body: string) => Promise<string | null>;
}

/** ما تحتاجه صاحبة الحساب لإدارة روابط التقييم وقراءة التعليقات. */
export interface ReviewOwnerApi {
  links: () => Promise<ReviewLink[]>;
  create: (days: number, note: string) => Promise<ReviewLink | { error: string }>;
  revoke: (id: string) => Promise<string | null>;
  comments: () => Promise<ReviewComment[]>;
}
