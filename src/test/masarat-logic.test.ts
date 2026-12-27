import { describe, expect, it } from "vitest";

import { lessonsFor } from "@/lib/masarat/lessons";
import { CASE_FORMS, IEP_PLANS, IEP_STEPS } from "@/lib/masarat/caseForms";
import {
  setWorkshopValue,
  matchedSteps,
  workshopValues,
  assessmentSlot,
  addAssessmentAudio,
  assessmentSummary,
  attendanceRows,
  setAttendance,
  daySchedule,
  HOMEWORK_SLOT,
  tableKey,
  schoolWeek,
  fieldsProgress,
  goalLog,
  lessonSlot,
  sameLesson,
  goalsSheet,
  strategicSheet,
  goalNumbers,
  markAttachmentRead,
  fillCaseValues,
  keptCaseValues,
  allAttachments,
  parseBackupFile,
  studentsLostByRestore,
  BACKUP_APP,
  hideStudentNames,
  assistantBrief,
  sessionSchedule,
  completedSessions,
  teacherTimetable,
  achievementDate,
  followUpBySkill,
  setToolValue,
  studentTimetable,
  iepPlanOfSubject,
  toggleLine,
  BASELINE,
  archiveLesson,
  caseValues,
  dayName,
  emptyRecord,
  equityIndex,
  growth,
  iepSuggestionValues,
  approvePlan,
  cancelApproval,
  parseQuestionLines,
  planApproval,
  saveToolRecord,
  schoolWeeks,
  setApprovalStatus,
  toolRecords,
  repairPdfArabic,
  guessStudentIdentity,
  addStudents,
  parseStudentNames,
  indexStatus,
  addAttachment,
  addPlanEntry,
  applyStudentFile,
  mergeIepSuggestions,
  splitPlanText,
  mergeDeviceState,
  parseStudentFile,
  attachmentsOf,
  pdfProblem,
  evidenceProblem,
  evidenceCount,
  keepFinalDiacritics,
  parseScore,
  mergeCaseValues,
  studentPlans,
  planInputProblem,
  redactStudentIdentifiers,
  recordKey,
  setCaseValue,
} from "@/lib/masarat/logic";
import { defaultState } from "@/lib/masarat/store";
import { PERFORMANCE_ELEMENTS } from "@/lib/masarat/tools";
import type { AppState, IepSuggestion, Lesson, Student } from "@/lib/masarat/types";

function demoState(): AppState {
  return {
    ...defaultState(),
    students: [{ id: "s-demo", name: "طالبة تجريبية", grade: "أول متوسط" }],
    activeStudentId: "s-demo",
  };
}

const student: Student = { id: "s1", name: "سارة", grade: "ثاني متوسط" };
const lessons = lessonsFor([], student.id);
const first = lessons[0] as Lesson;

function measured(state: AppState): AppState {
  return {
    ...state,
    records: {
      [recordKey(student.id, first.id)]: {
        ...emptyRecord("2026-12-12"),
        pre: { oral: 40, written: 50 },
        post: { oral: 60, written: 80 },
        notes: "تحسّن واضح",
      },
    },
  };
}

describe("مؤشر تكافؤ الفرص", () => {
  it("تاريخ ملف التحضير هو تاريخ التحقق والإنجاز، وتاريخ التقرير يتقدم عليه، ويفصل الطالبات والمواد", () => {
    const r = { id: "r1", studentId: "s1", updatedAt: "", history: [], values: { subject: "الرياضيات", prep: "نعم", date: "2026-11-16" } };
    expect(completedSessions([r], "s1", "iep-math")).toEqual([r]);
    expect(completedSessions([r], "s2")).toEqual([]);
    expect(completedSessions([r], "s1", "iep")).toEqual([]);
    expect(achievementDate(r.values)).toEqual({ date: "2026-11-16", source: "prep" });
    expect(achievementDate({ ...r.values, report: "نعم", done: "2026-11-18" })).toEqual({ date: "2026-11-18", source: "report" });
    for (const change of [{ prep: "" }, { date: "" }, { date: "2026-02-30" }]) {
      expect(completedSessions([{ ...r, values: { ...r.values, ...change } }], "s1")).toEqual([]);
    }
  });
  it("سجل المتابعة يجمع حصص الطالبة بحسب المهارة لكل مادة بتاريخ تحققها", () => {
    const rec = (id: string, values: Record<string, string>, studentId = "s1") => ({ id, studentId, updatedAt: "", history: [], values });
    const records = [
      rec("a", { subject: "لغتي الخالدة", lesson: "المثنى", date: "2026-10-28", prep: "نعم", goal: "2" }),
      rec("b", { subject: "لغتي الخالدة", lesson: " المثنى ", date: "2026-11-01", done: "2026-11-03", goal: "2", report: "نعم" }),
      rec("c", { subject: "لغتي الخالدة", lesson: "الحال", date: "2026-10-20" }),
      rec("d", { subject: "الرياضيات", lesson: "الجمع", date: "2026-10-21", prep: "نعم" }),
      rec("e", { subject: "لغتي الخالدة", lesson: "المثنى", date: "2026-10-28", prep: "نعم" }, "s2"),
    ];
    const log = followUpBySkill(records, "s1", "iep");
    expect(log.map((g) => g.skill)).toEqual(["الحال", "المثنى"]);
    expect(log[0]).toMatchObject({ done: 0, lastDone: "" });
    expect(log[1]).toMatchObject({ goal: "2", done: 2, lastDone: "2026-11-03" });
    expect(log[1]?.rows.map((row) => [row.record.id, row.date])).toEqual([["a", "2026-10-28"], ["b", "2026-11-03"]]);
    expect(followUpBySkill(records, "s1", "iep-math").map((g) => g.skill)).toEqual(["الجمع"]);
  });
  it("جدول المعلمة يجمع حصص كل الطالبات من جداول موادهن في اليوم والحصة نفسيهما", () => {
    const students: Student[] = [
      { id: "s1", name: "أ", grade: "أول متوسط" },
      { id: "s2", name: "ب", grade: "ثالث متوسط" },
    ];
    const files = { s1: { iep: { "grid.0.1": "غرفة المصادر" } }, s2: { "iep-math": { "grid.0.1": "الفصل" }, iep: { "grid.4.6": "المصادر" } } };
    const table = teacherTimetable(students, files, ["iep", "iep-math"], "grid", 5, 7);
    expect(table[0]?.[1]?.map((slot) => [slot.name, slot.planId])).toEqual([["أ", "iep"], ["ب", "iep-math"]]);
    expect(table[4]?.[6]).toHaveLength(1);
    expect(table.flat(2)).toHaveLength(3);
  });
  it("ملاحظة المتابعة تُكتب في حصتها وحدها دون مسّ بقية الحقول", () => {
    let state = saveToolRecord(demoState(), "sessions", { id: "x", studentId: "s1", values: { lesson: "المثنى" } }, false, "t1");
    state = saveToolRecord(state, "sessions", { id: "y", studentId: "s1", values: { lesson: "الحال" } }, false, "t1");
    state = setToolValue(state, "sessions", "x", "follow", "تحتاج إعادة", "t2");
    expect(toolRecords(state, "sessions", "s1").map((r) => r.values)).toEqual([{ lesson: "الحال" }, { lesson: "المثنى", follow: "تحتاج إعادة" }]);
  });
  it("خط الأساس 70", () => {
    expect(BASELINE).toBe(70);
    expect(indexStatus(70)).toBe("at");
    expect(indexStatus(71)).toBe("above");
    expect(indexStatus(69)).toBe("below");
  });

  it("يقيس تقدم الطالبة عن نفسها من القبلي إلى البعدي", () => {
    const record = { pre: { oral: 40, written: 50 }, post: { oral: 60, written: 80 } };
    expect(equityIndex(record)).toBe(70);
    expect(growth(record)).toBe(25);
  });
});

