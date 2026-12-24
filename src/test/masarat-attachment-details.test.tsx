import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Attachments } from "@/components/masarat/Attachments";
import { addAttachment, attachmentsOf, evidenceProblem } from "@/lib/masarat/logic";
import { defaultState } from "@/lib/masarat/store";

const mocks = vi.hoisted(() => ({ saveFile: vi.fn().mockResolvedValue(undefined) }));
vi.mock("@/lib/masarat/files", () => ({ saveFile: mocks.saveFile, loadFile: vi.fn(), deleteFile: vi.fn() }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe("teacher-selected file details", () => {
  it("accepts a browser File as PDF evidence without losing its inherited name and type", () => {
    expect(evidenceProblem(new File(["pdf"], "proof.pdf", { type: "application/pdf" }))).toBeNull();
    expect(evidenceProblem(new File(["text"], "notes.txt", { type: "text/plain" }))).toBe("type");
  });
  it("keeps the original file and time, updates details without duplicating or touching another student", () => {
    const original = { id: "pdf1", name: "plan.pdf", size: 100, addedAt: "2026-12-01T10:00:00Z", readAt: "2026-12-02" };
    let state = addAttachment(defaultState(), "s-demo", "iep-math", original);
    state = addAttachment(state, "other", "iep-math", original);
    state = addAttachment(state, "s-demo", "iep-math", { ...original, title: "خطة الرياضيات", fileDate: "2026-11-12", notes: "مراجعة المعلمة" });
    expect(attachmentsOf(state, "s-demo", "iep-math")).toEqual([{ ...original, title: "خطة الرياضيات", fileDate: "2026-11-12", notes: "مراجعة المعلمة" }]);
    expect(attachmentsOf(state, "other", "iep-math")).toEqual([original]);
    expect(state.tools.records["sessions"]).toBeUndefined();
  });

  it("adds only the date the teacher chooses, leaving it unset otherwise", async () => {
    const onAdd = vi.fn();
    render(<Attachments label="ملفات اختبار" items={[]} onAdd={onAdd} onRemove={vi.fn()} />);
    const input = screen.getByLabelText("اختيار ملف PDF — ملفات اختبار");
    fireEvent.change(input, { target: { files: [new File(["%PDF-1.4"], "first.pdf", { type: "application/pdf" })] } });
    await waitFor(() => expect(onAdd).toHaveBeenCalledTimes(1));
    expect(onAdd.mock.calls[0]?.[0]).not.toHaveProperty("fileDate");
    fireEvent.change(screen.getByLabelText("تاريخ الملفات الجديدة — ملفات اختبار"), { target: { value: "2026-11-12" } });
    fireEvent.change(input, { target: { files: [new File(["%PDF-1.4"], "second.pdf", { type: "application/pdf" })] } });
    await waitFor(() => expect(onAdd).toHaveBeenCalledTimes(2));
    expect(onAdd.mock.calls[1]?.[0]).toMatchObject({ fileDate: "2026-11-12", name: "second.pdf" });
  });

  it("keeps unsaved edits when collapsed and saves the selected date without replacing the bytes", () => {
    const item = { id: "pdf1", name: "plan.pdf", size: 100, addedAt: "2026-12-01T10:00:00Z" };
    const onAdd = vi.fn();
    render(<Attachments label="الخطط" items={[item]} onAdd={onAdd} onRemove={vi.fn()} />);
    const toggle = screen.getByRole("button", { name: /^تفاصيل الملف — plan\.pdf$/ });
    fireEvent.click(toggle);
    fireEvent.change(screen.getByLabelText("اسم العرض"), { target: { value: "الخطة المعدلة" } });
    fireEvent.change(screen.getByLabelText("تاريخ الملف"), { target: { value: "2026-11-12" } });
    fireEvent.click(toggle); fireEvent.click(toggle);
    expect(screen.getByLabelText("اسم العرض")).toHaveValue("الخطة المعدلة");
    fireEvent.click(screen.getByRole("button", { name: /^حفظ التعديل$/ }));
    expect(onAdd).toHaveBeenCalledWith({ ...item, title: "الخطة المعدلة", fileDate: "2026-11-12", notes: "" });
    expect(mocks.saveFile).not.toHaveBeenCalled();
  });
});