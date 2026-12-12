import { Eye, FileSearch, FileText, Replace, Sparkles } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { CASE_FORMS, IEP_PLANS } from "@/lib/masarat/caseForms";
import { loadFile } from "@/lib/masarat/files";
import {
  iepPlanOfSubject,
  keptCaseValues,
  MAX_PDF_MB,
  iepSuggestionValues,
  pdfProblem,
  redactStudentIdentifiers,
  repairPdfArabic,
} from "@/lib/masarat/logic";
import type { Attachment, IepReader, Student } from "@/lib/masarat/types";

const IEP = CASE_FORMS.find((form) => form.id === "iep");

export function fieldLabel(key: string): string {
  if (!IEP) return key;
  for (const field of IEP.fields) {
    if ("id" in field && field.id === key) return field.label;
    if (field.kind === "table") {
      const match = new RegExp(`^${field.id}\\.(\\d+)\\.(\\d+)$`).exec(key);
      const row = Number(match?.[1]);
      const column = Number(match?.[2]);
      if (match && Number.isInteger(row) && Number.isInteger(column)) {
        return `${field.label} — ${field.columns[column] ?? "حقل"} — صف ${row + 1}`;
      }
    }
  }
  return key;
}

/** يستخرج النص محلياً من PDF؛ لا يغادر الجهاز سوى النص بعد حجب اسم الطالبة وهويتها. */
export async function extractPdfText(file: File): Promise<string> {
  const [{ getDocument, GlobalWorkerOptions }, workerModule] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?raw"),
  ]);
  const workerUrl = URL.createObjectURL(
    new Blob([workerModule.default], { type: "text/javascript" }),
  );
  GlobalWorkerOptions.workerSrc = workerUrl;
  let loadingTask: import("pdfjs-dist").PDFDocumentLoadingTask | null = null;
  try {
    loadingTask = getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
    const document = await loadingTask.promise;
    if (document.numPages > 40) throw new Error("too-many-pages");
    const pages: string[] = [];
    for (let number = 1; number <= document.numPages; number += 1) {
      const page = await document.getPage(number);
      const content = await page.getTextContent();
      let text = "";
      for (const item of content.items) {
        if (!("str" in item)) continue;
        text += item.str;
        text += item.hasEOL ? "\n" : " ";
      }
      pages.push(text);
    }
    return repairPdfArabic(pages.join("\n\n"));
  } finally {
    if (loadingTask) await loadingTask.destroy();
    URL.revokeObjectURL(workerUrl);
  }
}