describe("نص القراءة", () => {
  it("يضبط آخر حرف فقط", () => {
    expect(keepFinalDiacritics("ذَهَبَتْ فَاطِمَةُ إِلَى الْمَدْرَسَةِ")).toBe(
      "ذهبتْ فاطمةُ إلى المدرسةِ",
    );
    expect(keepFinalDiacritics("رِيَالًا")).toBe("ريالًا");
  });
});

describe("الأرشفة المتتابعة", () => {
  it("ترفض الأرشفة قبل اكتمال القياس القبلي والبعدي", () => {
    const result = archiveLesson(demoState(), student, first, lessons, "2026-12-12T10:00:00Z");
    expect(result).toEqual({ ok: false, reason: "incomplete" });
  });

  it("توثّق الدرس باليوم والتاريخ وتنتقل للدرس التالي", () => {
    const result = archiveLesson(
      measured(demoState()),
      student,
      first,
      lessons,
      "2026-12-12T10:00:00Z",
    );
    if (!result.ok) throw new Error("expected archive to succeed");
    expect(result.nextLessonId).toBe(lessons[1]?.id);
    expect(result.state.activeLessonId).toBe(lessons[1]?.id);
    expect(result.state.archive).toHaveLength(1);
    expect(result.state.archive[0]).toMatchObject({
      studentName: "سارة",
      grade: "ثاني متوسط",
      day: "السبت",
      date: "2026-12-12",
      subject: "لغتي الخالدة",
      index: 70,
      notes: "تحسّن واضح",
    });
  });

  it("لا تمسّ الدرس المؤرشف", () => {
    const once = archiveLesson(measured(demoState()), student, first, lessons, "t1");
    if (!once.ok) throw new Error("expected archive to succeed");
    const again = archiveLesson(once.state, student, first, lessons, "t2");
    expect(again).toEqual({ ok: false, reason: "archived" });
    expect(once.state.archive).toHaveLength(1);
  });

  it("تسمّي اليوم من التاريخ", () => {
    expect(dayName("2026-12-12")).toBe("السبت");
  });
});

describe("ملف الحالة", () => {
  it("ملف كل طالبة مستقل عن غيرها", () => {
    const state = setCaseValue(demoState(), "s1", "iep", "strengths", "تحب القراءة");
    expect(caseValues(state, "s1", "iep")).toEqual({ strengths: "تحب القراءة" });
    expect(caseValues(state, "s2", "iep")).toEqual({});
    expect(caseValues(state, "s1", "final")).toEqual({});
  });

  it("القيمة الفارغة تحذف الحقل", () => {
    const filled = setCaseValue(demoState(), "s1", "iep", "needs", "الإملاء");
    expect(caseValues(setCaseValue(filled, "s1", "iep", "needs", "  "), "s1", "iep")).toEqual({});
  });
});

describe("خطة التدخل الذكية", () => {
  const base = {
    grade: "أول متوسط" as const,
    subject: "arabic" as const,
    skill: "تمييز التاء المربوطة",
    pre: { oral: 40, written: null },
    post: { oral: null, written: null },
    difficulties: "تخلط بين التاء المربوطة والهاء عند الكتابة.",
  };

  it("تقبل الطلب عند وجود قياس واحد وملاحظات صعوبات", () => {
    expect(planInputProblem(base)).toBeNull();
  });

  it("ترفض الطلب بلا أي قياس", () => {
    expect(planInputProblem({ ...base, pre: { oral: null, written: null } })).toBe("scores");
  });

  it("ترفض الطلب بلا ملاحظات صعوبات", () => {
    expect(planInputProblem({ ...base, difficulties: "  " })).toBe("difficulties");
  });

  it("تحصر الدرجة بين 0 و100", () => {
    expect(parseScore("130")).toBe(100);
    expect(parseScore("-5")).toBe(0);
    expect(parseScore("")).toBeNull();
  });

  it("تحفظ كل خطة في ملف الطالبة وحدها، الأحدث أولاً، وتبقي السابقة", () => {
    const plan = { summary: "", goals: [], strategies: [], activities: [], followUp: "", home: "" };
    const one = { id: "p1", input: base, plan, createdAt: "2026-12-01T08:00:00Z" };
    const two = { id: "p2", input: base, plan, createdAt: "2026-12-12T08:00:00Z" };
    const state = addPlanEntry(addPlanEntry(demoState(), "s1", one), "s1", two);
    expect(studentPlans(state, "s1").entries.map((e) => e.id)).toEqual(["p2", "p1"]);
    expect(studentPlans(state, "s2").entries).toEqual([]);
  });
});

describe("مرفقات PDF", () => {
  it("تقبل PDF فقط وبحد أقصى 20 ميغابايت", () => {
    expect(pdfProblem({ name: "خطة.pdf", type: "application/pdf", size: 1000 })).toBeNull();
    expect(pdfProblem({ name: "صورة.png", type: "image/png", size: 1000 })).toBe("type");
    expect(pdfProblem({ name: "خطة.pdf", type: "application/pdf", size: 21 * 1024 * 1024 })).toBe("size");
  });

  it("ترفق الملف بنموذج واحد لطالبة واحدة فقط", () => {
    const file = { id: "f1", name: "إحالة.pdf", size: 10, addedAt: "2026-12-12T08:00:00Z" };
    const state = addAttachment(demoState(), "s1", "referral", file);
    expect(attachmentsOf(state, "s1", "referral")).toEqual([file]);
    expect(attachmentsOf(state, "s1", "plans")).toEqual([]);
    expect(attachmentsOf(state, "s2", "referral")).toEqual([]);
  });
});

