import { Eye, Printer } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { fieldBlocks, CASE_FORMS, IEP_FORM_ID, IEP_PHRASES, IEP_PLANS, IEP_STEPS } from "@/lib/masarat/caseForms";
import type { CaseField } from "@/lib/masarat/caseForms";
import { fieldsProgress, tableKey, toggleLine, trackFields } from "@/lib/masarat/logic";
import type { Attachment, IepReader, Student, ToolRecord } from "@/lib/masarat/types";
import { cn } from "@/lib/utils";

import { Attachments } from "./Attachments";
import { CaseReport, FieldInput, Timetable } from "./CaseFile";
import { Section } from "./parts";
import { SmartIepImport } from "./SmartIepImport";
import { CompletedLessons } from "./CompletedLessons";

type Values = Record<string, string>;

const FORM = CASE_FORMS.find((form) => form.id === IEP_FORM_ID);

function hasId(field: CaseField): field is Exclude<CaseField, { kind: "heading" | "note" }> {
  return "id" in field;
}

/** عرض للقراءة فقط لنموذج (9) كاملاً كما سيُطبع. */
export function Preview({ fields, values }: { fields: CaseField[]; values: Values }) {
  return (
    <div className="space-y-2 rounded-2xl border bg-background p-4 leading-relaxed">
      {fieldBlocks(fields).map((block, i) => {
        if (block.kind === "note") return null;
        if (block.kind === "heading") {
          return (
            <h4 key={i} className="border-b pb-1 pt-2 font-bold text-primary">
              {block.label}
            </h4>
          );
        }
        if (block.kind === "table") {
          const field = block.field;
          const labels = field.rowLabels;
          const rows = Array.from({ length: field.rows }, (_, r) => ({
            label: labels?.[r],
            cells: field.columns.map((_, c) => values[tableKey(field.id, r, c)] ?? ""),
          })).filter((row) => row.cells.some((cell) => cell.trim() !== ""));
          return (
            <div key={i} className="min-w-0">
              <p className="font-bold">{field.label}</p>
              {rows.length === 0 ? (
                <p className="text-sm text-muted-foreground">لم يُعبّأ بعد.</p>
              ) : (
                <div className="overflow-x-auto rounded-xl border">
                  <table className="w-full min-w-[32rem] border-collapse text-sm">
                    <thead>
                      <tr className="bg-muted">
                        {labels && <th className="p-2 text-start font-bold">اليوم</th>}
                        {field.columns.map((col) => (
                          <th key={col} className="p-2 text-start font-bold">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row, r) => (
                        <tr key={r} className="border-t align-top">
                          {labels && <th scope="row" className="whitespace-nowrap p-2 text-start">{row.label}</th>}
                          {row.cells.map((cell, c) => (
                            <td key={c} className="p-2">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        }
        return (
          <div key={i} className="overflow-x-auto rounded-xl border">
            <table className="w-full border-collapse text-sm">
              <tbody>
                {block.fields.map((item) => {
                  const value = (values[item.id] ?? "").trim();
                  return (
                    <tr key={item.id} className="border-t align-top first:border-t-0">
                      <th scope="row" className="w-1/3 bg-muted p-2 text-start font-bold">
                        {item.label}
                      </th>
                      <td className="whitespace-pre-line p-2">
                        {value || <span className="text-muted-foreground">لم يُعبّأ بعد</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}

/** «الخطة الفردية»: خمس خطوات تكتب في نموذج رقم (9) من ملف حالة الطالبة المختارة نفسها. */
export function IepWizard({
  student,
  formId,
  onPlan,
  initialStep,
  caseFile,
  sessions,
  values,
  files,
  approval,
  iepReader,
  onChange,
  onApplyIep,
  onReadFile,
  onPersistFile,
  onAttach,
  onDetach,
  onExport,
  onOpenForm,
  onOpenApproval,
  onFollow,
}: {
  student: Student;
  /** خطة المادة المفتوحة: نموذج (9) للغتي أو للرياضيات */
  formId: string;
  onPlan: (formId: string) => void;
  /** خطوة تُفتح مباشرة عند القدوم من ملف الحالة */
  initialStep?: string | null | undefined;
  /** ملف حالة الطالبة كله، لعرض جدولها الزمني الموحّد */
  caseFile: Record<string, Values>;
  sessions: ToolRecord[];
  /** قيم نموذج (9) لهذه المادة في ملف حالة الطالبة */
  values: Values;
  /** مرفقات PDF لكل موضع في ملف هذه الطالبة */
  files: Record<string, Attachment[]>;
  approval: string;
  /** يحتاج اتصالاً بالإنترنت وحساب دخول */
  iepReader: IepReader | undefined;
  onChange: (key: string, value: string) => void;
  onApplyIep: (planId: string, values: Values, mode: "fill" | "replace") => void;
  onReadFile: (attachmentId: string) => void;
  onPersistFile: (formId:string,attachment:Attachment) => void;
  onAttach: (attachment: Attachment) => void;
  onDetach: (attachmentId: string) => void;
  onExport: (mode: "pdf" | "word") => void;
  onOpenForm: (formId: string) => void;
  onOpenApproval: () => void;
  /** حفظ ملاحظة المتابعة على حصة من سجل الحصص */
  onFollow: (recordId: string, text: string) => void;
}) {
  const [index, setIndex] = useState(() =>
    Math.max(0, IEP_STEPS.findIndex((item) => item.id === initialStep)),
  );
  const [official, setOfficial] = useState(false);
  const step = IEP_STEPS[index];
  if (!FORM || !step) return null;

  const shown = trackFields(student.track, formId, FORM.fields, values);
  // الحقل الذي تضيفه المنصة للحالة يتبع خطوة الحقل الذي قبله
  const fieldsOf = (ids: string[]) =>
    shown.filter((f, i) => {
      if (!hasId(f)) return false;
      if (ids.includes(f.id)) return true;
      const official = FORM.fields.some((item) => hasId(item) && item.id === f.id);
      const before = shown[i - 1];
      return !official && before !== undefined && hasId(before) && ids.includes(before.id);
    });
  const stepFields = fieldsOf(step.fields);
  const all = fieldsProgress(shown, values);
  const last = index === IEP_STEPS.length - 1;
  const pdfs = files[formId] ?? [];
  const otherPdfs = Object.entries(files).flatMap(([slot, list]) => (slot === formId ? [] : list));
  const plan = IEP_PLANS.find((item) => item.formId === formId) ?? IEP_PLANS[0];
  const planLabel = plan?.label ?? "";

  return (
    <Section icon="🧩" title={`الخطة الفردية — ${student.name} — ${planLabel}`}>
      <div className="mb-3 flex flex-wrap items-center gap-2" role="group" aria-label="خطة المادة">
        <span className="text-sm font-bold">خطة المادة:</span>
        {IEP_PLANS.map((item) => {
          const on = item.formId === formId;
          return (
            <Button
              key={item.formId}
              variant={on ? "default" : "outline"}
              aria-pressed={on}
              onClick={() => onPlan(item.formId)}
            >
              <span aria-hidden="true">{item.icon}</span> خطة {item.label}
            </Button>
          );
        })}
        <span className="ms-auto flex flex-wrap gap-1.5">
          <Button onClick={() => setOfficial((value) => !value)} aria-expanded={official}>
            <Eye aria-hidden="true" />
            {official ? "إغلاق المعاينة" : "معاينة المستند الرسمي"}
          </Button>
          <Button variant="outline" onClick={() => onExport("pdf")}>
            <Printer aria-hidden="true" />
            طباعة خطة {planLabel}
          </Button>
          <Button variant="ghost" onClick={() => onExport("word")}>
            خطة {planLabel} Word
          </Button>
        </span>
      </div>
      <p className="text-sm text-muted-foreground">
        الطباعة تشمل خطة {planLabel} كاملة مع جدول حصصها وسجل المتابعة بحسب المهارة.
      </p>
      {official && (
        <div role="region" aria-label={`المستند الرسمي لخطة ${planLabel}`} className="my-3 overflow-x-auto rounded-xl border-2 bg-card p-4 text-foreground shadow-soft sm:p-8">
          <CaseReport screen student={student} data={caseFile} formIds={[formId]} sessions={sessions} />
        </div>
      )}
      <p className="text-sm leading-relaxed text-muted-foreground">
        لكل مادة خطة مستقلة داخل ملف الطالبة نفسه. خمس خطوات تعبّئ «نموذج رقم (9): البرنامج التربوي الفردي — {planLabel}» في ملف حالة هذه الطالبة. ما تكتبينه
        هنا يظهر في ملف الحالة، وما عُبّئ هناك أو من ملف PDF يظهر هنا · المعبّأ {all.filled} من{" "}
        {all.total} حقلاً.
      </p>

      <ol className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5" aria-label="خطوات الخطة الفردية">
        {IEP_STEPS.map((item, i) => {
          const progress = fieldsProgress(fieldsOf(item.fields), values);
          const active = i === index;
          return (
            <li key={item.id} className={cn("min-w-0", i === IEP_STEPS.length - 1 && "col-span-2 sm:col-span-1")}>
              <button
                type="button"
                aria-current={active ? "step" : undefined}
                onClick={() => setIndex(i)}
                className={cn(
                  "grid h-full w-full gap-0.5 rounded-xl border-2 p-2 text-start transition-colors",
                  active ? "border-primary bg-primary-soft" : "border-transparent bg-muted hover:border-border",
                )}
              >
                <span className="text-xs text-muted-foreground">
                  الخطوة {i + 1} <span aria-hidden="true">{item.icon}</span>
                </span>
                <span className="font-bold leading-snug">{item.title}</span>
                <span className="text-xs font-medium text-primary">
                  {progress.filled === progress.total ? "✅ " : ""}
                  {progress.filled} من {progress.total}
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="mt-4 rounded-2xl border bg-background p-4">
        <h3 className="text-xl font-extrabold leading-snug">
          الخطوة {index + 1}: {step.title}
        </h3>
        <p className="mt-1 text-sm font-medium text-primary">نموذج رقم (9) — {step.part}</p>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.hint}</p>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant="outline" onClick={() => onOpenForm(formId)}>
            فتح نموذج (9) في ملف الحالة
          </Button>
          {step.related.map((id) => {
            const form = CASE_FORMS.find((f) => f.id === id);
            if (!form) return null;
            return (
              <Button key={id} size="sm" variant="ghost" onClick={() => onOpenForm(id)}>
                نموذج ({form.number}): {form.title}
              </Button>
            );
          })}
        </div>

        {index === 0 && (
          <div className="mt-4 space-y-3">
            {iepReader ? (
              <SmartIepImport
                student={student}
                attached={[...pdfs, ...otherPdfs]}
                reader={iepReader}
                formId={formId}
                caseFile={caseFile}
                onApply={onApplyIep}
                onRead={onReadFile}
                onPersist={onPersistFile}
                onPreview={(planId) => {
                  if (planId !== formId) onPlan(planId);
                  else setOfficial(true);
                }}
              />
            ) : (
              <p className="rounded-xl border bg-muted p-3 text-sm leading-relaxed">
                التعبئة التلقائية من ملف PDF متاحة في المنصة على الرابط. في هذا الملف عبّئي الخطوات يدوياً
                أو استخدمي «استيراد ملف طالبة».
              </p>
            )}
            <Attachments
              label={`الملفات المرفقة لخطة ${planLabel} (بنموذج 9)`}
              items={pdfs}
              onAdd={onAttach}
              onRemove={onDetach}
              hint={
                iepReader
                  ? "الملف المرفق هنا هو نفسه في ملف الحالة. لقراءة خطة PDF اضغطي «تعبئة البرنامج من…»؛ بقية الصيغ تُحفظ كمرفقات دون تعبئة تلقائية."
                  : undefined
              }
            />
          </div>
        )}

        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {stepFields.map((field) => {
            const phrases = hasId(field) ? IEP_PHRASES[field.id] : undefined;
            const key = hasId(field) ? field.id : field.kind;
            return (
              <div key={key} className="contents">
                <FieldInput formId={`wizard-${formId}`} field={field} values={values} onChange={onChange} />
                {phrases && hasId(field) && (
                  <div className="md:col-span-2" role="group" aria-label={`عبارات مقترحة — ${field.label}`}>
                    <p className="text-xs text-muted-foreground">
                      عبارات مقترحة من صياغة المنصة لا من النموذج الرسمي؛ اضغطي ما يناسب الطالبة ثم عدّليه:
                    </p>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {phrases.map((phrase) => {
                        const text = values[field.id] ?? "";
                        const on = text.split("\n").some((line) => line.trim() === phrase);
                        return (
                          <Button
                            key={phrase}
                            type="button"
                            size="sm"
                            variant={on ? "default" : "outline"}
                            aria-pressed={on}
                            className="h-auto min-h-8 whitespace-normal py-1 text-start"
                            onClick={() => onChange(field.id, toggleLine(text, phrase))}
                          >
                            {phrase}
                          </Button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {(step.id === "goals" || last) && (
          <CompletedLessons records={sessions} studentId={student.id} planId={formId} caseFile={caseFile} onFollow={onFollow} />
        )}

        {step.id === "schedule" && (
          <div className="mt-4">
            <Timetable data={caseFile} />
          </div>
        )}

        {last && (
          <div className="mt-5 space-y-3 border-t pt-4">
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <h4 className="min-w-0 text-lg font-bold">معاينة خطة {planLabel} كاملة — {student.name}</h4>
              <div className="flex flex-wrap gap-1.5">
                <Button size="sm" onClick={() => onExport("pdf")}>
                  طباعة الخطة / PDF
                </Button>
                <Button size="sm" variant="outline" onClick={() => onExport("word")}>
                  الخطة Word
                </Button>
              </div>
            </div>
            <p className="rounded-xl bg-muted px-3 py-2 text-sm">
              حالة اعتماد الخطة: <strong>{approval}</strong> ·{" "}
              <button
                type="button"
                className="font-bold text-primary underline underline-offset-4"
                onClick={onOpenApproval}
              >
                فتح مسار الاعتماد وتوقيع المديرة
              </button>
            </p>
            <Preview fields={shown} values={values} />
            <Attachments
              label={`الملفات المرفقة لخطة ${planLabel} (بنموذج 9)`}
              items={pdfs}
              onAdd={onAttach}
              onRemove={onDetach}
            />
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <Button variant="outline" disabled={index === 0} onClick={() => setIndex(index - 1)}>
            السابق
          </Button>
          <p className="text-sm text-muted-foreground">يُحفظ تلقائياً في ملف هذه الطالبة.</p>
          <Button disabled={last} onClick={() => setIndex(index + 1)}>
            التالي
          </Button>
        </div>
      </div>
    </Section>
  );
}
