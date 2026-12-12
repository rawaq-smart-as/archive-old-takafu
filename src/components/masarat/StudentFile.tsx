import { ArrowRightLeft, ClipboardList, Clock, CloudUpload, DoorOpen, FolderOpen, MessageCircle, Pencil, Plus, Printer } from "lucide-react";

import { Button } from "@/components/ui/button";
import { CASE_FORMS, IEP_PLANS, isIepForm } from "@/lib/masarat/caseForms";
import { followUpBySkill, tableKey } from "@/lib/masarat/logic";
import type { SectionId } from "@/lib/masarat/tools";
import type { Attachment, Student, ToolRecord } from "@/lib/masarat/types";

import { Attachments } from "./Attachments";
import { Timetable } from "./CaseFile";
import { CompletedLessons } from "./CompletedLessons";
import { Preview } from "./IepWizard";
import { Section } from "./parts";

type Values = Record<string, string>;

const GOAL_TONES = ["blue", "green", "violet", "amber", "rose", "teal"] as const;

/** أهداف الخطة قصيرة المدى: كل هدف قائمة ملوّنة تفتح على أهدافه التدريسية وتاريخيه وأزراره. */
function GoalsBoard({ values, onView, onEdit }: { values: Values; onView: (view: SectionId) => void; onEdit: () => void }) {
  const goals = Array.from({ length: 12 }, (_, row) => ({
    short: (values[tableKey("goals", row, 0)] ?? "").trim(),
    teach: (values[tableKey("goals", row, 1)] ?? "").trim(),
    start: (values[tableKey("goals", row, 2)] ?? "").trim(),
    end: (values[tableKey("goals", row, 3)] ?? "").trim(),
  })).filter((goal) => goal.short || goal.teach);
  const long = (values["longGoal"] ?? "").trim();
  if (goals.length === 0 && !long) {
    return <p className="text-sm text-muted-foreground">لم تُكتب أهداف هذه الخطة بعد. اضغطي «تعديل» لإضافتها.</p>;
  }
  return (
    <div className="space-y-2">
      {long && (
        <p className="rounded-xl border bg-primary-soft px-3 py-2 leading-relaxed">
          <strong className="block text-sm text-primary">الهدف بعيد المدى</strong>
          <span className="whitespace-pre-line">{long}</span>
        </p>
      )}
      {goals.map((goal, i) => {
        const steps = goal.teach.split("\n").map((line) => line.trim()).filter(Boolean);
        return (
          <Section
            key={i}
            sub
            icon="🎯"
            tone={GOAL_TONES[i % GOAL_TONES.length] ?? "blue"}
            title={`${i + 1}. ${goal.short || "هدف بلا صياغة قصيرة"}`}
            defaultOpen={false}
            {...(steps.length ? { badge: `${steps.length} تدريسي` } : {})}
          >
            {steps.length === 0 ? (
              <p className="text-sm text-muted-foreground">لا أهداف تدريسية مكتوبة لهذا الهدف.</p>
            ) : (
              <ol className="space-y-1.5">
                {steps.map((line, n) => (
                  <li key={n} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 rounded-lg border bg-background px-3 py-2 text-sm leading-relaxed">
                    <span className="font-bold text-muted-foreground">{n + 1}</span>
                    <span>{line}</span>
                  </li>
                ))}
              </ol>
            )}
            {(goal.start || goal.end) && (
              <p className="mt-2 text-sm text-muted-foreground">
                {goal.start && `البدء: ${goal.start}`} {goal.end && `· الانتهاء: ${goal.end}`}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Button size="sm" variant="outline" onClick={() => onView("assistant")}>
                <MessageCircle aria-hidden="true" />
                تحضير بالمساعدة الذكية
              </Button>
              <Button size="sm" variant="outline" onClick={() => onView("sessions")}>
                <Plus aria-hidden="true" />
                تسجيل حصة
              </Button>
              <Button size="sm" variant="outline" onClick={onEdit}>
                <Pencil aria-hidden="true" />
                تعديل
              </Button>
            </div>
          </Section>
        );
      })}
    </div>
  );
}

/** ملف الطالبة المستقل: خطة كل مادة كاملة مع ملفاتها وجدولها وسجل متابعتها، في صفحة واحدة. */
export function StudentFile({
  student,
  caseFile,
  files,
  sessions,
  onAttach,
  onDetach,
  onExport,
  onEdit,
  onView,
}: {
  student: Student;
  caseFile: Record<string, Values>;
  /** مرفقات الطالبة لكل موضع */
  files: Record<string, Attachment[]>;
  sessions: ToolRecord[];
  onAttach: (slot: string, attachment: Attachment) => void;
  onDetach: (slot: string, attachmentId: string) => void;
  /** طباعة أو Word لخطط المواد كلها مع جداولها وسجل متابعتها */
  onExport: (mode: "pdf" | "word") => void;
  onEdit: (formId: string) => void;
  onView: (view: SectionId) => void;
}) {
  const others = Object.entries(files).filter(([slot, list]) => !isIepForm(slot) && list.length > 0);
  const slotLabel = (slot: string) => {
    const form = CASE_FORMS.find((item) => item.id === slot);
    return form ? `نموذج (${form.number}): ${form.title}` : "ملف الخطط";
  };
  return (
    <>
      <Section
        icon="🗂️"
        title={`ملف الطالبة — ${student.name} — ${student.grade}`}
        action={
          <span className="flex flex-wrap gap-1.5">
            <Button onClick={() => onExport("pdf")}>
              <Printer aria-hidden="true" />
              طباعة الملف PDF
            </Button>
            <Button variant="outline" onClick={() => onExport("word")}>
              الملف Word
            </Button>
            <Button variant="outline" onClick={() => onView("storage")}>
              <CloudUpload aria-hidden="true" />
              حفظ نسخة
            </Button>
          </span>
        }
      >
        <p className="text-sm leading-relaxed text-muted-foreground">
          ملف مستقل لهذه الطالبة وحدها: خطة كل مادة بكل محتواها، وملفاتها المرفقة، وجدولها، وسجل متابعتها.
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="روابط ملف الطالبة">
          <Button size="sm" variant="outline" onClick={() => onView("cases")}>
            <FolderOpen aria-hidden="true" />
            ملف الحالة (النماذج)
          </Button>
          <Button size="sm" variant="outline" onClick={() => onView("sessions")}>
            <Clock aria-hidden="true" />
            الحصص
          </Button>
          <Button size="sm" variant="outline" onClick={() => onView("exit")}>
            <DoorOpen aria-hidden="true" />
            تسهيل خروج طالبة
          </Button>
          <Button size="sm" variant="outline" onClick={() => onView("transfer")}>
            <ArrowRightLeft aria-hidden="true" />
            انتقال طالبة
          </Button>
        </div>
      </Section>

      <Section icon="🗓️" title={`جدول حصص ${student.name}`}>
        <Timetable data={caseFile} />
      </Section>

      {IEP_PLANS.map((plan) => {
        const form = CASE_FORMS.find((item) => item.id === plan.formId);
        if (!form) return null;
        const planFiles = files[plan.formId] ?? [];
        const skills = followUpBySkill(sessions, student.id, plan.formId);
        return (
          <Section
            key={plan.formId}
            icon={plan.icon}
            title={`خطة ${plan.label} — ${student.name}`}
            action={
              <Button size="sm" variant="outline" onClick={() => onEdit(plan.formId)}>
                <Pencil aria-hidden="true" />
                تعديل الخطة
              </Button>
            }
          >
            <div className="space-y-3">
              <Section sub icon="📎" title={`ملفات خطة ${plan.label}`} badge={`${planFiles.length} ملف`} defaultOpen={planFiles.length > 0}>
                <Attachments
                  label={`ملفات خطة ${plan.label}`}
                  items={planFiles}
                  onAdd={(a) => onAttach(plan.formId, a)}
                  onRemove={(id) => onDetach(plan.formId, id)}
                />
              </Section>
              <Section sub icon="🎯" title={`أهداف خطة ${plan.label}`}>
                <GoalsBoard values={caseFile[plan.formId] ?? {}} onView={onView} onEdit={() => onEdit(plan.formId)} />
              </Section>
              <Section
                sub
                icon="🧩"
                defaultOpen={false}
                title={`محتوى خطة ${plan.label} كاملاً`}
                action={
                  <Button size="sm" variant="outline" onClick={() => onEdit(plan.formId)}>
                    <Pencil aria-hidden="true" />
                    تعديل
                  </Button>
                }
              >
                <Preview fields={form.fields} values={caseFile[plan.formId] ?? {}} />
              </Section>
              <Section
                sub
                icon="📖"
                title={`الدروس وسجل المتابعة — ${plan.label}`}
                badge={`${skills.length} مهارة`}
                action={
                  <Button size="sm" variant="outline" onClick={() => onView("sessions")}>
                    <Plus aria-hidden="true" />
                    إضافة حصة
                  </Button>
                }
              >
                <CompletedLessons records={sessions} studentId={student.id} planId={plan.formId} caseFile={caseFile} />
              </Section>
            </div>
          </Section>
        );
      })}

      {others.length > 0 && (
        <Section icon="📎" title={`بقية ملفات ${student.name}`} badge={`${others.reduce((sum, [, list]) => sum + list.length, 0)} ملف`}>
          <p className="mb-3 flex items-center gap-2 text-sm text-muted-foreground">
            <ClipboardList aria-hidden="true" className="size-4" />
            الملفات المرفقة ببقية النماذج: التحضير وتقارير التنفيذ والتوزيع والشواهد.
          </p>
          <div className="space-y-3">
            {others.map(([slot, list]) => (
              <Attachments
                key={slot}
                label={slotLabel(slot)}
                items={list}
                onAdd={(a) => onAttach(slot, a)}
                onRemove={(id) => onDetach(slot, id)}
              />
            ))}
          </div>
        </Section>
      )}
    </>
  );
}
