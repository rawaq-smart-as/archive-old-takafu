import { describe, expect, it } from "vitest";

import { lessonsFor } from "@/lib/masarat/lessons";
import {
  BASELINE,
  archiveLesson,
  caseValues,
  dayName,
  emptyRecord,
  equityIndex,
  growth,
  indexStatus,
  keepFinalDiacritics,
  recordKey,
  setCaseValue,
} from "@/lib/masarat/logic";
import { defaultState } from "@/lib/masarat/store";
import type { AppState, Lesson, Student } from "@/lib/masarat/types";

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
    const result = archiveLesson(defaultState(), student, first, lessons, "2026-12-12T10:00:00Z");
    expect(result).toEqual({ ok: false, reason: "incomplete" });
  });

  it("توثّق الدرس باليوم والتاريخ وتنتقل للدرس التالي", () => {
    const result = archiveLesson(
      measured(defaultState()),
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
    const once = archiveLesson(measured(defaultState()), student, first, lessons, "t1");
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
    const state = setCaseValue(defaultState(), "s1", "iep", "strengths", "تحب القراءة");
    expect(caseValues(state, "s1", "iep")).toEqual({ strengths: "تحب القراءة" });
    expect(caseValues(state, "s2", "iep")).toEqual({});
    expect(caseValues(state, "s1", "final")).toEqual({});
  });

  it("القيمة الفارغة تحذف الحقل", () => {
    const filled = setCaseValue(defaultState(), "s1", "iep", "needs", "الإملاء");
    expect(caseValues(setCaseValue(filled, "s1", "iep", "needs", "  "), "s1", "iep")).toEqual({});
  });
});
