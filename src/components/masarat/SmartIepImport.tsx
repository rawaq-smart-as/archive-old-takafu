import { Eye, FileSearch, FileText, Replace, Sparkles } from "lucide-react";
import { useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { CASE_FORMS, IEP_PLANS } from "@/lib/masarat/caseForms";
import { loadFile, saveFile, privateFileUrl } from "@/lib/masarat/files";
import {
  iepPlanOfSubject,
  needsPdfRead,
  keptCaseValues,
  MAX_PDF_MB,
  PLAN_MAX_PARTS,
  fileSizeLabel,
  iepSuggestionValues,
  mergeIepSuggestions,
  pdfProblem,
  redactStudentIdentifiers,
  splitPlanText,
} from "@/lib/masarat/logic";
import { MAX_OCR_PAGES, MAX_PDF_PAGES, PdfReadError, readPdf } from "@/lib/masarat/pdfRead";
import type { PdfReadFailure } from "@/lib/masarat/pdfRead";
import type { Attachment, IepExtractionResult, IepReader, IepSuggestion, Student } from "@/lib/masarat/types";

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

const READ_FAILURES: Record<PdfReadFailure, string> = {
  encrypted: "الملف محمي بكلمة مرور فلا يمكن قراءته. احفظي نسخة منه بلا كلمة مرور ثم أعيدي المحاولة.",
  "too-many-pages": `الملف أكثر من ${MAX_PDF_PAGES} صفحة. قسّميه إلى ملفات أصغر ثم اقرئي كل ملف.`,
  "too-many-scanned": `الملف ممسوح ضوئياً وفيه أكثر من ${MAX_OCR_PAGES} صفحة مصوّرة. قسّميه إلى ملفات أصغر ثم اقرئي كل ملف.`,
  "ocr-unavailable": "الملف ممسوح ضوئياً (صور بلا نص)، وتعذّر تحميل القراءة الضوئية الآن. تأكدي من الإنترنت ثم أعيدي المحاولة.",
  damaged: "تعذّر فتح الملف: قد يكون تالفاً أو ليس PDF صحيحاً. أعيدي حفظه أو تصديره ثم حاولي.",
};

/** رسالة مفصلة لسبب تعذّر قراءة ملف PDF على الجهاز. */
export function pdfReadMessage(cause: unknown): string {
  return cause instanceof PdfReadError ? READ_FAILURES[cause.reason] : READ_FAILURES.damaged;
}

/** يرسل نص الخطة للوكيل جزءاً جزءاً ثم يجمع النتائج؛ الملف القصير طلب واحد. */
export async function readPlanInParts(
  reader: IepReader,
  redacted: string,
  onProgress: (note: string) => void,
): Promise<IepExtractionResult> {
  const parts = splitPlanText(redacted).filter((part) => part.length >= 100);
  if (parts.length === 0) return { ok: false, error: "لم أجد نصاً كافياً في الملف ليقرأه الوكيل." };
  if (parts.length > PLAN_MAX_PARTS)
    return { ok: false, error: `نص الملف طويل جداً (${parts.length} جزءاً). قسّمي الملف إلى ملفات أصغر ثم اقرئي كل ملف.` };
  const found: IepSuggestion[] = [];
  for (const [index, part] of parts.entries()) {
    onProgress(parts.length > 1 ? `جارٍ ترتيب الخطة… الجزء ${index + 1} من ${parts.length}` : "جارٍ ترتيب الخطة…");
    const result = await reader(part);
    if (!result.ok)
      return parts.length > 1 ? { ok: false, error: `${result.error} (توقفت القراءة عند الجزء ${index + 1} من ${parts.length}.)` } : result;
    found.push(result.suggestion);
  }
  const suggestion = mergeIepSuggestions(found);
  return suggestion ? { ok: true, suggestion } : { ok: false, error: "لم يجد الوكيل حقولاً في الملف." };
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
  onPersist,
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
  onPersist?: ((planId:string, file:Attachment) => void) | undefined;
}) {
  const input = useRef<HTMLInputElement>(null);
  const pending=useRef(new Map<string,Attachment>());
  const persist=(id:string|undefined,patch:Partial<Attachment>,planId=formId ?? "iep")=>{if(!id)return;const a=pending.current.get(id) ?? attached.find((a)=>a.id===id);if(!a)return;const next={...a,...patch};pending.current.set(id,next);onPersist?.(planId,next);};
  const [busy, setBusy] = useState<"pdf" | "ai" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [progress, setProgress] = useState("");
  /** نص ملف ممسوح ضوئياً بانتظار مراجعة المعلمة قبل إرساله للوكيل */
  const [scan, setScan] = useState<{ text: string; name: string; attachmentId: string | undefined; pages: number } | null>(null);
  const [added, setAdded] = useState<{
    values: Record<string, string>;
    kept: Record<string, string>;
    planId: string;
  } | null>(null);

  /** يرسل النص (بعد الحجب) للوكيل ويضيف الخطة؛ يُستدعى مباشرة للملف النصي، وبعد مراجعة المعلمة للملف الممسوح. */
  const organise = async (text: string, name: string, attachmentId?: string) => {
    const redacted = redactStudentIdentifiers(text, student.name).trim();
    if (redacted.length < 100) {
      setError("لم أجد نصاً كافياً في الملف (أقل من مئة حرف). تأكدي أنه ملف الخطة، أو عبّئي الحقول يدوياً.");
      return;
    }
    setBusy("ai");
    setProgress("جارٍ ترتيب الخطة…");
    try {
      const result = await readPlanInParts(reader, redacted, setProgress);
      if (!result.ok) {
        persist(attachmentId,{extracted_text:text,parse_status:"needs_manual",notes:result.error});
        setError(result.error);
        return;
      }
      const values = iepSuggestionValues(result.suggestion, student.name);
      if (Object.keys(values).length === 0) {
        setError("قرأ الوكيل الملف لكنه لم يجد فيه حقولاً من نموذج البرنامج التربوي الفردي. تأكدي أنه ملف الخطة.");
        return;
      }
      // تُضاف مباشرة إلى خطة مادة الملف دون خطوة إذن؛ ما كتبته المعلمة من قبل يبقى كما هو.
      const planId = iepPlanOfSubject(values["subject"] ?? "") ?? formId ?? "iep";
      const kept = keptCaseValues(caseFile[planId] ?? {}, values);
      onApply(planId, values, "fill");
      persist(attachmentId,{extracted_text:text,structured_content:values,parse_status:"parsed",readAt:new Date().toISOString()},planId);
      if (attachmentId) onRead?.(attachmentId);
      setFileName(name);
      setAdded({ values, kept, planId });
      setScan(null);
    } catch (cause) {
      console.error("IEP agent call failed", cause);
      persist(attachmentId,{extracted_text:text,parse_status:"needs_manual"});
      setError("تعذّر الوصول إلى الوكيل: انقطع الاتصال أو انتهت جلسة الدخول. تأكدي من الإنترنت ثم أعيدي المحاولة.");
    } finally {
      setBusy(null);
      setProgress("");
    }
  };

  const read = async (file: File, attachmentId?: string) => {
    setError(null);
    setMessage(null);
    setAdded(null);
    setScan(null);
    const problem = pdfProblem(file);
    if (problem) {
      setError(
        problem === "type"
          ? "هذا ليس ملف PDF. اختاري ملفاً بصيغة PDF."
          : `حجم الملف ${fileSizeLabel(file.size)} وهو أكبر من الحد المسموح (${MAX_PDF_MB} ميغابايت). صغّريه أو قسّميه ثم أعيدي المحاولة.`,
      );
      return;
    }
    if (!attachmentId && onPersist) {
      try {const id=`f-${crypto.randomUUID()}`;await saveFile(id,file);const a:Attachment={id,name:file.name,size:file.size,addedAt:new Date().toISOString(),file_url:await privateFileUrl(id),parse_status:"needs_manual"};pending.current.set(id,a);onPersist(formId ?? "iep",a);attachmentId=id;} catch {setError("تعذّر حفظ الملف في الحساب؛ لم تبدأ القراءة. تحققي من الاتصال ثم أعيدي الرفع.");return;}
    }
    setBusy("pdf");
    setProgress("جارٍ قراءة PDF…");
    let result: Awaited<ReturnType<typeof readPdf>>;
    try {
      result = await readPdf(file, setProgress);
    } catch (cause) {
      console.error("IEP PDF text extraction failed", cause);
      persist(attachmentId,{parse_status:"needs_manual",extracted_text:"",notes:pdfReadMessage(cause)});
      setError(pdfReadMessage(cause));
      setBusy(null);
      setProgress("");
      return;
    }
    persist(attachmentId,{extracted_text:result.text,parse_status:"needs_manual"});
    if (result.ocrPages > 0) {
      // القراءة الضوئية قد تخطئ في كتابة الاسم فلا يُحجب؛ تراجع المعلمة النص قبل إرساله.
      setScan({ text: redactStudentIdentifiers(result.text, student.name).trim(), name: file.name, attachmentId, pages: result.ocrPages });
      setBusy(null);
      setProgress("");
      return;
    }
    await organise(result.text, file.name, attachmentId);
  };

  const planName = (id: string) => IEP_PLANS.find((plan) => plan.formId === id)?.label ?? "";

  const unread = attached.filter((item) => needsPdfRead(item));

  const readAttached = async (item: Attachment, explicit=false) => {
    if (!needsPdfRead(item,explicit)) {setMessage("نتيجة الملف محفوظة؛ لم تبدأ قراءة جديدة ولم تتغير حقولكِ.");return;}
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
      setError(`ملف «${item.name}» غير موجود في حسابكِ. اختاريه من زر «قراءة خطة PDF».`);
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
        <p className="mt-3 text-sm text-muted-foreground">كل الملفات لها محاولة محفوظة؛ لن تُعاد قراءتها تلقائياً.</p>
      )}
      {attached.filter((item)=>!needsPdfRead(item)).map((item)=><details key={item.id} className="mt-3 rounded-xl border bg-background p-3"><summary className="cursor-pointer text-sm font-bold">النتيجة المحفوظة — {item.name}</summary><p className="mt-2 text-sm">{item.parse_status==="needs_manual"?"الملف محفوظ ويحتاج تعديلاً يدوياً":"لن تُعاد القراءة عند الدخول أو التحديث؛ تعديلات الخطة محفوظة."}</p>{item.structured_content && <div className="mt-2 max-h-64 overflow-auto"><table className="w-full text-sm"><tbody>{Object.entries(item.structured_content).map(([key,value])=><tr key={key}><th className="border p-2 text-start">{fieldLabel(key)}</th><td className="border p-2 whitespace-pre-wrap">{value}</td></tr>)}</tbody></table></div>}<Button variant="outline" disabled={busy!==null} onClick={()=>void readAttached(item,true)}>إعادة قراءة وتنظيم الملف</Button></details>)}
      {busy !== null && progress && <p role="status" className="mt-3 text-sm font-bold text-primary">{progress}</p>}
      {scan && (
        <div className="mt-3 rounded-xl border bg-background p-3">
          <p className="font-bold">
            «<bdi>{scan.name}</bdi>» ملف ممسوح ضوئياً: قُرئت {scan.pages} صفحة مصوّرة قراءةً ضوئية على جهازكِ.
          </p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            القراءة الضوئية قد تخطئ في بعض الكلمات. راجعي النص وصحّحي ما يلزم، واحذفي اسم الطالبة إن ظهر فيه، ثم أرسليه للوكيل.
          </p>
          <label htmlFor="scan-text" className="mt-2 block text-sm font-bold">النص المقروء من الصور</label>
          <textarea
            id="scan-text"
            dir="rtl"
            className="mt-1 h-56 w-full rounded-lg border bg-background p-2 text-sm leading-relaxed"
            value={scan.text}
            onChange={(event) => setScan({ ...scan, text: event.target.value })}
          />
          <div className="mt-2 flex flex-wrap gap-2">
            <Button disabled={busy !== null} onClick={() => void organise(scan.text, scan.name, scan.attachmentId)}>
              <Sparkles aria-hidden="true" />
              أرسلي النص للوكيل
            </Button>
            <Button variant="outline" disabled={busy !== null} onClick={() => setScan(null)}>إلغاء</Button>
          </div>
        </div>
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
