/**
 * أقسام المنصة وأدوات المعلمة كبيانات: إضافة قسم أو حقل تتم هنا لا في الواجهة.
 * القوائم المبدئية (ملفات العمل، قوالب المحاضر، الاختبارات، عبارات الاستبيان) صياغة المنصة
 * وقابلة للتعديل، وليست نصوصاً رسمية.
 */
import { SESSION_OUTCOMES } from "./types";

export const BLOOM_LEVELS = ["التذكر", "الفهم", "التطبيق", "التحليل", "التقويم", "الإبداع"];
const SUBJECT_NAMES = ["لغتي الخالدة", "الرياضيات"];
const GRADE_NAMES = ["أول متوسط", "ثاني متوسط", "ثالث متوسط"];

export type SectionId =
  | "home"
  | "students"
  | "waitlist"
  | "plans"
  | "iep"
  | "sessions"
  | "lessons"
  | "tests"
  | "calendar"
  | "workfiles"
  | "minutes"
  | "development"
  | "curriculum"
  | "cases"
  | "distribution"
  | "assistant"
  | "storage"
  | "about"
  | "survey"
  | "contact"
  | "meetings"
  | "teacher-table"
  | "performance"
  | "student-file"
  | "exit"
  | "transfer"
  | "tasks"
  | "events"
  | "reinforce"
  | "zip";

export interface SectionInfo {
  id: SectionId;
  label: string;
  icon: string;
  hint: string;
  /** أقسام تخص الطالبة المختارة ويظهر فوقها شريط اختيار الطالبة */
  student: boolean;
  /** بند يُفتح من بطاقات «ملفات العمل» ولا يظهر في القائمة الجانبية */
  hub?: true;
}

export const SECTIONS: SectionInfo[] = [
  { id: "home", label: "الرئيسية", icon: "🏠", hint: "", student: false },
  { id: "students", label: "الطالبات", icon: "👩‍🎓", hint: "إضافة الطالبات واختيار ملف كل واحدة", student: true },
  { id: "waitlist", label: "قائمة الانتظار", icon: "📋", hint: "تسجيل مسبق لطالبات المسار الميسّر وصعوبات التعلم، ثم تحويل الطالبة إلى نشطة وفتح خطتها", student: false },
  { id: "student-file", label: "ملف الطالبة", icon: "🗂️", hint: "ملف مستقل للطالبة: خطة كل مادة وملفاتها وجدولها وسجل متابعتها", student: true },
  { id: "plans", label: "الخطط", icon: "✨", hint: "خطة التدخل وملف الخطط ومسار الاعتماد", student: true },
  { id: "iep", label: "الخطة الفردية", icon: "🧩", hint: "خمس خطوات تعبّئ البرنامج التربوي الفردي لكل طالبة", student: true },
  { id: "sessions", label: "الحصص", icon: "⏱️", hint: "سجل الحصص المنفذة لكل طالبة ومطابقتها لجدول المادة", student: true },
  { id: "lessons", label: "الدروس", icon: "📖", hint: "دروس الجسر والقياس القبلي والبعدي والأرشفة", student: true },
  { id: "tests", label: "الاختبارات", icon: "📝", hint: "الاختبارات التشخيصية لكل طالبة مع سجلها السابق", student: true },
  { id: "calendar", label: "التقويم", icon: "🗓️", hint: "بداية العام ونهايته والإجازات وجدول الأسابيع", student: false },
  { id: "workfiles", label: "ملفات العمل", icon: "🗂️", hint: "قائمة ملفات المعلمة وما أُنجز منها", student: false },
  { id: "minutes", label: "المحاضر", icon: "🤝", hint: "محاضر الاجتماعات وقراراتها ومهامها", student: false },
  { id: "development", label: "التطوير", icon: "🌱", hint: "أنشطة التطوير المهني وتقاريرها", student: false },
  { id: "curriculum", label: "المنهج", icon: "🧭", hint: "مهارات كل مادة ومستوى بلوم والاستراتيجية", student: false },
  { id: "cases", label: "الحالات", icon: "📁", hint: "ملف الحالة بالنماذج المعتمدة لكل طالبة", student: true },
  { id: "distribution", label: "التوزيع", icon: "📅", hint: "توزيع الدروس على الأسابيع وتحضيرها", student: false },
  { id: "zip", label: "ملف مضغوط", icon: "🗜️", hint: "افتحي ملفاً مضغوطاً ووزّعي محتواه على ملفات الطالبات بعد مراجعته", student: false },
  { id: "assistant", label: "المساعدة الذكية", icon: "💬", hint: "وكيلة تحضّر الدروس وتنسّقها وتبتكر أنشطة كجسر مبسط للمهارات، من خطة كل طالبة", student: true },
  { id: "storage", label: "التخزين والسحابة", icon: "☁️", hint: "سعة الجهاز والنسخة الاحتياطية الكاملة وسحابة المنصة بحسابكِ", student: false },
  { id: "about", label: "عن المنصة", icon: "ℹ️", hint: "ترتيب العمل المقترح وملاحظات المنصة", student: false },
  { id: "survey", label: "الاستبيان", icon: "⭐", hint: "تقييمكِ للمنصة وملاحظاتكِ", student: false },
  { id: "performance", label: "شواهد الأداء", icon: "🏆", hint: "شواهد الأداء الوظيفي للمعلمة: من المنصة ومن الصور وملفات PDF", student: false },
  { id: "contact", label: "تواصل معلمة صعوبات التعلم", icon: "💬", hint: "", student: false, hub: true },
  { id: "meetings", label: "جدول اجتماعات فريق العمل", icon: "🗓️", hint: "", student: false, hub: true },
  { id: "teacher-table", label: "جدول المعلمة", icon: "🗓️", hint: "", student: false, hub: true },
  { id: "exit", label: "تسهيل خروج طالبة", icon: "🚪", hint: "", student: true, hub: true },
  { id: "transfer", label: "انتقال طالبة", icon: "🔁", hint: "", student: true, hub: true },
  { id: "tasks", label: "منظم المهام", icon: "✅", hint: "", student: false, hub: true },
  { id: "events", label: "تقارير الفعاليات", icon: "📣", hint: "", student: false, hub: true },
  { id: "reinforce", label: "التعزيز", icon: "🏅", hint: "", student: true, hub: true },
];