describe("استيراد ملف طالبة", () => {
  const raw = {
    format: "masarat-student-file",
    student: { name: "نورة", grade: "ثالث متوسط" },
    caseFile: { iep: { strengths: "هادئة" }, unknown: { x: "1" } },
    files: [{ slot: "iep", name: "خطة.pdf", data: "AAAA" }],
  };

  it("يرفض ما ليس ملف طالبة", () => {
    expect(parseStudentFile({ hello: 1 })).toBeNull();
    expect(parseStudentFile({ ...raw, student: { name: "نورة", grade: "رابع" } })).toBeNull();
  });

  it("يضيف ورقة الواجب للطالبة وحدها بلا تغيير الحصص أو تكرار الورقة", () => {
    const file = parseStudentFile({ ...raw, caseFile: {}, files: [{ slot: HOMEWORK_SLOT, name: "ورقة عمل.pdf", data: "AAAA" }] });
    if (!file) throw new Error("file");
    const base = { ...demoState(), students: [{ id: "s9", name: "نورة", grade: "ثالث متوسط" as const }, { id: "s8", name: "سارة", grade: "أول متوسط" as const }] };
    const attachment = { id: "w1", name: "ورقة عمل.pdf", size: 3, addedAt: "2026-12-13T00:00:00Z" };
    const first = applyStudentFile(base, file, "new", [{ slot: HOMEWORK_SLOT, attachment }]);
    const again = applyStudentFile(first.state, file, "new2", [{ slot: HOMEWORK_SLOT, attachment: { ...attachment, id: "w2" } }]);
    expect(file.files).toHaveLength(1);
    expect(attachmentsOf(again.state, "s9", HOMEWORK_SLOT)).toEqual([attachment]);
    expect(attachmentsOf(again.state, "s8", HOMEWORK_SLOT)).toEqual([]);
    expect(again.state.tools.records["sessions"]).toEqual(base.tools.records["sessions"]);
    expect(again.state.caseFiles).toEqual(first.state.caseFiles);
    expect(again.state.students).toEqual(base.students);
  });

  it("ينشئ ملفاً جديداً للطالبة ويضع النماذج والمرفقات في مواضعها", () => {
    const file = parseStudentFile(raw);
    expect(file).not.toBeNull();
    if (!file) return;
    expect(Object.keys(file.caseFile)).toEqual(["iep"]);
    const att = { id: "f1", name: "خطة.pdf", size: 3, addedAt: "2026-12-12T08:00:00Z" };
    const result = applyStudentFile(demoState(), file, "s-new", [{ slot: "iep", attachment: att }]);
    expect(result.created).toBe(true);
    expect(result.state.students.map((s) => s.name)).toContain("نورة");
    expect(result.state.caseFiles["s-new"]?.["iep"]?.["strengths"]).toBe("هادئة");
    expect(attachmentsOf(result.state, "s-new", "iep")).toEqual([att]);
    expect(result.state.caseFiles["s-demo"]).toBeUndefined();
  });

  it("يملأ ملف الطالبة الموجودة بالاسم نفسه دون مسح حقولها الأخرى", () => {
    const file = parseStudentFile(raw);
    if (!file) throw new Error("file");
    const base: AppState = {
      ...demoState(),
      students: [{ id: "s9", name: "نورة", grade: "ثالث متوسط" }],
      caseFiles: { s9: { iep: { needs: "الإملاء" } } },
    };
    const result = applyStudentFile(base, file, "s-new", []);
    expect(result.created).toBe(false);
    expect(result.state.students).toHaveLength(1);
    expect(result.state.caseFiles["s9"]?.["iep"]).toEqual({ needs: "الإملاء", strengths: "هادئة" });
  });
});

