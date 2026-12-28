import { useState } from "react";
import { ScanEye } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  fieldBlocks,
  CASE_FORMS,
  CASE_SOURCES,
  DAY_PERIODS,
  IEP_GRID_ID,
  IEP_PLANS,
  SCHOOL_DAYS,
  YASEER_NOTES,
  isIepForm,
} from "@/lib/masarat/caseForms";
import type { CaseField, CaseForm } from "@/lib/masarat/caseForms";
import { achievementDate, dayName, followUpBySkill, hijriDate, studentTimetable, tableKey, trackFields, trackForms, trackOf, withTrackExtras } from "@/lib/masarat/logic";
import { TRACK_DRAFT_NOTE } from "@/lib/masarat/tracks";
import type { Attachment, IepReader, Student, ToolRecord } from "@/lib/masarat/types";
import { cn } from "@/lib/utils";

import { Attachments } from "./Attachments";
import { Section } from "./parts";
import { SmartIepImport } from "./SmartIepImport";

type Values = Record<string, string>;
type CaseFileData = Record<string, Values>;

const SCHOOL = "متوسطة فاطمة بنت الخطاب";

export function FieldInput({
  formId,
  field,
  values,
  onChange,
}: {
  formId: string;
  field: CaseField;
  values: Values;
  onChange: (key: string, value: string) => void;
}) {
  if (field.kind === "heading") {
    return <h4 className="border-b pb-1 pt-2 font-bold text-primary md:col-span-2">{field.label}</h4>;
  }
  if (field.kind === "note") {
    return (
      <p className="rounded-xl bg-muted px-3 py-2 text-sm leading-relaxed md:col-span-2">
        {field.text}
      </p>
    );
  }
  if (field.kind === "choice") {
    const current = values[field.id] ?? "";
    return (
      <div className="grid gap-1" role="group" aria-label={field.label}>
        <span className="text-sm font-medium">{field.label}</span>
        <div className="flex flex-wrap gap-1.5">
          {field.options.map((option) => (
            <Button
              key={option}
              type="button"
              size="sm"
              variant={current === option ? "default" : "outline"}
              aria-pressed={current === option}
              onClick={() => onChange(field.id, current === option ? "" : option)}
            >
              {option}
            </Button>
          ))}
        </div>
      </div>
    );
  }
  if (field.kind === "table") {
    return (
      <div className="grid min-w-0 gap-1 md:col-span-2">
        <span className="text-sm font-medium">{field.label}</span>
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full min-w-[36rem] border-collapse text-sm">
            <thead>
              <tr className="bg-muted">
                <th className={cn("p-2 text-center", !field.rowLabels && "w-10")}>
                  {field.rowLabels ? "اليوم" : "م"}
                </th>
                {field.columns.map((col) => (
                  <th key={col} className="p-2 text-start font-bold">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: field.rows }, (_, r) => (
                <tr key={r} className="border-t">
                  {field.rowLabels ? (
                    <th scope="row" className="whitespace-nowrap p-2 text-start font-bold">
                      {field.rowLabels[r] ?? r + 1}
                    </th>
                  ) : (
                    <td className="p-1 text-center text-muted-foreground">{r + 1}</td>
                  )}
                  {field.columns.map((col, ci) => {
                    const key = tableKey(field.id, r, ci);
                    return (
                      <td key={col} className="p-1">
                        <Input
                          aria-label={
                            field.rowLabels
                              ? `${field.rowLabels[r] ?? ""} — ${col}`
                              : `${field.label} — ${col} — صف ${r + 1}`
                          }
                          value={values[key] ?? ""}
                          onChange={(e) => onChange(key, e.target.value)}
                          className="h-9"
                        />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }
  const inputId = `case-${formId}-${field.id}`;
  return (
    <div className={cn("grid gap-1", field.kind === "area" && "md:col-span-2")}>
      <label htmlFor={inputId} className="text-sm font-medium">
        {field.label}
      </label>
      {field.kind === "area" ? (
        <Textarea
          id={inputId}
          value={values[field.id] ?? ""}
          onChange={(e) => onChange(field.id, e.target.value)}
          className="min-h-24 text-base leading-relaxed"
        />
      ) : (
        <Input
          id={inputId}
          type={field.kind === "date" ? "date" : "text"}
          value={values[field.id] ?? ""}
          onChange={(e) => onChange(field.id, e.target.value)}
          className="h-10"
        />
      )}
    </div>
  );
}

/** الجدول الزمني الموحّد للطالبة: يُبنى من جدول حصص كل مادة في خطتها الفردية، ولا يُحرَّر هنا. */
export function Timetable({
  data,
  onOpenPlan,
}: {
  data: CaseFileData;
  onOpenPlan?: ((formId: string) => void) | undefined;
}) {
  const planIds = IEP_PLANS.map((plan) => plan.formId);
  const table = studentTimetable(data, planIds, IEP_GRID_ID, SCHOOL_DAYS.length, DAY_PERIODS);
  const cells = table.flat();
  const filled = cells.filter((cell) => cell.length > 0).length;
  const clashes = cells.filter((cell) => cell.length > 1).length;
  const plan = (id: string) => IEP_PLANS.find((item) => item.formId === id);
  return (
    <div className="rounded-2xl border bg-background p-4">
      <h3 className="text-lg font-extrabold">🗓️ الجدول الزمني للطالبة</h3>
      <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
        يجمع تلقائياً جدول حصص كل مادة من خطتها الفردية · {filled} حصة في الأسبوع. للتعديل افتحي جدول
        حصص المادة.
      </p>
      {onOpenPlan && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {IEP_PLANS.map((item) => (
            <Button key={item.formId} size="sm" variant="outline" onClick={() => onOpenPlan(item.formId)}>
              <span aria-hidden="true">{item.icon}</span> جدول حصص {item.label}
            </Button>
          ))}
        </div>
      )}
      {clashes > 0 && (
        <p role="alert" className="mt-2 rounded-xl bg-accent px-3 py-2 text-sm font-bold text-accent-foreground">
          ⚠ {clashes} حصة فيها المادتان في الوقت نفسه. راجعي جدول إحدى المادتين.
        </p>
      )}
      {filled === 0 ? (
        <p className="mt-3 rounded-xl bg-muted px-3 py-2 text-sm">
          لم تُكتب حصص بعد. اكتبيها في «الخطة الفردية» ← الخطوة 4 «جدول الحصص» لكل مادة.
        </p>
      ) : (
        <div className="mt-3 overflow-x-auto rounded-xl border">
          <table className="w-full min-w-[40rem] border-collapse text-sm" aria-label="الجدول الزمني للطالبة">
            <thead>
              <tr className="bg-muted">
                <th className="p-2 text-start">اليوم</th>
                {Array.from({ length: DAY_PERIODS }, (_, i) => (
                  <th key={i} className="p-2 text-start font-bold">
                    الحصة {i + 1}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.map((row, day) => (
                <tr key={day} className="border-t align-top">
                  <th scope="row" className="whitespace-nowrap p-2 text-start font-bold">
                    {SCHOOL_DAYS[day]}
                  </th>
                  {row.map((cell, period) => (
                    <td key={period} className={cn("p-1.5", cell.length > 1 && "bg-accent")}>
                      {cell.map((entry) => (
                        <p key={entry.planId} className="mb-1 rounded-lg bg-primary-soft px-1.5 py-1 leading-snug last:mb-0">
                          <span className="block text-xs font-bold text-primary">
                            <span aria-hidden="true">{plan(entry.planId)?.icon}</span> {plan(entry.planId)?.label}
                          </span>
                          {entry.text}
                        </p>
                      ))}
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

export function CaseFile({
  student,
  data,
  files,
  onChange,
  onExport,
  onAttach,
  onDetach,
  iepReader,
  onApplyIep,
  onReadFile,
  onPersistFile,
  initialFormId,
  onOpenWizard,
}: {
  student: Student;
  data: CaseFileData;
  /** مرفقات بجميع الصيغ لكل نموذج في ملف هذه الطالبة */
  files: Record<string, Attachment[]>;
  onChange: (formId: string, key: string, value: string) => void;
  onExport: (formIds: string[], mode: "pdf" | "word") => void;
  onAttach: (formId: string, attachment: Attachment) => void;
  onDetach: (formId: string, attachmentId: string) => void;
  iepReader: IepReader | undefined;
  onApplyIep: (formId: string, values: Record<string, string>, mode: "fill" | "replace") => void;
  onReadFile: (attachmentId: string) => void;
  onPersistFile: (formId:string,attachment:Attachment) => void;
  /** نموذج يُفتح مباشرة عند القدوم من «الخطة الفردية» */
  initialFormId?: string | null | undefined;
  onOpenWizard?: ((formId: string, stepId?: string) => void) | undefined;
}) {
  const [open, setOpen] = useState(Boolean(initialFormId));
  const [formId, setFormId] = useState<string | null>(initialFormId ?? null);
  const [refs, setRefs] = useState(false);
  const [previewFormId, setPreviewFormId] = useState<string | null>(null);
  const track = trackOf(student);
  const shownForms = trackForms(student.track, data);
  const form = CASE_FORMS.find((f) => f.id === formId);
  const filled = (f: CaseForm) => Object.keys(data[f.id] ?? {}).length > 0;
  const filledIds = CASE_FORMS.filter(filled).map((f) => f.id);

  return (
    <Section
      icon="📁"
      title={`ملف الحالة — ${student.name}`}
      action={
        <Button variant={open ? "default" : "outline"} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? "إغلاق الملف" : "فتح ملف الحالة"}
        </Button>
      }
    >
      <p className="text-sm leading-relaxed text-muted-foreground">
        نماذج العمل المعتمدة في دليل وزارة التعليم لمعلمة صعوبات التعلم، وهي المعمول بها مع طالبات
        برنامج يسير التعليمي. ملف خاص بهذه الطالبة وحدها · المعبّأ منه {filledIds.length} من{" "}
        {CASE_FORMS.length}.
      </p>
      <p className="mt-2 rounded-xl bg-primary-soft px-3 py-2 text-sm leading-relaxed">
        {track ? (
          <>
            <span className="font-bold">حالة الطالبة: {track.label}.</span> {TRACK_DRAFT_NOTE}
          </>
        ) : (
          "لم تُحدَّد حالة هذه الطالبة بعد، فتظهر لها كل النماذج والحقول. حدّديها من «حالة الطالبة» أعلى الصفحة."
        )}
      </p>
      {open && (
        <div className="mt-4 space-y-4">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {shownForms.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={f.id === formId}
                onClick={() => setFormId(f.id === formId ? null : f.id)}
                className={cn(
                  "flex min-w-0 items-start gap-2 rounded-xl border-2 p-3 text-start transition-colors",
                  f.id === formId ? "border-primary bg-primary-soft" : "border-transparent bg-muted hover:border-border",
                )}
              >
                <span aria-hidden="true">{filled(f) ? "✅" : "📄"}</span>
                <span className="min-w-0">
                  <span className="block text-xs text-muted-foreground">
                    نموذج رقم ({f.number})
                    {(files[f.id]?.length ?? 0) > 0 && ` · 📎 ${files[f.id]?.length} مرفقات`}
                  </span>
                  <span className="block font-bold leading-snug">{f.title}</span>
                </span>
              </button>
            ))}
          </div>

          <Timetable
            data={data}
            onOpenPlan={onOpenWizard ? (id) => onOpenWizard(id, "schedule") : undefined}
          />

          {form && (
            <div className="rounded-2xl border bg-background p-4">
              <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <div className="min-w-0">
                  <h3 className="text-xl font-extrabold leading-snug">
                    نموذج رقم ({form.number}): {form.title}
                  </h3>
                  <p className="text-sm text-muted-foreground">
                    {student.name} · {student.grade} · {SCHOOL}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant="outline" onClick={() => setPreviewFormId(form.id)}>
                    <ScanEye className="size-4" aria-hidden="true" />
                    معاينة الصفحة كاملة
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => onExport([form.id], "pdf")}>
                    طباعة النموذج / PDF
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => onExport([form.id], "word")}>
                    النموذج Word
                  </Button>
                </div>
              </div>
              {isIepForm(form.id) && onOpenWizard && (
                <p className="mt-3 rounded-xl bg-primary-soft px-3 py-2 text-sm leading-relaxed">
                  هذا النموذج نفسه يُعبّأ خطوة خطوة من قسم «الخطة الفردية».{" "}
                  <button
                    type="button"
                    className="font-bold text-primary underline underline-offset-4"
                    onClick={() => onOpenWizard(form.id)}
                  >
                    فتح الخطوات الخمس
                  </button>
                </p>
              )}
              {isIepForm(form.id) && iepReader && (
                <div className="mt-4">
                  <SmartIepImport
                    student={student}
                    attached={[
                      ...(files[form.id] ?? []),
                      ...Object.entries(files).flatMap(([slot, list]) => (slot === form.id ? [] : list)),
                    ]}
                    reader={iepReader}
                    formId={form.id}
                    caseFile={data}
                    onApply={onApplyIep}
                    onRead={onReadFile}
                onPersist={onPersistFile}
                  />
                </div>
              )}
              {isIepForm(form.id) && !iepReader && (
                <p className="mt-4 rounded-xl border bg-muted p-3 text-sm leading-relaxed">
                  إرفاق PDF هنا يحفظ الملف فقط ولا يعبّئ الحقول. التعبئة التلقائية من PDF متاحة في المنصة على
                  الرابط، وفي هذا الملف استخدمي «استيراد ملف طالبة» أو عبّئي الحقول يدوياً.
                </p>
              )}
              <div className="mt-3">
                <Attachments
                  key={form.id}
                  hint={
                    isIepForm(form.id) && iepReader
                      ? "لقراءة خطة بصيغة PDF اضغطي «تعبئة البرنامج من…» في الأعلى؛ بقية الصيغ تُحفظ كمرفقات دون تعبئة تلقائية."
                      : undefined
                  }
                  label="الملفات المرفقة بهذا النموذج"
                  items={files[form.id] ?? []}
                  onAdd={(a) => onAttach(form.id, a)}
                  onRemove={(id) => onDetach(form.id, id)}
                />
              </div>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {trackFields(student.track, form.id, form.fields, data[form.id] ?? {}).map((field, i) => (
                  <FieldInput
                    key={`${form.id}-${i}`}
                    formId={form.id}
                    field={field}
                    values={data[form.id] ?? {}}
                    onChange={(key, value) => onChange(form.id, key, value)}
                  />
                ))}
              </div>
              <p className="mt-3 text-sm text-muted-foreground">يُحفظ تلقائياً في ملف هذه الطالبة.</p>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              disabled={filledIds.length === 0}
              onClick={() => onExport(filledIds, "pdf")}
            >
              طباعة ملف الحالة كاملاً
            </Button>
            <Button variant="outline" aria-expanded={refs} onClick={() => setRefs((r) => !r)}>
              📚 {track?.id === "ld" ? "المراجع الرسمية لصعوبات التعلم" : "المراجع الرسمية وضوابط برنامج يسير"}
            </Button>
          </div>

          {refs && (
            <div className="rounded-2xl border bg-background p-4">
              {(track ? track.notes : YASEER_NOTES).length > 0 && (
                <>
                  <h3 className="font-bold">من وثيقة «آلية العمل في برنامج يسير التعليمي» (١٤٣٧هـ)</h3>
                  <ul className="mt-2 list-disc space-y-1 pe-0 ps-5 leading-relaxed">
                    {(track ? track.notes : YASEER_NOTES).map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                  <p className="mt-2 text-sm text-muted-foreground">
                    راجعي آخر تعاميم إدارة التعليم، فقد تُحدَّث الضوابط بعد صدور الوثيقة.
                  </p>
                </>
              )}
              <h3 className={cn("font-bold", (track ? track.notes : YASEER_NOTES).length > 0 && "mt-4")}>المصادر</h3>
              <ul className="mt-2 space-y-1">
                {(track ? track.guides : CASE_SOURCES).map((source) => (
                  <li key={source.url}>
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary underline underline-offset-4"
                    >
                      {source.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      <Dialog open={previewFormId !== null} onOpenChange={(shown) => { if (!shown) setPreviewFormId(null); }}>
        <DialogContent className="flex h-[100dvh] max-w-none flex-col gap-3 rounded-none p-3 sm:rounded-none sm:p-6" style={{ animation: "none" }} dir="rtl">
          <div className="flex flex-wrap items-center justify-between gap-2 pe-8">
            <DialogTitle>معاينة الصفحة كاملة</DialogTitle>
            <DialogClose asChild><Button size="sm" variant="outline">إغلاق المعاينة</Button></DialogClose>
          </div>
          <DialogDescription>عرض النموذج كاملاً للاطلاع دون تغيير البيانات. مرّري لقراءة بقية الصفحة.</DialogDescription>
          <div className="min-h-0 flex-1 overflow-auto rounded-xl border bg-card p-3 sm:p-6 [&_.report-screen]:min-w-0">
            {previewFormId && <CaseReport student={student} data={data} formIds={[previewFormId]} screen fitPage />}
          </div>
        </DialogContent>
      </Dialog>
    </Section>
  );
}

const BLANK = "……………………";

/** سجل المتابعة بحسب المهارة للطباعة: حصص كل مهارة في خطة المادة بتاريخ تحققها وشاهدها. */
function FollowUpReport({ records, studentId, planId }: { records: ToolRecord[]; studentId: string; planId: string }) {
  const skills = followUpBySkill(records, studentId, planId);
  return (
    <div>
      <h2>سجل المتابعة بحسب المهارة</h2>
      {skills.length === 0 ? (
        <p className="report-field">لا توجد حصص مسجلة لهذه المادة.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>م</th>
              <th>المهارة / الدرس</th>
              <th>الهدف</th>
              <th>اليوم والتاريخ</th>
              <th>الحصة</th>
              <th>الحالة</th>
              <th>الشاهد وملاحظة المتابعة</th>
            </tr>
          </thead>
          <tbody>
            {skills.flatMap((skill) => skill.rows.map((row) => ({ skill, row }))).map(({ skill, row }, i) => {
              const v = row.record.values;
              const period = (achievementDate(v)?.source === "report" ? v["donePeriod"] : v["period"]) ?? "";
              return (
                <tr key={row.record.id}>
                  <td>{i + 1}</td>
                  <td>{skill.skill}</td>
                  <td>{(v["goal"] ?? "").trim() || "\u00a0"}</td>
                  <td>{row.date ? `${dayName(row.date)} ${hijriDate(row.date)} (${row.date})` : "بلا تاريخ"}</td>
                  <td>{period || "\u00a0"}</td>
                  <td>{row.documented ? "متحققة" : "لم تتحقق بعد"}</td>
                  <td>{[v["evidence"], v["follow"]].filter(Boolean).join(" — ") || "\u00a0"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

/** نماذج ملف الحالة للطباعة PDF والتصدير Word، للطالبة المختارة فقط. */
export function CaseReport({
  student,
  data,
  formIds,
  sessions,
  screen,
  fitPage,
}: {
  student: Student;
  data: CaseFileData;
  formIds: string[];
  /** سجل الحصص؛ يُطبع منه سجل المتابعة بحسب المهارة بعد خطة كل مادة */
  sessions?: ToolRecord[];
  /** معاينة على الشاشة للمستند الرسمي نفسه، لا عنصر الطباعة */
  screen?: boolean;
  /** يلائم عرض نافذة المعاينة الكاملة، دون تغيير مستند الطباعة. */
  fitPage?: boolean;
}) {
  const forms = CASE_FORMS.filter((f) => formIds.includes(f.id));
  return (
    <div {...(screen ? {} : { id: "masarat-report" })} style={fitPage ? { minWidth: 0, width: "100%" } : undefined} className={screen ? "report report-screen" : "report print-only"} dir="rtl">
      {forms.map((form) => {
        const values = data[form.id] ?? {};
        return (
          <div key={form.id} className="report-form">
            <div className="report-head">
              <p>
                المملكة العربية السعودية
                <br />
                وزارة التعليم
                <br />
                {SCHOOL}
              </p>
              <p>
                برنامج يسير التعليمي
                <br />
                نموذج رقم ({form.number})
              </p>
            </div>
            <h1>{form.title}</h1>
            <table className="report-kv">
              <tbody>
                <tr>
                  <th>اسم الطالبة</th>
                  <td>{student.name}</td>
                  <th>الصف</th>
                  <td>{student.grade}</td>
                </tr>
              </tbody>
            </table>
            {fieldBlocks(withTrackExtras(student.track, form.id, form.fields, values)).map((block, i) => {
              if (block.kind === "heading") return <h2 key={i}>{block.label}</h2>;
              if (block.kind === "note") {
                return (
                  <p key={i} className="report-field">
                    {block.text}
                  </p>
                );
              }
              if (block.kind === "table") {
                const field = block.field;
                return (
                  <div key={i}>
                    <h2>{field.label}</h2>
                    <table>
                      <thead>
                        <tr>
                          <th>{field.rowLabels ? "اليوم" : "م"}</th>
                          {field.columns.map((col) => (
                            <th key={col}>{col}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {Array.from({ length: field.rows }, (_, r) => (
                          <tr key={r}>
                            <td>{field.rowLabels?.[r] ?? r + 1}</td>
                            {field.columns.map((col, ci) => (
                              <td key={col}>{values[tableKey(field.id, r, ci)] ?? "\u00a0"}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              }
              return (
                <table key={i} className="report-kv">
                  <tbody>
                    {block.fields.map((item) => (
                      <tr key={item.id}>
                        <th>{item.label}</th>
                        <td>{values[item.id] ?? "\u00a0"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              );
            })}
            {sessions && IEP_PLANS.some((plan) => plan.formId === form.id) && (
              <FollowUpReport records={sessions} studentId={student.id} planId={form.id} />
            )}
            <p className="report-signs">
              {form.signatures.map((s) => `${s}: ${BLANK}`).join("     ")}
            </p>
          </div>
        );
      })}
    </div>
  );
}
