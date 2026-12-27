/**
 * حالتا الطالبة في المنصة وما يتكيّف مع كل حالة: الدليل المرجعي، قائمة الاختبارات،
 * النماذج والحقول الظاهرة. النماذج نفسها رسمية (caseForms.ts)؛ أما التكييف هنا فصياغة مبدئية
 * من المنصة تعدّلها المعلمة من هذا الملف، وليست نصاً رسمياً.
 */
import { CASE_SOURCES, YASEER_NOTES } from "./caseForms";
import type { CaseField } from "./caseForms";
import type { TrackId } from "./types";

export interface TrackInfo {
  id: TrackId;
  label: string;
  hint: string;
  /** القيمة المقابلة في حقل «نوع الحالة» بنموذج (9) */
  caseType: string;
  guides: { title: string; url: string }[];
  /** ضوابط تُعرض مع المراجع */
  notes: string[];
  /** قائمة الاختبارات التشخيصية المقترحة */
  tests: string[];
  /** معرّفات نماذج تُخفى ما دامت فارغة */
  hiddenForms: string[];
  /** حقول تُخفى ما دامت فارغة، بصيغة «معرّف النموذج.معرّف الحقل» (iep يشمل خطة كل مادة) */
  hiddenFields: string[];
  /** حقول تضيفها المنصة لهذه الحالة داخل نموذج، بعد الحقل after؛ ليست من النموذج الرسمي */
  extraFields: TrackExtra[];
}

export interface TrackExtra {
  /** معرّف النموذج (iep يشمل خطة كل مادة) */
  form: string;
  after: string;
  field: Extract<CaseField, { kind: "text" | "area" | "date" }>;
}

const yaseerGuide = (yes: boolean) => CASE_SOURCES.filter((source) => source.title.includes("يسير") === yes);

export const TRACK_IDS: TrackId[] = ["yaseer", "ld"];

export const TRACKS: Record<TrackId, TrackInfo> = {
  yaseer: {
    id: "yaseer",
    label: "مسار تعليمي ميسّر",
    hint: "يظهر دليل المسار الميسّر واختبارات قياس المستوى وحقول التسهيلات والتكييفات الصفية والدعم.",
    caseType: "ذكاء حدّي (برنامج يسير)",
    guides: [...yaseerGuide(true), ...yaseerGuide(false)],
    notes: YASEER_NOTES,
    tests: [
      "قياس مستوى القراءة",
      "قياس مستوى الإملاء والكتابة",
      "قياس مستوى الرياضيات",
      "قياس المهارات الأساسية",
    ],
    // تصنيف الصعوبة وتقرير الأهلية يخصان صعوبات التعلم
    hiddenForms: ["eligibility"],
    hiddenFields: ["assessment.category"],
    extraFields: [
      { form: "iep", after: "adaptExams", field: { kind: "area", id: "classSupport", label: "التسهيلات والدعم داخل الفصل" } },
    ],
  },
  ld: {
    id: "ld",
    label: "صعوبات تعلم",
    hint: "يظهر دليل صعوبات التعلم والاختبارات التشخيصية والتحصيلية وتصنيف الصعوبة والأهلية والتقرير التشخيصي وأهداف التدخل العلاجي.",
    caseType: "صعوبات التعلم",
    guides: yaseerGuide(false),
    notes: [],
    tests: [
      "اختبار تشخيصي مقنن — القراءة",
      "اختبار تشخيصي مقنن — الإملاء والكتابة",
      "اختبار تشخيصي مقنن — الرياضيات",
      "اختبار تحصيلي — لغتي الخالدة",
      "اختبار تحصيلي — الرياضيات",
    ],
    hiddenForms: [],
    // التسهيلات والتكييفات الصفية والدعم تخص المسار الميسّر
    hiddenFields: ["iep.support", "iep.adaptCurriculum", "iep.adaptHomework", "iep.adaptExams"],
    extraFields: [
      { form: "iep", after: "tests", field: { kind: "area", id: "diagnosticReport", label: "التقرير التشخيصي" } },
      { form: "iep", after: "longGoal", field: { kind: "area", id: "remedialGoals", label: "أهداف التدخل العلاجي" } },
    ],
  },
};

/** تنبيه يظهر مع كل تكييف: القوائم مبدئية حتى تراجعها المعلمة. */
export const TRACK_DRAFT_NOTE =
  "تكييف المنصة لكل حالة قائمة مبدئية من صياغة المنصة بانتظار تحققكِ؛ النماذج نفسها كما في الدليل، وكل حقل كتبتِ فيه يبقى ظاهراً.";
