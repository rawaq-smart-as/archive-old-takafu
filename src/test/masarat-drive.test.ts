import { describe, expect, it } from "vitest";

import { driveQueryValue, isRestricted, reportAttachments } from "@/lib/masarat/drive";
import type { Attachment } from "@/lib/masarat/types";

const file = (id: string): Attachment => ({ id, name: `${id}.pdf`, size: 1, addedAt: "2026-12-28T00:00:00Z" });

describe("حفظ تقارير الطالبة في Drive", () => {
  it("المجلد مقيّد فقط إذا لم يكن مشاركاً وصلاحياته للمالكة وحدها", () => {
    expect(isRestricted({ shared: false, permissions: [{ type: "user", role: "owner" }] })).toBe(true);
    expect(isRestricted({ shared: true, permissions: [{ type: "user", role: "owner" }] })).toBe(false);
    expect(isRestricted({ shared: false, permissions: [{ type: "user", role: "owner" }, { type: "anyone", role: "reader" }] })).toBe(false);
    expect(isRestricted({ shared: false, permissions: [{ type: "user", role: "owner" }, { type: "user", role: "reader" }] })).toBe(false);
    expect(isRestricted({})).toBe(false);
  });

  it("التقارير هي مرفقات نماذج ملف الحالة فقط، دون الخطط والدروس والواجبات", () => {
    const reports = reportAttachments({
      "guardian-consent": [file("a"), file("b")],
      "diagnosis-referral": [file("c")],
      iep: [file("plan")],
      "iep-math": [file("plan-math")],
      plans: [file("other")],
      homework: [file("hw")],
      "lesson:iep:skill": [file("lesson")],
    });
    expect(reports.map((item) => item.id).sort()).toEqual(["a", "b", "c"]);
  });

  it("تُهرَّب القيم داخل استعلام Drive", () => {
    expect(driveQueryValue("a'b\\c")).toBe("a\\'b\\\\c");
  });
});
