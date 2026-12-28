import { File, FileText, FileUp, ImageIcon, Trash2 } from "lucide-react";
import { useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Section } from "./parts";
import { deliverFile } from "@/lib/masarat/browser";
import { deleteFile, loadFile, saveFile } from "@/lib/masarat/files";
import { MAX_PDF_MB } from "@/lib/masarat/logic";
import type { Attachment } from "@/lib/masarat/types";

function sizeLabel(bytes: number): string {
  return bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} م.ب` : `${Math.max(1, Math.round(bytes / 1024))} ك.ب`;
}

function AttachmentDetails({ item, onSave }: { item: Attachment; onSave: (item: Attachment) => void }) {
  const id = useId();
  const [title, setTitle] = useState(item.title ?? item.name);
  const [date, setDate] = useState(item.fileDate ?? "");
  const [notes, setNotes] = useState(item.notes ?? "");
  const [saved, setSaved] = useState(false);
  return (
    <Section icon="📄" title={`تفاصيل الملف — ${item.title || item.name}`} sub defaultOpen={false}>
      <div className="grid gap-2">
        <Label htmlFor={`${id}-name`}>اسم العرض</Label>
        <Input id={`${id}-name`} value={title} onChange={(e) => { setTitle(e.target.value); setSaved(false); }} />
        <Label htmlFor={`${id}-date`}>تاريخ الملف</Label>
        <Input id={`${id}-date`} type="date" value={date} onChange={(e) => { setDate(e.target.value); setSaved(false); }} />
        <Label htmlFor={`${id}-notes`}>ملاحظات الملف</Label>
        <Textarea id={`${id}-notes`} value={notes} onChange={(e) => { setNotes(e.target.value); setSaved(false); }} />
        <p className="text-xs text-muted-foreground">الملف الأصلي: <bdi>{item.title || item.name}</bdi>. تعديل الاسم والتاريخ لا يغيّر محتوى الملف أو تاريخ إرفاقه.</p>
        <Button type="button" onClick={() => {
          onSave({ ...item, title: title.trim() || item.name, fileDate: date, notes });
          setSaved(true);
        }}>حفظ التعديل</Button>
        {saved && <p role="status">حُفظت تفاصيل الملف.</p>}
      </div>
    </Section>
  );
}

/** إرفاق ملفات بنموذج أو بملف الخطط؛ تُرفع إلى حساب المعلمة الخاص. */
export function Attachments({
  label,
  items,
  onAdd,
  onRemove,
  hint,
  links,
}: {
  /** معرّف المرفق ← رابط نسخته في Drive، إن حُفظت هناك. */
  links?: Record<string, string> | undefined;
  /** متوافق مع المواضع السابقة؛ جميع المرفقات تقبل كل الصيغ الآن. */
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
  const [fileDate, setFileDate] = useState("");

  const add = async (files: File[]) => {
    setMessage(null);
    setBusy(true);
    // كل ملف يُعالَج وحده: تعذّر ملف لا يمنع بقية الملفات، وتُذكر كل الأسباب معاً.
    const notes: string[] = [];
    try {
      for (const file of files) {
        if (file.size > MAX_PDF_MB * 1024 * 1024) {
          notes.push(`«${file.name}» أكبر من ${MAX_PDF_MB} ميغابايت.`);
          continue;
        }
        const id = `f-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        try {
          await saveFile(id, file);
        } catch (cause) {
          console.error("masarat attach: file not saved", cause);
          notes.push(`تعذّر رفع «${file.name}» إلى حسابكِ. تحققي من الإنترنت ثم أعيدي المحاولة.`);
          continue;
        }
        onAdd({ id, name: file.name, size: file.size, addedAt: new Date().toISOString(), ...(fileDate ? { fileDate } : {}) });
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
        setMessage(`ملف «${item.name}» غير موجود في حسابكِ. أعيدي إرفاقه.`);
        return;
      }
      await deliverFile(new Blob([blob], { type: blob.type || "application/octet-stream" }), item.name);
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
    <div className="rounded-xl border border-dashed p-3" data-takafu-attachments>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <p className="min-w-0 font-bold">
          {label} <span className="font-normal text-muted-foreground">({items.length})</span>
        </p>
        <input
          ref={input}
          id={inputId}
          type="file"
          multiple
          className="sr-only"
          aria-label={`اختيار ملفات بجميع الصيغ — ${label}`}
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (files.length > 0) void add(files);
          }}
        />
        <Button size="sm" disabled={busy} onClick={() => input.current?.click()}>
          <FileUp aria-hidden="true" />
          {busy ? "جارٍ الحفظ…" : "إرفاق ملفات"}
        </Button>
      </div>
      <div className="mt-2 grid gap-1">
        <Label htmlFor={`${inputId}-date`}>تاريخ الملفات الجديدة — {label}</Label>
        <Input id={`${inputId}-date`} type="date" value={fileDate} onChange={(e) => setFileDate(e.target.value)} disabled={busy} />
        <p className="text-xs text-muted-foreground">اختاري التاريخ قبل الإرفاق؛ يمكن تركه فارغاً وتعديله من تفاصيل الملف لاحقاً.</p>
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
              ) : /\.(png|jpe?g|webp|gif|bmp|tiff?|heic|heif|avif)$/i.test(item.name) ? (
                <ImageIcon className="size-5 shrink-0 text-primary" aria-hidden="true" />
              ) : (
                <File className="size-5 shrink-0 text-primary" aria-hidden="true" />
              )}
              <button
                type="button"
                className="min-w-0 truncate text-start font-medium underline-offset-4 hover:underline"
                aria-label={`فتح الملف ${item.name}`}
                onClick={() => void open(item)}
              >
                <bdi>{item.title || item.name}</bdi>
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
              <div className="col-span-full min-w-0 space-y-1">
                <p className="text-sm text-muted-foreground">تاريخ الملف: <bdi>{item.fileDate || "لم تختاري تاريخاً"}</bdi></p>
                {links?.[item.id] && (
                  <a href={links[item.id]} target="_blank" rel="noopener noreferrer" className="inline-block text-sm font-bold text-primary underline-offset-4 hover:underline" aria-label={`فتح ${item.name} في Drive`}>
                    فتح في Drive
                  </a>
                )}
                <AttachmentDetails item={item} onSave={onAdd} />
              </div>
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
        جميع الصيغ مقبولة: مستندات، صور، عروض، جداول، صوت، فيديو وملفات مضغوطة. تُحفظ الملفات الأصلية في حسابكِ الخاص، بحد أقصى {MAX_PDF_MB} ميغابايت للملف؛ الإرفاق لا يقرأ المحتوى أو يعبّئ الحقول تلقائياً.
      </p>
    </div>
  );
}
