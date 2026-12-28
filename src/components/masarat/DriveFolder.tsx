import { ExternalLink, FolderOpen, UploadCloud } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import type { DriveApi, DriveFolderInfo } from "@/lib/masarat/drive";
import type { Attachment, Student } from "@/lib/masarat/types";

import { Section } from "./parts";

/** مجلد Drive الخاص بالطالبة: زر فتحه، وحفظ نسخ من تقاريرها فيه مع رابط كل تقرير. لا يخزّن شيئاً في المنصة. */
export function DriveFolder({
  student,
  reports,
  drive,
  onLinks,
}: {
  student: Student;
  reports: Attachment[];
  drive: DriveApi;
  onLinks: (links: Record<string, string>) => void;
}) {
  const api = useRef(drive);
  api.current = drive;
  const report = useRef(onLinks);
  report.current = onLinks;
  const [info, setInfo] = useState<DriveFolderInfo | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    setInfo(null);
    report.current({});
    api.current
      .folder(student.id)
      .then((found) => {
        if (!live) return;
        setInfo(found);
        report.current(found?.links ?? {});
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [student.id]);

  if (!info) return null;
  const pending = reports.filter((item) => !info.links[item.id]);

  const sync = async () => {
    setBusy(true);
    setMessage(null);
    const links = { ...info.links };
    const failed: string[] = [];
    let done = 0;
    for (const item of pending) {
      setProgress(`جارٍ حفظ ${done + 1} من ${pending.length}…`);
      try {
        links[item.id] = await api.current.sync(student.id, item.id, item.name);
        done += 1;
        setInfo({ ...info, links: { ...links } });
        report.current({ ...links });
      } catch (cause) {
        failed.push(`«${item.title || item.name}»: ${cause instanceof Error ? cause.message : "تعذّر الحفظ."}`);
      }
    }
    setProgress(null);
    setBusy(false);
    setMessage(
      failed.length > 0
        ? `حُفظ ${done} من ${pending.length}. ${failed.join(" ")}`
        : `حُفظت ${done} من التقارير في مجلد Drive. الملفات الأصلية باقية في حسابكِ على المنصة.`,
    );
  };

  return (
    <Section icon="📁" tone="blue" title={`مجلد Drive — ${student.name}`} badge={`${reports.length - pending.length} من ${reports.length} تقرير`}>
      <div className="grid gap-3" data-takafu-drive>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild>
            <a href={info.url} target="_blank" rel="noopener noreferrer">
              <FolderOpen aria-hidden="true" />
              فتح مجلد Drive
            </a>
          </Button>
          <Button type="button" variant="outline" disabled={busy || pending.length === 0 || !info.restricted} onClick={() => void sync()}>
            <UploadCloud aria-hidden="true" />
            {busy ? (progress ?? "جارٍ الحفظ…") : pending.length === 0 ? "كل التقارير محفوظة في Drive" : `حفظ التقارير في Drive (${pending.length})`}
          </Button>
        </div>
        {info.restricted ? (
          <p className="text-sm text-muted-foreground">المجلد مقيّد: لا يفتحه إلا حسابكِ في Google. الحفظ يضع نسخة من تقارير نماذج ملف الحالة فقط، ولا ينقل أو يحذف شيئاً من المنصة.</p>
        ) : (
          <p role="alert" className="text-sm font-medium text-destructive">المجلد مشارك مع آخرين في Drive، لذلك أُوقف الحفظ فيه. اجعلي مشاركته «مقيّد» من Drive ثم أعيدي فتح الصفحة.</p>
        )}
        {reports.length > 0 && (
          <ul className="space-y-1.5">
            {reports.map((item) => {
              const link = info.links[item.id];
              return (
                <li key={item.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg bg-muted px-2 py-1.5">
                  <bdi className="min-w-0 truncate font-medium">{item.title || item.name}</bdi>
                  {link ? (
                    <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1 text-sm font-bold text-primary underline-offset-4 hover:underline" aria-label={`فتح ${item.title || item.name} في Drive`}>
                      <ExternalLink aria-hidden="true" className="size-4" />
                      فتح في Drive
                    </a>
                  ) : (
                    <span className="shrink-0 text-sm text-muted-foreground">لم يُحفظ في Drive بعد</span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {message && <p role="status" className="text-sm font-medium">{message}</p>}
      </div>
    </Section>
  );
}
