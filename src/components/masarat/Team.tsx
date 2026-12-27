import { Link } from "@tanstack/react-router";
import { NO_GOOGLE_HERE, useGoogleSignIn } from "./host";
import { Copy, Eye, LogOut, Printer, ShieldCheck, XCircle } from "lucide-react";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { attendanceRows } from "@/lib/masarat/logic";
import {
  REVIEW_DAYS,
  REVIEW_STATE_LABEL,
  ROLE_LABEL,
  STATE_LABEL,
  reviewLink,
  reviewLinkState,
  invitableTypes,
  inviteLink,
  inviteState,
} from "@/lib/masarat/teamRules";
import type {
  Invitation,
  InvitePreview,
  InviteType,
  Membership,
  ReviewComment,
  ReviewLink,
  ReviewOwnerApi,
  TeacherCopy,
  TeamApi,
  TeamRole,
} from "@/lib/masarat/teamRules";
import { SUBJECTS } from "@/lib/masarat/types";
import type { AppState, Lesson, Student } from "@/lib/masarat/types";

import { OrderGameCard, QuizGame } from "./Games";
import { Lab3D } from "./Lab";
import { ExplainCard, ReadingCard } from "./LessonContent";
import { Picker, Section } from "./parts";

const FIELD = "mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm";

function Shell({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto min-h-screen w-full max-w-4xl space-y-4 bg-background px-3 py-5 sm:px-6">
      <header className="no-print grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h1 className="min-w-0 text-xl font-extrabold sm:text-2xl">{title}</h1>
        <Link to="/" className="shrink-0 rounded-md border border-input px-3 py-2 text-sm font-bold hover:bg-accent">
          المنصة
        </Link>
      </header>
      {children}
    </main>
  );
}

function Note({ kind, children }: { kind: "ok" | "bad"; children: ReactNode }) {
  return (
    <p role={kind === "bad" ? "alert" : "status"} className={kind === "bad" ? "text-sm font-bold text-destructive" : "text-sm font-bold text-primary"}>
      {children}
    </p>
  );
}

