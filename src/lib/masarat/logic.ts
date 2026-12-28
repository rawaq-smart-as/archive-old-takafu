import { LIBRARY_ARCHIVE, LIBRARY_DISTRIBUTIONS, LIBRARY_STUDENT_PLANS, LIBRARY_TEMPLATES, LIBRARY_VERSIONS, libraryBundleSchema, libraryPlanSchema } from "./curriculumLibrary";
import type { LibraryPlan } from "./curriculumLibrary";
import { CASE_FORMS, IEP_PLANS, isIepForm } from "./caseForms";
import type { CaseField, CaseForm } from "./caseForms";
import { WAITLIST_ACTIVE } from "./tools";
import { TRACKS, TRACK_IDS } from "./tracks";
import type { TrackInfo } from "./tracks";
import { GRADES, SESSION_MASTERED, SUBJECTS } from "./types";
import type {
  TrackId,
  StudentLesson,
  AppState,
  ApprovalStatus,
  Grade,
  PlanApproval,
  ToolRecord,
  ArchiveEntry,
  Attachment,
  Lesson,
  LessonRecord,
  OrderGame,
  PlanEntry,
  PlanInput,
  IepSuggestion,
  StudentFile,
  StudentPlans,
  QuizQuestion,
  Score,
  Student,
} from "./types";

/** خط الأساس المرجعي لمؤشر تكافؤ الفرص */
export const BASELINE = 70;

export const BRIDGE_CHOICES = "bridge-choices";

/** مهارات الخطة المرقمة كما هي، دون ضغط الفجوات أو خلط المواد. */
export function bridgeTargets(state: AppState, studentId: string, planId: string) {
  const values = caseValues(state, studentId, planId);
  return Array.from({ length: 12 }, (_, i) => ({
    id: String(i + 1),
    skill: (values[tableKey("goals", i, 0)] ?? "").trim(),
    goal: (values[tableKey("goals", i, 1)] ?? "").trim(),
  })).filter((row) => row.skill || row.goal);
}

/** المرشح من منهج الصف والمادة فقط؛ الملاءمة التربوية تؤكدها المعلمة بسبب مكتوب. */
export function bridgeSourceError(student: Student, planId: string, source: ToolRecord): string | null {
  const subject = IEP_PLANS.find((p) => p.formId === planId)?.label;
  if (!subject) return "مادة الخطة غير معروفة؛ اختاري خطة لغتي أو الرياضيات.";
  const reasons: string[] = [];
  if (source.values["grade"] !== student.grade) reasons.push(`صف التوزيع «${source.values["grade"] || "غير محدد"}» لا يطابق صف الطالبة «${student.grade}»`);
  if (iepPlanOfSubject(source.values["subject"] ?? "") !== planId) reasons.push(`مادة التوزيع «${source.values["subject"] || "غير محددة"}» لا تطابق مادة الخطة «${subject}»`);
  if (reasons.length) return `${reasons.join("؛ ")}.`;
  if (source.values["archived"]) return "سجل التوزيع مؤرشف؛ لا يمكن اختياره لدرس جديد.";
  if ((source.values["topic"] ?? "").includes("لا دروس") || /^(?:مراجعة\.?|مراجعة عامة\.?|اختبارات|إجازة)/.test((source.values["topic"] ?? "").trim())) return "هذا الأسبوع للمراجعة أو الاختبارات أو الإجازة، وليس درسًا جسريًا.";
  return null;
}

export function bridgeCandidates(state: AppState, student: Student, planId: string) {
  return (state.tools.records["distribution"] ?? []).filter((r) => !bridgeSourceError(student, planId, r));
}

export function saveBridgeChoice(state: AppState, input: { studentId: string; planId: string; targetId: string; distributionId: string; lesson: string; reason: string; connection: string }, now: string) {
  const student = state.students.find((s) => s.id === input.studentId);
  const target = bridgeTargets(state, input.studentId, input.planId).find((t) => t.id === input.targetId);
  const source = (state.tools.records["distribution"] ?? []).find((r) => r.id === input.distributionId);
  if (student && source) {
    const error = bridgeSourceError(student, input.planId, source);
    if (error) return { state, error };
  }
  const lesson = input.lesson.trim();
  const lessons = (source?.values["topic"] ?? "").split(/[؛\n]/).map((x) => x.trim()).filter(Boolean);
  if (!student || !target || !source || !lesson || !lessons.includes(lesson)) return { state, error: "اختاري هدفًا من خطة الطالبة ودرسًا من توزيع صفها للمادة نفسها." };
  if (!input.reason.trim() || !input.connection.trim()) return { state, error: "اكتبي سبب الاختيار وكيف تربط المهارة المستهدفة بدرس المنهج." };
  const id = `bridge:${JSON.stringify([student.id, input.planId, target.id, source.id, lesson])}`;
  const values = { planId: input.planId, targetId: target.id, skill: target.skill, goal: target.goal, distributionId: source.id, lesson, reason: input.reason.trim(), connection: input.connection.trim(), subject: source.values["subject"] ?? "", week: source.values["week"] ?? "", source: source.values["source"] ?? "", dateRange: source.values["dateRange"] ?? "", sourceFile: source.values["sourceFile"] ?? "" };
  const previous = (state.tools.records[BRIDGE_CHOICES] ?? []).find((r) => r.id === id);
  if (previous && Object.entries(values).every(([key, value]) => (previous.values[key] ?? "") === value)) return { state, error: null };
  return { state: saveToolRecord(state, BRIDGE_CHOICES, { id, studentId: student.id, values }, true, now), error: null };
}

function isMark(ch: string): boolean {
  const c = ch.charCodeAt(0);
  return (c >= 0x064b && c <= 0x0652) || c === 0x0670;
}

/** يُبقي التشكيل على آخر حرف فقط من كل كلمة لتقليل التشتت البصري. */
export function keepFinalDiacritics(text: string): string {
  return text.replace(/[\u0621-\u0652\u0670\u0671]+/g, (word) => {
    let last = -1;
    for (let i = word.length - 1; i >= 0; i--) {
      if (!isMark(word.charAt(i))) {
        last = i;
        break;
      }
    }
    if (last < 0) return word;
    let out = "";
    for (let i = 0; i < word.length; i++) {
      const ch = word.charAt(i);
      if (!isMark(ch)) {
        out += ch;
        continue;
      }
      // تنوين الفتح يُكتب قبل الألف الأخيرة
      const beforeFinalAlif = ch === "\u064b" && i === last - 1 && word.charAt(last) === "ا";
      if (i > last || beforeFinalAlif) out += ch;
    }
    return out;
  });
}

export function scoreAverage(score: Score): number | null {
  const values = [score.oral, score.written].filter((v): v is number => v !== null);
  if (values.length === 0) return null;
  return Math.round(values.reduce((a, b) => a + b, 0) / values.length);
}

/** مؤشر الدرس: متوسط القياس البعدي (نطقاً وكتابةً)، وقبل إدخاله متوسط القبلي. */
export function equityIndex(record: Pick<LessonRecord, "pre" | "post">): number | null {
  return scoreAverage(record.post) ?? scoreAverage(record.pre);
}

/** مقدار تقدم الطالبة عن نفسها: البعدي ناقص القبلي. */
export function growth(record: Pick<LessonRecord, "pre" | "post">): number | null {
  const pre = scoreAverage(record.pre);
  const post = scoreAverage(record.post);
  return pre === null || post === null ? null : post - pre;
}

export type IndexStatus = "above" | "at" | "below";
export function indexStatus(value: number): IndexStatus {
  return value > BASELINE ? "above" : value === BASELINE ? "at" : "below";
}

/** مؤشر الطالبة العام: متوسط مؤشرات دروسها المؤرشفة هي فقط. */
export function studentIndex(entries: ArchiveEntry[]): number | null {
  const values = entries.map((e) => e.index).filter((v): v is number => v !== null);
  if (values.length === 0) return null;
  return Math.round(values.reduce((a, b) => a + b, 0) / values.length);
}

export function todayIso(now: Date = new Date()): string {
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${m}-${d}`;
}

function asUtc(iso: string): Date | null {
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function dayName(iso: string): string {
  const date = asUtc(iso);
  if (!date) return "";
  return new Intl.DateTimeFormat("ar-SA-u-ca-gregory", { weekday: "long", timeZone: "UTC" }).format(
    date,
  );
}

export function hijriDate(iso: string): string {
  const date = asUtc(iso);
  if (!date) return "";
  return new Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura-nu-latn", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function recordKey(studentId: string, lessonId: string): string {
  return `${studentId}::${lessonId}`;
}

export function emptyRecord(date: string): LessonRecord {
  return {
    date,
    pre: { oral: null, written: null },
    post: { oral: null, written: null },
    writing: "",
    notes: "",
    examples: null,
    archived: false,
  };
}

export function isMeasured(record: LessonRecord): boolean {
  return (
    record.pre.oral !== null &&
    record.pre.written !== null &&
    record.post.oral !== null &&
    record.post.written !== null
  );
}

function pickNext(
  lessons: Lesson[],
  current: Lesson,
  isArchived: (id: string) => boolean,
): string | null {
  const same = lessons.filter((l) => l.subject === current.subject);
  const at = same.findIndex((l) => l.id === current.id);
  const ordered = [
    ...same.slice(at + 1),
    ...same.slice(0, Math.max(at, 0)),
    ...lessons.filter((l) => l.subject !== current.subject),
  ];
  return ordered.find((l) => !isArchived(l.id))?.id ?? null;
}

export type ArchiveResult =
  | { ok: true; state: AppState; nextLessonId: string | null }
  | { ok: false; reason: "archived" | "incomplete" };

/**
 * يوثّق الدرس في سجل الشواهد كنسخة ثابتة ويقفل سجله، ثم ينتقل للدرس التالي.
 * الدرس المؤرشف لا يُعدَّل ولا يُؤرشف مرة أخرى.
 */
export function archiveLesson(
  state: AppState,
  student: Student,
  lesson: Lesson,
  lessons: Lesson[],
  now: string,
): ArchiveResult {
  const key = recordKey(student.id, lesson.id);
  const record = state.records[key];
  if (record?.archived) return { ok: false, reason: "archived" };
  if (!record || !isMeasured(record)) return { ok: false, reason: "incomplete" };

  const entry: ArchiveEntry = {
    id: `${key}::${now}`,
    studentId: student.id,
    studentName: student.name,
    grade: student.grade,
    day: dayName(record.date),
    date: record.date,
    subject: SUBJECTS[lesson.subject].name,
    lessonTitle: lesson.title,
    skill: lesson.skill,
    pre: { ...record.pre },
    post: { ...record.post },
    ...(record.preWriting !== undefined ? { preWriting: record.preWriting } : {}),
    ...(record.postWriting !== undefined ? { postWriting: record.postWriting } : {}),
    index: equityIndex(record),
    writing: record.writing,
    notes: record.notes,
    archivedAt: now,
  };
  const records = { ...state.records, [key]: { ...record, archived: true } };
  const nextLessonId = pickNext(
    lessons,
    lesson,
    (id) => records[recordKey(student.id, id)]?.archived === true,
  );
  return {
    ok: true,
    nextLessonId,
    state: {
      ...state,
      records,
      archive: [...state.archive, entry],
      activeLessonId: nextLessonId ?? state.activeLessonId,
    },
  };
}

function tokens(text: string): string[] {
  return text.split(/\s+/).filter((t) => t.length > 0);
}

/** ألعاب الدرس: المكتوبة له، أو مولّدة من أمثلته عند غيابها. */
export function lessonGames(lesson: Lesson): { quiz: QuizQuestion[]; order: OrderGame | null } {
  let quiz = lesson.quiz;
  if (quiz.length === 0) {
    const lasts = lesson.examples.map((e) => tokens(e).at(-1) ?? "");
    quiz = lesson.examples.slice(0, 3).flatMap((example, i) => {
      const parts = tokens(example);
      const correct = parts.at(-1);
      if (parts.length < 2 || !correct) return [];
      const distractors = [...new Set(lasts.filter((w) => w && w !== correct))].slice(0, 2);
      if (distractors.length === 0) return [];
      const options = [...distractors];
      const answer = i % (options.length + 1);
      options.splice(answer, 0, correct);
      return [{ q: `أكملي: ${parts.slice(0, -1).join(" ")} …`, options, answer }];
    });
  }
  let order = lesson.order;
  if (!order) {
    const source = lesson.examples.map(tokens).find((p) => p.length >= 3);
    order = source ? { prompt: "رتّبي الكلمات كما وردت في المثال", items: source } : null;
  }
  return { quiz, order };
}

export type Audience = "student" | "teacher";

/** الوكيل الذكي: الخطوة التالية والتشجيع بحسب حالة الدرس. */
export function agentAdvice(
  record: LessonRecord,
  audience: Audience,
): { next: string; cheer: string } {
  const hasPre = scoreAverage(record.pre) !== null;
  const hasPost = scoreAverage(record.post) !== null;
  const g = growth(record);
  const index = equityIndex(record);
  let next: string;
  let cheer: string;
  if (audience === "student") {
    next = record.archived
      ? "هذا الدرس مكتمل وموثّق باسمك. انتقلي إلى الدرس التالي بثقة."
      : !hasPre
        ? "لنبدأ بخطوة صغيرة: اقرئي النص بصوتك مع معلمتك."
        : !hasPost
          ? "اسمعي الأمثلة، ثم جرّبي اللعبة الأولى، وبعدها اكتبي في مساحة التطبيق الكتابي."
          : "أكملتِ خطوات الدرس. اطلبي من معلمتك توثيق إنجازك.";
    cheer =
      g === null
        ? "كل خطوة صغيرة تقرّبك من هدفك. أنتِ قادرة!"
        : g > 0
          ? `تقدّمتِ ${g} درجة عن بدايتك في هذا الدرس. هذا إنجازك أنتِ!`
          : "التعلّم يحتاج وقتاً، وسنجرّب معاً طريقة جديدة.";
  } else {
    next = record.archived
      ? "الدرس مؤرشف في سجل الشواهد. يمكنك متابعة الدرس التالي في مسار الطالبة."
      : !hasPre
        ? "ابدئي بالقياس القبلي نطقاً وكتابةً قبل أي تدخل."
        : !hasPost
          ? "نفّذي الشرح والأمثلة الناطقة واللعبتين، ثم سجّلي القياس البعدي."
          : "اكتملت القياسات. دوّني ملاحظاتك ثم اضغطي «أرشفة الإنجاز والانتقال للتالي».";
    cheer =
      index === null
        ? "سيظهر هنا اقتراح علاجي أو إثرائي بعد تسجيل القياس."
        : index < BASELINE
          ? "اقتراح علاجي: أعيدي المهارة بمحسوسات وأمثلة أقصر، مع جلسة قصيرة إضافية."
          : "اقتراح إثرائي: قدّمي مهمة أعلى في هرم بلوم (تحليل أو ابتكار) على المهارة نفسها.";
  }
  return { next, cheer };
}

function csvCell(value: string | number | null): string {
  const text = value === null ? "" : String(value);
  return `"${text.replace(/"/g, '""')}"`;
}

