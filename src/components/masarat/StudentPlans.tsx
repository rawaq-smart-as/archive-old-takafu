import { ArrowRightLeft, DoorOpen, Eye, FileText, FolderOpen, Pencil, Printer } from "lucide-react";

import { Button } from "@/components/ui/button";
import { IEP_PLANS } from "@/lib/masarat/caseForms";
import { followUpBySkill } from "@/lib/masarat/logic";
import type { Attachment, Student, ToolRecord } from "@/lib/masarat/types";

import { Section } from "./parts";

type Values = Record<string, string>;

function filled(values: Values): number {
  return Object.values(values).filter((value) => value.trim()).length;
}

function goalRows(values: Values): number {
  const rows = new Set<string>();
  for (const [key, value] of Object.entries(values)) {
    const match = /^goals\.(\d+)\./.exec(key);
    if (match?.[1] && value.trim()) rows.add(match[1]);
  }
  return rows.size;
}

/** خطط الطالبة الفردية في ملفها: بطاقة لكل مادة بمحتواها وملفاتها، تفتح الخطة كاملة أو تطبعها. */
export function StudentPlans({
  student,
  caseFile,
  files,
  sessions,
  onOpen,
  onPrint,
  onLink,
}: {
  student: Student;
  caseFile: Record<string, Values>;
  files: Record<string, Attachment[]>;
  sessions: ToolRecord[];
  /** يفتح خطة المادة في «الخطة الفردية» على الخطوة المطلوبة */
  onOpen: (formId: string, stepId: string) => void;
  onPrint: (formId: string) => void;
  /** روابط مباشرة من حساب الطالبة: ملفها المستقل وخروجها وانتقالها */
  onLink?: (view: "student-file" | "exit" | "transfer") => void;
}) {
  return (
    <Section icon="🧩" title={`الخطط الفردية — ${student.name}`}>
      <p className="text-sm leading-relaxed text-muted-foreground">
        خطة مستقلة لكل مادة داخل ملف هذه الطالبة. «عرض الخطة كاملة» يفتح كل محتواها مع ملفات PDF المرفقة بها.
      </p>
      {onLink && (
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label={`روابط ملف ${student.name}`}>
          <Button onClick={() => onLink("student-file")}>
            <FolderOpen aria-hidden="true" />
            فتح ملف الطالبة المستقل
          </Button>
          <Button variant="outline" onClick={() => onLink("exit")}>
            <DoorOpen aria-hidden="true" />
            تسهيل خروج طالبة
          </Button>
          <Button variant="outline" onClick={() => onLink("transfer")}>
            <ArrowRightLeft aria-hidden="true" />
            انتقال طالبة
          </Button>
        </div>
      )}
      <div className="mt-3 grid gap-3 md:grid-cols-2">
        {IEP_PLANS.map((plan) => {
          const values = caseFile[plan.formId] ?? {};
          const count = filled(values);
          const pdfs = files[plan.formId] ?? [];
          const skills = followUpBySkill(sessions, student.id, plan.formId);
          return (
            <article key={plan.formId} aria-label={`خطة ${plan.label}`} className="min-w-0 rounded-2xl border bg-background p-4">
              <h3 className="text-lg font-extrabold">
                <span aria-hidden="true">{plan.icon}</span> خطة {plan.label}
              </h3>
              {count === 0 ? (
                <p className="mt-1 text-sm text-muted-foreground">لم تُعبّأ بعد.</p>
              ) : (
                <ul className="mt-1 space-y-0.5 text-sm">
                  <li>{count} حقلاً معبّأً</li>
                  <li>{goalRows(values)} هدفاً قصير المدى</li>
                  <li>
                    {skills.filter((skill) => skill.done > 0).length} من {skills.length} مهارة متحققة في سجل المتابعة
                  </li>
                </ul>
              )}
              {(values["longGoal"] ?? "").trim() && (
                <p className="mt-2 rounded-xl bg-muted p-2 text-sm leading-relaxed">
                  <strong>الهدف بعيد المدى: </strong>
                  {values["longGoal"]}
                </p>
              )}
              {pdfs.length > 0 && (
                <ul className="mt-2 space-y-1 text-sm" aria-label={`ملفات PDF لخطة ${plan.label}`}>
                  {pdfs.map((item) => (
                    <li key={item.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-1.5">
                      <FileText aria-hidden="true" className="size-4 text-destructive" />
                      <bdi className="truncate">{item.name}</bdi>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Button size="sm" onClick={() => onOpen(plan.formId, "review")}>
                  <Eye aria-hidden="true" />
                  عرض خطة {plan.label} كاملة
                </Button>
                <Button size="sm" variant="outline" onClick={() => onOpen(plan.formId, "basics")}>
                  <Pencil aria-hidden="true" />
                  تعديل
                </Button>
                <Button size="sm" variant="outline" onClick={() => onPrint(plan.formId)}>
                  <Printer aria-hidden="true" />
                  طباعة
                </Button>
              </div>
            </article>
          );
        })}
      </div>
    </Section>
  );
}
