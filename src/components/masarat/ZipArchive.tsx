import { useRef, useState } from "react";
import { FileArchive, Save } from "lucide-react";

import { Button } from "@/components/ui/button";
import { CASE_FORMS } from "@/lib/masarat/caseForms";
import { addAttachment } from "@/lib/masarat/logic";
import { saveFile } from "@/lib/masarat/files";
import { TEACHER_FILES_ID } from "@/lib/masarat/tools";
import { MAX_ZIP_FILE_MB, parseZip, readZipEntry, suggestZipTarget, toArrayBuffer } from "@/lib/masarat/zip";
import type { ZipEntry, ZipProblem } from "@/lib/masarat/zip";
import type { AppState, Attachment } from "@/lib/masarat/types";
import { Picker, Section } from "./parts";

type Update = (fn: (s: AppState) => AppState) => void;

interface Row {
  entry: ZipEntry;
  ownerId: string;
  slot: string;
  reason: string;
}

const FORM_OPTIONS = CASE_FORMS.map((form) => ({ value: form.id, label: `نموذج (${form.number}) ${form.title}` }));

const MIMES: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  heic: "image/heic",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  txt: "text/plain",
  csv: "text/csv",
  mp3: "audio/mpeg",
  mp4: "video/mp4",
};

function mimeOf(name: string): string {
  return MIMES[name.split(".").pop()?.toLowerCase() ?? ""] ?? "application/octet-stream";
}

function sizeLabel(bytes: number): string {
  return bytes >= 1_048_576 ? `${(bytes / 1_048_576).toFixed(1)} م.ب` : `${Math.max(1, Math.round(bytes / 1024))} ك.ب`;
}

function problemText(problem: ZipProblem, name: string): string {
  if (problem === "empty") return `الملف «${name}» فارغ.`;
  if (problem === "not-zip") return `«${name}» ليس ملفاً مضغوطة بصيغة ZIP معروفة.`;
  if (problem === "zip64") return `«${name}» يستخدم صيغة ZIP64 للملفات الكبيرة جداً؛ اقسّمية إلى ملفات أصغر.`;
  return `تعذّر قراءة فهرس «${name}»؛ الملف تالف أو ناقص.`;
}

