import { Save, Sparkles } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveFile, privateFileUrl } from "@/lib/masarat/files";
import {
  iepPlanOfSubject,
  MAX_PDF_MB,
  fileSizeLabel,
  applyStudentFile,
  guessStudentIdentity,
  iepSuggestionValues,
  pdfProblem,
  redactStudentIdentifiers,
} from "@/lib/masarat/logic";
import { readPdf } from "@/lib/masarat/pdfRead";
import { GRADES } from "@/lib/masarat/types";
import type { AppState, Grade, IepReader, IepSuggestion } from "@/lib/masarat/types";

import { Picker } from "./parts";
import { fieldLabel, pdfReadMessage, readPlanInParts } from "./SmartIepImport";

type Step = "pdf" | "name" | "ai" | "review";

/**
 * إضافة طالبة برفع خطتها PDF مباشرة: يُقرأ النص على الجهاز، يُحجب اسمها ثم يرتّب الوكيل الحقول،
 * ثم يُنشأ ملفها وتُضاف خطتها مباشرة دون خطوة إذن؛ التعديل بعدها في نموذج الخطة.
 */
export function PdfStudentImport({
  reader,
  incoming,
  onConsumed,
  onSave,
}: {
  reader: IepReader;
  /** ملف PDF اختارته المعلمة من زر الاستيراد */
  incoming: File | null;
  onConsumed: () => void;
  onSave: (run: (state: AppState) => AppState, message: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const extracted=useRef("");
  const [file, setFile] = useState<File | null>(null);
  const [step, setStep] = useState<Step>("pdf");
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [grade, setGrade] = useState<Grade>("أول متوسط");
  const [suggestion, setSuggestion] = useState<IepSuggestion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const values = useMemo(
    () => (suggestion ? iepSuggestionValues(suggestion, name.trim()) : {}),
    [suggestion, name],
  );

  const close = () => {
    setFile(null);
    setText("");
    setSuggestion(null);
    setError(null);
  };

  const organise = async (plan: string, studentName: string, source: File | null = file, studentGrade: Grade = grade) => {
    const redacted = redactStudentIdentifiers(plan, studentName).trim();
    if (redacted.length < 100) {
      setError("لم أجد نصاً كافياً في ملف PDF. إن كان صوراً ممسوحة ضوئياً فأضيفي الطالبة من «+ طالبة» وعبّئي الحقول يدوياً.");
      setStep("name");
      return;
    }
    setError(null);
    setStep("ai");
    try {
      const result = await readPlanInParts(reader, redacted, () => undefined);
      if (!result.ok) {
        setError(result.error);
        setStep("name");
        return;
      }
      setSuggestion(result.suggestion);
      const found = iepSuggestionValues(result.suggestion, studentName);
      if (source && Object.keys(found).length > 0) await save(found, studentName, source, studentGrade);
      else setStep("review");
    } catch {
      setError("تعذّر الاتصال بالوكيل. تأكدي من الإنترنت ثم أعيدي المحاولة.");
      setStep("name");
    }
  };

  const start = async (source: File) => {
    const problem = pdfProblem(source);
    setFile(source);
    setSuggestion(null);
    extracted.current="";
    setText("");
    setName("");
    setStep("name");
    if (problem) {
      setError(problem === "type" ? "هذا ليس ملف PDF. اختاري ملفاً بصيغة PDF." : `حجم الملف ${fileSizeLabel(source.size)} وهو أكبر من الحد المسموح (${MAX_PDF_MB} ميغابايت). صغّريه أو قسّميه ثم أعيدي المحاولة.`);
      return;
    }
    setError(null);
    setStep("pdf");
    let plan: string;
    let scanned = false;
    try {
      const result = await readPdf(source);
      plan = result.text;
      scanned = result.ocrPages > 0;
    } catch (cause) {
      console.error("student PDF text extraction failed", cause);
      setError(pdfReadMessage(cause));
      setStep("name");
      return;
    }
    const guess = guessStudentIdentity(plan);
    extracted.current=plan;
    setText(plan);
    setName(guess.name);
    if (guess.grade) setGrade(guess.grade);
    // الاسم يُعرف على الجهاز أولاً ليُحجب؛ إن لم يظهر في الملف تكتبه المعلمة قبل أي إرسال.
    // الملف الممسوح ضوئياً قد يُقرأ اسمه خطأً، فتؤكده المعلمة بنفسها قبل الإرسال.
    if (guess.name && !scanned) await organise(plan, guess.name, source, guess.grade ?? grade);
    else {
      if (scanned) setError("الملف ممسوح ضوئياً وقُرئ قراءةً ضوئية على جهازكِ. تأكدي من اسم الطالبة كما هو مكتوب في الملف ثم تابعي.");
      setStep("name");
    }
  };

  useEffect(() => {
    if (!incoming) return;
    onConsumed();
    void start(incoming);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incoming]);

  const save = async (values: Record<string, string>, rawName: string, file: File | null, grade: Grade) => {
    const studentName = rawName.trim().replace(/\s+/g, " ");
    if (!file || !studentName) {
      setError("اكتبي اسم الطالبة أولاً.");
      return;
    }
    setSaving(true);
    const stamp = Date.now().toString(36);
    // خطة الرياضيات تُحفظ في خطة الرياضيات، وما عداها في خطة لغتي
    const planId = iepPlanOfSubject(values["subject"] ?? "") ?? "iep";
    const attachments: Parameters<typeof applyStudentFile>[3] = [];
    try {
      const id = `f-${stamp}-pdf`;
      await saveFile(id, file);
      attachments.push({
        slot: planId,
        attachment: { id, name: file.name, size: file.size, addedAt: new Date().toISOString(),file_url:await privateFileUrl(id),extracted_text:extracted.current,structured_content:values,parse_status:Object.keys(values).length ? "parsed" : "needs_manual",...(Object.keys(values).length ? {readAt:new Date().toISOString()} : {}) },
      });
    } catch (cause) {
      // تعذّر حفظ نسخة PDF لا يمنع إنشاء ملف الطالبة وتعبئة خطتها.
      console.error("student PDF not saved", cause);
    }
    const count = Object.keys(values).length;
    onSave(
      (state) =>
        applyStudentFile(
          state,
          { student: { name: studentName, grade }, caseFile: { [planId]: values }, files: [] },
          `s-${stamp}`,
          attachments,
        ).state,
      `أُضيف ملف ${studentName} وأُضيفت خطتها مباشرة (${count} قيمة). عدّلي ما تشائين من «الخطة الفردية»، وللمستند الرسمي اضغطي «معاينة المستند الرسمي».` +
        (attachments.length === 0 ? " تعذّر حفظ نسخة PDF على هذا المتصفح؛ أرفقيها من زر «إرفاق PDF»." : ""),
    );
    setSaving(false);
    close();
  };

  const busy = step === "pdf" || step === "ai";

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        aria-label="اختيار خطة PDF لإضافة طالبة"
        onChange={(event) => {
          const source = event.target.files?.[0];
          event.target.value = "";
          if (source) void start(source);
        }}
      />
      <Button className="h-11" onClick={() => input.current?.click()}>
        <Sparkles aria-hidden="true" />
        إضافة من خطة PDF
      </Button>
      <Dialog open={file !== null} onOpenChange={(open) => !open && !saving && close()}>
        <DialogContent dir="rtl" className="max-h-[90vh] overflow-y-auto">
          <DialogHeader className="text-start sm:text-start">
            <DialogTitle>إضافة طالبة من خطة PDF</DialogTitle>
            <DialogDescription>
              يُقرأ الملف على جهازكِ ويُحجب اسم الطالبة وأرقام هويتها قبل أن يرتّب الوكيل الحقول، ثم يُضاف
              ملفها وخطتها مباشرة.
            </DialogDescription>
          </DialogHeader>
          {busy && (
            <p role="status" className="rounded-lg bg-primary-soft p-3 font-bold text-primary">
              {step === "pdf" ? "جارٍ قراءة ملف PDF…" : "الوكيل يرتّب الخطة في الحقول… قد يستغرق نصف دقيقة."}
            </p>
          )}
          {error && (
            <p role="alert" className="text-sm font-bold text-destructive">
              {error}
            </p>
          )}
          {!busy && (
            <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <div className="grid gap-1">
                <Label htmlFor="pdf-student-name">اسم الطالبة</Label>
                <Input
                  id="pdf-student-name"
                  value={name}
                  placeholder="اكتبي اسمها كما في الخطة"
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="grid gap-1">
                <Label htmlFor="pdf-student-grade">الصف الدراسي</Label>
                <Picker
                  id="pdf-student-grade"
                  className="h-10 min-w-0 rounded-lg border border-input bg-background px-3 text-base font-medium"
                  value={grade}
                  onChange={(next) => setGrade(next as Grade)}
                  options={GRADES}
                />
              </div>
            </div>
          )}
          {step === "name" && text && (
            <p className="text-sm text-muted-foreground">
              لم أجد اسم الطالبة في الملف. اكتبيه ليُحجب من النص، ثم اضغطي «تعبئة بالوكيل».
            </p>
          )}
          {step === "review" && (
            <div className="rounded-xl border bg-background p-3">
              <p className="font-bold">راجعي {Object.keys(values).length} قيمة سيعبّئها الوكيل في نموذج رقم (9)</p>
              <dl className="mt-2 max-h-72 space-y-2 overflow-y-auto rounded-lg bg-muted p-3">
                {Object.entries(values).map(([key, value]) => (
                  <div key={key} className="border-b pb-2 last:border-0">
                    <dt className="text-xs font-bold text-muted-foreground">{fieldLabel(key)}</dt>
                    <dd className="whitespace-pre-wrap text-sm leading-relaxed">{value}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-2 text-sm text-muted-foreground">
                الحقول التي لم ترد في الخطة تبقى فارغة لتكمليها، ويمكنك تعديل كل قيمة بعد الحفظ.
              </p>
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" disabled={saving} onClick={close}>
              إلغاء
            </Button>
            {step === "name" && <Button disabled={saving || !name.trim()} onClick={()=>void save({},name,file,grade)}>حفظ الملف والتعديل يدوياً</Button>}
            {step === "name" && text && (
              <Button disabled={!name.trim()} onClick={() => void organise(text, name.trim())}>
                <Sparkles aria-hidden="true" />
                تعبئة بالوكيل
              </Button>
            )}
            {step === "review" && (
              <Button disabled={saving || !name.trim()} onClick={() => void save(values, name, file, grade)}>
                <Save aria-hidden="true" />
                إضافة الطالبة وحفظ الخطة
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
