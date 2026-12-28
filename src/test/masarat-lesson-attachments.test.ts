import { describe, expect, it } from "vitest";
import { lessonAttachmentStatus } from "@/lib/masarat/logic";
import type { Attachment } from "@/lib/masarat/types";

const files = (...names: string[]): Attachment[] => names.map((name, i) => ({ id: `test-${i}`, name, size: 1, addedAt: "2026-12-28T00:00:00Z" }));

describe("علامة اكتمال مرفقات الدرس دون تسجيل إنجاز", () => {
  it("يكتمل وجود التحضير والتقرير وورقة العمل وحلها دون تغيير المرفقات", () => {
    const items = files("نموذج رقم (13).pdf", "تقرير تنفيذ حصة.png", "ورقة عمل.pdf", "حل ورقة عمل.pdf");
    const before = JSON.stringify(items);
    expect(lessonAttachmentStatus(items).complete).toBe(true);
    expect(lessonAttachmentStatus(items).missing).toEqual([]);
    expect(JSON.stringify(items)).toBe(before);
  });
  it("الحل لا يعوض ورقة الطالبة ولا تكرر الملفات اكتمال بقية الأنواع", () => {
    expect(lessonAttachmentStatus(files("حل ورقة عمل.pdf", "حل ورقة عمل.pdf")).missing).toEqual(["التحضير / نموذج (13)", "تقرير التنفيذ", "ورقة العمل"]);
  });
  it("يحدد التقرير الناقص ولا يعتبر العرض التقديمي تقرير تنفيذ", () => {
    expect(lessonAttachmentStatus(files("إجراءات التدريس.pdf", "عرض تقديمي.pptx", "ورقة عمل.pdf", "الحلول.pdf")).missing).toEqual(["تقرير التنفيذ"]);
  });
  it("يدعم أسماء التحضير القديمة ولا يصنف من الملاحظات التي تذكر كل الأنواع", () => {
    expect(lessonAttachmentStatus(files("اجراءت درس.pdf")).parts[0]?.present).toBe(true);
    const items = files("صورة.png");
    items[0]!.notes = "تحضير وتقرير تنفيذ وورقة عمل وحل";
    expect(lessonAttachmentStatus(items).missing).toHaveLength(4);
  });
  it("القائمة الفارغة تحتاج الأنواع الأربعة ولا تستنتج إنجازًا من الإرفاق", () => {
    expect(lessonAttachmentStatus([])).toMatchObject({ complete: false, missing: ["التحضير / نموذج (13)", "تقرير التنفيذ", "ورقة العمل", "الحل للمعلمة"] });
  });
});