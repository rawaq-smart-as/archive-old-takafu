/**
 * أقسام المنصة وأدوات المعلمة كبيانات: إضافة قسم أو حقل تتم هنا لا في الواجهة.
 * القوائم المبدئية (ملفات العمل، قوالب المحاضر، الاختبارات، عبارات الاستبيان) صياغة المنصة
 * وقابلة للتعديل، وليست نصوصاً رسمية.
 */
export const BLOOM_LEVELS = ["التذكر", "الفهم", "التطبيق", "التحليل", "التقويم", "الإبداع"];
const SUBJECT_NAMES = ["لغتي الخالدة", "الرياضيات"];
const GRADE_NAMES = ["أول متوسط", "ثاني متوسط", "ثالث متوسط"];

export type SectionId =
  | "home"
  | "students"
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
  | "about"
  | "survey";

export interface SectionInfo {
  id: SectionId;
  label: string;
  icon: string;
  hint: string;
  /** أقسام تخص الطالبة المختارة ويظهر فوقها شريط اختيار الطالبة */
  student: boolean;
}

export const SECTIONS: SectionInfo[] = [
  { id: "home", label: "الرئيسية", icon: "🏠", hint: "", student: false },
  { id: "students", label: "الطالبات", icon: "👩‍🎓", hint: "إضافة الطالبات واختيار ملف كل واحدة", student: true },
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
  { id: "assistant", label: "المساعد", icon: "💬", hint: "إجابات جاهزة عن استخدام المنصة وحفظ الملفات", student: false },
  { id: "about", label: "عن المنصة", icon: "ℹ️", hint: "ترتيب العمل المقترح وملاحظات المنصة", student: false },
  { id: "survey", label: "الاستبيان", icon: "⭐", hint: "تقييمكِ للمنصة وملاحظاتكِ", student: false },
];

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
  id: "minutes" | "development" | "tests" | "curriculum" | "distribution" | "sessions";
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
  /** حقل أسئلة بصيغة «السؤال | خيار | خيار | رقم الإجابة» يُعرض تفاعلياً */
  quizField?: string;
}

export const RECORD_TOOLS: RecordTool[] = [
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
      { id: "goal", label: "رقم الهدف قصير المدى", kind: "text" },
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
      { id: "grade", label: "الصف", kind: "select", options: ["أول متوسط", "ثالث متوسط", "ثاني متوسط"] },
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
    a: "على هذا الجهاز وفي هذا المتصفح فقط. لا تُرفع إلى أي مكان، ولن تجديها على جهاز آخر إلا إذا استوردتِ ملف الطالبة هناك.",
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