/** بطاقة في صفحة «ملفات العمل»: تفتح قسماً من المنصة أو نموذجاً في ملف حالة الطالبة المختارة. */
export interface HubCard {
  title: string;
  hint: string;
  /** مفتاح الأيقونة في icons.tsx */
  icon: string;
  target: { view: SectionId } | { form: string };
}

export const WORK_HUB: HubCard[] = [
  { title: "الاختبارات التشخيصية", hint: "نتائج اختبارات القراءة والإملاء والرياضيات لكل طالبة", icon: "tests", target: { view: "tests" } },
  { title: "تواصل معلمة صعوبات التعلم", hint: "توثيق تواصلكِ مع المعلمات وأولياء الأمور والجهات", icon: "contact", target: { view: "contact" } },
  { title: "التقييم والتشخيص", hint: "نموذج (3): بيانات الطالبة ونتائج القياس والتشخيص", icon: "assessment", target: { form: "assessment" } },
  { title: "تقرير الأهلية للخدمات", hint: "نموذج (8): قرار القبول في البرنامج أو الاستبعاد", icon: "eligibility", target: { form: "eligibility" } },
  { title: "جدول اجتماعات فريق العمل", hint: "مواعيد اجتماعات الفريق وموضوعاتها", icon: "meetings", target: { view: "meetings" } },
  { title: "محضر اجتماع فريق العمل", hint: "قوالب المحاضر وقراراتها ومهامها", icon: "minutes", target: { view: "minutes" } },
  { title: "جدول المعلمة", hint: "جدولكِ الأسبوعي مجموعاً من جداول حصص الطالبات", icon: "teacher-table", target: { view: "teacher-table" } },
  { title: "تسهيل خروج طالبة", hint: "تعبئة بيانات الخروج وحفظها في أرشيف الطالبة", icon: "exit", target: { view: "exit" } },
  { title: "تقويم البرنامج التربوي الفردي", hint: "نموذج (10): مراجعة أهداف الخطة وتقويمها", icon: "iep-review", target: { form: "iep-review" } },
  { title: "التقرير النهائي للبرنامج", hint: "نموذج (14): استمرار حاجة الطالبة للبرنامج أو عدمها", icon: "final", target: { form: "final" } },
  { title: "تقرير فني عن حالة الطالبة", hint: "نموذج (4): التوصية بالإحالة للقياس والتشخيص", icon: "technical-report", target: { form: "technical-report" } },
  { title: "تحويل طالبة للقياس والتشخيص", hint: "نموذج (6): خطاب التحويل لإجراء القياس", icon: "diagnosis-referral", target: { form: "diagnosis-referral" } },
  { title: "طلب ولي الأمر للقياس والتشخيص", hint: "نموذج (7): طلب ولي الأمر إجراء القياس", icon: "guardian-request", target: { form: "guardian-request" } },
  { title: "انتقال طالبة", hint: "ملخص حالتها ومهاراتها المجتازة عند انتقالها", icon: "transfer", target: { view: "transfer" } },
  { title: "توزيع الأسابيع", hint: "توزيع الدروس على الأسابيع وتحضيرها", icon: "distribution", target: { view: "distribution" } },
  { title: "ملف مضغوط", hint: "فتح ملف مضغوط وتوزيع محتواه على ملفات الطالبات بعد مراجعته", icon: "zip", target: { view: "zip" } },
  { title: "منظم المهام", hint: "مهامكِ ومواعيدها وحالة إنجازها", icon: "tasks", target: { view: "tasks" } },
  { title: "تقارير الفعاليات", hint: "توثيق الفعاليات والأنشطة التي نفّذتِها", icon: "events", target: { view: "events" } },
  { title: "التعزيز", hint: "ما قُدّم للطالبة من تعزيز وأثره", icon: "reinforce", target: { view: "reinforce" } },
  { title: "التطوير المهني", hint: "الدورات والورش وتقاريرها", icon: "development", target: { view: "development" } },
  { title: "شواهد الأداء الوظيفي", hint: "شواهدكِ لكل عنصر: من المنصة ومن الصور وملفات PDF", icon: "performance", target: { view: "performance" } },
];

/** صاحبة مرفقات المعلمة نفسها داخل state.attachments (ليست طالبة). */
export const TEACHER_FILES_ID = "teacher";

