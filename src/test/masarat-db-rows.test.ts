import { describe, expect, it } from "vitest";

import { changedRows, mirrorRows } from "@/lib/masarat/dbRows";
import { defaultState } from "@/lib/masarat/store";

describe("سطور قاعدة البيانات من حالة المنصة", () => {
  it("كل مرفق يصبح شاهداً واحداً مرتبطاً بصاحبته ولو تكرر في موضعين", () => {
    const state = defaultState();
    const file = { id: "f1", name: "خطة.pdf", size: 10, addedAt: "2026-12-27" };
    state.attachments = { s1: { iep: [file], plans: [file] } };
    const rows = mirrorRows(state).evidence;
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ local_id: "f1", student_ref: "s1", title: "خطة.pdf" });
  });

  it("لا يُعاد إرسال السطر الذي لم يتغير، ويُرسل المعدَّل", () => {
    const row = { local_id: "a", student_ref: null, title: "درس", data: { v: 1 } };
    const sent = new Map([["a", JSON.stringify(row)]]);
    expect(changedRows([row], sent)).toEqual([]);
    expect(changedRows([{ ...row, title: "درس معدّل" }], sent)).toHaveLength(1);
  });
});