describe("الوكيل الذكي للبرنامج التربوي الفردي", () => {
  it("يحجب اسم الطالبة وأرقام هويتها قبل إرسال النص", () => {
    const text = redactStudentIdentifiers(
      "اسم الطالبة: نورة أحمد\nنورة أحمد تحتاج إلى تدريب.\nالهوية ١٢٣٤٥٦٧٨٩",
      "نورة أحمد",
    );
    expect(text).not.toContain("نورة");
    expect(text).not.toContain("أحمد");
    expect(text).not.toContain("١٢٣٤٥٦٧٨٩");
    expect(text).toContain("تحتاج إلى تدريب");
  });

  const suggestion: IepSuggestion = {
    birth: "15/5/1448هـ", year: "1448هـ", term: "الأول", evalDate: "", reEvalDate: "", editDate: "",
    type: "ذكاء حدّي (برنامج يسير)", history: "", periods: "5", teaching: "تدريس استراتيجي",
    place: "غرفة المصادر", subject: "لغتي الخالدة", strengths: "تستجيب للتعليمات",
    needs: "الألف اللينة", longGoal: "إتقان المهارات", adaptCurriculum: "", adaptHomework: "",
    adaptExams: "", notes: "",
    team: [{ name: "نورة أحمد", role: "طالبة" }, { name: "عذاء الحارثي", role: "معلمة صعوبات" }],
    schedule: [{ day: "الأحد", periods: "الحصة ٣: لغتي" }], tests: [],
    goals: [{ short: "تمييز الألف اللينة", instructional: "كتابة خمس كلمات", start: "", end: "" }],
    support: [], consult: [],
  };

  it("يرتب الحقول والجداول ويستبعد صف الطالبة والتاريخ غير الميلادي", () => {
    const values = iepSuggestionValues(suggestion, "نورة أحمد");
    expect(values["strengths"]).toBe("تستجيب للتعليمات");
    expect(values["goals.0.0"]).toBe("تمييز الألف اللينة");
    expect(values["team.0.0"]).toBe("عذاء الحارثي");
    expect(values["team.1.0"]).toBeUndefined();
    expect(values["birth"]).toBeUndefined();
    expect(Object.values(values).join(" ")).not.toContain("نورة");
  });

  it("يحفظ القيم التي راجعتها المعلمة دون حذف بقية الحقول", () => {
    const base = setCaseValue(demoState(), "s1", "iep", "notes", "ملاحظة سابقة");
    const state = mergeCaseValues(base, "s1", "iep", { strengths: "دافعية للتعلم" });
    expect(caseValues(state, "s1", "iep")).toEqual({ notes: "ملاحظة سابقة", strengths: "دافعية للتعلم" });
  });

  it("يضيف عدة طالبات دفعة واحدة: اسم في كل سطر، دون تكرار ولا من سبقت إضافتها", () => {
    expect(parseStudentNames("نورة أحمد\n  ريم  علي \n\nنورة أحمد، سارة", ["سارة"])).toEqual([
      "نورة أحمد",
      "ريم علي",
    ]);
    const state = addStudents(demoState(), ["نورة أحمد", "ريم علي"], "ثاني متوسط", "s-x");
    expect(state.students.map((s) => s.name)).toEqual(["طالبة تجريبية", "نورة أحمد", "ريم علي"]);
    expect(new Set(state.students.map((s) => s.id)).size).toBe(3);
    expect(state.activeStudentId).toBe("s-x-0");
    expect(addStudents(state, ["ريم علي"], "ثاني متوسط", "s-y")).toBe(state);
  });

  it("يستنتج اسم الطالبة وصفها من نص الخطة على الجهاز قبل الإرسال", () => {
    expect(
      guessStudentIdentity(": اسم الطالبة     نورة أحمد        الصف :       3-1     ت"),
    ).toEqual({ name: "نورة أحمد", grade: "ثالث متوسط" });
    expect(
      guessStudentIdentity("اسم  الطــــــالبة:   نورة أحمد  تاريخ الاجتماع  :  15- 5\nالصف الدراسي:    ثاني  اسم منسقة الخطة"),
    ).toEqual({ name: "نورة أحمد", grade: "ثاني متوسط" });
    expect(guessStudentIdentity("خطة بلا بيانات تعريف")).toEqual({ name: "", grade: null });
  });

  it("يصحّح انقلاب «لا» في نص PDF ويحجب الاسم بالصورتين", () => {
    expect(repairPdfArabic("نورة االحمد في االختبار واالملاء")).toBe("نورة الاحمد في الاختبار والاملاء");
    expect(guessStudentIdentity(repairPdfArabic("اسم الطالبة: نورة االحمد  الصف: 2")).name).toBe("نورة الاحمد");
    const sent = redactStudentIdentifiers("تتدرب نورة االحمد على القراءة. الاحمد تحتاج دعماً.", "نورة الاحمد");
    expect(sent).not.toContain("االحمد");
    expect(sent).not.toContain("الاحمد");
    expect(sent).not.toContain("نورة");
  });

  it("يولّد 18 أسبوعاً دراسياً من الأحد إلى الخميس ابتداءً من أسبوع البداية", () => {
    const weeks = schoolWeeks("2026-08-25");
    expect(weeks).toHaveLength(18);
    expect(weeks[0]).toEqual({ n: 1, from: "2026-08-23", to: "2026-08-27" });
    expect(weeks[17]?.from).toBe("2026-12-20");
    expect(schoolWeeks("")).toEqual([]);
  });

  it("يحفظ النتيجة السابقة عند تعديل اختبار، ويفصل سجلات كل طالبة", () => {
    let state = saveToolRecord(demoState(), "tests", { id: "t1", studentId: "s1", values: { test: "تشخيص القراءة", score: "40" } }, true, "2026-09-01");
    state = saveToolRecord(state, "tests", { id: "t1", studentId: "s1", values: { test: "تشخيص القراءة", score: "65" } }, true, "2026-10-01");
    const [record] = toolRecords(state, "tests", "s1");
    expect(record?.values["score"]).toBe("65");
    expect(record?.history).toEqual([{ at: "2026-09-01", values: { test: "تشخيص القراءة", score: "40" } }]);
    expect(toolRecords(state, "tests", "s2")).toEqual([]);
  });

  it("يقرأ أسئلة التحضير بصيغة «السؤال | خيار | خيار | رقم الإجابة»", () => {
    expect(parseQuestionLines("ما جمع ٢+٢؟ | ٣ | ٤ | 2\nسطر ناقص | خيار\nس | أ | ب | 5")).toEqual([
      { q: "ما جمع ٢+٢؟", options: ["٣", "٤"], answer: 1 },
    ]);
  });

  it("اعتماد الخطة يضع التوقيع وتاريخ اليوم وينقلها إلى «معتمدة» ويمكن إلغاؤه", () => {
    const blocked = setApprovalStatus(demoState(), "s1", "معتمدة");
    expect(planApproval(blocked, "s1").status).toBe("مسودة");
    const approved = approvePlan(demoState(), "s1", "data:image/png;base64,x", "2026-12-12");
    expect(planApproval(approved, "s1")).toEqual({ status: "معتمدة", signature: "data:image/png;base64,x", date: "2026-12-12" });
    expect(planApproval(setApprovalStatus(approved, "s1", "قيد التنفيذ"), "s1").status).toBe("قيد التنفيذ");
    expect(planApproval(cancelApproval(approved, "s1"), "s1")).toEqual({ status: "مسودة", signature: null, date: null });
  });

  it("خطوات الخطة الفردية الخمس تغطي كل حقول نموذج (9) مرة واحدة", () => {
    const form = CASE_FORMS.find((f) => f.id === "iep");
    const ids = (form?.fields ?? []).flatMap((f) => ("id" in f ? [f.id] : []));
    expect(IEP_STEPS).toHaveLength(5);
    expect(IEP_STEPS.flatMap((step) => step.fields).sort()).toEqual([...ids].sort());
  });

  it("يحسب المعبّأ من حقول الخطوة، والجدول يكفيه خانة واحدة", () => {
    const fields = [
      { kind: "heading", label: "عنوان" },
      { kind: "text", id: "year" },
      { kind: "area", id: "history" },
      { kind: "table", id: "team" },
    ];
    expect(fieldsProgress(fields, {})).toEqual({ filled: 0, total: 3 });
    expect(fieldsProgress(fields, { year: "1448", history: "  ", "team.2.0": "أ. نورة" })).toEqual({ filled: 2, total: 3 });
  });

  it("العبارة المقترحة تُضاف في سطر جديد وتُحذف بضغطة ثانية دون مسّ ما كتبته المعلمة", () => {
    expect(toggleLine("", "عبارة.")).toBe("عبارة.");
    expect(toggleLine("كتبتها المعلمة", "عبارة.")).toBe("كتبتها المعلمة\nعبارة.");
    expect(toggleLine("كتبتها المعلمة\nعبارة.", "عبارة.")).toBe("كتبتها المعلمة");
  });

  it("لكل طالبة خطة لغتي وخطة رياضيات منفصلتان في ملف حالتها بالحقول نفسها", () => {
    expect(IEP_PLANS.map((plan) => plan.formId)).toEqual(["iep", "iep-math"]);
    const [arabic, math] = IEP_PLANS.map((plan) => CASE_FORMS.find((f) => f.id === plan.formId));
    expect(math?.fields).toEqual(arabic?.fields);
    expect(math?.title).toContain("الرياضيات");
    let state = setCaseValue(demoState(), "s1", "iep", "longGoal", "هدف لغتي");
    state = setCaseValue(state, "s1", "iep-math", "longGoal", "هدف الرياضيات");
    expect(caseValues(state, "s1", "iep")).toEqual({ longGoal: "هدف لغتي" });
    expect(caseValues(state, "s1", "iep-math")).toEqual({ longGoal: "هدف الرياضيات" });
  });

  it("يعرف خطة المادة من اسمها", () => {
    expect(iepPlanOfSubject("الرياضيات")).toBe("iep-math");
    expect(iepPlanOfSubject("لغة عربية")).toBe("iep");
    expect(iepPlanOfSubject("لغتي الخالدة")).toBe("iep");
    expect(iepPlanOfSubject("")).toBeNull();
  });

  it("الجدول الزمني في ملف الحالة يجمع حصص خطة لغتي وخطة الرياضيات ويُظهر التعارض", () => {
    let state = setCaseValue(demoState(), "s1", "iep", "grid.0.1", "غرفة المصادر");
    state = setCaseValue(state, "s1", "iep-math", "grid.0.1", "داخل الفصل");
    state = setCaseValue(state, "s1", "iep-math", "grid.4.6", "غرفة المصادر");
    const table = studentTimetable(state.caseFiles["s1"] ?? {}, ["iep", "iep-math"], "grid", 5, 7);
    expect(table).toHaveLength(5);
    expect(table[0]).toHaveLength(7);
    expect(table[0]?.[1]).toEqual([
      { planId: "iep", text: "غرفة المصادر" },
      { planId: "iep-math", text: "داخل الفصل" },
    ]);
    expect(table[4]?.[6]).toEqual([{ planId: "iep-math", text: "غرفة المصادر" }]);
    expect(table[2]?.[3]).toEqual([]);
    // طالبة أخرى لا ترى شيئاً من هذا الجدول
    expect(studentTimetable(state.caseFiles["s2"] ?? {}, ["iep", "iep-math"], "grid", 5, 7).flat(2)).toEqual([]);
  });

  it("الحصة المنفذة تُطابَق بيوم تاريخها وحصتها مع جدول المادة في الخطة", () => {
    // الثلاثاء: لغتي في الحصتين 2 و6
    let state = setCaseValue(demoState(), "s1", "iep", "grid.2.1", "تدريس فردي");
    state = setCaseValue(state, "s1", "iep", "grid.2.5", "تدريس تشاركي");
    const file = state.caseFiles["s1"] ?? {};
    const tuesday = "2026-10-27";
    const ok = sessionSchedule(file, { subject: "لغتي الخالدة", date: tuesday, period: "6" }, "grid", 7);
    expect(ok?.day).toBe("الثلاثاء");
    expect(ok?.scheduled).toEqual([2, 6]);
    expect(ok?.status).toBe("ok");
    expect(sessionSchedule(file, { subject: "لغتي الخالدة", date: tuesday, period: "5" }, "grid", 7)?.status).toBe("period");
    expect(sessionSchedule(file, { subject: "الرياضيات", date: tuesday, period: "6" }, "grid", 7)?.status).toBe("day");
    expect(sessionSchedule(file, { subject: "لغتي الخالدة", date: "2026-10-28", period: "2" }, "grid", 7)?.status).toBe("day");
    expect(sessionSchedule(file, { subject: "لغتي الخالدة", date: "" }, "grid", 7)).toBeNull();
  });
});