/** مصدر شاهد من بيانات المنصة نفسها: يُعدّ ولا يُخزَّن. */
export interface EvidenceSource {
  label: string;
  view: SectionId;
  kind: "records" | "prepared" | "followed" | "archive" | "lessons" | "iepPlans";
  /** معرّف القسم حين kind = records */
  tool?: string;
}

export interface PerformanceElement {
  n: number;
  title: string;
  /** الوزن النسبي بالمئة */
  weight: number;
  /** أمثلة على تحقق العنصر من الجدول الذي أرفقته المعلمة */
  achieved: string[];
  /** أمثلة شواهد من الجدول الذي أرفقته المعلمة */
  examples: string[];
  sources: EvidenceSource[];
}

const SRC = {
  sessions: { label: "الحصص المنفذة", view: "sessions", kind: "records", tool: "sessions" },
  prepared: { label: "حصص لها تحضير (نموذج 13)", view: "sessions", kind: "prepared" },
  followed: { label: "حصص عليها ملاحظة متابعة", view: "iep", kind: "followed" },
  distribution: { label: "توزيع الدروس على الأسابيع", view: "distribution", kind: "records", tool: "distribution" },
  development: { label: "أنشطة التطوير المهني", view: "development", kind: "records", tool: "development" },
  minutes: { label: "محاضر الاجتماعات", view: "minutes", kind: "records", tool: "minutes" },
  meetings: { label: "اجتماعات فريق العمل", view: "meetings", kind: "records", tool: "meetings" },
  contact: { label: "سجلات التواصل", view: "contact", kind: "records", tool: "contact" },
  curriculum: { label: "مهارات المنهج واستراتيجياتها", view: "curriculum", kind: "records", tool: "curriculum" },
  archive: { label: "قياسات قبلية وبعدية مؤرشفة", view: "lessons", kind: "archive" },
  iepPlans: { label: "خطط فردية معبّأة", view: "iep", kind: "iepPlans" },
  lessons: { label: "دروس تفاعلية أضفتِها", view: "lessons", kind: "lessons" },
  events: { label: "تقارير الفعاليات", view: "events", kind: "records", tool: "events" },
  reinforce: { label: "سجلات التعزيز", view: "reinforce", kind: "records", tool: "reinforce" },
  tests: { label: "نتائج الاختبارات التشخيصية", view: "tests", kind: "records", tool: "tests" },
} satisfies Record<string, EvidenceSource>;

/** عناصر تقويم الأداء الوظيفي وأوزانها كما في الجدول الذي أرفقته المعلمة (ليس نصاً رسمياً متحققاً منه). */
export const PERFORMANCE_ELEMENTS: PerformanceElement[] = [
  { n: 1, title: "أداء الواجبات الوظيفية", weight: 10, achieved: ["التقيد بالدوام الرسمي", "تأدية الحصص وفق الجدول", "المشاركة في الإشراف والمناوبة", "إعداد ومتابعة الدروس والواجبات"], examples: ["سجل الدوام الرسمي", "سجل المناوبة والإشراف", "سجل الانتظار", "خطة توزيع المنهج"], sources: [SRC.sessions, SRC.distribution] },
  { n: 2, title: "التفاعل مع المجتمع المهني", weight: 10, achieved: ["المشاركة في مجتمعات التعلم المهنية", "تبادل الزيارات", "الدروس التطبيقية", "حضور الدورات والورش التدريبية"], examples: ["سجل مجتمعات التعلم", "سجل تبادل الزيارات", "تقرير درس تطبيقي", "شهادات حضور"], sources: [SRC.development, SRC.minutes, SRC.meetings] },
  { n: 3, title: "التفاعل مع أولياء الأمور", weight: 10, achieved: ["التواصل مع أولياء الأمور", "تزويدهم بمستويات الطالبات", "إيصال الملاحظات", "المشاركة في الجمعية العمومية"], examples: ["صور من الجمعية العمومية", "تقرير اجتماع مع ولي الأمر", "نسخة من الخطة الأسبوعية"], sources: [SRC.contact] },
  { n: 4, title: "التنويع في استراتيجيات التدريس", weight: 10, achieved: ["استخدام استراتيجيات متنوعة", "مراعاة الفروق الفردية"], examples: ["تقرير عن تطبيق استراتيجية", "ملف إنجاز المعلمة"], sources: [SRC.prepared, SRC.curriculum] },
  { n: 5, title: "تحسين نتائج المتعلمين", weight: 10, achieved: ["معالجة الفاقد التعليمي", "خطط علاجية للطالبات الضعيفات", "خطط إثرائية للمتميزات", "تكريم الطالبات المتميزات"], examples: ["نتائج الاختبارات القبلية والبعدية", "كشف متابعة الطالبات"], sources: [SRC.archive, SRC.followed] },
  { n: 6, title: "إعداد وتنفيذ خطة التعلم", weight: 10, achieved: ["توزيع المنهج وإعداد الدروس", "إعداد الواجبات والاختبارات", "تنفيذ الدروس"], examples: ["خطة توزيع المنهج", "نماذج من إعداد الدروس", "نماذج من الواجبات والاختبارات"], sources: [SRC.iepPlans, SRC.prepared, SRC.distribution] },
  { n: 7, title: "توظيف تقنيات ووسائل التعلم المناسبة", weight: 10, achieved: ["دمج التقنية في التعليم", "التنويع في الوسائل التعليمية"], examples: ["صور من الوسائل التعليمية", "تقرير عن برنامج تقني"], sources: [SRC.lessons, SRC.events] },
  { n: 8, title: "تهيئة البيئة التعليمية", weight: 5, achieved: ["مراعاة حاجات الطالبات", "التهيئة النفسية", "التحفيز المادي والمعنوي", "توفير متطلبات الدرس"], examples: ["تقرير تصنيف الطالبات حسب أنماط التعلم", "نماذج من التحفيز المادي والمعنوي"], sources: [SRC.reinforce] },
  { n: 9, title: "الإدارة الصفية", weight: 5, achieved: ["ضبط سلوك الطالبات", "شد انتباههن", "متابعة الحضور والغياب"], examples: ["كشف المتابعة", "تطبيق إدارة الصف"], sources: [SRC.sessions, SRC.followed] },
  { n: 10, title: "تحليل نتائج المتعلمين وتشخيص مستوياتهم", weight: 10, achieved: ["تحليل نتائج الاختبارات", "تصنيف الطالبات حسب النتائج", "معالجة الفاقد التعليمي", "تحديد نقاط القوة والضعف"], examples: ["تقرير تحليل نتائج الطالبات", "سجل معالجة الفاقد التعليمي"], sources: [SRC.tests, SRC.archive] },
  { n: 11, title: "تنوع أساليب التقويم", weight: 10, achieved: ["تطبيق اختبارات ورقية وإلكترونية", "المشاريع الطلابية", "المهام الأدائية", "ملفات إنجاز الطالبات"], examples: ["نماذج من الاختبارات", "ملفات إنجاز الطالبات", "نماذج من المهام الأدائية والمشاريع"], sources: [SRC.tests, SRC.archive] },
];

