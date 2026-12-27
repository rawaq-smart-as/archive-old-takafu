import { describe, expect, it } from "vitest";

import { CASE_FORMS } from "@/lib/masarat/caseForms";
import {
  activateWaitlist,
  addStudents,
  caseValues,
  saveToolRecord,
  setCaseValue,
  setStudentTrack,
  studentPath,
  toolRecords,
  trackFields,
  trackForms,
  trackTests,
  withTrackExtras,
} from "@/lib/masarat/logic";
import { defaultState } from "@/lib/masarat/store";
import { WAITLIST_ACTIVE } from "@/lib/masarat/tools";
import { TRACKS } from "@/lib/masarat/tracks";

const form = (id: string) => CASE_FORMS.find((item) => item.id === id)!;
const ids = (fields: ReturnType<typeof trackFields>) => fields.flatMap((field) => ("id" in field ? [field.id] : []));

describe("حالتا الطالبة", () => {
  it("تُسجَّل الحالة عند إضافة الطالبة ويُكتب نوع الحالة في خطة كل مادة", () => {
    const state = addStudents(defaultState(), ["نورة"], "أول متوسط", "s", "yaseer");
    expect(state.students[0]?.track).toBe("yaseer");
    expect(caseValues(state, "s-0", "iep")["type"]).toBe(TRACKS.yaseer.caseType);
    expect(caseValues(state, "s-0", "iep-math")["type"]).toBe(TRACKS.yaseer.caseType);
  });

  it("طالبة بلا حالة تظهر لها كل النماذج والحقول", () => {
    expect(trackForms(undefined, {})).toEqual(CASE_FORMS);
    expect(trackFields(undefined, "assessment", form("assessment").fields, {})).toEqual(form("assessment").fields);
  });

  it("المسار الميسّر يخفي فئة صعوبات التعلم، وصعوبات التعلم تبقيها", () => {
    const fields = form("assessment").fields;
    expect(ids(trackFields("yaseer", "assessment", fields, {}))).not.toContain("category");
    expect(ids(trackFields("ld", "assessment", fields, {}))).toContain("category");
  });

  it("الحقل الذي كتبت فيه المعلمة يبقى ظاهراً ولو كان مخفياً لحالتها", () => {
    const fields = form("assessment").fields;
    expect(ids(trackFields("yaseer", "assessment", fields, { category: "صعوبات تعلم" }))).toContain("category");
  });

  it("تغيير الحالة لا يستبدل نوع حالة كتبته المعلمة", () => {
    let state = addStudents(defaultState(), ["ريم"], "أول متوسط", "s");
    state = setCaseValue(state, "s-0", "iep", "type", "إعاقة أخرى");
    state = setStudentTrack(state, "s-0", "ld");
    expect(state.students[0]?.track).toBe("ld");
    expect(caseValues(state, "s-0", "iep")["type"]).toBe("إعاقة أخرى");
    expect(caseValues(state, "s-0", "iep-math")["type"]).toBe(TRACKS.ld.caseType);
  });

  it("صعوبات التعلم: التقرير التشخيصي وأهداف التدخل العلاجي تظهر، والتسهيلات الصفية وعنوانها تختفي", () => {
    const fields = trackFields("ld", "iep-math", form("iep-math").fields, {});
    expect(ids(fields)).toEqual(expect.arrayContaining(["diagnosticReport", "remedialGoals", "goals", "strengths", "needs", "team", "grid"]));
    expect(ids(fields)).not.toEqual(expect.arrayContaining(["adaptCurriculum"]));
    expect(ids(fields)).not.toContain("support");
    expect(fields.some((field) => field.kind === "heading" && field.label === "التكييفات والمواءمات")).toBe(false);
  });

  it("المسار الميسّر: التسهيلات والتكييفات والدعم تظهر، وتقرير الأهلية الفارغ والتقرير التشخيصي يختفيان", () => {
    const fields = trackFields("yaseer", "iep", form("iep").fields, {});
    expect(ids(fields)).toEqual(expect.arrayContaining(["support", "adaptCurriculum", "adaptHomework", "adaptExams", "classSupport", "goals", "grid"]));
    expect(ids(fields)).not.toContain("diagnosticReport");
    expect(trackForms("yaseer", {}).map((item) => item.id)).not.toContain("eligibility");
    expect(trackForms("yaseer", { eligibility: { decision: "مقبولة" } }).map((item) => item.id)).toContain("eligibility");
    expect(trackForms("ld", {}).map((item) => item.id)).toContain("eligibility");
  });

  it("الطباعة موحدة: كل حقول النموذج الرسمية مع حقول الحالة، وما كُتب في حقل حالة أخرى يبقى", () => {
    const printed = withTrackExtras("ld", "iep", form("iep").fields, { classSupport: "مقعد أمامي" });
    expect(ids(printed)).toEqual(expect.arrayContaining(["support", "adaptExams", "diagnosticReport", "remedialGoals", "classSupport"]));
  });

  it("قائمة الاختبارات تتبع الحالة", () => {
    expect(trackTests("ld", ["عام"])).toEqual(TRACKS.ld.tests);
    expect(trackTests("yaseer", ["عام"])).toEqual(TRACKS.yaseer.tests);
    expect(trackTests(undefined, ["عام"])).toEqual(["عام"]);
  });
});