describe("شواهد الأداء الوظيفي", () => {
  it("أوزان العناصر الأحد عشر مجموعها 100", () => {
    expect(PERFORMANCE_ELEMENTS).toHaveLength(11);
    expect(PERFORMANCE_ELEMENTS.reduce((sum, element) => sum + element.weight, 0)).toBe(100);
  });

  it("الشاهد المرفوع صورة أو PDF فقط", () => {
    expect(evidenceProblem({ name: "شاهد.jpg", type: "image/jpeg", size: 1000 })).toBeNull();
    expect(evidenceProblem({ name: "شاهد.pdf", type: "application/pdf", size: 1000 })).toBeNull();
    expect(evidenceProblem({ name: "عرض.pptx", type: "application/vnd.ms-powerpoint", size: 1000 })).toBe("type");
    expect(evidenceProblem({ name: "شاهد.png", type: "image/png", size: 21 * 1024 * 1024 })).toBe("size");
  });

  it("شواهد المنصة تُعدّ من سجلاتها", () => {
    const base = demoState();
    const record = (id: string, values: Record<string, string>) => ({ id, studentId: "s-demo", values, updatedAt: "", history: [] });
    const state = {
      ...base,
      tools: {
        ...base.tools,
        records: { sessions: [record("a", { prep: "نعم", follow: "أتقنت" }), record("b", {})], contact: [record("c", {})] },
      },
      caseFiles: { "s-demo": { iep: { year: "1448" }, "iep-math": {}, final: { x: "1" } } },
    };
    expect(evidenceCount(state, { kind: "records", tool: "sessions" })).toBe(2);
    expect(evidenceCount(state, { kind: "prepared" })).toBe(1);
    expect(evidenceCount(state, { kind: "followed" })).toBe(1);
    expect(evidenceCount(state, { kind: "records", tool: "contact" })).toBe(1);
    expect(evidenceCount(state, { kind: "iepPlans" })).toBe(1);
  });
});

describe("المساعدة الذكية", () => {
  it("تحجب اسم الطالبة كاملاً أو جزءاً منه ولا تمس كلمات أخرى", () => {
    const out = hideStudentNames("حضّري درساً لسما العتيبي ثم راجعي مع سما. السماء صافية", ["سما العتيبي"]);
    expect(out).not.toContain("سما العتيبي");
    expect(out).not.toMatch(/(^|\s)سما[.\s]/);
    expect(out).toContain("الطالبة");
    expect(out).toContain("السماء");
  });

  it("ملخص الطالبة يحمل صفها وأهداف خطتها ومهاراتها دون اسمها", () => {
    let state = addStudents(demoState(), ["سارة القحطاني"], "أول متوسط", "s");
    const id = state.students[state.students.length - 1]!.id;
    state = setCaseValue(state, id, "iep", "longGoal", "أن تقرأ سارة القحطاني نصاً قصيراً");
    state = setCaseValue(state, id, "iep", "goals.0.0", "تمييز المثنى");
    state = saveToolRecord(
      state,
      "sessions",
      { id: "x1", studentId: id, values: { subject: "لغتي الخالدة", lesson: "المثنى", date: "2026-10-29", prep: "نعم" } },
      false,
      "2026-10-29T00:00:00Z",
    );
    const brief = assistantBrief(state, state.students[state.students.length - 1]!, IEP_PLANS);
    expect(brief).toContain("أول متوسط");
    expect(brief).toContain("تمييز المثنى");
    expect(brief).toContain("- المثنى");
    expect(brief).not.toContain("سارة");
    expect(brief).not.toContain("القحطاني");
  });
});