export function performanceSlot(n: number): string {
  return `performance-${n}`;
}

export function isSectionId(value: unknown): value is SectionId {
  return SECTIONS.some((section) => section.id === value);
}

export interface ToolField {
  id: string;
  label: string;
  kind: "text" | "textarea" | "date" | "number" | "select";
  options?: string[];
  placeholder?: string;
}

export interface RecordTool {
  id:
    | "minutes"
    | "development"
    | "tests"
    | "curriculum"
    | "distribution"
    | "sessions"
    | "contact"
    | "meetings"
    | "exit"
    | "transfer"
    | "tasks"
    | "events"
    | "reinforce"
    | "waitlist";
  title: string;
  icon: string;
  intro: string;
  addLabel: string;
  /** الحقول التي يتكوّن منها عنوان السجل في القائمة */
  titleFields: string[];
  fields: ToolField[];
  /** سجلات تخص الطالبة المختارة وحدها */
  perStudent: boolean;
  /** عند التعديل تُحفظ النسخة السابقة ولا تُمحى */
  keepHistory: boolean;
  /** تنبيه بأن المحتوى مسودة غير متحقَّق منها */
  draftNote?: string;
  /** سجلات حصص تُطابَق بيومها وحصتها مع جدول حصص المادة في الخطة الفردية */
  schedule?: boolean;
  /** بطاقتا مدخل القسم: تعبئة نموذج جديد، وأرشيف ما حُفظ */
  cards?: { fill: { title: string; hint: string }; archive: { title: string; hint: string } };
  /** قائمة لاختيار الطالبة داخل القسم نفسه */
  pickStudent?: boolean;
  /** حقل أسئلة بصيغة «السؤال | خيار | خيار | رقم الإجابة» يُعرض تفاعلياً */
  quizField?: string;
}

/** حالات طلب التسجيل المسبق؛ الأخيرة تُكتب تلقائياً عند تحويل الطالبة إلى نشطة. */
export const WAITLIST_ACTIVE = "حُوّلت إلى طالبة نشطة";
export const WAITLIST_STATUSES = ["قيد الانتظار", "تم التواصل مع ولي الأمر", "مقبولة", "معتذرة", WAITLIST_ACTIVE];

