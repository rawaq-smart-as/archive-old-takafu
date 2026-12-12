import { useState } from "react";

import { Button } from "@/components/ui/button";
import { CASE_FORMS, IEP_FORM_ID, IEP_PHRASES, IEP_STEPS } from "@/lib/masarat/caseForms";
import type { CaseField } from "@/lib/masarat/caseForms";
import { fieldsProgress, tableKey, toggleLine } from "@/lib/masarat/logic";
import type { Attachment, IepReader, Student } from "@/lib/masarat/types";
import { cn } from "@/lib/utils";

import { Attachments } from "./Attachments";
import { FieldInput } from "./CaseFile";
import { Section } from "./parts";
import { SmartIepImport } from "./SmartIepImport";

type Values = Record<string, string>;

const FORM = CASE_FORMS.find((form) => form.id === IEP_FORM_ID);

function hasId(field: CaseField): field is Exclude<CaseField, { kind: "heading" | "note" }> {
  return "id" in field;
}

/** عرض للقراءة فقط لنموذج (9) كاملاً كما سيُطبع. */
function Preview({ fields, values }: { fields: CaseField[]; values: Values }) {
  return (
    <div className="space-y-2 rounded-2xl border bg-background p-4 leading-relaxed">
      {fields.map((field, i) => {
        if (field.kind === "note") return null;
        if (field.kind === "heading") {
          return (
            <h4 key={i} className="border-b pb-1 pt-2 font-bold text-primary">
              {field.label}
            </h4>
          );
        }
        if (field.kind === "table") {
          const rows = Array.from({ length: field.rows }, (_, r) =>
            field.columns.map((_, c) => values[tableKey(field.id, r, c)] ?? ""),
          ).filter((row) => row.some((cell) => cell.trim() !== ""));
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
                          {row.map((cell, c) => (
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
        const value = (values[field.id] ?? "").trim();
        return (
          <p key={i} className="whitespace-pre-line">
            <strong>{field.label}: </strong>
            {value || <span className="text-muted-foreground">لم يُعبّأ بعد</span>}
          </p>
        );
      })}
    </div>
  );
}

/** «الخطة الفردية»: خمس خطوات تكتب في نموذج رقم (9) من ملف حالة الطالبة المختارة نفسها. */
export function IepWizard({
  student,
  values,
  files,
  approval,
  iepReader,
  onChange,
  onApplyIep,
  onAttach,
  onDetach,
  onExport,
  onOpenForm,
  onOpenApproval,
}: {
  student: Student;
  /** قيم نموذج (9) في ملف حالة الطالبة */
  values: Values;
  /** مرفقات PDF لكل موضع في ملف هذه الطالبة */
  files: Record<string, Attachment[]>;
  approval: string;
  /** غير متاح في الملف المستقل لأنه يعمل دون إنترنت */
  iepReader: IepReader | undefined;
  onChange: (key: string, value: string) => void;
  onApplyIep: (values: Values) => void;
  onAttach: (attachment: Attachment) => void;
  onDetach: (attachmentId: string) => void;
  onExport: (mode: "pdf" | "word") => void;
  onOpenForm: (formId: string) => void;
  onOpenApproval: () => void;
}) {
  const [index, setIndex] = useState(0);
  const step = IEP_STEPS[index];
  if (!FORM || !step) return null;

  const fieldsOf = (ids: string[]) => FORM.fields.filter((f) => hasId(f) && ids.includes(f.id));
  const stepFields = fieldsOf(step.fields);
  const all = fieldsProgress(FORM.fields, values);
  const last = index === IEP_STEPS.length - 1;
  const pdfs = files[IEP_FORM_ID] ?? [];
  const otherPdfs = Object.entries(files).flatMap(([slot, list]) => (slot === IEP_FORM_ID ? [] : list));

  return (
    <Section icon="🧩" title={`الخطة الفردية — ${student.name}`}>
      <p className="text-sm leading-relaxed text-muted-foreground">
        خمس خطوات تعبّئ «نموذج رقم (9): البرنامج التربوي الفردي» في ملف حالة هذه الطالبة. ما تكتبينه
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
          <Button size="sm" variant="outline" onClick={() => onOpenForm(IEP_FORM_ID)}>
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
                onApply={onApplyIep}
              />
            ) : (
              <p className="rounded-xl border bg-muted p-3 text-sm leading-relaxed">
                التعبئة التلقائية من ملف PDF متاحة في المنصة على الرابط. في هذا الملف عبّئي الخطوات يدوياً
                أو استخدمي «استيراد ملف طالبة».
              </p>
            )}
            <Attachments
              label="ملف PDF الطالبة (خطتها المرفقة بنموذج 9)"
              items={pdfs}
              onAdd={onAttach}
              onRemove={onDetach}
              hint={
                iepReader
                  ? "الملف المرفق هنا هو نفسه في ملف الحالة. اضغطي «تعبئة البرنامج من…» ليملأ الوكيل الخطوات، وأكملي الباقي بيدكِ."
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
                <FieldInput formId={`wizard-${IEP_FORM_ID}`} field={field} values={values} onChange={onChange} />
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

        {last && (
          <div className="mt-5 space-y-3 border-t pt-4">
            <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <h4 className="min-w-0 text-lg font-bold">معاينة الخطة كاملة — {student.name}</h4>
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
            <Preview fields={FORM.fields} values={values} />
            <Attachments
              label="ملف PDF الطالبة (خطتها المرفقة بنموذج 9)"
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