/** فتح ملف مضغوط على جهاز المعلمة وتوزيع محتواه على مواضعه بعد مراجعتها. */
export function ZipArchive({ state, update }: { state: AppState; update: Update }) {
  const input = useRef<HTMLInputElement>(null);
  const [bytes, setBytes] = useState<Uint8Array | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");

  const open = async (file: File) => {
    setMessage(null);
    setRows([]);
    setBytes(null);
    const data = new Uint8Array(await file.arrayBuffer());
    const read = parseZip(data);
    if (read.problem) {
      setMessage(problemText(read.problem, file.name));
      return;
    }
    const files = read.entries.filter((entry) => !entry.directory);
    if (files.length === 0) {
      setMessage(`الملف المضغوط «${file.name}» لا يحتوي ملفات.`);
      return;
    }
    setBytes(data);
    setRows(files.map((entry) => ({ entry, ...suggestZipTarget(state, entry.name) })));
  };

  const setOwner = (row: Row, ownerId: string) => {
    setRows((list) =>
      list.map((item) =>
        item === row
          ? { ...item, ownerId, slot: ownerId === TEACHER_FILES_ID ? "files" : item.slot === "files" ? "" : item.slot }
          : item,
      ),
    );
  };

  const setSlot = (row: Row, slot: string) => {
    setRows((list) => list.map((item) => (item === row ? { ...item, slot } : item)));
  };

  const save = async () => {
    if (!bytes) return;
    setBusy(true);
    const notes: string[] = [];
    const saved: string[] = [];
    const kept: Row[] = [];
    let index = 0;
    for (const row of rows) {
      index += 1;
      setProgress(`جارٍ الحفظ ${index} من ${rows.length}…`);
      if (!row.ownerId || !row.slot) {
        notes.push(`«${row.entry.name}» بلا موضع محدد.`);
        kept.push(row);
        continue;
      }
      if (row.entry.size > MAX_ZIP_FILE_MB * 1024 * 1024) {
        notes.push(`«${row.entry.name}» أكبر من ${MAX_ZIP_FILE_MB} ميغابايت.`);
        kept.push(row);
        continue;
      }
      try {
        const data = await readZipEntry(bytes, row.entry);
        const id = `f-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        await saveFile(id, new Blob([toArrayBuffer(data)], { type: mimeOf(row.entry.name) }));
        const attachment: Attachment = { id, name: row.entry.name, size: data.byteLength, addedAt: new Date().toISOString() };
        update((s) => addAttachment(s, row.ownerId, row.slot, attachment));
        saved.push(row.entry.name);
      } catch {
        notes.push(`تعذّر فتح «${row.entry.name}» من الملف المضغوط.`);
        kept.push(row);
      }
    }
    setRows(kept);
    setProgress("");
    setBusy(false);
    if (kept.length === 0) setBytes(null);
    setMessage([...(saved.length > 0 ? [`حُفظ ${saved.length} ملفاً في مواضعها.`] : []), ...notes].join(" "));
  };

  const ownerOptions = [
    { value: "", label: "لم تُحدَّد" },
    ...state.students.map((student) => ({ value: student.id, label: `${student.name} — ${student.grade}` })),
    { value: TEACHER_FILES_ID, label: "ملفات المعلمة" },
  ];

  const slotOptionsFor = (ownerId: string) =>
    ownerId === TEACHER_FILES_ID
      ? [{ value: "files", label: "ملفات المعلمة العامة" }]
      : [{ value: "", label: "لم يُحدَّد" }, ...FORM_OPTIONS, { value: "plans", label: "ملفات الخطة" }];

  const ready = rows.filter((row) => row.ownerId && row.slot).length;

  return (
    <Section
      icon="🗜️"
      title="ملف مضغوط: فتح وتوزيع"
      sub
      action={
        <Button size="sm" disabled={busy} onClick={() => input.current?.click()}>
          <FileArchive aria-hidden="true" />
          اختيار ملف مضغوط
        </Button>
      }
    >
      <input
        ref={input}
        type="file"
        accept=".zip,application/zip,application/x-zip-compressed"
        className="sr-only"
        aria-label="اختيار ملف مضغوط لفتحه وتوزيع محتواه"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void open(file);
        }}
      />
      <p className="text-sm text-muted-foreground">
        يُفتح الملف المضغوط على جهازكِ فقط، وتُعرض محتوياته هنا مع الموضع المقترح لكل ملف. لا يُحفظ شيء حتى
        تراجعِ القائمة وتضغطي «حفظ الملفات في مواضعها». الملف المضغوط نفسه لا يُرفق.
      </p>

      {rows.length > 0 && (
        <ul className="mt-3 space-y-3">
          {rows.map((row) => (
            <li key={row.entry.name} className="rounded-xl border bg-card p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <bdi className="min-w-0 font-bold">{row.entry.name}</bdi>
                <span className="text-sm text-muted-foreground">{sizeLabel(row.entry.size)}</span>
              </div>
              {row.entry.encrypted && (
                <p className="mt-1 text-sm font-medium text-destructive">هذا الملف محمي بكلمة مرور؛ لا يمكن فتحه.</p>
              )}
              {row.entry.nameUncertain && (
                <p className="mt-1 text-sm font-medium text-destructive">
                  اسم الملف مكتوب بترميز غير عربي؛ قد يحتاج تصحيحاً قبل الحفظ.
                </p>
              )}
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <div>
                  <Picker
                    label="الطالبة صاحبة الملف"
                    value={row.ownerId}
                    onChange={(value) => setOwner(row, value)}
                    options={ownerOptions}
                    placeholder="لم تُحدَّد"
                    searchable
                  />
                </div>
                <div>
                  <Picker
                    label="موضع الحفظ"
                    value={row.slot}
                    onChange={(value) => setSlot(row, value)}
                    options={slotOptionsFor(row.ownerId)}
                    placeholder="لم يُحدَّد"
                    searchable
                  />
                </div>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{row.reason}</p>
            </li>
          ))}
        </ul>
      )}

      {rows.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button disabled={busy || ready === 0} onClick={() => void save()}>
            <Save aria-hidden="true" />
            {busy ? progress : `حفظ الملفات في مواضعها (${ready})`}
          </Button>
          <Button variant="outline" disabled={busy} onClick={() => { setRows([]); setBytes(null); setMessage(null); }}>
            إلغاء
          </Button>
        </div>
      )}

      {message && (
        <p role="status" className="mt-3 text-sm font-medium text-primary">
          {message}
        </p>
      )}
    </Section>
  );
}
