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

export interface AppState {
  students: Student[];
  activeStudentId: string | null;
  activeLessonId: string | null;
  customLessons: Lesson[];
  records: Record<string, LessonRecord>;
  archive: ArchiveEntry[];
  /** ملف الحالة: معرّف الطالبة ← معرّف النموذج ← الحقل ← القيمة */
  caseFiles: Record<string, Record<string, Record<string, string>>>;
}