function GoogleLogo() {
  return (
    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

/** الدخول أو إنشاء حساب بكلمة مرور وتحقق بالبريد؛ returnPath صفحة العودة بعد التأكيد. */
function AccountForm({ api, returnPath }: { api: TeamApi; returnPath: string }) {
  const [mail, setMail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ kind: "ok" | "bad"; text: string } | null>(null);
  const googleHere = useGoogleSignIn();

  const run = async (mode: "in" | "up" | "google" | "link") => {
    if (mode === "link" && !/^\S+@\S+\.\S+$/.test(mail.trim())) {
      setNote({ kind: "bad", text: "اكتبي بريدكِ أولاً ثم أرسلي الرابط." });
      return;
    }
    if (mode !== "google" && mode !== "link" && (!/^\S+@\S+\.\S+$/.test(mail.trim()) || password.length < 8)) {
      setNote({ kind: "bad", text: "اكتبي بريداً صحيحاً وكلمة مرور من 8 أحرف على الأقل." });
      return;
    }
    setBusy(true);
    setNote(null);
    try {
      if (mode === "google") {
        const error = await api.google(returnPath);
        if (error) setNote({ kind: "bad", text: error });
      } else if (mode === "link") {
        const error = await api.emailLink(mail.trim(), returnPath);
        if (error) setNote({ kind: "bad", text: error });
        else setNote({ kind: "ok", text: "أرسلنا لكِ رابطاً إلى بريدكِ. افتحيه وسيفتح حسابكِ مباشرة دون كلمة مرور." });
      } else if (mode === "in") {
        const error = await api.signIn(mail.trim(), password);
        if (error) setNote({ kind: "bad", text: error });
      } else {
        const result = await api.signUp(mail.trim(), password, returnPath);
        if (result.error) setNote({ kind: "bad", text: result.error });
        else if (result.confirm)
          setNote({ kind: "ok", text: "أرسلنا رسالة تحقق إلى بريدكِ. افتحيها واضغطي الرابط لتعودي إلى هذه الصفحة." });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="team-mail">البريد الإلكتروني</Label>
          <Input id="team-mail" type="email" dir="ltr" autoComplete="email" value={mail} onChange={(e) => setMail(e.target.value)} className="mt-1" />
        </div>
        <div>
          <Label htmlFor="team-pass">كلمة المرور</Label>
          <Input id="team-pass" type="password" dir="ltr" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1" />
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={busy} onClick={() => void run("in")}>تسجيل الدخول</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={() => void run("up")}>إنشاء حساب جديد</Button>
        {googleHere && (
          <Button type="button" variant="outline" disabled={busy} onClick={() => void run("google")} className="gap-2 bg-white text-[#1f1f1f] hover:bg-white/90">
            <GoogleLogo />
            المتابعة بحساب Google
          </Button>
        )}
      </div>
      <div className="border-t pt-3">
        <p className="text-sm leading-relaxed text-muted-foreground">بدون كلمة مرور: أرسلي رابطاً إلى بريدكِ يفتح حسابكِ مباشرة.</p>
        <Button type="button" variant="outline" className="mt-2" disabled={busy} onClick={() => void run("link")}>
          أرسلي لي رابط دخول إلى بريدي
        </Button>
      </div>
      {!googleHere && <p className="text-sm leading-relaxed text-muted-foreground">{NO_GOOGLE_HERE}</p>}
      {note && <Note kind={note.kind}>{note.text}</Note>}
    </div>
  );
}

function day(iso: string | null): string {
  return iso ? iso.slice(0, 10) : "—";
}

/** إدارة الدعوات: توليد رابط، نسخه، عرض حالته وإلغاؤه. */
function InvitationsManager({ api, role }: { api: TeamApi; role: TeamRole }) {
  const types = invitableTypes(role);
  const [list, setList] = useState<Invitation[] | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [type, setType] = useState<InviteType>(types[0] ?? "student");
  const [days, setDays] = useState(7);
  const [studentRef, setStudentRef] = useState("");
  const [inviteNote, setInviteNote] = useState("");
  const [inviteMail, setInviteMail] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ kind: "ok" | "bad"; text: string } | null>(null);

  useEffect(() => {
    let live = true;
    void api.invitations().then((rows) => live && setList(rows)).catch(() => live && setNote({ kind: "bad", text: "تعذّر تحميل الدعوات. أعيدي فتح الصفحة." }));
    void api.myStudents().then((rows) => live && setStudents(rows)).catch(() => undefined);
    return () => {
      live = false;
    };
  }, [api]);

  const copy = async (token: string) => {
    try {
      await navigator.clipboard.writeText(inviteLink(window.location.origin, token));
      setNote({ kind: "ok", text: "نُسخ رابط الدعوة." });
    } catch {
      setNote({ kind: "bad", text: "تعذّر النسخ. انسخي الرابط الظاهر يدوياً." });
    }
  };

  const create = async () => {
    setBusy(true);
    setNote(null);
    const chosen = students.find((student) => student.id === studentRef);
    const result = await api.createInvitation(type, days, type === "student" ? (chosen ?? null) : null, type === "student" ? (chosen?.name ?? "") : inviteNote.trim(), inviteMail.trim());
    setBusy(false);
    if ("error" in result) {
      setNote({ kind: "bad", text: result.error });
      return;
    }
    setList((rows) => [result, ...(rows ?? [])]);
    setInviteNote("");
    setInviteMail("");
    setNote({ kind: "ok", text: "أُنشئ رابط الدعوة؛ انسخيه وأرسليه لصاحبته فقط." });
  };

  const revoke = async (id: string) => {
    const error = await api.revoke(id);
    if (error) {
      setNote({ kind: "bad", text: error });
      return;
    }
    setList((rows) => (rows ?? []).map((row) => (row.id === id ? { ...row, status: "revoked" } : row)));
    setNote({ kind: "ok", text: "أُلغيت الدعوة ولم يعد رابطها يعمل." });
  };

  const now = new Date();
  return (
    <Section icon="✉️" title="إدارة الدعوات">
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="invite-type">نوع الدعوة</Label>
            <Picker id="invite-type" className={FIELD} value={type} onChange={(next) => setType(next as InviteType)} options={types.map((item) => ({ value: item, label: ROLE_LABEL[item] }))} />
          </div>
          <div>
            <Label htmlFor="invite-days">مدة صلاحية الرابط</Label>
            <Picker id="invite-days" className={FIELD} value={String(days)} onChange={(next) => setDays(Number(next))} options={[1, 3, 7, 14, 30].map((count) => ({ value: String(count), label: count === 1 ? "يوم واحد" : `${count} يوماً` }))} />
          </div>
          {type === "student" ? (
            <div className="sm:col-span-2">
              <Label htmlFor="invite-student">الطالبة</Label>
              <Picker id="invite-student" className={FIELD} value={studentRef} onChange={setStudentRef} placeholder="اختاري الطالبة" options={students.map((student) => ({ value: student.id, label: student.name }))} />
              {students.length === 0 && (
                <p className="mt-1 text-sm text-muted-foreground">تظهر طالباتكِ هنا بعد حفظ نسختكِ في السحابة من «التخزين والسحابة».</p>
              )}
            </div>
          ) : (
            <div className="sm:col-span-2">
              <Label htmlFor="invite-note">ملاحظة لكِ (مثل اسم المدعوّة)</Label>
              <Input id="invite-note" value={inviteNote} maxLength={200} onChange={(e) => setInviteNote(e.target.value)} className="mt-1" />
            </div>
          )}
          <div className="sm:col-span-2">
            <Label htmlFor="invite-mail">بريد المدعوّة (اختياري: يقصر الدعوة على هذا البريد)</Label>
            <Input id="invite-mail" type="email" dir="ltr" value={inviteMail} maxLength={254} onChange={(e) => setInviteMail(e.target.value)} className="mt-1" />
          </div>
        </div>
        <Button type="button" disabled={busy || (type === "student" && !studentRef)} onClick={() => void create()}>
          توليد رابط دعوة
        </Button>
        {note && <Note kind={note.kind}>{note.text}</Note>}
        {list === null ? (
          <p className="text-sm text-muted-foreground">جارٍ تحميل الدعوات…</p>
        ) : list.length === 0 ? (
          <p className="text-sm text-muted-foreground">لا توجد دعوات بعد.</p>
        ) : (
          <ul className="space-y-2" aria-label="الدعوات">
            {list.map((row) => {
              const state = inviteState(row.status, row.expiresAt, now);
              return (
                <li key={row.id} className="grid grid-cols-[minmax(0,1fr)] gap-2 rounded-xl border bg-card p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <div className="min-w-0 space-y-1">
                    <p className="font-bold">
                      {ROLE_LABEL[row.type]}
                      {row.note && <span className="font-normal text-muted-foreground"> — {row.note}</span>}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      الحالة: <strong>{STATE_LABEL[state]}</strong> · تنتهي {day(row.expiresAt)}
                    </p>
                    {state === "active" && (
                      <p dir="ltr" className="truncate text-xs text-muted-foreground">{inviteLink(window.location.origin, row.token)}</p>
                    )}
                  </div>
                  {state === "active" && (
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" size="sm" variant="outline" className="gap-1" onClick={() => void copy(row.token)}>
                        <Copy className="size-4" aria-hidden="true" />
                        نسخ الرابط
                      </Button>
                      <Button type="button" size="sm" variant="outline" className="gap-1" onClick={() => void revoke(row.id)}>
                        <XCircle className="size-4" aria-hidden="true" />
                        إلغاء
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Section>
  );
}

/** تقرير طالبة واحدة للاطلاع: حصصها وحضورها كما حفظتها معلمتها، بلا مقارنة بغيرها. */
function StudentReport({ state, student }: { state: AppState; student: Student }) {
  const sessions = (state.tools.records["sessions"] ?? [])
    .filter((record) => record.studentId === student.id)
    .sort((a, b) => (a.values["date"] ?? "").localeCompare(b.values["date"] ?? ""));
  const attendance = attendanceRows(state, student.id);
  return (
    <div className="report rounded-2xl border bg-card p-4">
      <h1>ملف الطالبة: {student.name}</h1>
      <p className="text-sm">الصف: {student.grade}</p>
      <h2>الحصص المنفذة ({sessions.length})</h2>
      {sessions.length === 0 ? (
        <p className="text-sm">لا توجد حصص مسجلة.</p>
      ) : (
        <table>
          <thead>
            <tr><th>التاريخ</th><th>المادة</th><th>الدرس أو المهارة</th><th>التقييم</th></tr>
          </thead>
          <tbody>
            {sessions.map((record) => (
              <tr key={record.id}>
                <td>{record.values["date"] || "—"}</td>
                <td>{record.values["subject"] || "—"}</td>
                <td>{record.values["lesson"] || "—"}</td>
                <td>{record.values["outcome"] || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <h2>الحضور ({attendance.length})</h2>
      {attendance.length === 0 ? (
        <p className="text-sm">لا يوجد حضور مسجل.</p>
      ) : (
        <table>
          <thead>
            <tr><th>التاريخ</th><th>الحصة</th><th>المادة</th><th>الحالة</th></tr>
          </thead>
          <tbody>
            {attendance.map((record) => (
              <tr key={record.id}>
                <td>{record.values["date"]}</td>
                <td>{record.values["period"]}</td>
                <td>{record.values["subject"]}</td>
                <td>{record.values["status"]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

/** حساب الإشراف: اطلاع وتصدير PDF فقط على معلمات الجهة نفسها. */
function Supervision({ api }: { api: TeamApi }) {
  const [teachers, setTeachers] = useState<TeacherCopy[] | null>(null);
  const [teacherId, setTeacherId] = useState("");
  const [state, setState] = useState<AppState | null>(null);
  const [studentId, setStudentId] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    let live = true;
    void api.teachers().then((rows) => live && setTeachers(rows)).catch(() => live && setNote("تعذّر تحميل قائمة المعلمات."));
    return () => {
      live = false;
    };
  }, [api]);

  const open = async (id: string) => {
    setTeacherId(id);
    setState(null);
    setStudentId("");
    setNote("");
    if (!id) return;
    try {
      const next = await api.teacherState(id);
      if (!next) setNote("لم تحفظ هذه المعلمة نسخة في السحابة بعد.");
      setState(next);
    } catch {
      setNote("تعذّر فتح ملفات هذه المعلمة.");
    }
  };

  const student = state?.students.find((item) => item.id === studentId) ?? null;
  return (
    <div className="space-y-4">
      <div className="no-print space-y-4">
        <p className="flex items-center gap-2 rounded-xl border bg-card p-3 text-sm font-bold">
          <Eye className="size-5 shrink-0" aria-hidden="true" />
          حساب إشراف للاطلاع فقط: عرض وتصدير PDF، بلا تعديل أو حذف أو إرسال.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="sup-teacher">المعلمة</Label>
            <Picker
              id="sup-teacher"
              className={FIELD}
              value={teacherId}
              onChange={(next) => void open(next)}
              placeholder={teachers === null ? "جارٍ التحميل…" : "اختاري المعلمة"}
              options={(teachers ?? []).map((row) => ({
                value: row.teacherId,
                label: (row.fullName || "معلمة بلا اسم") + (row.savedAt ? ` — آخر حفظ ${day(row.savedAt)}` : " — لا نسخة بعد"),
              }))}
            />
          </div>
          <div>
            <Label htmlFor="sup-student">الطالبة</Label>
            <Picker id="sup-student" className={FIELD} value={studentId} disabled={!state} onChange={setStudentId} placeholder="اختاري الطالبة" options={(state?.students ?? []).map((item) => ({ value: item.id, label: item.name }))} />
          </div>
        </div>
        {note && <Note kind="bad">{note}</Note>}
        {student && (
          <Button type="button" variant="outline" className="gap-2" onClick={() => window.print()}>
            <Printer className="size-4" aria-hidden="true" />
            تصدير PDF
          </Button>
        )}
      </div>
      {state && student && <StudentReport state={state} student={student} />}
    </div>
  );
}

/** حساب الطالبة: دروسها وألعابها فقط، بلا خطط أو تقارير. */
function StudentHome({ api }: { api: TeamApi }) {
  const [lessons, setLessons] = useState<Lesson[] | null>(null);
  const [lessonId, setLessonId] = useState("");
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    void api.studentLessons().then((rows) => live && setLessons(rows)).catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [api]);

  const lesson = lessons?.find((item) => item.id === lessonId) ?? null;
  if (failed) return <Note kind="bad">تعذّر تحميل دروسكِ. أعيدي فتح الصفحة.</Note>;
  if (!lessons) return <p className="text-sm text-muted-foreground">جارٍ تحميل دروسكِ…</p>;
  return (
    <div className="space-y-4">
      <div>
        <Label htmlFor="my-lesson">دروسي</Label>
        <Picker id="my-lesson" className={FIELD} value={lessonId} onChange={setLessonId} placeholder="اختاري درساً" options={lessons.map((item) => ({ value: item.id, label: `${SUBJECTS[item.subject]?.name ?? ""} — ${item.title}` }))} />
      </div>
      {lesson && (
        <div key={lesson.id} className="space-y-4">
          <ReadingCard lesson={lesson} />
          <ExplainCard lesson={lesson} />
          {lesson.quiz.length > 0 && <QuizGame quiz={lesson.quiz} />}
          <OrderGameCard game={lesson.order} />
          <Lab3D lesson={lesson} />
        </div>
      )}
    </div>
  );
}

/** رابط التقييم: المنصة كاملة للإدارة والإشراف للاطلاع والتعليق دون حساب، بمدة وبإيقاف متى شاءت صاحبته. */
function ReviewLinks({ review }: { review: ReviewOwnerApi }) {
  const [list, setList] = useState<ReviewLink[] | null>(null);
  const [comments, setComments] = useState<ReviewComment[]>([]);
  const [days, setDays] = useState(7);
  const [linkNote, setLinkNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ kind: "ok" | "bad"; text: string } | null>(null);

  useEffect(() => {
    let live = true;
    void review.links().then((rows) => live && setList(rows)).catch(() => live && setNote({ kind: "bad", text: "تعذّر تحميل روابط التقييم. أعيدي فتح الصفحة." }));
    void review.comments().then((rows) => live && setComments(rows)).catch(() => undefined);
    return () => {
      live = false;
    };
  }, [review]);

  const create = async () => {
    setBusy(true);
    setNote(null);
    const result = await review.create(days, linkNote.trim());
    setBusy(false);
    if ("error" in result) {
      setNote({ kind: "bad", text: result.error });
      return;
    }
    setList((rows) => [result, ...(rows ?? [])]);
    setLinkNote("");
    setNote({ kind: "ok", text: "أُنشئ رابط التقييم؛ انسخيه وأرسليه للإدارة والإشراف." });
  };

  const copy = async (token: string) => {
    try {
      await navigator.clipboard.writeText(reviewLink(window.location.origin, token));
      setNote({ kind: "ok", text: "نُسخ رابط التقييم." });
    } catch {
      setNote({ kind: "bad", text: "تعذّر النسخ. انسخي الرابط الظاهر يدوياً." });
    }
  };

  const revoke = async (id: string) => {
    const error = await review.revoke(id);
    if (error) {
      setNote({ kind: "bad", text: error });
      return;
    }
    setList((rows) => (rows ?? []).map((row) => (row.id === id ? { ...row, status: "revoked" } : row)));
    setNote({ kind: "ok", text: "أُوقف الرابط ولم يعد يعرض شيئاً." });
  };

  const now = new Date();
  return (
    <Section icon="🔗" title="رابط تقييم المنصة للإدارة والإشراف">
      <div className="space-y-4">
        <p className="rounded-xl border bg-card p-3 text-sm">
          من يفتح هذا الرابط يرى منصتكِ كاملة كما حُفظت آخر مرة، ومنها أسماء الطالبات وخططهن، دون حساب ودون أي قدرة على التعديل، ويستطيع ترك تعليق لكِ.
          الرابط يمكن إعادة إرساله، فأرسليه لمن تثقين بها فقط، وأوقفيه من هنا فور انتهاء التقييم.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label htmlFor="review-days">مدة صلاحية الرابط</Label>
            <Picker id="review-days" className={FIELD} value={String(days)} onChange={(next) => setDays(Number(next))} options={REVIEW_DAYS.map((count) => ({ value: String(count), label: `${count} ${count <= 10 ? "أيام" : "يوماً"}` }))} />
          </div>
          <div>
            <Label htmlFor="review-note">ملاحظة لكِ (مثل: إدارة المدرسة)</Label>
            <Input id="review-note" value={linkNote} maxLength={200} onChange={(e) => setLinkNote(e.target.value)} className="mt-1" />
          </div>
        </div>
        <Button type="button" disabled={busy} onClick={() => void create()}>توليد رابط تقييم</Button>
        {note && <Note kind={note.kind}>{note.text}</Note>}
        {list === null ? (
          <p className="text-sm text-muted-foreground">جارٍ تحميل روابط التقييم…</p>
        ) : list.length === 0 ? (
          <p className="text-sm text-muted-foreground">لا توجد روابط تقييم بعد.</p>
        ) : (
          <ul className="space-y-2" aria-label="روابط التقييم">
            {list.map((row) => {
              const state = reviewLinkState(row.status, row.expiresAt, now);
              return (
                <li key={row.id} className="grid grid-cols-[minmax(0,1fr)] gap-2 rounded-xl border bg-card p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <div className="min-w-0 space-y-1">
                    <p className="font-bold">
                      رابط تقييم
                      {row.note && <span className="font-normal text-muted-foreground"> — {row.note}</span>}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      الحالة: <strong>{REVIEW_STATE_LABEL[state]}</strong> · ينتهي {day(row.expiresAt)}
                    </p>
                    {state === "active" && (
                      <p dir="ltr" className="truncate text-xs text-muted-foreground">{reviewLink(window.location.origin, row.token)}</p>
                    )}
                  </div>
                  {state === "active" && (
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" size="sm" variant="outline" className="gap-1" onClick={() => void copy(row.token)}>
                        <Copy className="size-4" aria-hidden="true" />
                        نسخ الرابط
                      </Button>
                      <Button type="button" size="sm" variant="outline" className="gap-1" onClick={() => void revoke(row.id)}>
                        <XCircle className="size-4" aria-hidden="true" />
                        إيقاف
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <div className="space-y-2">
          <h3 className="font-bold">تعليقات المقيّمات</h3>
          {comments.length === 0 ? (
            <p className="text-sm text-muted-foreground">لا توجد تعليقات بعد.</p>
          ) : (
            <ul className="space-y-2" aria-label="تعليقات المقيّمات">
              {comments.map((row) => (
                <li key={row.id} className="rounded-xl border bg-card p-3 text-sm">
                  <p className="font-bold">
                    {row.reviewer}
                    <span className="font-normal text-muted-foreground"> · {row.section || "المنصة"} · {day(row.createdAt)}</span>
                  </p>
                  <p className="mt-1 whitespace-pre-wrap">{row.body}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Section>
  );
}

function useMembership(api: TeamApi): { member: Membership | null | undefined; failed: boolean; reload: () => void } {
  const [member, setMember] = useState<Membership | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);
  const [tick, setTick] = useState(0);
  const { email, ready } = api;
  useEffect(() => {
    if (!ready) return;
    if (!email) {
      setMember(null);
      return;
    }
    let live = true;
    setMember(undefined);
    setFailed(false);
    void api.membership().then((row) => live && setMember(row)).catch(() => {
      if (!live) return;
      setFailed(true);
      setMember(null);
    });
    return () => {
      live = false;
    };
  }, [api, email, ready, tick]);
  return { member, failed, reload: () => setTick((value) => value + 1) };
}

function Identity({ api, member }: { api: TeamApi; member: Membership | null }) {
  return (
    <div className="no-print grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border bg-card p-3">
      <div className="min-w-0 text-sm">
        {member && (
          <p className="font-bold">
            <ShieldCheck className="me-1 inline size-4" aria-hidden="true" />
            {member.tenantName} · {ROLE_LABEL[member.role]}
          </p>
        )}
        <p dir="ltr" className="truncate text-start text-muted-foreground">{api.email}</p>
      </div>
      <Button type="button" size="sm" variant="outline" className="shrink-0 gap-1" onClick={() => void api.signOut()}>
        <LogOut className="size-4" aria-hidden="true" />
        خروج
      </Button>
    </div>
  );
}

/** صفحة «الجهة والدعوات»: تعرض لكل دور ما يحق له فقط. */
export function TeamPage({ api, review }: { api: TeamApi; review?: ReviewOwnerApi }) {
  const { member, failed, reload } = useMembership(api);
  const [name, setName] = useState("");
  const [fullName, setFullName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const create = async () => {
    setBusy(true);
    setError("");
    const problem = await api.createTenant(name.trim(), fullName.trim());
    setBusy(false);
    if (problem) setError(problem);
    else reload();
  };

  if (!api.ready || (api.email && member === undefined))
    return <Shell title="الجهة والدعوات"><p className="text-sm text-muted-foreground">جارٍ التحميل…</p></Shell>;
  if (!api.email)
    return (
      <Shell title="الجهة والدعوات">
        <Section icon="🔐" title="الدخول إلى حسابكِ">
          <p className="mb-3 text-sm text-muted-foreground">سجّلي الدخول لإدارة جهتكِ ودعواتها. إن وصلتكِ دعوة فافتحي رابطها مباشرة.</p>
          <AccountForm api={api} returnPath="/team" />
        </Section>
      </Shell>
    );
  if (failed)
    return (
      <Shell title="الجهة والدعوات">
        <Identity api={api} member={null} />
        <Note kind="bad">تعذّر قراءة بيانات جهتكِ. أعيدي فتح الصفحة.</Note>
      </Shell>
    );
  if (!member)
    return (
      <Shell title="الجهة والدعوات">
        <Identity api={api} member={null} />
        <Section icon="🏫" title="إنشاء جهة جديدة">
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              حسابكِ غير مرتبط بجهة. أنشئي جهتكِ (مدرسة أو إدارة) لتصبحي مديرتها، أو افتحي رابط الدعوة الذي وصلكِ للانضمام إلى جهة قائمة.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="tenant-name">اسم الجهة</Label>
                <Input id="tenant-name" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label htmlFor="tenant-owner">اسمكِ</Label>
                <Input id="tenant-owner" value={fullName} maxLength={120} onChange={(e) => setFullName(e.target.value)} className="mt-1" />
              </div>
            </div>
            <Button type="button" disabled={busy || !name.trim()} onClick={() => void create()}>إنشاء الجهة</Button>
            {error && <Note kind="bad">{error}</Note>}
          </div>
        </Section>
        {review && <ReviewLinks review={review} />}
      </Shell>
    );
  return (
    <Shell title={member.role === "student" ? "دروسي" : "الجهة والدعوات"}>
      <Identity api={api} member={member} />
      {member.role === "supervisor" && <Supervision api={api} />}
      {member.role === "student" && <StudentHome api={api} />}
      {(member.role === "admin" || member.role === "teacher") && (
        <>
          <p className="rounded-xl border bg-card p-3 text-sm">
            طالباتكِ ودروسكِ وتقاريركِ خاصة بحسابكِ وحدكِ؛ لا تراها معلمة أخرى، وتطّلع عليها مشرفة جهتكِ فقط دون تعديل.
          </p>
          <InvitationsManager api={api} role={member.role} />
          {review && <ReviewLinks review={review} />}
        </>
      )}
    </Shell>
  );
}

/** صفحة قبول الدعوة: الجهة والدور، ثم الحساب والتحقق بالبريد، ثم الاسم والربط. */
export function InvitePage({ api, token }: { api: TeamApi; token: string }) {
  const [preview, setPreview] = useState<InvitePreview | null | undefined>(undefined);
  const [fullName, setFullName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [joined, setJoined] = useState<TeamRole | null>(null);

  useEffect(() => {
    let live = true;
    void api.preview(token).then((row) => live && setPreview(row)).catch(() => live && setPreview(null));
    return () => {
      live = false;
    };
  }, [api, token]);

  const accept = async () => {
    if (!fullName.trim()) {
      setError("اكتبي اسمكِ أولاً.");
      return;
    }
    setBusy(true);
    setError("");
    const result = await api.accept(token, fullName.trim());
    setBusy(false);
    if ("error" in result) setError(result.error);
    else setJoined(result.role);
  };

  if (preview === undefined || !api.ready)
    return <Shell title="قبول الدعوة"><p className="text-sm text-muted-foreground">جارٍ التحقق من الدعوة…</p></Shell>;
  if (preview === null)
    return <Shell title="قبول الدعوة"><Note kind="bad">رابط الدعوة غير صحيح. اطلبي رابطاً جديداً ممن دعتكِ.</Note></Shell>;
  if (joined)
    return (
      <Shell title="قبول الدعوة">
        <Section icon="✅" title="تم الانضمام">
          <div className="space-y-3">
            <p>
              انضممتِ إلى <strong>{preview.tenantName}</strong> بصفة <strong>{ROLE_LABEL[joined]}</strong>.
            </p>
            {joined === "teacher" ? (
              <Link to="/" className="inline-flex rounded-md bg-primary px-4 py-2 text-sm font-bold text-primary-foreground">فتح مساحة عملي</Link>
            ) : (
              <Link to="/team" className="inline-flex rounded-md bg-primary px-4 py-2 text-sm font-bold text-primary-foreground">
                {joined === "student" ? "فتح دروسي" : "فتح صفحة الإشراف"}
              </Link>
            )}
          </div>
        </Section>
      </Shell>
    );
  return (
    <Shell title="قبول الدعوة">
      <Section icon="✉️" title="دعوة للانضمام">
        <div className="space-y-4">
          <dl className="grid gap-2 sm:grid-cols-2">
            <div className="rounded-xl border bg-card p-3">
              <dt className="text-sm text-muted-foreground">الجهة</dt>
              <dd className="font-bold">{preview.tenantName}</dd>
            </div>
            <div className="rounded-xl border bg-card p-3">
              <dt className="text-sm text-muted-foreground">الدور</dt>
              <dd className="font-bold">{ROLE_LABEL[preview.type]}</dd>
            </div>
          </dl>
          {preview.state !== "active" ? (
            <Note kind="bad">هذه الدعوة {STATE_LABEL[preview.state]}. اطلبي رابطاً جديداً ممن دعتكِ.</Note>
          ) : !api.email ? (
            <>
              <p className="text-sm text-muted-foreground">أنشئي حساباً بكلمة مرور ثم أكّدي بريدكِ، أو سجّلي الدخول إن كان لكِ حساب؛ بعدها تكملين بياناتكِ وتُربطين بالجهة.</p>
              <AccountForm api={api} returnPath={`/invite/${token}`} />
            </>
          ) : (
            <div className="space-y-3">
              <p dir="ltr" className="text-start text-sm text-muted-foreground">{api.email}</p>
              <div>
                <Label htmlFor="invite-name">اسمكِ</Label>
                <Input id="invite-name" value={fullName} maxLength={120} onChange={(e) => setFullName(e.target.value)} className="mt-1" />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" disabled={busy} onClick={() => void accept()}>قبول الدعوة والانضمام</Button>
                <Button type="button" variant="outline" onClick={() => void api.signOut()}>الدخول بحساب آخر</Button>
              </div>
              {error && <Note kind="bad">{error}</Note>}
            </div>
          )}
        </div>
      </Section>
    </Shell>
  );
}