export const RECORD_TOOLS: RecordTool[] = [
  {
    id: "waitlist",
    title: "قائمة الانتظار والتسجيل المسبق",
    icon: "📋",
    intro:
      "تسجيل مسبق لطالبة ستلتحق بالمسار الميسّر أو ببرنامج صعوبات التعلم: اسمها وصفها وحالتها وولي أمرها وحالة طلبها. عند قبولها اضغطي «تحويل إلى طالبة نشطة» فيُنشأ ملفها وتُفتح خطتها الفردية.",
    addLabel: "تسجيل مسبق",
    titleFields: ["name", "grade"],
    perStudent: false,
    keepHistory: true,
    fields: [
      { id: "name", label: "اسم الطالبة", kind: "text" },
      { id: "grade", label: "الصف", kind: "select", options: GRADE_NAMES },
      { id: "track", label: "حالة الطالبة", kind: "select", options: ["مسار تعليمي ميسّر", "صعوبات تعلم"] },
      { id: "guardian", label: "اسم ولي الأمر", kind: "text" },
      { id: "phone", label: "جوال ولي الأمر", kind: "text" },
      { id: "date", label: "تاريخ الطلب", kind: "date" },
      { id: "status", label: "حالة الطلب", kind: "select", options: WAITLIST_STATUSES },
      { id: "notes", label: "ملاحظات", kind: "textarea" },
    ],
  },
  {
    id: "sessions",
    title: "سجل الحصص المنفذة",
    icon: "⏱️",
    intro:
      "كل حصة نُفّذت للطالبة: مادتها ومهارتها وتاريخها وحصتها. اليوم يُحسب من التاريخ، وتُطابَق الحصة مع جدول حصص المادة في خطتها الفردية.",
    addLabel: "حصة جديدة",
    titleFields: ["lesson", "subject"],
    perStudent: true,
    keepHistory: false,
    schedule: true,
    fields: [
      { id: "subject", label: "المادة", kind: "select", options: SUBJECT_NAMES },
      { id: "lesson", label: "المهارة / الدرس", kind: "text" },
      { id: "date", label: "تاريخ التنفيذ", kind: "date" },
      { id: "period", label: "الحصة", kind: "select", options: ["1", "2", "3", "4", "5", "6", "7"] },
      { id: "duration", label: "زمن التدريس", kind: "text" },
      { id: "goal", label: "رقم الهدف قصير المدى", kind: "text" },
      { id: "teachGoal", label: "رقم الهدف التدريسي", kind: "text" },
      { id: "style", label: "أسلوب التدريس", kind: "select", options: ["مباشر", "غير مباشر"] },
      { id: "strategy", label: "الاستراتيجية", kind: "text" },
      { id: "warmup", label: "التهيئة", kind: "textarea" },
      { id: "procedure", label: "إجراءات التدريس", kind: "textarea" },
      { id: "assess", label: "التقييم (أسئلته)", kind: "textarea" },
      { id: "homework", label: "الواجب المنزلي", kind: "text" },
      { id: "aids", label: "الوسائل المستخدمة", kind: "text" },
      { id: "reinforce", label: "التعزيز", kind: "select", options: ["الرمزي", "الاجتماعي", "أخرى"] },
      { id: "outcome", label: "نتيجة التقييم", kind: "select", options: SESSION_OUTCOMES },
      { id: "percent", label: "نسبة التحقق", kind: "text" },
      { id: "makeup", label: "حصة تعويضية", kind: "select", options: ["نعم", "لا"] },
      { id: "prep", label: "لها تحضير (نموذج 13 إجراءات التدريس)", kind: "select", options: ["نعم", "لا"] },
      { id: "report", label: "لها تقرير تنفيذ", kind: "select", options: ["نعم", "لا"] },
      { id: "done", label: "تاريخ الإنجاز من تقرير التنفيذ", kind: "date" },
      { id: "evidence", label: "اسم تقرير التنفيذ الشاهد على الإنجاز", kind: "text" },
      { id: "donePeriod", label: "الحصة في تقرير التنفيذ", kind: "text" },
      { id: "completionNote", label: "مراجعة تاريخ الإنجاز", kind: "textarea" },
      { id: "follow", label: "ملاحظة المتابعة", kind: "textarea" },
      { id: "notes", label: "ملاحظات", kind: "textarea" },
    ],
  },
  {
    id: "minutes",
    title: "محاضر الاجتماعات",
    icon: "🤝",
    intro: "اختاري قالب الاجتماع ثم دوّني الحاضرات والقرارات والمهام والموعد القادم.",
    addLabel: "محضر جديد",
    titleFields: ["template", "date"],
    perStudent: false,
    keepHistory: false,
    fields: [
      {
        id: "template",
        label: "قالب الاجتماع",
        kind: "select",
        options: [
          "اجتماع فريق العمل",
          "لقاء ولي الأمر",
          "مراجعة الخطة الفردية",
          "متابعة التقدم الدوري",
          "لقاء معلمات المواد",
          "لقاء التوجيه الطلابي",
          "انطلاقة الفصل الدراسي",
          "ختام الفصل الدراسي",
          "اجتماع عاجل لحالة",
          "اجتماع عام",
          "اجتماع تعريفي بالبرنامج",
          "اجتماع تمهيدي لبداية العام",
          "تراجع مستوى طالبة",
          "استبعاد من البرنامج وإحالة",
          "آلية التقويم في المواد",
          "دعم الطالبة داخل الفصل",
          "إقناع ولي الأمر بالالتحاق بالبرنامج",
        ],
      },
      { id: "date", label: "تاريخ الاجتماع", kind: "date" },
      { id: "attendees", label: "الحاضرات", kind: "textarea", placeholder: "اسم في كل سطر" },
      { id: "decisions", label: "القرارات", kind: "textarea" },
      { id: "tasks", label: "المهام ومن تتولاها", kind: "textarea" },
      { id: "next", label: "الموعد القادم", kind: "date" },
    ],
  },
  {
    id: "development",
    title: "التطوير المهني",
    icon: "🌱",
    intro: "سجّلي كل نشاط تطوير مهني مع تقرير موجز عمّا أضافه لعملكِ.",
    addLabel: "نشاط جديد",
    titleFields: ["title", "date"],
    perStudent: false,
    keepHistory: false,
    fields: [
      { id: "type", label: "نوع النشاط", kind: "select", options: ["دورة تدريبية", "ورشة عمل", "تعلّم ذاتي"] },
      { id: "title", label: "عنوان النشاط", kind: "text" },
      { id: "date", label: "التاريخ", kind: "date" },
      { id: "report", label: "التقرير: ماذا تعلمتُ وكيف أطبّقه", kind: "textarea" },
      { id: "attachment", label: "المرفق (اسم الشهادة أو مكان حفظها)", kind: "text" },
    ],
  },
  {
    id: "tests",
    title: "الاختبارات التشخيصية",
    icon: "📝",
    intro: "نتائج الطالبة المختارة وحدها. عند تعديل نتيجة تبقى النتيجة السابقة محفوظة في سجلها.",
    addLabel: "نتيجة اختبار",
    titleFields: ["test", "date"],
    perStudent: true,
    keepHistory: true,
    fields: [
      {
        id: "test",
        label: "الاختبار",
        kind: "select",
        options: ["تشخيص القراءة", "تشخيص الإملاء والكتابة", "تشخيص العمليات الحسابية", "تشخيص حل المسائل"],
      },
      { id: "date", label: "تاريخ التطبيق", kind: "date" },
      { id: "score", label: "النتيجة من 100", kind: "number" },
      { id: "notes", label: "ملاحظات التشخيص", kind: "textarea" },
    ],
  },
  {
    id: "curriculum",
    title: "المنهج والمهارات",
    icon: "🧭",
    intro: "مهارات كل مادة من المنهج السعودي، مع مستوى بلوم والاستراتيجية المناسبة لكل مهارة.",
    addLabel: "مهارة جديدة",
    titleFields: ["skill", "subject"],
    perStudent: false,
    keepHistory: false,
    draftNote: "القائمة تبنيها المعلمة من الخطة الرسمية؛ المنصة لا تضيف مهارات من عندها.",
    fields: [
      { id: "subject", label: "المادة", kind: "select", options: SUBJECT_NAMES },
      { id: "grade", label: "الصف", kind: "select", options: GRADE_NAMES },
      { id: "skill", label: "المهارة", kind: "text" },
      { id: "bloom", label: "مستوى بلوم", kind: "select", options: BLOOM_LEVELS },
      { id: "strategy", label: "الاستراتيجية", kind: "text" },
    ],
  },
  {
    id: "distribution",
    title: "التوزيع والتحضير",
    icon: "📅",
    intro: "وزّعي دروس كل مادة على الأسابيع، وافتحي أي أسبوع لتحضيره ثم احفظيه منجزاً بتاريخ تنفيذه.",
    addLabel: "أسبوع جديد",
    titleFields: ["week", "topic"],
    perStudent: false,
    keepHistory: false,
    draftNote: "مسودة غير مُتحقَّق منها حتى تُراجَع على الخطة الرسمية لتوزيع المنهج.",
    quizField: "questions",
    fields: [
      { id: "subject", label: "المادة", kind: "select", options: SUBJECT_NAMES },
      { id: "grade", label: "الصف", kind: "select", options: GRADE_NAMES },
      {
        id: "week",
        label: "الأسبوع",
        kind: "select",
        options: Array.from({ length: 18 }, (_, i) => `الأسبوع ${i + 1}`),
      },
      { id: "topic", label: "موضوع الدرس", kind: "text" },
      { id: "warmup", label: "التمهيد", kind: "textarea" },
      { id: "explain", label: "الشرح", kind: "textarea" },
      { id: "worksheets", label: "أوراق العمل", kind: "textarea" },
      { id: "enrich", label: "الإثراء", kind: "textarea" },
      { id: "strategies", label: "الاستراتيجيات (ثلاث)", kind: "textarea", placeholder: "استراتيجية في كل سطر" },
      { id: "bloom", label: "مستوى بلوم", kind: "select", options: BLOOM_LEVELS },
      {
        id: "questions",
        label: "أسئلة تفاعلية",
        kind: "textarea",
        placeholder: "السؤال | خيار | خيار | رقم الإجابة الصحيحة",
      },
      { id: "done", label: "تاريخ التنفيذ (يُحفظ منجزاً)", kind: "date" },
    ],
  },
  {
    id: "contact",
    title: "تواصل معلمة صعوبات التعلم",
    icon: "💬",
    intro: "وثّقي كل تواصل: مع من كان، وبأي وسيلة، وما نتيجته.",
    addLabel: "تواصل جديد",
    titleFields: ["party", "date"],
    perStudent: false,
    keepHistory: false,
    fields: [
      { id: "date", label: "التاريخ", kind: "date" },
      { id: "teacher", label: "اسم معلمة صعوبات التعلم", kind: "text" },
      { id: "student", label: "اسم الطالبة (اختياري)", kind: "text" },
      { id: "grade", label: "الصف", kind: "select", options: GRADE_NAMES },
      { id: "subject", label: "المادة", kind: "select", options: SUBJECT_NAMES },
      { id: "party", label: "الطرف الذي تم التواصل معه", kind: "text" },
      {
        id: "role",
        label: "صفة الطرف",
        kind: "select",
        options: ["ولي الأمر", "معلمة المادة", "الموجهة الطلابية", "مديرة المدرسة", "المشرفة التربوية", "جهة أخرى"],
      },
      {
        id: "method",
        label: "طريقة التواصل",
        kind: "select",
        options: ["حضوري", "اتصال هاتفي", "رسالة نصية", "وسيلة تواصل اجتماعي", "بريد إلكتروني", "اجتماع عن بُعد"],
      },
      { id: "topic", label: "موضوع التواصل", kind: "textarea" },
      { id: "result", label: "ما تم الاتفاق عليه", kind: "textarea" },
    ],
  },
  {
    id: "meetings",
    title: "جدول اجتماعات فريق العمل",
    icon: "🗓️",
    intro: "مواعيد اجتماعات الفريق. بعد الاجتماع دوّني محضره من «محضر اجتماع فريق العمل».",
    addLabel: "إضافة اجتماع",
    titleFields: ["topic", "date"],
    perStudent: false,
    keepHistory: false,
    fields: [
      { id: "date", label: "تاريخ الاجتماع", kind: "date" },
      { id: "time", label: "الوقت", kind: "text", placeholder: "مثال: الحصة الرابعة أو 10:30" },
      { id: "topic", label: "موضوع الاجتماع", kind: "text" },
      { id: "place", label: "المكان", kind: "text" },
      { id: "attendees", label: "المدعوّات", kind: "textarea", placeholder: "اسم في كل سطر" },
      { id: "notes", label: "ملاحظات", kind: "textarea" },
    ],
  },
  {
    id: "exit",
    title: "تسهيل خروج طالبة",
    icon: "🚪",
    intro: "عبّئي نموذج خروج الطالبة المختارة، وتابعي حالة كل خطاب من أرشيفها.",
    addLabel: "خروج جديد",
    titleFields: ["reason", "date", "status"],
    perStudent: true,
    keepHistory: false,
    pickStudent: true,
    cards: {
      fill: { title: "تعبئة نموذج الخروج", hint: "نموذج تسهيل خروج طالبة" },
      archive: { title: "أرشيف خطابات الخروج", hint: "متابعة خطابات تسهيل خروج الطالبات وحالتها" },
    },
    draftNote: "صياغة المنصة وليست النموذج الرسمي؛ بانتظار التحقق من النموذج المعتمد.",
    fields: [
      { id: "date", label: "تاريخ الخروج", kind: "date" },
      { id: "period", label: "الحصة", kind: "select", options: ["1", "2", "3", "4", "5", "6", "7"] },
      { id: "time", label: "وقت الخروج", kind: "text" },
      { id: "reason", label: "سبب الخروج", kind: "text" },
      { id: "receiver", label: "اسم المستلم", kind: "text" },
      { id: "relation", label: "صلته بالطالبة", kind: "text" },
      { id: "returned", label: "هل عادت في اليوم نفسه؟", kind: "select", options: ["نعم", "لا"] },
      { id: "status", label: "حالة الخطاب", kind: "select", options: ["بانتظار الاعتماد", "معتمد", "سُلّم لولي الأمر"] },
      { id: "notes", label: "ملاحظات", kind: "textarea" },
    ],
  },
  {
    id: "transfer",
    title: "انتقال طالبة",
    icon: "🔁",
    intro: "ملخص حالة الطالبة المختارة عند انتقالها إلى مدرسة أو مرحلة أخرى، مع مهاراتها المجتازة.",
    addLabel: "نموذج انتقال",
    titleFields: ["to", "date"],
    perStudent: true,
    keepHistory: true,
    pickStudent: true,
    draftNote: "صياغة المنصة وليست النموذج الرسمي؛ بانتظار التحقق من النموذج المعتمد.",
    fields: [
      { id: "date", label: "تاريخ الانتقال", kind: "date" },
      { id: "to", label: "المدرسة أو المرحلة المنتقلة إليها", kind: "text" },
      { id: "reason", label: "سبب الانتقال", kind: "text" },
      { id: "summary", label: "ملخص حالة الطالبة", kind: "textarea" },
      { id: "passed", label: "المهارات المجتازة", kind: "textarea", placeholder: "مهارة في كل سطر" },
      { id: "remaining", label: "المهارات المتبقية", kind: "textarea", placeholder: "مهارة في كل سطر" },
      { id: "advice", label: "توصيات للمعلمة المستقبِلة", kind: "textarea" },
    ],
  },
  {
    id: "tasks",
    title: "منظم المهام",
    icon: "✅",
    intro: "مهامكِ ومواعيدها. غيّري الحالة عند الإنجاز.",
    addLabel: "مهمة جديدة",
    titleFields: ["task", "status"],
    perStudent: false,
    keepHistory: false,
    fields: [
      { id: "task", label: "المهمة", kind: "text" },
      { id: "due", label: "موعد الإنجاز", kind: "date" },
      { id: "status", label: "الحالة", kind: "select", options: ["لم تبدأ", "جارية", "منجزة"] },
      { id: "notes", label: "ملاحظات", kind: "textarea" },
    ],
  },
  {
    id: "events",
    title: "تقارير الفعاليات",
    icon: "📣",
    intro: "وثّقي كل فعالية أو نشاط نفّذتِه: هدفه والمستفيدات منه وموجز عمّا تم.",
    addLabel: "تقرير فعالية",
    titleFields: ["title", "date"],
    perStudent: false,
    keepHistory: false,
    fields: [
      { id: "title", label: "اسم الفعالية", kind: "text" },
      { id: "date", label: "التاريخ", kind: "date" },
      { id: "place", label: "المكان", kind: "text" },
      { id: "audience", label: "الفئة المستفيدة", kind: "text" },
      { id: "goals", label: "أهداف الفعالية", kind: "textarea" },
      { id: "summary", label: "موجز ما تم", kind: "textarea" },
    ],
  },
  {
    id: "reinforce",
    title: "التعزيز",
    icon: "🏅",
    intro: "ما قُدّم للطالبة المختارة من تعزيز، ولأي سلوك أو مهارة، وأثره عليها.",
    addLabel: "تعزيز جديد",
    titleFields: ["behavior", "date"],
    perStudent: true,
    keepHistory: false,
    fields: [
      { id: "date", label: "التاريخ", kind: "date" },
      { id: "behavior", label: "السلوك أو المهارة المعزَّزة", kind: "text" },
      { id: "type", label: "نوع التعزيز", kind: "select", options: ["معنوي", "مادي", "رمزي (نجوم أو نقاط)", "نشاط مفضّل"] },
      { id: "details", label: "تفاصيل التعزيز", kind: "text" },
      { id: "effect", label: "أثره على الطالبة", kind: "textarea" },
    ],
  },
];

