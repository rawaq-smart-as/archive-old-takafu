import { MessageSquarePlus } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { REVIEW_COMMENT_MAX, REVIEW_NAME_MAX, reviewCommentProblem } from "@/lib/masarat/teamRules";
import type { ReviewApi } from "@/lib/masarat/teamRules";
import { SECTIONS, isSectionId } from "@/lib/masarat/tools";
import type { SectionId } from "@/lib/masarat/tools";
import type { AppState, CloudApi } from "@/lib/masarat/types";

import { MasaratApp } from "./MasaratApp";

const CLOSED = "رابط التقييم لا يحفظ ولا يسجّل الدخول.";

/** رابط التقييم بلا حساب: لا دخول ولا حفظ ولا استرجاع. */
const NO_CLOUD: CloudApi = {
  ready: true,
  email: null,
  signIn: async () => CLOSED,
  signUp: async () => ({ error: CLOSED, confirm: false }),
  google: async () => CLOSED,
  emailLink: async () => CLOSED,
  signOut: async () => undefined,
  latest: async () => null,
  load: async () => null,
  save: async () => ({ error: CLOSED, missing: 0 }),
  restore: async () => ({ error: CLOSED }),
};

function CommentBox({ api, token, section }: { api: ReviewApi; token: string; section: string }) {
  const [open, setOpen] = useState(false);
  const [reviewer, setReviewer] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ kind: "ok" | "bad"; text: string } | null>(null);

  const send = async () => {
    const problem = reviewCommentProblem(reviewer, body);
    if (problem) {
      setNote({ kind: "bad", text: problem });
      return;
    }
    setBusy(true);
    setNote(null);
    const error = await api.comment(token, reviewer, section, body).catch(() => "تعذّر إرسال التعليق. تأكدي من الإنترنت ثم أعيدي المحاولة.");
    setBusy(false);
    if (error) {
      setNote({ kind: "bad", text: error });
      return;
    }
    setBody("");
    setNote({ kind: "ok", text: "وصل تعليقكِ إلى المعلمة. شكراً لكِ." });
  };

  return (
    <div className="no-print border-b bg-accent px-4 py-2 text-sm text-accent-foreground md:ms-52">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <p className="min-w-0 font-bold">
          نسخة للاطلاع والتقييم: تصفّحي كل الأقسام بحرية؛ أي تغيير تجرينه هنا لا يُحفظ ولا يصل إلى ملفات المعلمة.
        </p>
        <Button type="button" size="sm" className="shrink-0 gap-1" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
          <MessageSquarePlus className="size-4" aria-hidden="true" />
          {open ? "إخفاء التعليق" : "أضيفي تعليقاً"}
        </Button>
      </div>
      {open && (
        <div className="mt-3 space-y-3 rounded-xl border bg-card p-3 text-card-foreground">
          <p className="text-muted-foreground">تعليقكِ على قسم «{section}» يصل إلى المعلمة وحدها.</p>
          <div>
            <Label htmlFor="review-name">اسمكِ أو صفتكِ</Label>
            <Input id="review-name" value={reviewer} maxLength={REVIEW_NAME_MAX} onChange={(e) => setReviewer(e.target.value)} className="mt-1" />
          </div>
          <div>
            <Label htmlFor="review-body">التعليق</Label>
            <Textarea id="review-body" value={body} maxLength={REVIEW_COMMENT_MAX} rows={4} onChange={(e) => setBody(e.target.value)} className="mt-1" />
          </div>
          <Button type="button" disabled={busy} onClick={() => void send()}>إرسال التعليق</Button>
          {note && (
            <p role={note.kind === "bad" ? "alert" : "status"} className={note.kind === "bad" ? "font-bold text-destructive" : "font-bold text-primary"}>
              {note.text}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

/** صفحة رابط التقييم: المنصة كاملة للاطلاع، مع تعليق يصل إلى صاحبتها؛ لا حفظ ولا تعديل لبياناتها. */
export function ReviewPage({ api, token, view, onView }: {
  api: ReviewApi;
  token: string;
  view?: string | undefined;
  onView: (view: SectionId) => void;
}) {
  const [state, setState] = useState<AppState | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    setState(undefined);
    setFailed(false);
    void api.load(token).then((loaded) => live && setState(loaded)).catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [api, token]);

  if (failed)
    return <p role="alert" className="flex min-h-screen items-center justify-center px-4 text-center text-lg">تعذّر فتح رابط التقييم الآن. تأكدي من الإنترنت ثم أعيدي فتح الرابط.</p>;
  if (state === undefined)
    return <p role="status" className="flex min-h-screen items-center justify-center text-lg text-muted-foreground">جارٍ فتح المنصة للتقييم…</p>;
  if (state === null)
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-2 px-4 text-center">
        <h1 className="text-xl font-extrabold">رابط التقييم غير متاح</h1>
        <p className="text-muted-foreground">انتهت مدة هذا الرابط أو أوقفته صاحبته. اطلبي منها رابطاً جديداً.</p>
      </main>
    );
  const section = isSectionId(view) ? view : "home";
  const label = SECTIONS.find((item) => item.id === section)?.label ?? "الرئيسية";
  return (
    <>
      <CommentBox api={api} token={token} section={label} />
      <MasaratApp cloud={NO_CLOUD} review={state} view={view} onView={onView} />
    </>
  );
}
