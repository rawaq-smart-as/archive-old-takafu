import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { LessonWorkshop } from "@/components/masarat/LessonWorkshop";
import { SEED_LESSONS } from "@/lib/masarat/lessons";

afterEach(cleanup);

describe("lesson workshop activities", () => {
  it("keeps a typed answer across nested collapse without submitting a student record", () => {
    const lesson = SEED_LESSONS[0];
    if (!lesson) throw new Error("Missing lesson fixture");
    render(<LessonWorkshop lesson={lesson} />);
    const workshop = screen.getByRole("button", { name: "ورشة التعلم — تحضير وتطبيق" });
    fireEvent.click(workshop);
    const cycle = screen.getByRole("button", { name: "دورة التعلم الخماسية (5E)" });
    fireEvent.click(cycle);
    const stage = screen.getByRole("button", { name: "1. تهيئة" });
    fireEvent.click(stage);
    fireEvent.change(screen.getByLabelText("إجابة مرحلة تهيئة"), { target: { value: "ألاحظ مثالاً" } });
    fireEvent.click(stage); fireEvent.click(cycle); fireEvent.click(workshop);
    fireEvent.click(workshop); fireEvent.click(cycle); fireEvent.click(stage);
    expect(screen.getByLabelText("إجابة مرحلة تهيئة")).toHaveValue("ألاحظ مثالاً");
  });

  it("previews and retains worksheet answers, and only prepares an editable message", () => {
    const lesson = SEED_LESSONS[0];
    if (!lesson) throw new Error("Missing lesson fixture");
    render(<LessonWorkshop lesson={lesson} />);
    fireEvent.click(screen.getByRole("button", { name: "ورشة التعلم — تحضير وتطبيق" }));
    fireEvent.click(screen.getByRole("button", { name: "ختام النشاط وورقة العمل" }));
    const toggle = screen.getByRole("button", { name: "إغلاق النشاط ومعاينة ورقة العمل" });
    fireEvent.click(toggle);
    const answer = screen.getByLabelText("1. سؤال قصير: ماذا تعلمتِ من الدرس؟");
    fireEvent.change(answer, { target: { value: "فهمت المهارة" } });
    fireEvent.click(toggle); fireEvent.click(toggle);
    expect(answer).toHaveValue("فهمت المهارة");
    fireEvent.click(screen.getByRole("button", { name: "رسائل المتابعة الجاهزة" }));
    fireEvent.click(screen.getByRole("button", { name: "المرشدة الطلابية" }));
    fireEvent.click(screen.getByRole("button", { name: "إعداد مسودة الرسالة" }));
    expect(screen.getByLabelText("نص الرسالة للمراجعة")).toHaveValue(`إلى المرشدة الطلابية، السلام عليكم. تناولنا اليوم درس «${lesson.title}» ومهارة «${lesson.skill}». نرجو التعاون في تدريب قصير يناسب الطالبة، وإفادتنا بملاحظاتكم. شكرًا لتعاونكم.`);
    fireEvent.change(screen.getByLabelText("نص الرسالة للمراجعة"), { target: { value: "رسالة المعلمة" } });
    expect(screen.getByLabelText("نص الرسالة للمراجعة")).toHaveValue("رسالة المعلمة");
  });
});