/** قائمة مبدئية لملفات عمل المعلمة؛ تعدّلها المعلمة بما يطابق ملفاتها الفعلية. */
export const DEFAULT_WORK_FILES = [
  "خطة البرنامج السنوية",
  "سجل الطالبات الملتحقات بالبرنامج",
  "ملف الخطط التربوية الفردية",
  "سجل الاختبارات التشخيصية",
  "سجل المتابعة اليومية",
  "ملف أوراق العمل",
  "سجل التواصل مع أولياء الأمور",
  "ملف محاضر الاجتماعات",
  "ملف التطوير المهني",
  "جدول الحصص",
  "سجل الإحالات",
  "ملف الوسائل التعليمية",
  "التقارير الفصلية",
  "سجل الزيارات والتوجيهات",
  "ملف الإنجاز",
];

export const SURVEY_STATEMENTS = [
  "أجد ما أحتاجه في المنصة بسهولة.",
  "المنصة تختصر وقت إعداد ملفات الطالبات.",
  "دروس الجسر تناسب احتياج طالباتي.",
  "التقارير المطبوعة واضحة وجاهزة للتسليم.",
  "أثق في بقاء بيانات الطالبات على جهازي.",
];

export const WORK_ORDER = [
  "أضيفي الطالبة من «الطالبات»، برفع خطتها PDF أو بكتابة اسمها.",
  "أكملي ملف حالتها في «الحالات»، وابدئي بنموذج رقم (9) البرنامج التربوي الفردي.",
  "أو عبّئي البرنامج نفسه خطوة خطوة من «الخطة الفردية»، وهي تكتب في نموذج رقم (9) ذاته.",
  "سجّلي نتائجها في «الاختبارات» قبل بدء الدروس.",
  "وزّعي الدروس على الأسابيع في «التوزيع» بعد ضبط «التقويم».",
  "نفّذي درس الجسر من «الدروس» مع القياس القبلي والبعدي ثم أرشفي الإنجاز.",
  "أعدّي خطة التدخل من «الخطط» عند الحاجة، وارفعيها للاعتماد.",
  "وثّقي اجتماعاتكِ في «المحاضر» وأنشطتكِ في «التطوير».",
];