export const ARCHIVE_COLUMNS = [
  "الطالبة",
  "الصف",
  "اليوم",
  "التاريخ",
  "المادة",
  "الدرس",
  "المهارة",
  "القبلي نطقاً",
  "القبلي كتابةً",
  "البعدي نطقاً",
  "البعدي كتابةً",
  "مؤشر تكافؤ الفرص",
  "التطبيق الكتابي",
  "الملاحظات والتوصيات",
];

export function archiveRow(e: ArchiveEntry): (string | number | null)[] {
  return [
    e.studentName,
    e.grade,
    e.day,
    e.date,
    e.subject,
    e.lessonTitle,
    e.skill,
    e.pre.oral,
    e.pre.written,
    e.post.oral,
    e.post.written,
    e.index,
    e.writing,
    e.notes,
  ];
}

export function toCsv(entries: ArchiveEntry[]): string {
  return [ARCHIVE_COLUMNS, ...entries.map(archiveRow)]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n");
}

/** قيم نموذج واحد من ملف حالة طالبة بعينها. */
export function caseValues(
  state: AppState,
  studentId: string,
  formId: string,
): Record<string, string> {
  return state.caseFiles[studentId]?.[formId] ?? {};
}

/** يحفظ قيمة حقل في ملف حالة الطالبة وحدها؛ القيمة الفارغة تحذف الحقل. */
export function setCaseValue(
  state: AppState,
  studentId: string,
  formId: string,
  key: string,
  value: string,
): AppState {
  const file = state.caseFiles[studentId] ?? {};
  const values = { ...(file[formId] ?? {}) };
  if (value.trim() === "") delete values[key];
  else values[key] = value;
  return {
    ...state,
    caseFiles: { ...state.caseFiles, [studentId]: { ...file, [formId]: values } },
  };
}

/** يدمج مجموعة قيم راجعتها المعلمة في نموذج واحد دون حذف بقية حقوله. */
export function mergeCaseValues(
  state: AppState,
  studentId: string,
  formId: string,
  values: Record<string, string>,
): AppState {
  const file = state.caseFiles[studentId] ?? {};
  const current = file[formId] ?? {};
  const merged = { ...current };
  for (const [key, value] of Object.entries(values)) {
    if (value.trim()) merged[key] = value;
  }
  return {
    ...state,
    caseFiles: { ...state.caseFiles, [studentId]: { ...file, [formId]: merged } },
  };
}

/**
 * إضافة قيم الوكيل مباشرة دون خطوة إذن: تُملأ الحقول الفارغة فقط، وما كتبته المعلمة يبقى كما هو.
 * kept: القيم التي جاءت من الملف لحقول معبّأة بقيمة مختلفة، لتستبدلها المعلمة إن طلبت.
 */
export function fillCaseValues(
  state: AppState,
  studentId: string,
  formId: string,
  values: Record<string, string>,
): AppState {
  const current = state.caseFiles[studentId]?.[formId] ?? {};
  const fresh: Record<string, string> = {};
  for (const [key, value] of Object.entries(values)) {
    if (!(current[key] ?? "").trim()) fresh[key] = value;
  }
  return mergeCaseValues(state, studentId, formId, fresh);
}

export function keptCaseValues(current: Record<string, string>, values: Record<string, string>): Record<string, string> {
  const kept: Record<string, string> = {};
  for (const [key, value] of Object.entries(values)) {
    const now = (current[key] ?? "").trim();
    if (value.trim() && now && now !== value.trim()) kept[key] = value;
  }
  return kept;
}

export function tableKey(fieldId: string, row: number, column: number): string {
  return `${fieldId}.${row}.${column}`;
}

export const PLAN_MIN_NOTES = 10;

/** سبب منع طلب خطة التدخل، أو null إذا اكتملت المدخلات: قياس واحد على الأقل وملاحظات صعوبات. */
export function planInputProblem(input: PlanInput): "scores" | "difficulties" | "skill" | null {
  const scores = [input.pre.oral, input.pre.written, input.post.oral, input.post.written];
  if (scores.every((s) => s === null)) return "scores";
  if (input.difficulties.trim().length < PLAN_MIN_NOTES) return "difficulties";
  if (input.skill.trim().length === 0) return "skill";
  return null;
}

/** درجة بين 0 و100 أو null للحقل الفارغ. */
export function parseScore(text: string): number | null {
  if (text.trim() === "") return null;
  const n = Number(text);
  if (!Number.isFinite(n)) return null;
  return Math.min(100, Math.max(0, Math.round(n)));
}

export function studentPlans(state: AppState, studentId: string): StudentPlans {
  return state.plans[studentId] ?? { draft: null, entries: [] };
}

/** يضيف الخطة إلى ملف خطط الطالبة وحدها، الأحدث أولاً، دون مسّ خططها السابقة. */
export function addPlanEntry(state: AppState, studentId: string, entry: PlanEntry): AppState {
  const current = studentPlans(state, studentId);
  return {
    ...state,
    plans: { ...state.plans, [studentId]: { ...current, entries: [entry, ...current.entries] } },
  };
}

export function removePlanEntry(state: AppState, studentId: string, entryId: string): AppState {
  const current = studentPlans(state, studentId);
  return {
    ...state,
    plans: {
      ...state.plans,
      [studentId]: { ...current, entries: current.entries.filter((e) => e.id !== entryId) },
    },
  };
}

export function setPlanDraft(state: AppState, studentId: string, draft: PlanInput): AppState {
  const current = studentPlans(state, studentId);
  return { ...state, plans: { ...state.plans, [studentId]: { ...current, draft } } };
}

export const MAX_PDF_MB = 20;
export const PLANS_SLOT = "plans";

/** يقبل ملفات PDF فقط وبحجم لا يتجاوز الحد. */
export function pdfProblem(file: { name: string; type: string; size: number }): "type" | "size" | null {
  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!isPdf) return "type";
  if (file.size > MAX_PDF_MB * 1024 * 1024) return "size";
  return null;
}

/** شاهد الأداء المرفوع: صورة أو PDF ضمن الحجم المسموح. */
export function evidenceProblem(file: { name: string; type: string; size: number }): "type" | "size" | null {
  const image = /^image\/(png|jpe?g|webp)$/.test(file.type) || /\.(png|jpe?g|webp)$/i.test(file.name);
  if (!image && pdfProblem({ name: file.name, type: file.type, size: 0 }) === "type") return "type";
  if (file.size > MAX_PDF_MB * 1024 * 1024) return "size";
  return null;
}

/** عدد شواهد المنصة لمصدر واحد، من بيانات كل الطالبات مجتمعة دون أسماء أو مقارنة. */
export function evidenceCount(
  state: AppState,
  source: { kind: "records" | "prepared" | "followed" | "archive" | "lessons" | "iepPlans"; tool?: string },
): number {
  const sessions = state.tools.records["sessions"] ?? [];
  switch (source.kind) {
    case "records":
      return (state.tools.records[source.tool ?? ""] ?? []).length;
    case "prepared":
      return sessions.filter((record) => record.values["prep"] === "نعم").length;
    case "followed":
      return sessions.filter((record) => (record.values["follow"] ?? "").trim()).length;
    case "archive":
      return state.archive.length;
    case "lessons":
      return state.customLessons.length;
    case "iepPlans":
      return Object.values(state.caseFiles).reduce(
        (sum, forms) =>
          sum +
          Object.entries(forms).filter(
            ([formId, values]) => /^iep(-|$)/.test(formId) && Object.values(values).some((value) => value.trim()),
          ).length,
        0,
      );
  }
}

export function attachmentsOf(state: AppState, studentId: string, slot: string): Attachment[] {
  return state.attachments[studentId]?.[slot] ?? [];
}

function setAttachments(state: AppState, studentId: string, slot: string, list: Attachment[]): AppState {
  return {
    ...state,
    attachments: {
      ...state.attachments,
      [studentId]: { ...(state.attachments[studentId] ?? {}), [slot]: list },
    },
  };
}

/** يرفق الملف، أو يحفظ تعديل تفاصيل ملف موجود بالمعرّف نفسه دون تكراره. */
export function addAttachment(
  state: AppState,
  studentId: string,
  slot: string,
  attachment: Attachment,
): AppState {
  const list = attachmentsOf(state, studentId, slot);
  return setAttachments(state, studentId, slot, list.some((item) => item.id === attachment.id)
    ? list.map((item) => item.id === attachment.id ? { ...item, ...attachment } : item)
    : [...list, attachment]);
}

export function removeAttachment(
  state: AppState,
  studentId: string,
  slot: string,
  attachmentId: string,
): AppState {
  return setAttachments(
    state,
    studentId,
    slot,
    attachmentsOf(state, studentId, slot).filter((a) => a.id !== attachmentId),
  );
}

/** Cache one reading everywhere a shared file is referenced; preserve all other attachments. */
export function saveAttachmentResult(state:AppState, ownerId:string, slot:string, file:Attachment):AppState {
  let found=false;
  let next=state;
  for (const [key,list] of Object.entries(state.attachments[ownerId] ?? {})) {
    if (list.some((a)=>a.id===file.id)) {found=true;next=addAttachment(next,ownerId,key,file);}
  }
  return found?next:addAttachment(next,ownerId,slot,file);
}