describe("النسخ الاحتياطي: لا تُفقد معلومة", () => {
  it("يرفض ملفاً ليس نسخة من المنصة ويقبل النسخة الصحيحة", () => {
    expect(parseBackupFile("{}")).toBeNull();
    expect(parseBackupFile("ليس ملفاً")).toBeNull();
    const state = demoState();
    const raw = JSON.stringify({ app: BACKUP_APP, savedAt: "2026-12-13T00:00:00Z", state, files: { a: "data:application/pdf;base64,AA==", b: "x" } });
    const backup = parseBackupFile(raw);
    expect(backup?.savedAt).toBe("2026-12-13T00:00:00Z");
    expect(Object.keys(backup?.files ?? {})).toEqual(["a"]);
  });

  it("ينبّه إلى الطالبات الموجودات على الجهاز وغير الموجودات في النسخة", () => {
    const device = addStudents(demoState(), ["سما", "ريم"], "أول متوسط", "s");
    const copy = addStudents(demoState(), ["سما"], "أول متوسط", "c");
    expect(studentsLostByRestore(device, copy)).toEqual(["ريم"]);
    expect(studentsLostByRestore(copy, device)).toEqual([]);
  });

  it("يجمع كل الملفات المرفقة دون تكرار", () => {
    let state = addAttachment(demoState(), "s1", "iep", { id: "f1", name: "خطة.pdf", size: 10, addedAt: "t" });
    state = addAttachment(state, "s1", "plans", { id: "f2", name: "ب.pdf", size: 5, addedAt: "t" });
    expect(allAttachments(state).map((f) => f.id).sort()).toEqual(["f1", "f2"]);
  });
});

describe("إضافة خطة الوكيل مباشرة", () => {
  it("تملأ الحقول الفارغة وتُبقي ما كتبته المعلمة", () => {
    let state = setCaseValue(demoState(), "s1", "iep", "longGoal", "هدف المعلمة");
    state = fillCaseValues(state, "s1", "iep", { longGoal: "هدف الملف", needs: "احتياج من الملف" });
    expect(caseValues(state, "s1", "iep")).toEqual({ longGoal: "هدف المعلمة", needs: "احتياج من الملف" });
    expect(keptCaseValues({ longGoal: "هدف المعلمة" }, { longGoal: "هدف الملف", needs: "احتياج" })).toEqual({ longGoal: "هدف الملف" });
    expect(keptCaseValues({ longGoal: "هدف الملف" }, { longGoal: "هدف الملف" })).toEqual({});
  });
});

describe("ملفات قرأها الوكيل", () => {
  it("يعلّم الملف مقروءاً دون حذفه أو مسّ غيره", () => {
    let state = addAttachment(demoState(), "s1", "iep", { id: "f1", name: "خطة.pdf", size: 10, addedAt: "t" });
    state = addAttachment(state, "s1", "iep", { id: "f2", name: "ب.pdf", size: 5, addedAt: "t" });
    state = markAttachmentRead(state, "s1", "f1", "2026-12-13T00:00:00Z");
    const list = attachmentsOf(state, "s1", "iep");
    expect(list).toHaveLength(2);
    expect(list.find((f) => f.id === "f1")?.readAt).toBe("2026-12-13T00:00:00Z");
    expect(list.find((f) => f.id === "f2")?.readAt).toBeUndefined();
  });
});

describe("سجل متابعة الهدف", () => {
  it("يقرأ أرقام الأهداف بالأرقام العربية والهندية", () => {
    expect(goalNumbers("١، 3 و12")).toEqual([1, 3, 12]);
    expect(goalNumbers("")).toEqual([]);
  });

  it("يجمع حصص الهدف في مادته وحدها ويحسب المتحقق وآخر تاريخ", () => {
    const rec = (id: string, values: Record<string, string>) => ({ id, studentId: "s1", values, updatedAt: "t", history: [] });
    const records = [
      rec("a", { subject: "لغتي الخالدة", lesson: "المثنى", goal: "1", date: "2026-10-29", prep: "نعم" }),
      rec("b", { subject: "لغتي الخالدة", lesson: "المثنى 2", goal: "١، ٢", date: "2026-11-05", prep: "نعم" }),
      rec("c", { subject: "الرياضيات", lesson: "المقارنة", goal: "1", date: "2026-11-11", prep: "نعم" }),
      { ...rec("d", { subject: "لغتي الخالدة", lesson: "المثنى", goal: "1", date: "2026-11-01", prep: "نعم" }), studentId: "s2" },
    ];
    const log = goalLog(records, "s1", "iep", 1);
    expect(log.rows.map((row) => row.record.id)).toEqual(["a", "b"]);
    expect(log.done).toBe(2);
    expect(log.lastDone).toBe("2026-11-05");
    expect(goalLog(records, "s1", "iep", 3).rows).toEqual([]);
  });
});

describe("ملخص متابعة تدريس الأهداف والتدريس الاستراتيجي", () => {
  const rec = (id: string, values: Record<string, string>) => ({ id, studentId: "s1", values, updatedAt: "t", history: [] });
  const records = [
    rec("a", { subject: "لغتي الخالدة", lesson: "المثنى", goal: "1", date: "2026-11-02", prep: "نعم", outcome: "يستكمل بنفس الطريقة", strategy: "النمذجة" }),
    rec("b", { subject: "لغتي الخالدة", lesson: "المثنى", goal: "1", date: "2026-11-04", prep: "نعم", outcome: "أتقنت", percent: "90%" }),
    rec("c", { subject: "الرياضيات", lesson: "المقارنة", date: "2026-11-03", prep: "نعم" }),
    rec("d", { subject: "لغتي الخالدة", lesson: "الجمع", date: "2026-11-09", prep: "نعم", outcome: "غياب الطالبة" }),
  ];

  it("تاريخ التحقق للدرس المتحقق فقط، وغيره يوثَّق يومه وتاريخه في الملحوظات", () => {
    const rows = goalsSheet(records, "s1", "iep");
    expect(rows.map((row) => row.record.id)).toEqual(["a", "b", "d"]);
    expect(rows[0]).toMatchObject({ verified: "", continued: true, count: null, strategy: "النمذجة" });
    expect(rows[0]?.notes).toContain("الاثنين");
    expect(rows[1]).toMatchObject({ verified: "2026-11-04", count: 2, percent: "90%", notes: "" });
    expect(rows[2]).toMatchObject({ verified: "", absent: true });
  });

  it("الحصة بلا نتيجة تقييم ولها تحضير تبقى متحققة بتاريخ التحضير", () => {
    expect(goalsSheet(records, "s1", "iep-math")[0]).toMatchObject({ verified: "2026-11-03", count: 1 });
  });

  it("المسرد الاستراتيجي يجمع حصص كل المواد بترتيب التاريخ", () => {
    const rows = strategicSheet(records, "s1");
    expect(rows.map((row) => row.record.id)).toEqual(["a", "c", "b", "d"]);
    expect(rows[0]).toMatchObject({ mastered: false, continued: true });
    expect(rows[1]).toMatchObject({ mastered: true, subject: "الرياضيات" });
    expect(rows[3]?.notes).toBe("غياب");
  });
});