/** أسئلة المساعد بإجابات ثابتة؛ ليس نموذجاً لغوياً مفتوحاً. */
export const ASSISTANT_ANSWERS: { q: string; a: string }[] = [
  {
    q: "أين تُحفظ بيانات الطالبات؟",
    a: "في حساب المعلمة الخاص على المنصة. تُقرأ وتُحفظ تلقائياً بعد تسجيل الدخول، ويمكن تنزيل نسخة احتياطية كاملة من «التخزين والسحابة».",
  },
  {
    q: "كيف أضيف طالبة من خطتها PDF؟",
    a: "من «الطالبات» اضغطي «إضافة من خطة PDF» واختاري الملف، ثم راجعي القيم واضغطي «إضافة الطالبة وحفظ الخطة». هذا الزر يعمل في المنصة على الرابط.",
  },
  {
    q: "لماذا ظهر شريط أحمر عن تعذّر الحفظ؟",
    a: "لأن النافذة التي فتحتِ منها المنصة تمنع الحفظ (نافذة عرض أو تصفح خاص) أو لأن مساحة المتصفح امتلأت. افتحي المنصة من رابطها أو نزّلي الملف وافتحيه من جهازكِ.",
  },
  {
    q: "كيف أطبع ملف طالبة؟",
    a: "من «الحالات» افتحي ملف الحالة ثم «طباعة ملف الحالة كاملاً»، أو استخدمي أزرار Word و PDF أعلى الصفحة لتقرير الطالبة المختارة.",
  },
  {
    q: "هل يمكن تعديل درس بعد أرشفته؟",
    a: "لا. الدرس المؤرشف يبقى كما هو شاهداً على إنجاز الطالبة، وتنتقل الطالبة إلى الدرس التالي.",
  },
  {
    q: "ما الفرق بين إرفاق PDF وتعبئة النموذج؟",
    a: "الإرفاق يحفظ الملف فقط. لتعبئة الحقول من الخطة استخدمي الوكيل الذكي في نموذج رقم (9) أو «إضافة من خطة PDF».",
  },
];