export const STUDENT_FILE_FORMAT = "masarat-student-file";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** يتحقق من ملف الطالبة المستورد ويُبقي النماذج والمواضع المعروفة فقط؛ null إذا لم يكن ملفاً صالحاً. */
export function parseStudentFile(raw: unknown): StudentFile | null {
  if (!isRecord(raw) || raw["format"] !== STUDENT_FILE_FORMAT) return null;
  const student = raw["student"];
  if (!isRecord(student)) return null;
  const name = typeof student["name"] === "string" ? student["name"].trim() : "";
  const grade = GRADES.find((g) => g === student["grade"]);
  if (!name || !grade) return null;

  const formIds = new Set(CASE_FORMS.map((f) => f.id));
  const caseFile: StudentFile["caseFile"] = {};
  const rawCase = raw["caseFile"];
  if (isRecord(rawCase)) {
    for (const [formId, values] of Object.entries(rawCase)) {
      if (!formIds.has(formId) || !isRecord(values)) continue;
      const clean: Record<string, string> = {};
      for (const [key, value] of Object.entries(values)) {
        if (typeof value === "string" && value.trim() !== "") clean[key] = value;
      }
      caseFile[formId] = clean;
    }
  }

  const files: StudentFile["files"] = [];
  const rawFiles = raw["files"];
  if (Array.isArray(rawFiles)) {
    for (const item of rawFiles) {
      if (!isRecord(item)) continue;
      const { slot, name: fileName, data } = item;
      if (typeof slot !== "string" || typeof fileName !== "string" || typeof data !== "string") continue;
      if (slot !== PLANS_SLOT && slot !== STRATEGIC_SLOT && slot !== HOMEWORK_SLOT && !/^lesson#\d+$/.test(slot) && !formIds.has(slot)) continue;
      files.push({ slot, name: fileName, data });
    }
  }
  const strings = (value: unknown): Record<string, string> => {
    const clean: Record<string, string> = {};
    if (isRecord(value)) {
      for (const [key, item] of Object.entries(value)) {
        if (typeof item === "string" && item.trim() !== "") clean[key] = item;
      }
    }
    return clean;
  };
  const lessons: StudentLesson[] = [];
  const rawLessons = raw["lessons"];
  if (Array.isArray(rawLessons)) {
    for (const item of rawLessons) {
      // الدرس غير الصالح يبقى في مكانه فارغاً حتى لا يختل ترتيب مواضع الملفات lesson#n
      const ok = isRecord(item) && typeof item["subject"] === "string" && typeof item["lesson"] === "string";
      lessons.push({
        subject: ok ? (item["subject"] as string) : "",
        lesson: ok ? (item["lesson"] as string).trim() : "",
        values: ok ? strings(item["values"]) : {},
        days: ok && Array.isArray(item["days"]) ? item["days"].map(strings) : [],
      });
    }
  }
  return { student: { name, grade }, caseFile, files, lessons };
}

/** موضع ملفات «التدريس الاستراتيجي» في مرفقات الطالبة. */
export const STRATEGIC_SLOT = "strategic";

/** أوراق الواجب المستقلة؛ إرفاقها لا ينشئ حصة ولا يسجل إنجازاً. */
export const HOMEWORK_SLOT = "homework";

/** اكتمال أنواع المرفقات فقط، لا مطابقة محتواها ولا تنفيذ الدرس. لا يغير أي سجل. */
export function lessonAttachmentStatus(files: readonly Attachment[]) {
  const names = files.map((file) => lessonWords(`${file.name} ${file.title ?? ""}`).join(" "));
  const parts = [
    { label: "التحضير / نموذج (13)", present: names.some((name) => /تحضير|اجراءات|اجراءت|نموذج (?:رقم )?13/.test(name)) },
    { label: "تقرير التنفيذ", present: names.some((name) => /تقرير.*تنفيذ/.test(name)) },
    { label: "ورقة العمل", present: names.some((name) => /ورقه عمل/.test(name) && !/(?:^| )حل(?:ول)?(?: |$)/.test(name)) },
    { label: "الحل للمعلمة", present: names.some((name) => /(?:^| )حل(?:ول)?(?: |$)/.test(name)) },
  ];
  return { parts, missing: parts.filter((part) => !part.present).map((part) => part.label), complete: parts.every((part) => part.present) };
}

/** كلمات اسم الدرس بعد توحيد الكتابة: بلا تشكيل ولا «ال» ولا كلمات عامة مثل درس وحصة. */
export function lessonWords(name: string): string[] {
  return name
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\u0621-\u064A0-9]+/g, " ")
    .split(" ")
    .map((word) => word.replace(/^ال(?=.{2,})/, ""))
    .filter((word) => word && !["درس", "حصه", "نص", "في", "علي", "من"].includes(word));
}

/** الدرس نفسه إذا احتوى أحد الاسمين كل كلمات الآخر (مثل «الحال» و«درس الحال — الحصة الأولى»). */
export function sameLesson(a: string, b: string): boolean {
  const x = lessonWords(a);
  const y = lessonWords(b);
  if (x.length === 0 || y.length === 0) return false;
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  return short.every((word) => long.includes(word));
}

/** موضع ملفات درس داخل مرفقات الطالبة: لكل مهارة في خطة مادتها موضعها. */
export function lessonSlot(planId: string, skill: string): string {
  return `lesson:${planId}:${lessonWords(skill).join("-")}`;
}

export function isLessonSlot(slot: string): boolean {
  return slot.startsWith("lesson:") || slot === STRATEGIC_SLOT;
}

/**
 * يضع الملف المستورد في ملف الطالبة صاحبة الاسم نفسه، أو ينشئ لها ملفاً جديداً.
 * القيم المستوردة تملأ حقولها فقط ولا تمسّ بقية حقول الطالبة ولا ملفات غيرها.
 * الدروس: الدرس المسجل من قبل تُستكمل حقوله الفارغة فقط ولا يتغير تاريخه ولا يُكرَّر،
 * والدرس الناقص يُضاف بأيامه. الملف المرفق من قبل بالاسم والحجم نفسيهما لا يُكرَّر.
 */