describe("استيراد دروس الطالبة وملفاتها", () => {
  const base = () => {
    const file = parseStudentFile({
      format: "masarat-student-file",
      version: 1,
      student: { name: "ريم", grade: "أول متوسط" },
      lessons: [
        { subject: "لغتي الخالدة", lesson: "المثنى", values: { strategy: "النمذجة", goal: "2" }, days: [{ date: "2026-10-28", period: "5", prep: "نعم" }] },
        { subject: "الرياضيات", lesson: "طرح الأعداد", values: { strategy: "تحليل المهمة" }, days: [{ date: "2026-11-16", prep: "نعم" }, { date: "2026-11-17", prep: "نعم" }] },
      ],
      files: [{ slot: "lesson#0", name: "تحضير المثنى.pdf", data: "AA==" }],
    });
    if (!file) throw new Error("ملف غير صالح");
    return file;
  };
  const att = (id: string) => ({ slot: "lesson#0", attachment: { id, name: "تحضير المثنى.pdf", size: 1, addedAt: "t" } });

  it("يطابق اسم الدرس مهما اختلفت صياغته", () => {
    expect(sameLesson("درس المثنى (اليوم الأول)", "المثنى")).toBe(true);
    expect(sameLesson("المذكر والمؤنث", "المثنى")).toBe(false);
  });

  it("يضيف الدرس الناقص بأيامه، ولا يكرر المسجل ولا يغيّر تاريخه بل يكمل حقوله الفارغة", () => {
    const start = demoState();
    const state = {
      ...start,
      students: [{ id: "s1", name: "ريم", grade: "أول متوسط" as const }],
      tools: {
        ...start.tools,
        records: {
          ...start.tools.records,
          sessions: [{ id: "old", studentId: "s1", values: { subject: "لغتي الخالدة", lesson: "درس المثنى", date: "2026-10-29", goal: "1" }, updatedAt: "t", history: [] }],
        },
      },
    };
    const first = applyStudentFile(state, base(), "n1", [att("f1")], "now");
    const sessions = first.state.tools.records["sessions"] ?? [];
    expect(sessions).toHaveLength(3);
    expect(sessions[0]?.values).toMatchObject({ date: "2026-10-29", goal: "1", strategy: "النمذجة" });
    expect(first.lessonsAdded).toBe(1);
    expect(first.lessonsCompleted).toBe(1);
    expect(first.state.attachments["s1"]?.[lessonSlot("iep", "درس المثنى")]).toHaveLength(1);

    const again = applyStudentFile(first.state, base(), "n2", [att("f2")], "now");
    expect(again.state.tools.records["sessions"]).toHaveLength(3);
    expect(again.state.attachments["s1"]?.[lessonSlot("iep", "المثنى")]).toHaveLength(1);
    expect(again.lessonsAdded).toBe(0);
  });
});

describe("جدول الحصص بحسب اليوم والتاريخ", () => {
  const students: Student[] = [{ id: "s1", name: "طالبة أ", grade: "أول متوسط" }];
  const session = (values: Record<string, string>) => ({ id: values["lesson"] ?? "x", studentId: "s1", values, updatedAt: "", history: [] });

  it("الأسبوع الدراسي من الأحد إلى الخميس", () => {
    expect(schoolWeek("2026-11-17", 5)).toEqual(["2026-11-15", "2026-11-16", "2026-11-17", "2026-11-18", "2026-11-19"]);
  });

  it("الحصة المنفذة تُربط بخانتها المجدولة ولا تتكرر، وغير المجدولة تظهر مستقلة", () => {
    // 2026-11-16 يوم الاثنين (ترتيبه 1)، والحصة الأولى رياضيات
    const caseFiles = { s1: { "iep-math": { [tableKey("grid", 1, 0)]: "غرفة المصادر" } } };
    const sessions = [
      session({ subject: "الرياضيات", lesson: "طرح الأعداد", date: "2026-11-16", period: "1" }),
      session({ subject: "لغتي الخالدة", lesson: "فعل الأمر", date: "2026-11-16", period: "7" }),
      session({ subject: "الرياضيات", lesson: "يوم آخر", date: "2026-11-17", period: "2" }),
    ];
    const rows = daySchedule(students, caseFiles, sessions, "2026-11-16", IEP_PLANS, "grid", 7);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ period: 1, scheduled: true, lesson: "طرح الأعداد", text: "غرفة المصادر" });
    expect(rows[1]).toMatchObject({ period: 7, scheduled: false, lesson: "فعل الأمر" });
    const empty = daySchedule(students, caseFiles, [], "2026-11-16", IEP_PLANS, "grid", 7);
    expect(empty).toEqual([expect.objectContaining({ period: 1, scheduled: true, lesson: "" })]);
  });
});

