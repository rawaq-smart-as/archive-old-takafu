export type SubjectId = "arabic" | "math";

export const GRADES = ["أول متوسط", "ثاني متوسط", "ثالث متوسط"] as const;
export type Grade = (typeof GRADES)[number];

export const SUBJECTS: Record<SubjectId, { name: string; icon: string }> = {
  arabic: { name: "لغتي الخالدة", icon: "📖" },
  math: { name: "الرياضيات", icon: "🔢" },
};

export interface Student {
  id: string;
  name: string;
  grade: Grade;
}

export interface QuizQuestion {
  q: string;
  options: string[];
  answer: number;
}

export interface OrderGame {
  prompt: string;
  items: string[];
}

export interface LessonLinks {
  religion: string;
  nation: string;
  life: string;
  subjects: string;
}

export interface Lesson {
  id: string;
  subject: SubjectId;
  title: string;
  /** المهارة المستهدفة بحسب الخطة التربوية الفردية */
  skill: string;
  reading: string;
  explanation: string;
  steps: string[];
  links: LessonLinks;
  strategy: string;
  bloom: string[];
  examples: string[];
  faces: string[];
  labNote: string;
  quiz: QuizQuestion[];
  order: OrderGame | null;
  hints: string[];
  /** null للدروس الأساسية، ومعرّف الطالبة للدروس المضافة لها */
  ownerId: string | null;
}

export interface Score {
  oral: number | null;
  written: number | null;
}

export interface LessonRecord {
  date: string;
  pre: Score;
  post: Score;
  writing: string;
  notes: string;
  examples: string[] | null;
  archived: boolean;
}

export interface ArchiveEntry {
  id: string;
  studentId: string;
  studentName: string;
  grade: Grade;
  day: string;
  date: string;
  subject: string;
  lessonTitle: string;
  skill: string;
  pre: Score;
  post: Score;
  index: number | null;
  writing: string;
  notes: string;
  archivedAt: string;
}

/** ما تدخله المعلمة لطلب خطة تدخل؛ لا يحمل اسم الطالبة. */
export interface PlanInput {
  grade: Grade;
  subject: SubjectId;
  skill: string;
  pre: Score;
  post: Score;
  difficulties: string;
}

export interface PlanActivity {
  title: string;
  goal: string;
  steps: string[];
  materials: string;
  minutes: number;
}

export interface InterventionPlan {
  summary: string;
  goals: string[];
  strategies: string[];
  activities: PlanActivity[];
  followUp: string;
  home: string;
}

/** خطة محفوظة في ملف خطط الطالبة مع المدخلات التي أُعدّت منها. */
export interface PlanEntry {
  id: string;
  input: PlanInput;
  plan: InterventionPlan;
  createdAt: string;
}

export interface StudentPlans {
  /** آخر ما كتبته المعلمة قبل طلب الخطة */
  draft: PlanInput | null;
  /** الأحدث أولاً */
  entries: PlanEntry[];
}

/** بيانات ملف PDF مرفق؛ الملف نفسه محفوظ على الجهاز بمعرّفه. */
export interface Attachment {
  id: string;
  name: string;
  size: number;
  addedAt: string;
}

/** ملف طالبة يُستورد إلى المنصة على جهاز المعلمة: بياناتها ونماذجها ومرفقاتها. */
export interface StudentFile {
  student: { name: string; grade: Grade };
  caseFile: Record<string, Record<string, string>>;
  /** slot: معرّف النموذج أو plans؛ data: محتوى PDF بترميز base64 */
  files: { slot: string; name: string; data: string }[];
}

export type PlanResult = { ok: true; plan: InterventionPlan } | { ok: false; error: string };
export type Planner = (input: PlanInput) => Promise<PlanResult>;

/** مسودة البرنامج التربوي الفردي التي يستخرجها الوكيل من نص PDF بعد حجب هوية الطالبة. */
export interface IepSuggestion {
  birth: string;
  year: string;
  term: string;
  evalDate: string;
  reEvalDate: string;
  editDate: string;
  type: string;
  history: string;
  periods: string;
  teaching: string;
  place: string;
  subject: string;
  strengths: string;
  needs: string;
  longGoal: string;
  adaptCurriculum: string;
  adaptHomework: string;
  adaptExams: string;
  notes: string;
  team: { name: string; role: string }[];
  schedule: { day: string; periods: string }[];
  tests: { name: string; type: string; results: string }[];
  goals: { short: string; instructional: string; start: string; end: string }[];
  support: { type: string; longGoal: string; shortGoal: string; start: string; end: string; responsible: string }[];
  consult: { date: string; audience: string; activity: string; outcomes: string }[];
}

export type IepExtractionResult =
  | { ok: true; suggestion: IepSuggestion }
  | { ok: false; error: string };
export type IepReader = (redactedText: string) => Promise<IepExtractionResult>;

export interface AppState {
  students: Student[];
  activeStudentId: string | null;
  activeLessonId: string | null;
  customLessons: Lesson[];
  records: Record<string, LessonRecord>;
  archive: ArchiveEntry[];
  /** ملف الحالة: معرّف الطالبة ← معرّف النموذج ← الحقل ← القيمة */
  caseFiles: Record<string, Record<string, Record<string, string>>>;
  /** ملف الخطط: معرّف الطالبة ← مسودة المدخلات وخططها المحفوظة */
  plans: Record<string, StudentPlans>;
  /** المرفقات: معرّف الطالبة ← الموضع (معرّف النموذج أو plans) ← الملفات */
  attachments: Record<string, Record<string, Attachment[]>>;
}