export function SmartIepImport({
  student,
  attached,
  reader,
  onApply,
  formId,
  caseFile,
  onPreview,
  onRead,
}: {
  student: Student;
  /** ملفات PDF التي أرفقتها المعلمة لهذه الطالبة؛ يقرؤها الوكيل دون اختيارها مرة أخرى */
  attached: Attachment[];
  reader: IepReader;
  /** fill: تُملأ الحقول الفارغة فقط؛ replace: تُستبدل القيم بطلب المعلمة */
  onApply: (planId: string, values: Record<string, string>, mode: "fill" | "replace") => void;
  /** خطة المادة المفتوحة؛ ملف مادة أخرى يُضاف إلى خطة مادته */
  formId?: string | undefined;
  /** ملف حالة الطالبة، لمعرفة الحقول المعبّأة قبل الإضافة */
  caseFile: Record<string, Record<string, string>>;
  /** فتح معاينة المستند الرسمي لخطة مادة */
  onPreview?: ((planId: string) => void) | undefined;
  /** يعلّم الملف المرفق مقروءاً بعد إضافة خطته */
  onRead?: ((attachmentId: string) => void) | undefined;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"pdf" | "ai" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [added, setAdded] = useState<{
    values: Record<string, string>;
    kept: Record<string, string>;
    planId: string;
  } | null>(null);

  const read = async (file: File, attachmentId?: string) => {
    const problem = pdfProblem(file);
    if (problem) {
      setError(problem === "type" ? "اختاري ملف PDF." : `الملف أكبر من ${MAX_PDF_MB} ميغابايت.`);
      return;
    }
    setBusy("pdf");
    setError(null);
    setMessage(null);
    setAdded(null);
    try {
      let text: string;
      try {
        text = await extractPdfText(file);
      } catch (cause) {
        console.error("IEP PDF text extraction failed", cause);
        setError("تعذّر قراءة نص هذا الملف. إن كان صوراً ممسوحة ضوئياً فاستخدمي ملف الطالبة الجاهز أو عبّئي الحقول يدوياً.");
        return;
      }
      const redacted = redactStudentIdentifiers(text, student.name).trim();
      if (redacted.length < 100) {
        setError("لم أجد نصاً كافياً في ملف PDF. جرّبي نسخة نصية أو استخدمي ملف الطالبة الجاهز.");
        return;
      }
      if (redacted.length > 60_000) {
        setError("نص الخطة طويل جداً للقراءة الذكية. استخدمي ملف الطالبة الجاهز أو عبّئي الحقول يدوياً.");
        return;
      }
      setBusy("ai");
      const result = await reader(redacted);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const values = iepSuggestionValues(result.suggestion, student.name);
      if (Object.keys(values).length === 0) {
        setError("لم يجد الوكيل حقولاً واضحة لنموذج البرنامج التربوي الفردي.");
        return;
      }
      // تُضاف مباشرة إلى خطة مادة الملف دون خطوة إذن؛ ما كتبته المعلمة من قبل يبقى كما هو.
      const planId = iepPlanOfSubject(values["subject"] ?? "") ?? formId ?? "iep";
      const kept = keptCaseValues(caseFile[planId] ?? {}, values);
      onApply(planId, values, "fill");
      if (attachmentId) onRead?.(attachmentId);
      setFileName(file.name);
      setAdded({ values, kept, planId });
    } catch {
      setError("تعذّر الاتصال بالوكيل. تأكدي من الإنترنت ثم أعيدي المحاولة.");
    } finally {
      setBusy(null);
    }
  };

  const planName = (id: string) => IEP_PLANS.find((plan) => plan.formId === id)?.label ?? "";

  const unread = attached.filter((item) => !item.readAt);

  const readAttached = async (item: Attachment) => {
    setError(null);
    setMessage(null);
    let blob: Blob | null;
    try {
      blob = await loadFile(item.id);
    } catch (cause) {
      console.error("IEP attached PDF not loaded", cause);
      blob = null;
    }
    if (!blob) {
      setError(`ملف «${item.name}» غير موجود على هذا الجهاز. اختاريه من زر «قراءة خطة PDF».`);
      return;
    }
    await read(new File([blob], item.name, { type: "application/pdf" }), item.id);
  };

  return (
    <div className="mb-4 rounded-2xl border-2 border-primary/25 bg-primary-soft p-4">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div>
          <h4 className="flex items-center gap-2 font-extrabold">
            <Sparkles className="size-5 text-primary" aria-hidden="true" />
            الوكيل الذكي لتعبئة البرنامج من PDF
          </h4>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            اختاري خطة {student.name}، فيرتّب الوكيل محتواها هنا. يقرأ النص على جهازكِ ويحجب اسمها
            وأرقام هويتها قبل الإرسال، ثم يضيف الخطة مباشرة إلى خطة مادتها، وتعدّلين ما تشائين بعدها.
          </p>
        </div>
        <input
          ref={input}
          type="file"
          accept="application/pdf,.pdf"
          className="sr-only"
          aria-label="اختيار خطة PDF للوكيل الذكي"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void read(file);
          }}
        />
        <Button disabled={busy !== null} onClick={() => input.current?.click()}>
          <FileSearch aria-hidden="true" />
          {busy === "pdf" ? "جارٍ قراءة PDF…" : busy === "ai" ? "جارٍ ترتيب الخطة…" : "قراءة خطة PDF"}
        </Button>
      </div>
      {unread.length > 0 && (
        <details className="mt-3 rounded-xl border bg-background p-3">
          <summary className="cursor-pointer text-sm font-bold">
            ملفات مرفقة لم يقرأها الوكيل بعد ({unread.length})
          </summary>
          <ul className="mt-2 space-y-1.5">
            {unread.map((item) => (
              <li key={item.id}>
                <Button
                  variant="outline"
                  className="h-auto w-full justify-start whitespace-normal py-2 text-start"
                  disabled={busy !== null}
                  aria-label={`تعبئة البرنامج من الملف المرفق ${item.name}`}
                  onClick={() => void readAttached(item)}
                >
                  <FileText className="shrink-0 text-destructive" aria-hidden="true" />
                  <span className="min-w-0 break-words">
                    إضافة الخطة من «<bdi>{item.name}</bdi>»
                  </span>
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {attached.length > 0 && unread.length === 0 && (
        <p className="mt-3 text-sm text-muted-foreground">كل الملفات المرفقة لهذه الطالبة قرأها الوكيل وأضاف خططها.</p>
      )}
      {error && <p role="alert" className="mt-3 text-sm font-bold text-destructive">{error}</p>}
      {message && <p role="status" className="mt-3 text-sm font-bold text-primary">{message}</p>}
      {added && (
        <div className="mt-4 rounded-xl border bg-background p-3">
          <p role="status" className="font-bold text-primary">
            أُضيفت الخطة من «{fileName}» مباشرة إلى خطة {planName(added.planId)}:{" "}
            {Object.keys(added.values).length - Object.keys(added.kept).length} قيمة.
            {formId && added.planId !== formId ? ` (مادة الملف ${planName(added.planId)}، فأُضيف إلى خطتها لا إلى الخطة المفتوحة.)` : ""}
          </p>
          {Object.keys(added.kept).length > 0 && (
            <p className="mt-2 rounded-lg bg-accent px-3 py-2 text-sm font-bold text-accent-foreground">
              {Object.keys(added.kept).length} حقلاً كان معبّأً بقيمة مختلفة فبقي كما كتبتِه.
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {onPreview && (
              <Button onClick={() => onPreview(added.planId)}>
                <Eye aria-hidden="true" />
                معاينة المستند الرسمي
              </Button>
            )}
            {Object.keys(added.kept).length > 0 && (
              <Button
                variant="outline"
                onClick={() => {
                  onApply(added.planId, added.kept, "replace");
                  setAdded({ ...added, kept: {} });
                }}
              >
                <Replace aria-hidden="true" />
                استبدال هذه الحقول بقيم الملف
              </Button>
            )}
          </div>
          <details className="mt-3">
            <summary className="cursor-pointer font-bold text-primary">عرض ما أُضيف في جدول</summary>
            <div className="mt-2 max-h-96 overflow-auto rounded-lg border">
              <table className="w-full min-w-[28rem] text-sm">
                <thead className="bg-muted text-start">
                  <tr>
                    <th scope="col" className="w-2/5 p-2 text-start">الحقل</th>
                    <th scope="col" className="p-2 text-start">القيمة من الملف</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(added.values).map(([key, value]) => (
                    <tr key={key} className="border-t align-top">
                      <th scope="row" className="p-2 text-start font-bold text-muted-foreground">
                        {fieldLabel(key)}
                        {key in added.kept && <span className="block text-xs text-accent-foreground">بقي ما كتبتِه</span>}
                      </th>
                      <td className="whitespace-pre-wrap p-2 leading-relaxed">{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
          <p className="mt-2 text-sm text-muted-foreground">للتعديل: غيّري أي حقل في خطوات الخطة أدناه، ويُحفظ تلقائياً.</p>
        </div>
      )}
    </div>
  );
}
