import { FileSearch, FileText, Save, Sparkles } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { CASE_FORMS, IEP_PLANS } from "@/lib/masarat/caseForms";
import { loadFile } from "@/lib/masarat/files";
import {
  iepPlanOfSubject,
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
}: {
  student: Student;
  /** ملفات PDF التي أرفقتها المعلمة لهذه الطالبة؛ يقرؤها الوكيل دون اختيارها مرة أخرى */
  attached: Attachment[];
  reader: IepReader;
  onApply: (values: Record<string, string>) => void;
  /** خطة المادة المفتوحة؛ يُنبَّه إن كانت مادة الملف غيرها */
  formId?: string | undefined;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<"pdf" | "ai" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [suggested, setSuggested] = useState<Record<string, string> | null>(null);

  const read = async (file: File) => {
    const problem = pdfProblem(file);
    if (problem) {
      setError(problem === "type" ? "اختاري ملف PDF." : `الملف أكبر من ${MAX_PDF_MB} ميغابايت.`);
      return;
    }
    setBusy("pdf");
    setError(null);
    setMessage(null);
    setSuggested(null);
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
      setFileName(file.name);
      setSuggested(values);
    } catch {
      setError("تعذّر الاتصال بالوكيل. تأكدي من الإنترنت ثم أعيدي المحاولة.");
    } finally {
      setBusy(null);
    }
  };

  const subjectPlan = suggested ? iepPlanOfSubject(suggested["subject"] ?? "") : null;
  const otherPlan =
    formId && subjectPlan && subjectPlan !== formId
      ? IEP_PLANS.find((plan) => plan.formId === subjectPlan)
      : undefined;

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
    await read(new File([blob], item.name, { type: "application/pdf" }));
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
            وأرقام هويتها قبل الإرسال، ولا يحفظ شيئاً قبل مراجعتكِ.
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
      {attached.length > 0 && (
        <div className="mt-3 rounded-xl border bg-background p-3">
          <p className="text-sm font-bold">ملفات PDF التي أرفقتِها لهذه الطالبة — اضغطي ليعبّئ الوكيل البرنامج منها:</p>
          <ul className="mt-2 space-y-1.5">
            {attached.map((item) => (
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
                    تعبئة البرنامج من «<bdi>{item.name}</bdi>»
                  </span>
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-sm font-bold text-destructive">{error}</p>}
      {message && <p role="status" className="mt-3 text-sm font-bold text-primary">{message}</p>}
      {suggested && (
        <div className="mt-4 rounded-xl border bg-background p-3">
          <p className="font-bold">راجعي {Object.keys(suggested).length} قيمة مستخرجة من «{fileName}»</p>
          <p className="mt-1 text-sm text-muted-foreground">
            الحفظ يملأ الحقول الظاهرة أدناه ويستبدل قيمها الحالية إن وجدت، ويمكنك تعديلها بعد الحفظ.
          </p>
          {otherPlan && (
            <p role="alert" className="mt-2 rounded-lg bg-accent px-3 py-2 text-sm font-bold text-accent-foreground">
              مادة هذا الملف «{suggested["subject"]}»، وهي تخص خطة {otherPlan.label}. افتحي خطة {otherPlan.label}{" "}
              واحفظيه فيها حتى لا تُستبدل قيم هذه الخطة.
            </p>
          )}
          <details className="mt-2" open>
            <summary className="cursor-pointer font-bold text-primary">الحقول المقترحة</summary>
            <dl className="mt-2 max-h-80 space-y-2 overflow-y-auto rounded-lg bg-muted p-3">
              {Object.entries(suggested).map(([key, value]) => (
                <div key={key} className="border-b pb-2 last:border-0">
                  <dt className="text-xs font-bold text-muted-foreground">{fieldLabel(key)}</dt>
                  <dd className="whitespace-pre-wrap text-sm leading-relaxed">{value}</dd>
                </div>
              ))}
            </dl>
          </details>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              onClick={() => {
                onApply(suggested);
                setSuggested(null);
                setMessage("حُفظت الخطة في نموذج البرنامج التربوي الفردي. راجعي الحقول وعدّلي ما يلزم.");
              }}
            >
              <Save aria-hidden="true" />
              حفظ في النموذج
            </Button>
            <Button variant="outline" onClick={() => setSuggested(null)}>إلغاء المقترح</Button>
          </div>
        </div>
      )}
    </div>
  );
}