export function applyStudentFile(
  state: AppState,
  file: StudentFile,
  newStudentId: string,
  attachments: { slot: string; attachment: Attachment }[],
  now = new Date().toISOString(),
): { state: AppState; studentId: string; created: boolean; lessonsAdded: number; lessonsCompleted: number } {
  const existing = state.students.find((s) => s.name.trim() === file.student.name);
  const studentId = existing?.id ?? newStudentId;
  let next: AppState = existing
    ? state
    : { ...state, students: [...state.students, { id: studentId, ...file.student }] };
  const current = next.caseFiles[studentId] ?? {};
  const merged = { ...current };
  for (const [formId, values] of Object.entries(file.caseFile)) {
    merged[formId] = { ...(current[formId] ?? {}), ...values };
  }
  next = { ...next, caseFiles: { ...next.caseFiles, [studentId]: merged }, activeStudentId: studentId };

  let sessions = [...(next.tools.records["sessions"] ?? [])];
  const slots = new Map<string, string>();
  let lessonsAdded = 0;
  let lessonsCompleted = 0;
  (file.lessons ?? []).forEach((lesson, index) => {
    const planId = iepPlanOfSubject(lesson.subject);
    if (!planId || !lesson.lesson) return;
    const matches = sessions.filter(
      (record) =>
        record.studentId === studentId &&
        iepPlanOfSubject(record.values["subject"] ?? "") === planId &&
        sameLesson(record.values["lesson"] ?? "", lesson.lesson),
    );
    slots.set(`lesson#${index}`, lessonSlot(planId, matches[0]?.values["lesson"] ?? lesson.lesson));
    if (matches.length > 0) {
      const ids = new Set(matches.map((record) => record.id));
      let touched = false;
      sessions = sessions.map((record) => {
        if (!ids.has(record.id)) return record;
        const values = { ...record.values };
        for (const [key, value] of Object.entries(lesson.values)) {
          if (!(values[key] ?? "").trim()) {
            values[key] = value;
            touched = true;
          }
        }
        return { ...record, values };
      });
      if (touched) lessonsCompleted += 1;
      return;
    }
    const days = lesson.days.length > 0 ? lesson.days : [{}];
    days.forEach((day, d) => {
      sessions.push({
        id: `ses-${newStudentId}-${index}-${d}`,
        studentId,
        values: { subject: lesson.subject, lesson: lesson.lesson, ...lesson.values, ...day },
        updatedAt: now,
        history: [],
      });
    });
    lessonsAdded += 1;
  });
  if ((file.lessons ?? []).length > 0) {
    next = { ...next, tools: { ...next.tools, records: { ...next.tools.records, sessions } } };
  }

  for (const { slot, attachment } of attachments) {
    const target = slots.get(slot) ?? slot;
    if (/^lesson#/.test(target)) continue;
    const already = attachmentsOf(next, studentId, target).some(
      (item) => item.name === attachment.name && item.size === attachment.size,
    );
    if (!already) next = addAttachment(next, studentId, target, attachment);
  }
  return { state: next, studentId, created: !existing, lessonsAdded, lessonsCompleted };
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** يصحّح أشهر خطأ في استخراج نص PDF العربي: «الا» في أول الكلمة تُستخرج «اال». */
export function repairPdfArabic(text: string): string {
  return text.replace(/(^|[^\u0621-\u064A])([وفبك]?)اال(?=[\u0621-\u064A])/gm, "$1$2الا");
}

/** حد النص الذي يُرسل للوكيل في المرة الواحدة، وأقصى عدد أجزاء للملف الطويل. */
export const PLAN_PART_CHARS = 18_000;
export const PLAN_MAX_PARTS = 8;

/** يقسّم نص خطة طويل إلى أجزاء عند حدود الفقرات والأسطر حتى يُقرأ كل جزء في طلب قصير. */
export function splitPlanText(text: string, size: number = PLAN_PART_CHARS): string[] {
  const parts: string[] = [];
  let rest = text.trim();
  while (rest.length > size) {
    const window = rest.slice(0, size);
    const cut = [window.lastIndexOf("\n\n"), window.lastIndexOf("\n"), window.lastIndexOf(" ")].find((index) => index > size / 2);
    const at = cut ?? size;
    parts.push(rest.slice(0, at).trim());
    rest = rest.slice(at).trim();
  }
  if (rest) parts.push(rest);
  return parts;
}

const IEP_ROW_LIMITS = { team: 7, schedule: 5, tests: 5, goals: 12, support: 6, consult: 3 } as const;
const IEP_LINE_FIELDS = new Set(["strengths", "needs", "notes", "history"]);

/** يجمع ما استخرجه الوكيل من أجزاء الملف: أول قيمة للحقل المفرد، وجمع الأسطر والصفوف دون تكرار. */
export function mergeIepSuggestions(parts: readonly IepSuggestion[]): IepSuggestion | null {
  const [first, ...others] = parts;
  if (!first) return null;
  const merged = JSON.parse(JSON.stringify(first)) as IepSuggestion;
  const target = merged as unknown as Record<string, unknown>;
  for (const part of others) {
    for (const [key, value] of Object.entries(part)) {
      const current = target[key];
      if (typeof value === "string" && typeof current === "string") {
        if (IEP_LINE_FIELDS.has(key)) {
          const lines = [...current.split("\n"), ...value.split("\n")].map((line) => line.trim()).filter(Boolean);
          target[key] = [...new Set(lines)].join("\n");
        } else if (!current.trim()) target[key] = value;
      } else if (Array.isArray(value) && Array.isArray(current)) {
        const seen = new Set(current.map((row) => JSON.stringify(row)));
        for (const row of value) {
          const id = JSON.stringify(row);
          if (!seen.has(id)) {
            seen.add(id);
            current.push(row);
          }
        }
      }
    }
  }
  for (const [key, limit] of Object.entries(IEP_ROW_LIMITS)) {
    const rows = target[key];
    if (Array.isArray(rows)) target[key] = rows.slice(0, limit);
  }
  return merged;
}

/** حجم الملف بصيغة مقروءة للرسائل. */
export function fileSizeLabel(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} ميغابايت` : `${Math.max(1, Math.round(bytes / 1024))} كيلوبايت`;
}

/** يحجب اسم الطالبة وأرقام الهوية والتواصل قبل إرسال نص الخطة إلى النموذج. */
export function redactStudentIdentifiers(text: string, studentName: string): string {
  let clean = text
    .normalize("NFKC")
    .replace(/\u0000/g, "")
    .split("\n")
    .map((line) =>
      /اسم\s+الطالبة|اسمها|رقم\s+(الهوية|السجل)|السجل\s+المدني|هوية\s+الطالبة/.test(line)
        ? "[بيانات تعريف الطالبة محجوبة]"
        : line,
    )
    .join("\n");
  const names = [studentName.trim(), ...studentName.trim().split(/\s+/)]
    .filter((name) => name.length >= 3)
    .sort((a, b) => b.length - a.length);
  for (const name of new Set(names)) {
    // بعض ملفات PDF تقلب حرفي «لا» إلى «ال» عند الاستخراج؛ يُحجب الاسم بالصورتين.
    const pattern = escapeRegExp(name).replace(/لا/g, "(?:لا|ال)");
    clean = clean.replace(new RegExp(pattern, "g"), "[اسم الطالبة]");
  }
  clean = clean.replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, "[بريد محجوب]");
  clean = clean.replace(/[0-9٠-٩]{5,}/g, "[رقم محجوب]");
  return clean;
}

const IEP_TEXT_FIELDS = [
  "year",
  "term",
  "history",
  "periods",
  "subject",
  "strengths",
  "needs",
  "longGoal",
  "adaptCurriculum",
  "adaptHomework",
  "adaptExams",
  "notes",
] as const;
const IEP_DATE_FIELDS = ["birth", "evalDate", "reEvalDate", "editDate"] as const;
const IEP_CHOICES: Record<"type" | "teaching" | "place", string[]> = {
  type: ["صعوبات التعلم", "ذكاء حدّي (برنامج يسير)", "إعاقة أخرى"],
  teaching: ["فردي", "مجموعة", "تدريس أكاديمي", "تدريس استراتيجي", "تدريس تشاركي", "تدريب الأقران"],
  place: ["غرفة المصادر", "الفصل", "مشترك", "أخرى"],
};

/** يحوّل مسودة الوكيل إلى حقول النموذج المعروفة فقط، ولا يعيد اسم الطالبة إلى فريق العمل. */
export function iepSuggestionValues(
  suggestion: IepSuggestion,
  studentName: string,
): Record<string, string> {
  const values: Record<string, string> = {};
  const clean = (value: string) =>
    redactStudentIdentifiers(value, studentName)
      .replace(/\[اسم الطالبة\]|\[بيانات تعريف الطالبة محجوبة\]/g, "")
      .trim()
      .slice(0, 6000);
  const put = (key: string, value: string) => {
    const next = clean(value);
    if (next) values[key] = next;
  };
  for (const key of IEP_TEXT_FIELDS) put(key, suggestion[key]);
  for (const key of IEP_DATE_FIELDS) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(suggestion[key])) put(key, suggestion[key]);
  }
  for (const key of ["type", "teaching", "place"] as const) {
    if (IEP_CHOICES[key].includes(suggestion[key])) put(key, suggestion[key]);
  }

  const rows = (
    table: string,
    source: string[][],
    columns: number,
    options: { skipStudent?: boolean } = {},
  ) => {
    const kept = options.skipStudent
      ? source.filter((row) => !row.some((cell) => /(^|\s)طالبة(\s|$)/.test(cell)))
      : source;
    kept.slice(0, table === "goals" ? 12 : 7).forEach((row, r) => {
      row.slice(0, columns).forEach((cell, c) => put(tableKey(table, r, c), cell));
    });
  };
  rows("team", suggestion.team.map((x) => [x.name, x.role]), 2, { skipStudent: true });
  rows("schedule", suggestion.schedule.map((x) => [x.day, x.periods]), 2);
  rows("tests", suggestion.tests.map((x) => [x.name, x.type, x.results]), 3);
  rows("goals", suggestion.goals.map((x) => [x.short, x.instructional, x.start, x.end]), 4);
  rows(
    "support",
    suggestion.support.map((x) => [x.type, x.longGoal, x.shortGoal, x.start, x.end, x.responsible]),
    6,
  );
  rows("consult", suggestion.consult.map((x) => [x.date, x.audience, x.activity, x.outcomes]), 4);
  return values;
}

/** يقرأ أسماء الطالبات المكتوبة: اسم في كل سطر (أو بفاصلة)، دون تكرار ودون من سبقت إضافتها. */
export function parseStudentNames(text: string, existing: string[]): string[] {
  const seen = new Set(existing.map((name) => name.trim().replace(/\s+/g, " ")));
  const names: string[] = [];
  for (const part of text.split(/[\n\r,،؛;]+/)) {
    const name = part.trim().replace(/\s+/g, " ").slice(0, 80);
    if (!name || seen.has(name)) continue;
    seen.add(name);
    names.push(name);
  }
  return names;
}

/** يضيف الطالبات الجديدات بملف مستقل لكل واحدة، ويفتح ملف أولاهن. الحالة (track) تُسجَّل لكل واحدة إن اختيرت. */
export function addStudents(state: AppState, names: string[], grade: Grade, idBase: string, track?: TrackId): AppState {
  const added: Student[] = parseStudentNames(names.join("\n"), state.students.map((s) => s.name)).map(
    (name, i) => ({ id: `${idBase}-${i}`, name, grade, ...(track ? { track } : {}) }),
  );
  const first = added[0];
  if (!first) return state;
  let next: AppState = {
    ...state,
    students: [...state.students, ...added],
    activeStudentId: first.id,
    activeLessonId: "ar-1",
  };
  if (track) for (const student of added) next = fillCaseType(next, student.id, track);
  return next;
}

/** يكتب «نوع الحالة» في خطة كل مادة حين يكون فارغاً فقط؛ ما كتبته المعلمة لا يُستبدل. */
function fillCaseType(state: AppState, studentId: string, track: TrackId): AppState {
  let next = state;
  for (const plan of IEP_PLANS) next = fillCaseValues(next, studentId, plan.formId, { type: TRACKS[track].caseType });
  return next;
}

/** حالة الطالبة المسجَّلة، أو null للطالبة السابقة التي لم تُحدَّد حالتها. */
export function trackOf(student: Pick<Student, "track">): TrackInfo | null {
  return student.track ? TRACKS[student.track] : null;
}

/** يحدّد حالة الطالبة (أو يغيّرها) دون مسّ أي شيء كُتب في ملفها. */
export function setStudentTrack(state: AppState, studentId: string, track: TrackId): AppState {
  if (!state.students.some((student) => student.id === studentId)) return state;
  const students = state.students.map((student) => (student.id === studentId ? { ...student, track } : student));
  return fillCaseType({ ...state, students }, studentId, track);
}

function hasValue(values: Record<string, string>, fieldId: string): boolean {
  return Object.entries(values).some(
    ([key, value]) => (key === fieldId || key.startsWith(`${fieldId}.`)) && value.trim() !== "",
  );
}

/** نماذج ملف الحالة الظاهرة لحالة الطالبة؛ النموذج المعبّأ يبقى ظاهراً دائماً. */
export function trackForms(track: TrackId | undefined, caseFile: Record<string, Record<string, string>>): CaseForm[] {
  if (!track) return CASE_FORMS;
  const hidden = TRACKS[track].hiddenForms;
  return CASE_FORMS.filter(
    (form) => !hidden.includes(form.id) || Object.values(caseFile[form.id] ?? {}).some((value) => value.trim() !== ""),
  );
}

/**
 * حقول النموذج الرسمية مع ما تضيفه المنصة لحالة الطالبة، دون إخفاء شيء (للطباعة الموحدة).
 * حقل إضافي كُتب فيه يبقى ولو تغيّرت الحالة.
 */
export function withTrackExtras(
  track: TrackId | undefined,
  formId: string,
  fields: CaseField[],
  values: Record<string, string>,
): CaseField[] {
  const base = isIepForm(formId) ? "iep" : formId;
  const extras = TRACK_IDS.flatMap((id) =>
    TRACKS[id].extraFields.filter((extra) => extra.form === base && (id === track || hasValue(values, extra.field.id))),
  );
  if (extras.length === 0) return fields;
  return fields.flatMap((field) => [
    field,
    ...extras.filter((extra) => "id" in field && extra.after === field.id).map((extra) => extra.field),
  ]);
}

/** حقول النموذج الظاهرة لحالة الطالبة؛ الحقل الذي فيه قيمة يبقى ظاهراً دائماً، والعنوان الذي لم يبقَ تحته حقل يُحذف. */
export function trackFields(
  track: TrackId | undefined,
  formId: string,
  fields: CaseField[],
  values: Record<string, string>,
): CaseField[] {
  const all = withTrackExtras(track, formId, fields, values);
  if (!track) return all;
  const base = isIepForm(formId) ? "iep" : formId;
  const hidden = TRACKS[track].hiddenFields;
  const kept = all.filter(
    (field) =>
      field.kind === "heading" ||
      field.kind === "note" ||
      !hidden.includes(`${base}.${field.id}`) ||
      hasValue(values, field.id),
  );
  return kept.filter((field, i) => {
    if (field.kind !== "heading") return true;
    const next = kept[i + 1];
    return next !== undefined && next.kind !== "heading";
  });
}

/** قائمة الاختبارات التشخيصية لحالة الطالبة؛ بلا حالة تبقى القائمة العامة. */
export function trackTests(track: TrackId | undefined, fallback: string[]): string[] {
  return track ? TRACKS[track].tests : fallback;
}

/**
 * يحوّل طلب تسجيل مسبق إلى طالبة نشطة بالحالة المكتوبة في الطلب (صعوبات تعلم إن لم تُكتب): يُنشئ ملفها (أو يفتح ملف طالبة بالاسم نفسه)،
 * ينقل اسم ولي الأمر وجواله إلى نموذج (3) إن كانا فارغين، ويؤشّر الطلب. null إن لم يكن في الطلب اسم.
 */
export function activateWaitlist(
  state: AppState,
  recordId: string,
  idBase: string,
  now: string,
): { state: AppState; studentId: string } | null {
  const record = (state.tools.records["waitlist"] ?? []).find((item) => item.id === recordId);
  const name = (record?.values["name"] ?? "").trim().replace(/\s+/g, " ");
  if (!record || !name) return null;
  const linked = state.students.find((student) => student.id === record.values["student"]);
  const sameName = state.students.find((student) => student.name === name);
  const grade = GRADES.find((item) => item === record.values["grade"]) ?? GRADES[0];
  // الطلبات السابقة بلا حالة كانت لصعوبات التعلم
  const track = TRACK_IDS.find((id) => TRACKS[id].label === record.values["track"]) ?? "ld";
  let next = state;
  let studentId = (linked ?? sameName)?.id;
  if (!studentId) {
    next = addStudents(state, [name], grade, idBase, track);
    studentId = `${idBase}-0`;
  } else if (!(linked ?? sameName)?.track) {
    next = setStudentTrack(state, studentId, track);
  }
  const contact: Record<string, string> = {};
  if (record.values["guardian"]) contact["guardian"] = record.values["guardian"];
  if (record.values["phone"]) contact["phone"] = record.values["phone"];
  next = fillCaseValues(next, studentId, "assessment", contact);
  next = saveToolRecord(
    next,
    "waitlist",
    {
      id: record.id,
      studentId: null,
      values: { ...record.values, status: WAITLIST_ACTIVE, student: studentId, activated: now.slice(0, 10) },
    },
    true,
    now,
  );
  return { state: { ...next, activeStudentId: studentId }, studentId };
}

/** يستنتج اسم الطالبة وصفها من نص خطتها على الجهاز نفسه، لتُحجب هويتها قبل أي إرسال. */
export function guessStudentIdentity(text: string): { name: string; grade: Grade | null } {
  const clean = text.normalize("NFKC").replace(/ـ/g, "");
  let name = "";
  const label = /اسم\s+الطالبة\s*:?\s*([^\n\r]*)/.exec(clean);
  if (label) {
    const rest = (label[1] ?? "").split(
      /[:\d٠-٩]|\s(?:الصف|تاريخ|رقم|العمر|المدرسة|اسم|الفصل|العام|السنة|الجنسية|المرحلة|نوع)(?=\s|:|$)/,
    )[0];
    name = (rest ?? "")
      .split(/\s+/)
      .filter((word) => /^[\u0621-\u064A]+$/.test(word))
      .slice(0, 4)
      .join(" ");
  }
  let grade: Grade | null = null;
  for (const match of clean.matchAll(/الصف(?:\s+الدراسي)?\s*:?\s*(\S+)/g)) {
    const token = match[1] ?? "";
    if (/^(?:1|١|أول|الأول|اول|الاول)/.test(token)) grade = "أول متوسط";
    else if (/^(?:2|٢|ثاني|الثاني)/.test(token)) grade = "ثاني متوسط";
    else if (/^(?:3|٣|ثالث|الثالث)/.test(token)) grade = "ثالث متوسط";
    if (grade) break;
  }
  return { name, grade };
}

/** يحفظ سجلاً في أحد أقسام الأدوات؛ التعديل يُبقي النسخة السابقة حين يطلب القسم ذلك. */
export function saveToolRecord(
  state: AppState,
  toolId: string,
  input: { id: string; studentId: string | null; values: Record<string, string> },
  keepHistory: boolean,
  now: string,
): AppState {
  const values: Record<string, string> = {};
  for (const [key, value] of Object.entries(input.values)) {
    if (value.trim()) values[key] = value.trim();
  }
  const list = state.tools.records[toolId] ?? [];
  const existing = list.find((record) => record.id === input.id);
  const changed = existing ? JSON.stringify(existing.values) !== JSON.stringify(values) : true;
  const record: ToolRecord = existing
    ? {
        ...existing,
        values,
        updatedAt: changed ? now : existing.updatedAt,
        history:
          keepHistory && changed
            ? [{ at: existing.updatedAt, values: existing.values }, ...existing.history]
            : existing.history,
      }
    : { id: input.id, studentId: input.studentId, values, updatedAt: now, history: [] };
  const next = existing ? list.map((r) => (r.id === input.id ? record : r)) : [record, ...list];
  return { ...state, tools: { ...state.tools, records: { ...state.tools.records, [toolId]: next } } };
}

export function removeToolRecord(state: AppState, toolId: string, id: string): AppState {
  const list = (state.tools.records[toolId] ?? []).filter((record) => record.id !== id);
  return { ...state, tools: { ...state.tools, records: { ...state.tools.records, [toolId]: list } } };
}

/** سجلات قسم لطالبة واحدة، أو السجلات العامة حين لا يخص القسم طالبة. */
export function toolRecords(state: AppState, toolId: string, studentId: string | null): ToolRecord[] {
  return (state.tools.records[toolId] ?? []).filter((record) => record.studentId === studentId);
}

function validIso(iso: string): boolean {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? asUtc(iso) : null;
  return !!date && date.toISOString().slice(0, 10) === iso;
}

/** تاريخ التحقق والإنجاز لحصة: تاريخ تقرير التنفيذ إن وُجد، وإلا التاريخ المكتوب في ملف التحضير. */
export function achievementDate(values: Record<string, string>): { date: string; source: "report" | "prep" } | null {
  const done = values["done"] ?? "";
  const date = values["date"] ?? "";
  // نتيجة التقييم في نموذج 13: ما لم تُتقَن (يستكمل، يعاد، غياب…) لا تُحتسب تحققاً ويوثَّق تاريخها في الملحوظات
  const outcome = values["outcome"] ?? "";
  if (outcome && outcome !== SESSION_MASTERED) return null;
  if (values["report"] === "نعم" && validIso(done)) return { date: done, source: "report" };
  if ((values["prep"] === "نعم" || values["report"] === "نعم") && validIso(date)) return { date, source: "prep" };
  return null;
}

/** حصص الطالبة المتحققة: لها تحضير أو تقرير بتاريخ صحيح؛ الأحدث أولاً. قاعدة المعلمة: تاريخ التحضير هو تاريخ التحقق. */
export function completedSessions(records: ToolRecord[], studentId: string, planId?: string): ToolRecord[] {
  const when = (record: ToolRecord) => achievementDate(record.values)?.date ?? "";
  return records
    .filter(
      (record) =>
        record.studentId === studentId &&
        !!when(record) &&
        (!planId || iepPlanOfSubject(record.values["subject"] ?? "") === planId),
    )
    .sort((a, b) => when(b).localeCompare(when(a)));
}

export interface SkillFollowUp {
  skill: string;
  /** أرقام الأهداف قصيرة المدى المذكورة في حصص المهارة */
  goal: string;
  /** حصص المهارة من الأقدم إلى الأحدث؛ documented تعني متحققة بتاريخ التحضير أو التقرير */
  rows: { record: ToolRecord; date: string; documented: boolean }[];
  done: number;
  lastDone: string;
}

/** سجل متابعة طالبة واحدة في خطة مادة واحدة، مجمّعاً بحسب المهارة. */
export function followUpBySkill(records: ToolRecord[], studentId: string, planId: string): SkillFollowUp[] {
  const documented = new Set(completedSessions(records, studentId, planId).map((record) => record.id));
  const groups = new Map<string, SkillFollowUp>();
  for (const record of records) {
    const v = record.values;
    const skill = (v["lesson"] ?? "").replace(/\s+/g, " ").trim();
    if (record.studentId !== studentId || !skill || iepPlanOfSubject(v["subject"] ?? "") !== planId) continue;
    const isDone = documented.has(record.id);
    const group = groups.get(skill) ?? { skill, goal: "", rows: [], done: 0, lastDone: "" };
    group.rows.push({ record, date: achievementDate(v)?.date ?? v["date"] ?? "", documented: isDone });
    groups.set(skill, group);
  }
  const key = (date: string) => date || "9999";
  const list = [...groups.values()];
  for (const group of list) {
    group.rows.sort((a, b) => key(a.date).localeCompare(key(b.date)));
    const done = group.rows.filter((row) => row.documented);
    group.done = done.length;
    group.lastDone = done.at(-1)?.date ?? "";
    group.goal = [...new Set(group.rows.map((row) => (row.record.values["goal"] ?? "").trim()).filter(Boolean))].join("، ");
  }
  return list.sort((a, b) => key(a.rows[0]?.date ?? "").localeCompare(key(b.rows[0]?.date ?? "")));
}

/** يكتب قيمة حقل واحد في سجل محفوظ (مثل ملاحظة المتابعة) دون مسّ بقية حقوله. */
export function setToolValue(state: AppState, toolId: string, id: string, key: string, value: string, now: string): AppState {
  const list = (state.tools.records[toolId] ?? []).map((record) => {
    if (record.id !== id) return record;
    const values = { ...record.values };
    if (value.trim()) values[key] = value;
    else delete values[key];
    return { ...record, values, updatedAt: now };
  });
  return { ...state, tools: { ...state.tools, records: { ...state.tools.records, [toolId]: list } } };
}

/** أسابيع الدراسة من الأحد إلى الخميس ابتداءً من أسبوع تاريخ البداية. */
export function schoolWeeks(startIso: string, count = 18): { n: number; from: string; to: string }[] {
  const start = asUtc(startIso);
  if (!start) return [];
  const sunday = new Date(start.getTime() - start.getUTCDay() * 86_400_000);
  const iso = (date: Date) => date.toISOString().slice(0, 10);
  return Array.from({ length: count }, (_, i) => {
    const from = new Date(sunday.getTime() + i * 7 * 86_400_000);
    return { n: i + 1, from: iso(from), to: iso(new Date(from.getTime() + 4 * 86_400_000)) };
  });
}

/** يقرأ أسئلة التحضير: «السؤال | خيار | خيار | رقم الإجابة الصحيحة» في كل سطر، ويتجاوز غير المكتمل. */
export function parseQuestionLines(text: string): QuizQuestion[] {
  const questions: QuizQuestion[] = [];
  for (const line of text.split(/\r?\n/)) {
    const parts = line.split("|").map((part) => part.trim());
    const q = parts[0] ?? "";
    const answer = Number((parts.at(-1) ?? "").replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))));
    const options = parts.slice(1, -1).filter((option) => option.length > 0);
    if (!q || options.length < 2 || !Number.isInteger(answer) || answer < 1 || answer > options.length) continue;
    questions.push({ q, options, answer: answer - 1 });
  }
  return questions;
}

/** اعتماد خطة الطالبة: التوقيع يضع تاريخ اليوم وينقل الحالة إلى «معتمدة»، وإلغاؤه يعيدها مسودة. */
export function approvePlan(state: AppState, studentId: string, signature: string, today: string): AppState {
  return setApproval(state, studentId, { status: "معتمدة", signature, date: today });
}

export function cancelApproval(state: AppState, studentId: string): AppState {
  return setApproval(state, studentId, { status: "مسودة", signature: null, date: null });
}

export function planApproval(state: AppState, studentId: string): PlanApproval {
  return state.tools.approvals[studentId] ?? { status: "مسودة", signature: null, date: null };
}

/** تغيير الحالة يدوياً؛ «معتمدة» و«قيد التنفيذ» لا تُختاران قبل توقيع الاعتماد. */
export function setApprovalStatus(state: AppState, studentId: string, status: ApprovalStatus): AppState {
  const current = planApproval(state, studentId);
  if ((status === "معتمدة" || status === "قيد التنفيذ") && !current.signature) return state;
  if ((status === "مسودة" || status === "بانتظار الاعتماد") && current.signature) return state;
  return setApproval(state, studentId, { ...current, status });
}

function setApproval(state: AppState, studentId: string, approval: PlanApproval): AppState {
  return {
    ...state,
    tools: { ...state.tools, approvals: { ...state.tools.approvals, [studentId]: approval } },
  };
}

/** كم حقلاً عُبّئ من حقول خطوة أو نموذج؛ الجدول يُعدّ معبّأً إذا كُتبت فيه خانة واحدة. */
export function fieldsProgress(
  fields: readonly ({ kind: string } & { id?: string })[],
  values: Record<string, string>,
): { filled: number; total: number } {
  let filled = 0;
  let total = 0;
  for (const field of fields) {
    const id = field.id;
    if (!id) continue;
    total += 1;
    const done =
      field.kind === "table"
        ? Object.entries(values).some(([key, value]) => key.startsWith(`${id}.`) && value.trim() !== "")
        : (values[id] ?? "").trim() !== "";
    if (done) filled += 1;
  }
  return { filled, total };
}

/** يضيف العبارة في سطر جديد إن لم تكن موجودة، ويحذف سطرها إن كانت موجودة؛ بقية النص لا يُمس. */
export function toggleLine(text: string, line: string): string {
  const lines = text.split("\n");
  if (lines.some((item) => item.trim() === line)) {
    return lines.filter((item) => item.trim() !== line).join("\n");
  }
  return text.trim() === "" ? line : `${text.replace(/\s+$/, "")}\n${line}`;
}

/** يحدد من اسم المادة أيّ خطة فردية تخصها: الرياضيات أو لغتي؛ null إذا لم تتضح المادة. */
export function iepPlanOfSubject(subject: string): "iep" | "iep-math" | null {
  const text = subject.replace(/[\u064B-\u0652\u0640]/g, "");
  if (/رياضيات|حساب/.test(text)) return "iep-math";
  if (/لغتي|لغة|عربي|قراءة|إملاء|املاء/.test(text)) return "iep";
  return null;
}

export interface TimetableEntry {
  planId: string;
  text: string;
}

/**
 * الجدول الزمني الموحّد للطالبة: يجمع جداول حصص خطط المواد في شبكة واحدة (يوم × حصة).
 * الخانة التي فيها أكثر من مادة تعارض تراه المعلمة وتقرر فيه.
 */
export function studentTimetable(
  caseFile: Record<string, Record<string, string>>,
  planIds: readonly string[],
  gridId: string,
  days: number,
  periods: number,
): TimetableEntry[][][] {
  return Array.from({ length: days }, (_, day) =>
    Array.from({ length: periods }, (_, period) =>
      planIds.flatMap((planId) => {
        const text = (caseFile[planId]?.[tableKey(gridId, day, period)] ?? "").trim();
        return text ? [{ planId, text }] : [];
      }),
    ),
  );
}

/** عدد صفوف الأهداف قصيرة المدى التي كُتب فيها شيء في خطة مادة. */
export function filledGoalRows(values: Record<string, string>): number {
  const rows = new Set<string>();
  for (const [key, value] of Object.entries(values)) {
    const match = /^goals\.(\d+)\./.exec(key);
    if (match?.[1] && value.trim()) rows.add(match[1]);
  }
  return rows.size;
}

export type PathStepId = "skills" | "goals" | "weeks" | "timetable";

export interface PathStep {
  id: PathStepId;
  count: number;
  /** أول خطوة لم يُدخل فيها شيء بعد: هي الخطوة التالية للمعلمة */
  next: boolean;
}

/**
 * مسار الطالبة بالترتيب: مهارات صفها في «المنهج»، ثم أهداف خططها، ثم أسابيع صفها في «التوزيع»،
 * ثم خانات جدولها الأسبوعي في خططها. يُشتق مما أدخلته المعلمة ولا يُخزَّن.
 */
export function studentPath(
  student: Student,
  caseFile: Record<string, Record<string, string>>,
  curriculum: readonly ToolRecord[],
  distribution: readonly ToolRecord[],
  gridId: string,
): PathStep[] {
  const sameGrade = (records: readonly ToolRecord[]) =>
    records.filter((record) => record.values["grade"] === student.grade).length;
  const plans = IEP_PLANS.map((plan) => caseFile[plan.formId] ?? {});
  const counts: [PathStepId, number][] = [
    ["skills", sameGrade(curriculum)],
    ["goals", plans.reduce((sum, values) => sum + filledGoalRows(values), 0)],
    ["weeks", sameGrade(distribution)],
    [
      "timetable",
      plans.reduce(
        (sum, values) =>
          sum + Object.entries(values).filter(([key, value]) => key.startsWith(`${gridId}.`) && value.trim()).length,
        0,
      ),
    ],
  ];
  const nextId = counts.find(([, count]) => count === 0)?.[0];
  return counts.map(([id, count]) => ({ id, count, next: id === nextId }));
}

export interface TeacherSlot {
  studentId: string;
  name: string;
  planId: string;
  text: string;
}

/** جدول المعلمة الأسبوعي: يجمع جداول حصص المواد من خطط كل الطالبات (يوم × حصة)، ولا يُخزَّن. */
export function teacherTimetable(
  students: readonly Student[],
  caseFiles: Record<string, Record<string, Record<string, string>>>,
  planIds: readonly string[],
  gridId: string,
  days: number,
  periods: number,
): TeacherSlot[][][] {
  return Array.from({ length: days }, (_, day) =>
    Array.from({ length: periods }, (_, period) =>
      students.flatMap((student) =>
        planIds.flatMap((planId) => {
          const text = (caseFiles[student.id]?.[planId]?.[tableKey(gridId, day, period)] ?? "").trim();
          return text ? [{ studentId: student.id, name: student.name, planId, text }] : [];
        }),
      ),
    ),
  );
}

/** أيام الأسبوع الدراسي (الأحد–الخميس) الذي يقع فيه التاريخ، بصيغة ISO. */
export function schoolWeek(iso: string, days: number): string[] {
  const date = asUtc(iso);
  if (!date) return [];
  const sunday = date.getTime() - date.getUTCDay() * 86_400_000;
  return Array.from({ length: days }, (_, i) => new Date(sunday + i * 86_400_000).toISOString().slice(0, 10));
}

export interface DayScheduleRow {
  studentId: string;
  name: string;
  /** رقم الحصة (1…)، أو null لحصة منفذة لم يُكتب رقمها */
  period: number | null;
  subject: string;
  /** ما كُتب في خانة جدول الحصص، إن كانت الحصة مجدولة */
  text: string;
  scheduled: boolean;
  /** الدرس المنفذ في هذا التاريخ، إن سُجّلت له حصة */
  lesson: string;
}

/**
 * حصص يوم بتاريخه: المجدول من جداول حصص المواد في خطط الطالبات، ومعه ما نُفّذ فعلاً في ذلك التاريخ.
 * الحصة المنفذة تُربط بخانتها المجدولة (الطالبة والمادة ورقم الحصة) فلا تظهر مرتين، وغير المجدولة تظهر صفاً مستقلاً.
 */
export function daySchedule(
  students: readonly Student[],
  caseFiles: Record<string, Record<string, Record<string, string>>>,
  sessions: readonly ToolRecord[],
  iso: string,
  plans: readonly { formId: string; label: string }[],
  gridId: string,
  periods: number,
): DayScheduleRow[] {
  const date = asUtc(iso);
  if (!date) return [];
  const dayIndex = date.getUTCDay();
  const rows: (DayScheduleRow & { planId: string | null })[] = [];
  for (const student of students) {
    for (const plan of plans) {
      for (let p = 0; p < periods; p += 1) {
        const text = (caseFiles[student.id]?.[plan.formId]?.[tableKey(gridId, dayIndex, p)] ?? "").trim();
        if (text)
          rows.push({ studentId: student.id, name: student.name, period: p + 1, subject: plan.label, text, scheduled: true, lesson: "", planId: plan.formId });
      }
    }
  }
  for (const session of sessions) {
    if ((session.values["date"] ?? "") !== iso) continue;
    const student = students.find((item) => item.id === session.studentId);
    if (!student) continue;
    const subject = (session.values["subject"] ?? "").trim();
    const planId = iepPlanOfSubject(subject);
    const period = Number(session.values["period"] ?? "") || null;
    const lesson = (session.values["lesson"] ?? "").trim() || "حصة منفذة";
    const mine = rows.filter((row) => row.studentId === student.id && row.scheduled && planId !== null && row.planId === planId && !row.lesson);
    const slot = period ? mine.find((row) => row.period === period) : mine[0];
    if (slot) slot.lesson = lesson;
    else
      rows.push({ studentId: student.id, name: student.name, period, subject: plans.find((plan) => plan.formId === planId)?.label ?? subject, text: "", scheduled: false, lesson, planId });
  }
  return rows
    .sort((a, b) => (a.period ?? 99) - (b.period ?? 99) || a.name.localeCompare(b.name, "ar"))
    .map(({ planId: _planId, ...row }) => row);
}

export interface SessionSchedule {
  /** اسم اليوم محسوباً من التاريخ، فلا يختلف اليوم عن التاريخ */
  day: string;
  hijri: string;
  /** حصص المادة في ذلك اليوم بحسب جدولها في الخطة الفردية */
  scheduled: number[];
  /** ok مطابقة · period حصة أخرى في اليوم نفسه · day لا حصة للمادة ذلك اليوم · unknown المادة غير محددة */
  status: "ok" | "period" | "day" | "unknown";
}

/** يطابق حصة منفذة (مادتها وتاريخها ورقم حصتها) مع جدول حصص المادة في ملف حالة الطالبة. */
export function sessionSchedule(
  caseFile: Record<string, Record<string, string>>,
  values: Record<string, string>,
  gridId: string,
  periods: number,
): SessionSchedule | null {
  const iso = values["date"] ?? "";
  const date = asUtc(iso);
  if (!date) return null;
  const base = { day: dayName(iso), hijri: hijriDate(iso) };
  const planId = iepPlanOfSubject(values["subject"] ?? "");
  if (!planId) return { ...base, scheduled: [], status: "unknown" };
  const dayIndex = date.getUTCDay();
  const scheduled: number[] = [];
  for (let p = 0; p < periods; p += 1) {
    if ((caseFile[planId]?.[tableKey(gridId, dayIndex, p)] ?? "").trim()) scheduled.push(p + 1);
  }
  if (scheduled.length === 0) return { ...base, scheduled, status: "day" };
  const period = Number(values["period"] ?? "");
  const ok = !period || scheduled.includes(period);
  return { ...base, scheduled, status: ok ? "ok" : "period" };
}

/** يستبدل أسماء الطالبات (كاملة أو كلمة منها) بكلمة «الطالبة»، ويحجب البريد والأرقام الطويلة، قبل إرسال أي نص إلى النموذج. */
export function hideStudentNames(text: string, names: string[]): string {
  const parts = names
    .flatMap((name) => [name.trim().replace(/\s+/g, " "), ...name.trim().split(/\s+/)])
    .filter((name) => name.length >= 3)
    .sort((a, b) => b.length - a.length);
  let clean = text.normalize("NFKC");
  for (const name of new Set(parts)) {
    const pattern = escapeRegExp(name).replace(/ /g, "\\s+").replace(/لا/g, "(?:لا|ال)");
    clean = clean.replace(
      new RegExp(`(?<![\\u0621-\\u064A])([ولبكف]?)${pattern}(?![\\u0621-\\u064A])`, "g"),
      (_match, prefix: string) => (prefix ? `${prefix === "ل" || prefix === "ب" || prefix === "ك" ? `${prefix}ـ` : prefix}الطالبة` : "الطالبة"),
    );
  }
  return clean
    .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, "[بريد محجوب]")
    .replace(/[0-9٠-٩]{7,}/g, "[رقم محجوب]");
}

export const ASSISTANT_SAVED_ID = "assistant-saved";
const BRIEF_LIMIT = 12_000;

/**
 * ملخص ما حفظته المعلمة عن طالبة واحدة ليعتمد عليه الوكيل: صفها، وأهداف خطة كل مادة،
 * وسجل متابعة مهاراتها. بلا اسم ولا هوية، وأسماء كل الطالبات تُحجب من النص.
 */
export function assistantBrief(state: AppState, student: Student, plans: { formId: string; label: string }[]): string {
  const lines: string[] = [`الصف: ${student.grade}`];
  const sessions = toolRecords(state, "sessions", student.id);
  for (const plan of plans) {
    const values = caseValues(state, student.id, plan.formId);
    const block: string[] = [];
    const put = (label: string, key: string) => {
      const value = (values[key] ?? "").trim();
      if (value) block.push(`${label}: ${value.slice(0, 700)}`);
    };
    put("الهدف بعيد المدى", "longGoal");
    put("نقاط القوة", "strengths");
    put("نقاط الاحتياج", "needs");
    put("تكييف المنهج", "adaptCurriculum");
    const goals: string[] = [];
    for (let row = 0; row < 12; row++) {
      const short = (values[tableKey("goals", row, 0)] ?? "").trim();
      const teach = (values[tableKey("goals", row, 1)] ?? "").trim();
      if (short || teach) goals.push(`${goals.length + 1}. ${short}${teach ? ` — تدريسية: ${teach}` : ""}`.slice(0, 500));
    }
    if (goals.length) block.push("الأهداف قصيرة المدى:", ...goals);
    const follow = followUpBySkill(sessions, student.id, plan.formId);
    if (follow.length) {
      block.push("سجل متابعة المهارات (الحصص المحفوظة):");
      for (const group of follow) {
        const notes = group.rows
          .map((row) => (row.record.values["follow"] ?? "").trim())
          .filter(Boolean)
          .join("؛ ");
        block.push(
          `- ${group.skill}: ${group.rows.length} حصة، المتحقق ${group.done}${group.lastDone ? `، آخر تحقق ${group.lastDone}` : ""}${notes ? `، ملاحظات المتابعة: ${notes.slice(0, 300)}` : ""}`,
        );
      }
    }
    if (block.length) lines.push("", `[خطة ${plan.label}]`, ...block);
  }
  const brief = hideStudentNames(lines.join("\n"), state.students.map((item) => item.name));
  return brief.length > BRIEF_LIMIT ? `${brief.slice(0, BRIEF_LIMIT)}…` : brief;
}

/** كل الملفات المرفقة في المنصة (ملفات الطالبات وشواهد المعلمة) دون تكرار. */
export function allAttachments(state: AppState): Attachment[] {
  const seen = new Map<string, Attachment>();
  for (const slots of Object.values(state.attachments)) {
    for (const list of Object.values(slots)) {
      for (const file of list) if (!seen.has(file.id)) seen.set(file.id, file);
    }
  }
  return [...seen.values()];
}

function hasId(value: unknown): value is { id: string } {
  return isRecord(value) && typeof value["id"] === "string";
}

/** دمج إضافي: ما في الأول يبقى كما هو، وما ينقصه يُؤخذ من الثاني؛ القوائم ذات المعرّفات تُجمع دون تكرار. */
function mergeAdditive(primary: unknown, secondary: unknown): unknown {
  if (isRecord(primary) && isRecord(secondary)) {
    const out: Record<string, unknown> = { ...secondary };
    for (const [key, value] of Object.entries(primary)) out[key] = key in secondary ? mergeAdditive(value, secondary[key]) : value;
    return out;
  }
  if (Array.isArray(primary) && Array.isArray(secondary)) {
    if (primary.length === 0) return secondary;
    if (!primary.every(hasId) || !secondary.every(hasId)) return primary;
    const extra = new Map(secondary.map((item) => [item.id, item]));
    const merged = primary.map((item) => {
      const other = extra.get(item.id);
      extra.delete(item.id);
      return other ? mergeAdditive(item, other) : item;
    });
    return [...merged, ...extra.values()];
  }
  return primary === null || primary === undefined || primary === "" ? secondary : primary;
}

const DEMO_STUDENT_ID = "s-demo";

/**
 * يضم بيانات كانت محفوظة على الجهاز (قبل الحفظ في الحساب) إلى بيانات الحساب دون حذف أو استبدال:
 * ما في الحساب يبقى كما هو، وكل طالبة أو خطة أو حصة أو ملف ناقص يُضاف من الجهاز.
 */
export function mergeDeviceState(account: AppState, device: AppState): AppState {
  const untouchedDemo =
    !account.students.some((student) => student.id === DEMO_STUDENT_ID) &&
    !device.caseFiles[DEMO_STUDENT_ID] &&
    !device.attachments[DEMO_STUDENT_ID] &&
    !device.plans[DEMO_STUDENT_ID];
  const source = untouchedDemo ? { ...device, students: device.students.filter((student) => student.id !== DEMO_STUDENT_ID) } : device;
  const merged = mergeAdditive(account, source) as AppState;
  const active = merged.students.some((student) => student.id === merged.activeStudentId) ? merged.activeStudentId : (merged.students[0]?.id ?? null);
  return { ...merged, activeStudentId: active };
}

export const BACKUP_APP = "masarat-backup";

/** Canonical comparison ignores navigation, not any teacher-entered data. */
export function cloudStateKey(state: AppState): string {
  function sorted(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(sorted);
    if (value && typeof value === "object")
      return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => [key, sorted(item)]));
    return value;
  }
  const { activeStudentId: _student, activeLessonId: _lesson, ...data } = state;
  return JSON.stringify(sorted(data));
}

/** An automatic restore must never replace teacher-entered local data. */
export function cloudSyncDecision(local: AppState, remote: AppState | null, pristine: AppState): "save" | "same" | "restore" | "conflict" {
  if (!remote) return "save";
  if (cloudStateKey(local) === cloudStateKey(remote)) return "same";
  return cloudStateKey(local) === cloudStateKey(pristine) ? "restore" : "conflict";
}

export function attendanceKey(studentId: string, date: string, period: number, subject: string): string {
  return `attendance:${JSON.stringify([studentId, date, period, subject])}`;
}

/** Attendance is independent from taught sessions, evaluation and archived achievement. */
export function setAttendance(state: AppState, studentId: string, date: string, period: number, subject: string, status: "حضرت" | "غياب" | "متأخرة", now: string): AppState {
  if (!state.students.some((student) => student.id === studentId) || !validIso(date) || period < 1 || !Number.isInteger(period) || !subject.trim()) return state;
  return saveToolRecord(state, "attendance", {
    id: attendanceKey(studentId, date, period, subject), studentId,
    values: { date, period: String(period), subject, status },
  }, true, now);
}

export function workshopKey(studentId: string, lessonId: string): string {
  return `workshop:${JSON.stringify([studentId, lessonId])}`;
}

export function workshopValues(state: AppState, studentId: string, lessonId: string): Record<string, string> {
  return state.tools.records["workshop"]?.find(record => record.id === workshopKey(studentId, lessonId))?.values ?? {};
}

/** Workshop input never alters existing assessments, sessions or archive snapshots. */
export function setWorkshopValue(state: AppState, studentId: string, lessonId: string, field: string, value: string, now: string): AppState {
  if (!state.students.some(student => student.id === studentId) || state.records[recordKey(studentId, lessonId)]?.archived) return state;
  return saveToolRecord(state, "workshop", {
    id: workshopKey(studentId, lessonId), studentId,
    values: { ...workshopValues(state, studentId, lessonId), [field]: value, lessonId },
  }, true, now);
}

export function assessmentSlot(lessonId: string, phase: "pre" | "post"): string {
  return `assessment:${JSON.stringify([lessonId, phase])}`;
}

/** Audio is an attachment, not a grade; old recordings and archive snapshots remain intact. */
export function addAssessmentAudio(state: AppState, studentId: string, lessonId: string, phase: "pre" | "post", file: Attachment, date: string): AppState {
  if (!state.students.some(student => student.id === studentId)) return state;
  const key = recordKey(studentId, lessonId);
  const record = state.records[key] ?? emptyRecord(date);
  if (record.archived) return state;
  return addAttachment({ ...state, records: { ...state.records, [key]: record } }, studentId, assessmentSlot(lessonId, phase), file);
}

export function attendanceRows(state: AppState, studentId: string, from = "", to = ""): ToolRecord[] {
  return (state.tools.records["attendance"] ?? []).filter(record => record.studentId === studentId
    && (!from || (record.values["date"] ?? "") >= from) && (!to || (record.values["date"] ?? "") <= to))
    .sort((a, b) => (b.values["date"] ?? "").localeCompare(a.values["date"] ?? "") || Number(a.values["period"]) - Number(b.values["period"]));
}

export function assessmentSummary(record: LessonRecord): { strength: string; need: string; recommendation: string } {
  const change = growth(record);
  return {
    strength: change === null ? "لم يكتمل القياس للحكم على التقدم." : change > 0 ? `تقدم بمقدار ${change} درجة عن القياس القبلي.` : "توجد قياسات مسجلة يمكن البناء عليها، دون مقارنة بطالبات أخريات.",
    need: change === null ? "استكمال القياسين القبلي والبعدي." : change < 0 ? "مراجعة الصعوبة وأسلوب تقديم المهارة." : change === 0 ? "تدريب إضافي والتحقق من ثبات المهارة." : "تثبيت المهارة في موقف جديد.",
    recommendation: change === null ? "راجعي القياسات قبل إصدار حكم تربوي." : change > 0 ? "نشاط تطبيقي قصير ثم مراجعة متباعدة." : "قسّمي المهارة إلى خطوة صغيرة، وقدّمي نموذجاً ثم أعيدي التقويم.",
  };
}

export function matchedSteps(steps: string[], choices: Record<string, string>): number {
  return steps.filter((_, index) => choices[String(index)] === String(index + 1)).length;
}

/** يقرأ ملف النسخة الاحتياطية الكاملة؛ null إن لم يكن ملف نسخة من هذه المنصة. */
export function parseBackupFile(raw: string): { savedAt: string; state: unknown; files: Record<string, string> } | null {
  try {
    const data = JSON.parse(raw) as { app?: unknown; savedAt?: unknown; state?: unknown; files?: unknown };
    if (data.app !== BACKUP_APP || typeof data.state !== "object" || data.state === null) return null;
    const students = (data.state as { students?: unknown }).students;
    if (!Array.isArray(students) || students.length === 0) return null;
    const files: Record<string, string> = {};
    if (data.files && typeof data.files === "object") {
      for (const [id, value] of Object.entries(data.files as Record<string, unknown>)) {
        if (typeof value === "string" && value.startsWith("data:")) files[id] = value;
      }
    }
    return { savedAt: typeof data.savedAt === "string" ? data.savedAt : "", state: data.state, files };
  } catch {
    return null;
  }
}

/**
 * قاعدة المعلمة «لا تُفقد معلومة»: أسماء الطالبات الموجودات على الجهاز وغير الموجودات في النسخة
 * التي ستُسترجع؛ الاسترجاع يحتاج تأكيداً صريحاً حين لا تكون القائمة فارغة.
 */
export function studentsLostByRestore(current: AppState, incoming: AppState): string[] {
  const kept = new Set(incoming.students.map((student) => student.name.trim()));
  return current.students.map((student) => student.name.trim()).filter((name) => !kept.has(name));
}

/** يعلّم ملفاً مرفقاً بأن الوكيل قرأه وأضاف خطته، في كل موضع يظهر فيه لهذه الطالبة. */
export function markAttachmentRead(state: AppState, studentId: string, attachmentId: string, at: string): AppState {
  const slots = state.attachments[studentId];
  if (!slots) return state;
  const next: Record<string, Attachment[]> = {};
  for (const [slot, list] of Object.entries(slots)) {
    next[slot] = list.map((file) => (file.id === attachmentId ? { ...file, readAt: at } : file));
  }
  return { ...state, attachments: { ...state.attachments, [studentId]: next } };
}

export interface GoalLog {
  /** حصص الهدف من الأقدم إلى الأحدث؛ documented تعني متحققة بتاريخ التحضير أو التقرير */
  rows: { record: ToolRecord; date: string; documented: boolean }[];
  done: number;
  lastDone: string;
}

/** أرقام الأهداف المكتوبة في خانة «رقم الهدف قصير المدى» لحصة، بالأرقام العربية أو الهندية. */
export function goalNumbers(text: string): number[] {
  const latin = text.replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
  return (latin.match(/\d+/g) ?? []).map(Number);
}

/** سجل متابعة هدف قصير المدى واحد في خطة مادة: الحصص التي كُتب فيها رقمه، وما تحقق منها وتاريخه. */
export function goalLog(records: ToolRecord[], studentId: string, planId: string, goalNumber: number): GoalLog {
  const documented = new Set(completedSessions(records, studentId, planId).map((record) => record.id));
  const rows = records
    .filter(
      (record) =>
        record.studentId === studentId &&
        iepPlanOfSubject(record.values["subject"] ?? "") === planId &&
        goalNumbers(record.values["goal"] ?? "").includes(goalNumber),
    )
    .map((record) => ({
      record,
      date: achievementDate(record.values)?.date ?? record.values["date"] ?? "",
      documented: documented.has(record.id),
    }))
    .sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
  const doneDates = rows.filter((row) => row.documented).map((row) => row.date);
  return { rows, done: doneDates.length, lastDone: doneDates[doneDates.length - 1] ?? "" };
}

/** صف في «ملخص متابعة تدريس الأهداف» الرسمي: حصة واحدة بأعمدة النموذج. */
export interface GoalSheetRow {
  record: ToolRecord;
  goal: string;
  teachGoal: string;
  skill: string;
  strategy: string;
  aids: string;
  reinforce: string;
  day: string;
  period: string;
  /** تاريخ التحقق: يُكتب للدرس الذي تحقق فقط */
  verified: string;
  percent: string;
  continued: boolean;
  makeup: boolean;
  redo: boolean;
  absent: boolean;
  homework: string;
  /** عدد حصص المهارة حتى تحققها؛ يُكتب في صف التحقق فقط */
  count: number | null;
  notes: string;
}

/** ملخص متابعة تدريس الأهداف لمادة واحدة، مشتق من الحصص. الحصص غير المتحققة يوثَّق يومها وتاريخها في الملحوظات كما ينص النموذج. */
export function goalsSheet(records: ToolRecord[], studentId: string, planId: string): GoalSheetRow[] {
  const mine = records
    .filter((record) => record.studentId === studentId && iepPlanOfSubject(record.values["subject"] ?? "") === planId)
    .map((record) => ({ record, date: achievementDate(record.values)?.date ?? record.values["date"] ?? "" }))
    .sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
  const perSkill = new Map<string, number>();
  return mine.map(({ record, date }) => {
    const v = record.values;
    const skill = (v["lesson"] ?? "").replace(/\s+/g, " ").trim();
    const soFar = (perSkill.get(skill) ?? 0) + 1;
    perSkill.set(skill, soFar);
    const outcome = v["outcome"] ?? "";
    const verified = achievementDate(v)?.date ?? "";
    const dated = !verified && validIso(date) ? `${dayName(date)} ${hijriDate(date)}` : "";
    return {
      record,
      goal: v["goal"] ?? "",
      teachGoal: v["teachGoal"] ?? "",
      skill,
      strategy: v["strategy"] ?? "",
      aids: v["aids"] ?? "",
      reinforce: v["reinforce"] ?? "",
      day: validIso(date) ? dayName(date) : "",
      period: (achievementDate(v)?.source === "report" ? v["donePeriod"] : v["period"]) || v["period"] || "",
      verified,
      percent: v["percent"] ?? "",
      continued: outcome === "يستكمل بنفس الطريقة",
      makeup: v["makeup"] === "نعم",
      redo: outcome === "يعاد بطريقة أخرى",
      absent: outcome === "غياب الطالبة",
      homework: v["homework"] ?? "",
      count: verified ? soFar : null,
      notes: [dated, v["follow"] ?? "", v["notes"] ?? ""].map((part) => part.trim()).filter(Boolean).join(" — "),
    };
  });
}

/** صف في «ملخص متابعة التدريس الاستراتيجي»: حصة واحدة من أي مادة. */
export interface StrategicRow {
  record: ToolRecord;
  day: string;
  date: string;
  subject: string;
  topic: string;
  strategy: string;
  mastered: boolean;
  notMastered: boolean;
  continued: boolean;
  redo: boolean;
  notes: string;
}

export function strategicSheet(records: ToolRecord[], studentId: string): StrategicRow[] {
  return records
    .filter((record) => record.studentId === studentId)
    .map((record) => {
      const v = record.values;
      const date = achievementDate(v)?.date ?? v["date"] ?? "";
      const outcome = v["outcome"] ?? "";
      return {
        record,
        day: validIso(date) ? dayName(date) : "",
        date,
        subject: v["subject"] ?? "",
        topic: v["lesson"] ?? "",
        strategy: v["strategy"] ?? "",
        mastered: outcome ? outcome === SESSION_MASTERED : !!achievementDate(v),
        notMastered: outcome === "لم تتقن",
        continued: outcome === "يستكمل بنفس الطريقة",
        redo: outcome === "يعاد بطريقة أخرى",
        notes: [outcome === "غياب الطالبة" ? "غياب" : "", v["follow"] ?? "", v["notes"] ?? ""].map((part) => part.trim()).filter(Boolean).join(" — "),
      };
    })
    .sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));
}

/** مكتبة التوزيع: كل قالب مستقل؛ إضافة الطالبة تملأ الخانات الفارغة ولا تمحو شيئاً. */
export function libraryPlan(record: ToolRecord): LibraryPlan | null {
  try { return libraryPlanSchema.parse(JSON.parse(record.values["plan"] ?? "")); } catch { return null; }
}

export function matchingLibrary(records: ToolRecord[], student: Student, subject: string, term: string): ToolRecord[] {
  return records.filter((record) => {
    const plan = libraryPlan(record);
    return plan && plan.grade === student.grade && plan.track === student.track && plan.subject === subject && plan.term === term;
  });
}

export function saveLibraryPlan(state: AppState, tool: string, id: string, plan: LibraryPlan, now: string): AppState {
  const checked = libraryPlanSchema.parse(plan);
  const previous = state.tools.records[tool]?.find((r) => r.id === id);
  return saveToolRecord(state, tool, { id, studentId: null, values: { ...previous?.values, title: checked.title, term: checked.term, plan: JSON.stringify(checked), structured_content: JSON.stringify(checked) } }, true, now);
}

/** Each student's semester plan is an independent editable copy with history. */
export function saveStudentLibraryPlan(state: AppState, student: Student, plan: LibraryPlan, now: string): AppState {
  const checked = libraryPlanSchema.parse(plan);
  if (checked.grade !== student.grade || checked.track !== student.track) return state;
  const id = `${student.id}-${checked.subject}-${checked.term}`;
  return saveToolRecord(state, LIBRARY_STUDENT_PLANS, {id,studentId:student.id,values:{title:checked.title,term:checked.term,plan:JSON.stringify(checked),structured_content:JSON.stringify(checked)}},true,now);
}

/** Existing results are displayed, never inferred again on entry or rerender. */
export function needsPdfRead(file: Attachment, explicit = false): boolean {
  return explicit || (!file.readAt && !file.parse_status && !file.structured_content && file.extracted_text === undefined);
}

export function exportLibrary(state: AppState) {
  const entries = (tool: string) => (state.tools.records[tool] ?? []).flatMap((record) => {
    const plan = libraryPlan(record);
    return plan ? [{ id: record.id, plan, files:state.attachments["teacher"]?.[record.id] ?? [] }] : [];
  });
  return { format: "takafu-library-v1" as const, distributions: entries(LIBRARY_DISTRIBUTIONS), templates: entries(LIBRARY_TEMPLATES) };
}

export function importLibrary(state: AppState, input: unknown, now: string, id: () => string): AppState {
  const bundle = libraryBundleSchema.parse(input);
  let next = state;
  for (const [tool, entries] of [[LIBRARY_DISTRIBUTIONS, bundle.distributions], [LIBRARY_TEMPLATES, bundle.templates]] as const) {
    for (const entry of entries) {
      const existing = next.tools.records[tool] ?? [];
      if (existing.some((r) => JSON.stringify(libraryPlan(r)) === JSON.stringify(entry.plan))) continue;
      const nextId=existing.some((r) => r.id === entry.id) ? id() : entry.id;
      next = saveLibraryPlan(next, tool, nextId, entry.plan, now);
      for (const file of entry.files ?? []) {
        const attachment:Attachment={id:file.id,name:file.name,size:file.size,addedAt:file.addedAt,
          ...(file.readAt!==undefined?{readAt:file.readAt}:{}),...(file.file_url!==undefined?{file_url:file.file_url}:{}),
          ...(file.term!==undefined?{term:file.term}:{}),...(file.extracted_text!==undefined?{extracted_text:file.extracted_text}:{}),
          ...(file.structured_content!==undefined?{structured_content:file.structured_content}:{}),...(file.parse_status!==undefined?{parse_status:file.parse_status}:{})};
        next=addAttachment(next,"teacher",nextId,attachment);
      }
    }
  }
  return next;
}

export function archiveLibrary(state: AppState, now: string, id: string): AppState {
  return saveToolRecord(state, LIBRARY_ARCHIVE, { id, studentId: null, values: { title: "أرشيف مكتبة الخطط", bundle: JSON.stringify(exportLibrary(state)) } }, true, now);
}

export function applyLibraryPlan(state: AppState, student: Student, record: ToolRecord, now: string, id: () => string): { state: AppState; error: string | null; warning: string } {
  const plan = libraryPlan(record);
  const fail = (error: string) => ({ state, error, warning: "" });
  if (!plan || plan.grade !== student.grade || plan.track !== student.track) return fail("الخطة لا تطابق صف الطالبة وحالتها. لم يتغير ملفها.");
  const form = plan.subject === "math" ? "iep-math" : "iep";
  const file = state.caseFiles[student.id] ?? {};
  const current = file[form] ?? {};
  const weeks = file["weeks"] ?? {};
  const hasRow = (values: Record<string,string>, field: string, row: number, columns: number) =>
    Array.from({length: columns}, (_, c) => (values[tableKey(field,row,c)] ?? "").trim()).some(Boolean);
  const fresh = plan.rows.filter((row) => !Array.from({length:12}, (_,i) => current[tableKey("goals",i,1)]).includes(row.goal));
  const goalSlots = Array.from({length:12}, (_,i) => i).filter((i) => !hasRow(current,"goals",i,4));
  const weekRows = plan.rows.filter((row) => !Array.from({length:20}, (_,i) => weeks[tableKey("weeks",i,1)]).includes(`${SUBJECTS[plan.subject].name} — ${row.goal} (${row.lessons} حصص)`));
  const weekSlots = Array.from({length:20}, (_,i) => i).filter((i) => !hasRow(weeks,"weeks",i,2));
  if (fresh.length > goalSlots.length || weekRows.length > weekSlots.length) return fail("لا توجد خانات فارغة كافية للأهداف أو الأسابيع. بقيت الخطة والقالب كما هما؛ راجعي الملف قبل الإضافة.");
  let next = saveToolRecord(state, LIBRARY_VERSIONS, { id: id(), studentId: student.id, values: { title: `قبل إضافة ${plan.title}`, form, term:plan.term, snapshot: JSON.stringify(file) } }, true, now);
  const goals: Record<string,string> = { subject: SUBJECTS[plan.subject].name, term: plan.term, type: TRACKS[plan.track].caseType };
  fresh.forEach((row,i) => { const slot = goalSlots[i]; if (slot !== undefined) { goals[tableKey("goals",slot,0)] = row.skill; goals[tableKey("goals",slot,1)] = row.goal; } });
  const weekValues: Record<string,string> = { term: plan.term };
  weekRows.forEach((row,i) => { const slot = weekSlots[i]; if (slot !== undefined) { weekValues[tableKey("weeks",slot,0)] = `الأسبوع ${row.week}`; weekValues[tableKey("weeks",slot,1)] = `${SUBJECTS[plan.subject].name} — ${row.goal} (${row.lessons} حصص)`; } });
  const days = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس"];
  let conflicts = 0;
  for (const row of plan.rows) {
    const day = days.indexOf(row.day);
    if (day >= 0 && row.period > 0) {
      const key = tableKey("grid",day,row.period-1);
      const other = file[form === "iep" ? "iep-math" : "iep"] ?? {};
      if (current[key]?.trim() || goals[key]?.trim() || other[key]?.trim()) conflicts++;
      else goals[key] = row.skill;
    }
    if (!(next.tools.records["curriculum"] ?? []).some((r) => r.values["skill"] === row.skill && r.values["grade"] === plan.grade && r.values["subject"] === SUBJECTS[plan.subject].name)) {
      next = saveToolRecord(next,"curriculum",{id:id(),studentId:null,values:{skill:row.skill,grade:plan.grade,subject:SUBJECTS[plan.subject].name,track:plan.track}},true,now);
    }
  }
  next = fillCaseValues(next,student.id,form,goals);
  next = fillCaseValues(next,student.id,"weeks",weekValues);
  const attachments = state.attachments["teacher"]?.[record.id] ?? [];
  for (const attachment of attachments) {
    if (!(next.attachments[student.id]?.[form] ?? []).some((a) => a.id === attachment.id)) next = addAttachment(next,student.id,form,attachment);
  }
  const semesterId = `${student.id}-${plan.subject}-${plan.term}`;
  if (!(next.tools.records[LIBRARY_STUDENT_PLANS] ?? []).some((r) => r.id === semesterId)) next = saveStudentLibraryPlan(next,student,plan,now);
  for (const attachment of attachments) if (!(next.attachments[student.id]?.[semesterId] ?? []).some((a)=>a.id===attachment.id)) next = addAttachment(next,student.id,semesterId,attachment);
  next = saveToolRecord(next,LIBRARY_VERSIONS,{id:id(),studentId:student.id,values:{title:plan.title,form,term:plan.term,sourceId:record.id,snapshot:JSON.stringify(next.caseFiles[student.id] ?? {})}},true,now);
  return { state: next, error: null, warning: conflicts ? `أُضيفت الخطة دون تغيير الحصص المشغولة (${conflicts}). حدّدي الحصص الناقصة في جدول الخطة.` : "أُضيفت المهارات والأهداف والأسابيع والحصص المحددة، وبقي القالب الأصلي وبيانات الطالبة السابقة كما هي." };
}
