import { ArrowRightLeft, CalendarDays, CalendarRange, Check, Compass, DoorOpen, Eye, FileText, FolderOpen, Pencil, Printer, Target } from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { IEP_PLANS } from "@/lib/masarat/caseForms";
import { filledGoalRows, followUpBySkill } from "@/lib/masarat/logic";
import type { PathStep, PathStepId } from "@/lib/masarat/logic";
import type { Attachment, Student, ToolRecord } from "@/lib/masarat/types";

import { Section } from "./parts";

type Values = Record<string, string>;

function filled(values: Values): number {
  return Object.values(values).filter((value) => value.trim()).length;
}

const PATH_STEPS: Record<PathStepId, { title: string; unit: string; empty: string; action: string; icon: LucideIcon }> = {
  skills: { title: "المهارات", unit: "مهارة لصفها في «المنهج»", empty: "لم تُضف مهارات صفها بعد", action: "فتح المهارات", icon: Compass },
  goals: { title: "الأهداف", unit: "هدفاً قصير المدى في خططها", empty: "لم تُكتب أهدافها بعد", action: "فتح الأهداف", icon: Target },
  weeks: { title: "توزيع الأسابيع", unit: "أسبوعاً موزَّعاً لصفها", empty: "لم توزَّع أسابيع صفها بعد", action: "فتح التوزيع", icon: CalendarRange },
  timetable: { title: "الجدول الأسبوعي", unit: "حصة في جدولها", empty: "لم يُعبّأ جدولها بعد", action: "فتح الجدول", icon: CalendarDays },
};

/** مسار الطالبة بالترتيب: المهارات ثم الأهداف ثم توزيع الأسابيع ثم الجدول الأسبوعي، وكل خطوة تفتح قسمها. */
function StudentPath({ name, steps, onStep }: { name: string; steps: PathStep[]; onStep: (id: PathStepId) => void }) {
  return (
    <ol className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4" aria-label={`مسار ${name}`}>
      {steps.map((step, index) => {
        const info = PATH_STEPS[step.id];
        const Icon = info.icon;
        return (
          <li
            key={step.id}
            {...(step.next ? { "aria-current": "step" as const } : {})}
            className={`grid min-w-0 gap-2 rounded-2xl border bg-background p-3 ${step.next ? "border-primary ring-2 ring-primary/30" : ""}`}
          >
            <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
              <span className="grid size-9 place-items-center rounded-xl bg-secondary text-primary" aria-hidden="true">
                <Icon className="size-5" />
              </span>
              <h3 className="min-w-0 font-extrabold">
                {index + 1}. {info.title}
              </h3>
              {step.count > 0 && <Check className="size-5 text-primary" aria-label="تمت" />}
            </div>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {step.count > 0 ? `${step.count} ${info.unit}` : info.empty}
              {step.next && " — الخطوة التالية"}
            </p>
            <Button size="sm" variant={step.next ? "default" : "outline"} onClick={() => onStep(step.id)}>
              {info.action}
            </Button>
          </li>
        );
      })}
    </ol>
  );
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
  path,
  onStep,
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
  /** خطوات مسار الطالبة (مهارات، أهداف، توزيع، جدول) وما يفتح كل خطوة */
  path?: PathStep[];
  onStep?: (id: PathStepId) => void;
}) {
  return (
    <Section icon="🧩" title={`الخطط الفردية — ${student.name}`}>
      <p className="text-sm leading-relaxed text-muted-foreground">
        خطة مستقلة لكل مادة داخل ملف هذه الطالبة. «عرض الخطة كاملة» يفتح كل محتواها مع الملفات المرفقة بها بجميع الصيغ.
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
      {path && onStep && <StudentPath name={student.name} steps={path} onStep={onStep} />}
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
                  <li>{filledGoalRows(values)} هدفاً قصير المدى</li>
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
                <ul className="mt-2 space-y-1 text-sm" aria-label={`الملفات المرفقة لخطة ${plan.label}`}>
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
