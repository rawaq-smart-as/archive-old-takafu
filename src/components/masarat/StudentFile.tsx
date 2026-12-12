import { ArrowRightLeft, ClipboardList, Clock, DoorOpen, FolderOpen, Pencil, Printer } from "lucide-react";

import { Button } from "@/components/ui/button";
import { CASE_FORMS, IEP_PLANS, isIepForm } from "@/lib/masarat/caseForms";
import type { SectionId } from "@/lib/masarat/tools";
import type { Attachment, Student, ToolRecord } from "@/lib/masarat/types";

import { Attachments } from "./Attachments";
import { Timetable } from "./CaseFile";
import { CompletedLessons } from "./CompletedLessons";
import { Preview } from "./IepWizard";
import { Section } from "./parts";

type Values = Record<string, string>;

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
        <div className="mt-4">
          <Timetable data={caseFile} />
        </div>
      </Section>

      {IEP_PLANS.map((plan) => {
        const form = CASE_FORMS.find((item) => item.id === plan.formId);
        if (!form) return null;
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
              <Attachments
                label={`ملفات خطة ${plan.label}`}
                items={files[plan.formId] ?? []}
                onAdd={(a) => onAttach(plan.formId, a)}
                onRemove={(id) => onDetach(plan.formId, id)}
              />
              <Preview fields={form.fields} values={caseFile[plan.formId] ?? {}} />
              <CompletedLessons records={sessions} studentId={student.id} planId={plan.formId} caseFile={caseFile} />
            </div>
          </Section>
        );
      })}

      {others.length > 0 && (
        <Section icon="📎" title={`بقية ملفات ${student.name}`}>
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