describe("حفظ الورشة والتقويم والحضور المتكامل", () => {
  it("يحسب المطابقة الصحيحة فقط ولا يحتسب الإجابة الفارغة أو المكررة", () => {
    expect(matchedSteps(["ابدئي", "طبقي", "راجعي"], { "0": "1", "1": "1", "2": "" })).toBe(1);
    expect(matchedSteps(["ابدئي", "طبقي"], { "0": "1", "1": "2" })).toBe(2);
  });
  it("يحفظ إجابات كل درس وطالبة دون استبدال الإجابات الأخرى أو حصصها", () => {
    let state = demoState();
    state = { ...state, students: [...state.students, { id: "s2", name: "طالبة ثانية", grade: "أول متوسط" }] };
    state = setWorkshopValue(state, "s-demo", "ar-1", "سؤال 1", "جواب أ", "t1");
    state = setWorkshopValue(state, "s-demo", "ar-1", "سؤال 2", "جواب ب", "t2");
    state = setWorkshopValue(state, "s2", "ar-1", "سؤال 1", "جواب خاص", "t3");
    expect(workshopValues(state, "s-demo", "ar-1")).toMatchObject({ "سؤال 1": "جواب أ", "سؤال 2": "جواب ب" });
    expect(workshopValues(state, "s2", "ar-1")["سؤال 1"]).toBe("جواب خاص");
    expect(workshopValues(state, "s-demo", "ar-2")).toEqual({});
    expect(state.archive).toEqual([]);
    expect(state.tools.records["sessions"]).toBeUndefined();
  });

  it("لا يغير إجابات الدرس المؤرشف", () => {
    let state = setWorkshopValue(demoState(), "s-demo", "ar-1", "سؤال", "الإجابة الأصلية", "t1");
    state = { ...state, records: { [recordKey("s-demo", "ar-1")]: { ...emptyRecord("2026-12-24"), archived: true } } };
    expect(setWorkshopValue(state, "s-demo", "ar-1", "سؤال", "بديل", "t2")).toBe(state);
  });

  it("الصوت القبلي والبعدي لكل درس لهما موضعان مختلفان", () => {
    expect(assessmentSlot("ar-1", "pre")).not.toBe(assessmentSlot("ar-1", "post"));
    expect(assessmentSlot("ar-1", "pre")).not.toBe(assessmentSlot("ar-2", "pre"));
  });

  it("يثبت التسجيل دون درجة، ويبقي التسجيل السابق والقياسين منفصلين", () => {
    const file = { id: "audio1", name: "pre.webm", size: 10, addedAt: "t1" };
    let state = addAssessmentAudio(demoState(), "s-demo", "ar-1", "pre", file, "2026-12-24");
    state = addAssessmentAudio(state, "s-demo", "ar-1", "pre", { ...file, id: "audio2" }, "2026-12-24");
    expect(state.attachments["s-demo"]?.[assessmentSlot("ar-1", "pre")]).toHaveLength(2);
    expect(state.attachments["s-demo"]?.[assessmentSlot("ar-1", "post")]).toBeUndefined();
    expect(state.records[recordKey("s-demo", "ar-1")]?.pre).toEqual({ oral: null, written: null });
    expect(state.archive).toEqual([]);
  });

  it("التأخر يحفظ بنفس مفتاح الحصة ويصفى بالتاريخ دون احتسابه إنجازاً", () => {
    let state = setAttendance(demoState(), "s-demo", "2026-12-24", 1, "الرياضيات", "حضرت", "t1");
    state = setAttendance(state, "s-demo", "2026-12-24", 1, "الرياضيات", "متأخرة", "t2");
    state = setAttendance(state, "s-demo", "2026-12-23", 2, "الرياضيات", "غياب", "t3");
    const rows = attendanceRows(state, "s-demo", "2026-12-24", "2026-12-24");
    expect(rows).toHaveLength(1); expect(rows[0]?.values["status"]).toBe("متأخرة");
    expect(state.tools.records["attendance"]).toHaveLength(2);
    expect(attendanceRows(state, "other")).toEqual([]);
    expect(state.archive).toEqual([]); expect(state.records).toEqual({});
  });

  it("الوصف مشتق من تقدم الطالبة عن نفسها ولا يدعي نتيجة للقياس الناقص", () => {
    const record = emptyRecord("2026-12-24");
    expect(assessmentSummary(record).strength).toBe("لم يكتمل القياس للحكم على التقدم.");
    expect(assessmentSummary({ ...record, pre: { oral: 40, written: 60 }, post: { oral: 70, written: 90 } }).strength).toBe("تقدم بمقدار 30 درجة عن القياس القبلي.");
  });
});

describe("نقل بيانات الجهاز إلى الحساب", () => {
  it("يضيف الناقص من الجهاز ولا يحذف ولا يستبدل ما في الحساب", () => {
    let account = addStudents(defaultState(), ["سما"], "أول متوسط", "a");
    account = setCaseValue(account, "a-0", "iep", "longGoal", "هدف الحساب");
    let device = addStudents(defaultState(), ["سما", "ريم"], "أول متوسط", "a");
    device = setCaseValue(device, "a-0", "iep", "longGoal", "هدف الجهاز");
    device = setCaseValue(device, "a-0", "iep", "needs", "احتياج من الجهاز");
    device = setCaseValue(device, "a-1", "iep-math", "longGoal", "هدف ريم");
    device = addAttachment(device, "a-1", "iep", { id: "f1", name: "خطة.pdf", size: 10, addedAt: "t" });
    device = saveToolRecord(device, "sessions", { id: "r1", studentId: "a-1", values: { lesson: "التاء" } }, false, "t");
    const merged = mergeDeviceState(account, device);
    expect(merged.students.map((student) => student.name)).toEqual(["سما", "ريم"]);
    expect(caseValues(merged, "a-0", "iep")).toEqual({ longGoal: "هدف الحساب", needs: "احتياج من الجهاز" });
    expect(caseValues(merged, "a-1", "iep-math")).toEqual({ longGoal: "هدف ريم" });
    expect(allAttachments(merged).map((file) => file.id)).toEqual(["f1"]);
    expect(merged.tools.records["sessions"]).toHaveLength(1);
    expect(mergeDeviceState(merged, device)).toEqual(merged);
  });

  it("لا ينقل الطالبة التجريبية الفارغة القديمة", () => {
    const device = { ...defaultState(), students: [{ id: "s-demo", name: "طالبة تجريبية", grade: "أول متوسط" as const }, { id: "s2", name: "ريم", grade: "أول متوسط" as const }] };
    expect(mergeDeviceState(defaultState(), device).students.map((student) => student.id)).toEqual(["s2"]);
  });
});

describe("قراءة خطة PDF طويلة على أجزاء", () => {
  const blank: IepSuggestion = {
    birth: "", year: "", term: "", evalDate: "", reEvalDate: "", editDate: "", type: "", history: "", periods: "", teaching: "",
    place: "", subject: "", strengths: "", needs: "", longGoal: "", adaptCurriculum: "", adaptHomework: "", adaptExams: "", notes: "",
    team: [], schedule: [], tests: [], goals: [], support: [], consult: [],
  };
  const goal = (n: number) => ({ short: `هدف ${n}`, instructional: "", start: "", end: "" });

  it("يقسّم النص الطويل عند حدود الأسطر دون ضياع كلمة، ويترك القصير جزءاً واحداً", () => {
    expect(splitPlanText("خطة قصيرة", 100)).toEqual(["خطة قصيرة"]);
    const text = Array.from({ length: 40 }, (_, i) => `سطر رقم ${i} من الخطة`).join("\n");
    const parts = splitPlanText(text, 200);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.every((part) => part.length <= 200)).toBe(true);
    expect(parts.join("\n")).toBe(text);
  });

  it("يجمع نتائج الأجزاء: أول قيمة للحقل، وجمع الأسطر والأهداف دون تكرار وبحد خانات النموذج", () => {
    const merged = mergeIepSuggestions([
      { ...blank, year: "1448", strengths: "تقرأ الحروف", goals: [goal(1), goal(2)] },
      { ...blank, year: "1449", subject: "الرياضيات", strengths: "تقرأ الحروف\nتكتب اسمها", goals: [goal(2), ...Array.from({ length: 12 }, (_, i) => goal(i + 3))] },
    ]);
    expect(merged?.year).toBe("1448");
    expect(merged?.subject).toBe("الرياضيات");
    expect(merged?.strengths).toBe("تقرأ الحروف\nتكتب اسمها");
    expect(merged?.goals.map((row) => row.short)).toEqual(Array.from({ length: 12 }, (_, i) => `هدف ${i + 1}`));
    expect(mergeIepSuggestions([])).toBeNull();
  });
});
