import { describe, expect, it } from "vitest";

import { canEdit, invitableTypes, inviteLink, inviteState, reviewCommentProblem, reviewLink, reviewLinkState, teamError, validToken } from "@/lib/masarat/teamRules";

describe("قواعد الجهات والدعوات", () => {
  const now = new Date("2026-12-27T10:00:00Z");

  it("الدعوة الفعّالة التي مضى موعدها تُعرض منتهية", () => {
    expect(inviteState("active", "2026-12-27T09:59:59Z", now)).toBe("expired");
    expect(inviteState("active", "2026-12-28T00:00:00Z", now)).toBe("active");
  });

  it("الدعوة المستخدمة أو الملغاة تبقى على حالتها ولو انتهى موعدها", () => {
    expect(inviteState("used", "2026-01-01T00:00:00Z", now)).toBe("used");
    expect(inviteState("revoked", "2026-01-01T00:00:00Z", now)).toBe("revoked");
  });

  it("المشرفة والطالبة للاطلاع فقط، والمعلمة ومديرة الجهة تعدّلان", () => {
    expect(canEdit("supervisor")).toBe(false);
    expect(canEdit("student")).toBe(false);
    expect(canEdit("teacher")).toBe(true);
    expect(canEdit("admin")).toBe(true);
  });

  it("المعلمة تدعو طالباتها فقط، ومديرة الجهة تدعو المشرفة والمعلمة والطالبة", () => {
    expect(invitableTypes("teacher")).toEqual(["student"]);
    expect(invitableTypes("admin")).toEqual(["teacher", "supervisor", "student"]);
    expect(invitableTypes("supervisor")).toEqual([]);
    expect(invitableTypes("student")).toEqual([]);
  });

  it("الرمز 64 حرفاً ست عشرياً فقط", () => {
    expect(validToken("a".repeat(64))).toBe(true);
    expect(validToken("a".repeat(63))).toBe(false);
    expect(validToken("../" + "a".repeat(61))).toBe(false);
  });

  it("رابط الدعوة يحمل الرمز", () => {
    expect(inviteLink("https://x.app", "abc")).toBe("https://x.app/invite/abc");
  });

  it("الدعوة المستخدمة تعطي رسالة واضحة", () => {
    expect(teamError("invite_used")).toBe("هذه الدعوة استُخدمت من قبل. اطلبي رابطاً جديداً.");
  });
});

describe("رابط تقييم المنصة", () => {
  const now = new Date("2026-12-27T10:00:00Z");

  it("الرابط الفعّال بعد موعده منتهٍ، والموقوف يبقى موقوفاً", () => {
    expect(reviewLinkState("active", "2026-12-27T09:59:59Z", now)).toBe("expired");
    expect(reviewLinkState("active", "2026-12-28T00:00:00Z", now)).toBe("active");
    expect(reviewLinkState("revoked", "2026-12-28T00:00:00Z", now)).toBe("revoked");
  });

  it("رابط التقييم يحمل الرمز في مسار خاص به", () => {
    expect(reviewLink("https://x.app", "abc")).toBe("https://x.app/review/abc");
  });

  it("التعليق يحتاج اسماً ونصاً ضمن الطول المسموح", () => {
    expect(reviewCommentProblem(" ", "ملاحظة")).not.toBeNull();
    expect(reviewCommentProblem("مشرفة", "  ")).not.toBeNull();
    expect(reviewCommentProblem("مشرفة", "أ".repeat(2001))).not.toBeNull();
    expect(reviewCommentProblem("مشرفة", "ملاحظة")).toBeNull();
  });
});