describe("قائمة انتظار صعوبات التعلم", () => {
  const waiting = () =>
    saveToolRecord(
      addStudents(defaultState(), ["طالبة سابقة"], "أول متوسط", "old"),
      "waitlist",
      { id: "w1", studentId: null, values: { name: "هند", grade: "ثالث متوسط", guardian: "ولي أمرها", phone: "0500000000", status: "قيد الانتظار" } },
      true,
      "2026-12-01T00:00:00Z",
    );

  it("التحويل يُنشئ طالبة نشطة بحالة صعوبات تعلم ويفتح ملفها ويؤشّر الطلب", () => {
    const done = activateWaitlist(waiting(), "w1", "n", "2026-12-27T10:00:00Z");
    expect(done?.studentId).toBe("n-0");
    const state = done!.state;
    expect(state.students.map((s) => s.name)).toEqual(["طالبة سابقة", "هند"]);
    expect(state.students[1]).toMatchObject({ grade: "ثالث متوسط", track: "ld" });
    expect(state.activeStudentId).toBe("n-0");
    expect(caseValues(state, "n-0", "assessment")).toMatchObject({ guardian: "ولي أمرها", phone: "0500000000" });
    const [record] = toolRecords(state, "waitlist", null);
    expect(record?.values).toMatchObject({ status: WAITLIST_ACTIVE, student: "n-0", activated: "2026-12-27" });
    expect(record?.history).toHaveLength(1);
  });

  it("طلب بحالة «مسار تعليمي ميسّر» يتحول إلى طالبة بتلك الحالة", () => {
    const state = saveToolRecord(defaultState(), "waitlist", { id: "w3", studentId: null, values: { name: "لمى", track: TRACKS.yaseer.label } }, true, "t");
    expect(activateWaitlist(state, "w3", "n", "t")?.state.students[0]).toMatchObject({ name: "لمى", track: "yaseer" });
  });

  it("تكرار التحويل لا يكرر الطالبة", () => {
    const once = activateWaitlist(waiting(), "w1", "n", "2026-12-27T10:00:00Z")!.state;
    const twice = activateWaitlist(once, "w1", "m", "2026-12-28T10:00:00Z");
    expect(twice?.studentId).toBe("n-0");
    expect(twice?.state.students).toHaveLength(2);
  });

  it("طلب بلا اسم لا يتحول", () => {
    const state = saveToolRecord(defaultState(), "waitlist", { id: "w2", studentId: null, values: { guardian: "ولي" } }, true, "t");
    expect(activateWaitlist(state, "w2", "n", "t")).toBeNull();
  });
});

describe("مسار الطالبة: المهارات ثم الأهداف ثم توزيع الأسابيع ثم الجدول الأسبوعي", () => {
  const rec = (id: string, values: Record<string, string>) => ({ id, studentId: null, values, updatedAt: "t", history: [] });
  const student = { id: "s1", name: "نورة", grade: "ثاني متوسط" as const };

  it("طالبة جديدة: الخطوات الأربع بالترتيب والتالية هي المهارات", () => {
    const steps = studentPath(student, {}, [], [], "grid");
    expect(steps.map((step) => step.id)).toEqual(["skills", "goals", "weeks", "timetable"]);
    expect(steps.map((step) => step.next)).toEqual([true, false, false, false]);
  });

  it("تُحسب مهارات وأسابيع صفها فقط، وأهداف وجدول خططها في المادتين", () => {
    const steps = studentPath(
      student,
      { iep: { "goals.0.0": "تقرأ", "goals.0.1": "2026", "goals.1.0": "تكتب", "grid.0.2": "لغتي" }, "iep-math": { "goals.0.0": "تجمع", "grid.1.3": "رياضيات", "grid.2.3": " " } },
      [rec("c1", { grade: "ثاني متوسط", skill: "أ" }), rec("c2", { grade: "أول متوسط", skill: "ب" })],
      [rec("d1", { grade: "ثالث متوسط", week: "الأسبوع 1" })],
      "grid",
    );
    expect(steps.map((step) => step.count)).toEqual([1, 3, 0, 2]);
    expect(steps.find((step) => step.next)?.id).toBe("weeks");
  });
});
