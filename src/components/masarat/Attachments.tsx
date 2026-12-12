import { FileText, FileUp, ImageIcon, Trash2 } from "lucide-react";
import { useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { deliverFile } from "@/lib/masarat/browser";
import { deleteFile, loadFile, saveFile } from "@/lib/masarat/files";
import { MAX_PDF_MB, evidenceProblem, pdfProblem } from "@/lib/masarat/logic";
import type { Attachment } from "@/lib/masarat/types";

function sizeLabel(bytes: number): string {
  return bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} م.ب` : `${Math.max(1, Math.round(bytes / 1024))} ك.ب`;
}

/** إرفاق ملفات PDF بنموذج أو بملف الخطط لطالبة واحدة؛ الملفات تبقى على هذا الجهاز. */
export function Attachments({
  label,
  items,
  onAdd,
  onRemove,
  hint,
  images,
}: {
  /** يقبل الصور مع PDF (شواهد الأداء) */
  images?: boolean;
  label: string;
  /** توضيح يظهر تحت القائمة عمّا يفعله الإرفاق في هذا الموضع */
  hint?: string | undefined;
  items: Attachment[];
  onAdd: (attachment: Attachment) => void;
  onRemove: (id: string) => void;
}) {
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const add = async (files: File[]) => {
    setMessage(null);
    setBusy(true);
    // كل ملف يُعالَج وحده: تعذّر ملف لا يمنع بقية الملفات، وتُذكر كل الأسباب معاً.
    const notes: string[] = [];
    try {
      for (const file of files) {
        const problem = images ? evidenceProblem(file) : pdfProblem(file);
        if (problem === "type") {
          notes.push(images ? `«${file.name}» ليس صورة ولا ملف PDF.` : `«${file.name}» ليس ملف PDF. اختاري ملفاً بصيغة PDF.`);
          continue;
        }
        if (problem === "size") {
          notes.push(`«${file.name}» أكبر من ${MAX_PDF_MB} ميغابايت.`);
          continue;
        }
        const id = `f-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        try {
          await saveFile(id, file);
        } catch (cause) {
          console.error("masarat attach: file not saved", cause);
          notes.push(`تعذّر حفظ «${file.name}» على هذا الجهاز. قد تكون مساحة التخزين ممتلئة أو محجوبة.`);
          continue;
        }
        onAdd({ id, name: file.name, size: file.size, addedAt: new Date().toISOString() });
      }
      if (notes.length > 0) setMessage(notes.join(" "));
    } finally {
      setBusy(false);
    }
  };

  const open = async (item: Attachment) => {
    setMessage(null);
    try {
      const blob = await loadFile(item.id);
      if (!blob) {
        setMessage(`ملف «${item.name}» غير موجود على هذا الجهاز. أُرفق من جهاز أو متصفح آخر.`);
        return;
      }
      await deliverFile(new Blob([blob], { type: blob.type || "application/pdf" }), item.name);
    } catch {
      setMessage("تعذّر فتح الملف.");
    }
  };

  const remove = async (item: Attachment) => {
    if (!window.confirm(`حذف الملف «${item.name}»؟`)) return;
    try {
      await deleteFile(item.id);
    } catch {
      // يُزال من القائمة حتى لو تعذّر حذف النسخة المخزنة
    }
    onRemove(item.id);
  };

  return (
    <div className="rounded-xl border border-dashed p-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <p className="min-w-0 font-bold">
          {label} <span className="font-normal text-muted-foreground">({items.length})</span>
        </p>
        <input
          ref={input}
          id={inputId}
          type="file"
          accept={images ? "application/pdf,.pdf,image/png,image/jpeg,image/webp" : "application/pdf,.pdf"}
          multiple
          className="sr-only"
          aria-label={`${images ? "اختيار صورة أو ملف PDF" : "اختيار ملف PDF"} — ${label}`}
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (files.length > 0) void add(files);
          }}
        />
        <Button size="sm" disabled={busy} onClick={() => input.current?.click()}>
          <FileUp aria-hidden="true" />
          {busy ? "جارٍ الحفظ…" : images ? "إرفاق صورة أو PDF" : "إرفاق PDF"}
        </Button>
      </div>
      {items.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {items.map((item) => (
            <li
              key={item.id}
              className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-lg bg-muted px-2 py-1.5"
            >
              {/\.pdf$/i.test(item.name) ? (
                <FileText className="size-5 shrink-0 text-destructive" aria-hidden="true" />
              ) : (
                <ImageIcon className="size-5 shrink-0 text-primary" aria-hidden="true" />
              )}
              <button
                type="button"
                className="min-w-0 truncate text-start font-medium underline-offset-4 hover:underline"
                aria-label={`فتح الملف ${item.name}`}
                onClick={() => void open(item)}
              >
                <bdi>{item.name}</bdi>
                <bdi className="ms-2 text-sm font-normal text-muted-foreground">{sizeLabel(item.size)}</bdi>
              </button>
              <Button
                size="icon"
                variant="ghost"
                aria-label={`حذف الملف ${item.name}`}
                onClick={() => void remove(item)}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {message && (
        <p role="alert" className="mt-2 text-sm font-medium text-destructive">
          {message}
        </p>
      )}
      {hint && <p className="mt-2 text-sm font-medium text-primary">{hint}</p>}
      <p className="mt-2 text-xs text-muted-foreground">
        الملفات المرفقة تبقى على هذا الجهاز فقط، بحد أقصى {MAX_PDF_MB} ميغابايت للملف.
      </p>
    </div>
  );
}
