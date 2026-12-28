import { ArrowRightLeft, BadgeCheck, Eye, ClipboardList, Clock, CloudUpload, DoorOpen, FolderOpen, MessageCircle, Pencil, Plus, Printer } from "lucide-react";

import { useState } from "react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { CASE_FORMS, IEP_PLANS, isIepForm } from "@/lib/masarat/caseForms";
import { INSPIRING_WORDS } from "@/lib/masarat/lessonKit";
import { HOMEWORK_SLOT, STRATEGIC_SLOT, lessonAttachmentStatus, lessonSlot, followUpBySkill, goalLog, isLessonSlot, goalNumbers, goalsSheet, hijriDate, strategicSheet, tableKey } from "@/lib/masarat/logic";
import type { SectionId } from "@/lib/masarat/tools";
import type { Attachment, Student, ToolRecord } from "@/lib/masarat/types";

import { reportAttachments } from "@/lib/masarat/drive";
import type { DriveApi } from "@/lib/masarat/drive";

import { Attachments } from "./Attachments";
import { DriveFolder } from "./DriveFolder";
import { Timetable } from "./CaseFile";
import type { AiStarter } from "./Assistant";
import { CompletedLessons } from "./CompletedLessons";
import type { LessonAction } from "./CompletedLessons";
import { DailyForm, FollowSheetReport, GOALS_SHEET_NOTE, GoalsSheetTable, StrategicTable } from "./FollowSheets";
import type { FollowSheet } from "./FollowSheets";
import { Preview } from "./IepWizard";
import { Picker, Section } from "./parts";

type Values = Record<string, string>;

const GOAL_TONES = ["blue", "green", "violet", "amber", "rose", "teal"] as const;

interface GoalRow {
  number: number;
  short: string;
  teach: string;
  start: string;
  end: string;
}

function planGoals(values: Values): GoalRow[] {
  return Array.from({ length: 12 }, (_, row) => ({
    number: row + 1,
    short: (values[tableKey("goals", row, 0)] ?? "").trim(),
    teach: (values[tableKey("goals", row, 1)] ?? "").trim(),
    start: (values[tableKey("goals", row, 2)] ?? "").trim(),
    end: (values[tableKey("goals", row, 3)] ?? "").trim(),
  })).filter((goal) => goal.short || goal.teach);
}

/** سجل متابعة هدف واحد: صفوفه من «ملخص متابعة تدريس الأهداف» بأعمدة النموذج نفسها. */
function GoalLogTable({ sessions, studentId, planId, number }: { sessions: ToolRecord[]; studentId: string; planId: string; number: number }) {
  const rows = goalsSheet(sessions, studentId, planId).filter((row) => goalNumbers(row.goal).includes(number));
  if (rows.length === 0) {
    return (
      <p className="rounded-lg border bg-background px-3 py-2 text-sm text-muted-foreground">
        لا حصص مربوطة بهذا الهدف بعد. عند تسجيل الحصة اكتبي رقم الهدف ({number}) في خانة «رقم الهدف قصير المدى» ليظهر هنا.
      </p>
    );
  }
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[60rem]">
        <GoalsSheetTable rows={rows} label={`جدول سجل متابعة الهدف ${number}`} />
      </div>
    </div>
  );
}

/** أزرار الطباعة و Word لورقة متابعة. */
function SheetButtons({ sheet, onSheet }: { sheet: FollowSheet; onSheet: (sheet: FollowSheet, mode: "pdf" | "word") => void }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      <Button size="sm" variant="outline" onClick={() => onSheet(sheet, "pdf")}>
        <Printer aria-hidden="true" />
        طباعة
      </Button>
      <Button size="sm" variant="outline" onClick={() => onSheet(sheet, "word")}>
        Word
      </Button>
    </span>
  );
}

/** اختيار النموذج يعرض السجلات نفسها؛ لا ينشئ نسخة أو إنجازًا جديدًا. */
function OfficialLessonForms({ student, planId, label, sessions, caseFile, onSheet, onView, onEdit }: {
  student: Student; planId: string; label: string; sessions: ToolRecord[];
  caseFile: Record<string, Values>;
  onSheet: (sheet: FollowSheet, mode: "pdf" | "word") => void;
  onView: (view: SectionId) => void; onEdit: (formId: string) => void;
}) {
  const [chosen, setChosen] = useState("goals");
  const [preview, setPreview] = useState(false);
  const rows = goalsSheet(sessions, student.id, planId);
  const sheet: FollowSheet = chosen === "goals" ? { kind: "goals", planId } : { kind: "daily", recordId: chosen };
  return (
    <Section sub icon="🗒️" title={`اختيار النماذج الرسمية — ${label}`} defaultOpen={false}>
      <Picker label={`النموذج الرسمي — ${label}`} value={chosen} onChange={(value) => { setChosen(value); setPreview(false); }} options={[
        { value: "goals", label: "ملخص متابعة تدريس الأهداف" },
        ...rows.map((row) => ({ value: row.record.id, label: `نموذج (13) — ${row.skill || "حصة بلا عنوان"} — ${row.record.values["date"] ? hijriDate(row.record.values["date"]) : "دون تاريخ"}` })),
      ]} />
      <p className="mt-2 text-sm text-muted-foreground">كل درس تسجلينه في «الحصص» لهذه المادة يظهر في نموذج (13) وفي ملخص المتابعة من السجل نفسه، وتبقى ملفاته شواهد مستقلة. الإرفاق وحده لا يسجل تنفيذًا أو إتقانًا.</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => setPreview(!preview)}><Eye aria-hidden="true" />معاينة النموذج</Button>
        <SheetButtons sheet={sheet} onSheet={onSheet} />
        <Button size="sm" variant="outline" onClick={() => onView("sessions")}><Plus aria-hidden="true" />تسجيل درس وحفظه للشواهد</Button>
        <Button size="sm" variant="outline" onClick={() => onEdit("daily")}><Pencil aria-hidden="true" />تحضير نموذج (13)</Button>
      </div>
      {preview && <div className="mt-3 overflow-x-auto"><FollowSheetReport screen student={student} sessions={sessions} caseFile={caseFile} sheet={sheet} /></div>}
    </Section>
  );
}

/** أهداف الخطة قصيرة المدى: كل هدف قائمة ملوّنة تفتح على أهدافه التدريسية وسجل متابعته وأزراره. */
function GoalsBoard({
  values,
  sessions,
  studentId,
  planId,
  onView,
  onEdit,
  onAi,
}: {
  values: Values;
  sessions: ToolRecord[];
  studentId: string;
  planId: string;
  onView: (view: SectionId) => void;
  onEdit: () => void;
  onAi: (starter: AiStarter) => void;
}) {
  const [logOpen, setLogOpen] = useState<number | null>(null);
  const goals = planGoals(values);
  const long = (values["longGoal"] ?? "").trim();
  if (goals.length === 0 && !long) {
    return <p className="text-sm text-muted-foreground">لم تُكتب أهداف هذه الخطة بعد. اضغطي «تعديل» لإضافتها.</p>;
  }
  return (
    <div className="space-y-2">
      {long && (
        <p className="rounded-xl border bg-primary-soft px-3 py-2 leading-relaxed">
          <strong className="block text-sm text-primary">الهدف بعيد المدى</strong>
          <span className="whitespace-pre-line">{long}</span>
        </p>
      )}
      {goals.map((goal, i) => {
        const steps = goal.teach.split("\n").map((line) => line.trim()).filter(Boolean);
        const log = goalLog(sessions, studentId, planId, goal.number);
        const open = logOpen === goal.number;
        return (
          <Section
            key={goal.number}
            sub
            icon="🎯"
            tone={GOAL_TONES[i % GOAL_TONES.length] ?? "blue"}
            title={`${goal.number}. ${goal.short || "هدف بلا صياغة قصيرة"}`}
            defaultOpen={false}
            badge={log.done > 0 ? `منجز ✓ ${log.lastDone}` : log.rows.length > 0 ? "قيد المتابعة" : `${steps.length} تدريسي`}
            action={
              <Button
                size="sm"
                variant={log.done > 0 ? "default" : "outline"}
                aria-expanded={open}
                aria-label={`سجل متابعة الهدف ${goal.number}`}
                onClick={() => setLogOpen(open ? null : goal.number)}
              >
                {log.done > 0 ? <BadgeCheck aria-hidden="true" /> : <ClipboardList aria-hidden="true" />}
                سجل
              </Button>
            }
          >
            {steps.length === 0 ? (
              <p className="text-sm text-muted-foreground">لا أهداف تدريسية مكتوبة لهذا الهدف.</p>
            ) : (
              <ol className="space-y-1.5">
                {steps.map((line, n) => (
                  <li key={n} className="grid grid-cols-[auto_minmax(0,1fr)] gap-2 rounded-lg border bg-background px-3 py-2 text-sm leading-relaxed">
                    <span className="font-bold text-muted-foreground">{n + 1}</span>
                    <span>{line}</span>
                  </li>
                ))}
              </ol>
            )}
            {(goal.start || goal.end) && (
              <p className="mt-2 text-sm text-muted-foreground">
                {goal.start && `البدء: ${goal.start}`} {goal.end && `· الانتهاء: ${goal.end}`}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-1.5">
              <Button size="sm" onClick={() => onAi({ planId, skill: goal.short || steps[0] || `الهدف ${goal.number}`, kind: "teach" })}>
                <MessageCircle aria-hidden="true" />
                تدريس الهدف
              </Button>
              <Button size="sm" variant="outline" onClick={() => onAi({ planId, skill: goal.short || steps[0] || `الهدف ${goal.number}`, kind: "bloom" })}>
                تبسيط (بلوم)
              </Button>
              <Button size="sm" variant="outline" onClick={() => onView("sessions")}>
                <Plus aria-hidden="true" />
                تسجيل حصة
              </Button>
              <Button size="sm" variant="outline" onClick={onEdit}>
                <Pencil aria-hidden="true" />
                تعديل
              </Button>
            </div>
          </Section>
        );
      })}
      {logOpen !== null && (
        <div role="region" aria-label={`سجل متابعة الهدف ${logOpen}`} className="rounded-xl border-2 border-primary/30 bg-card p-3">
          <p className="mb-2 flex items-center gap-2 font-bold">
            <ClipboardList aria-hidden="true" className="size-4" />
            سجل متابعة الهدف {logOpen}
          </p>
          <GoalLogTable sessions={sessions} studentId={studentId} planId={planId} number={logOpen} />
        </div>
      )}
    </div>
  );
}

/** نفس مرفقات الدروس في ملف الطالبة وقسم الدروس، دون نسخ أو إنشاء حصص. */
export function StudentLessonFiles({ studentId, sessions, files, onAttach, onDetach }: {
  studentId: string;
  sessions: ToolRecord[];
  files: Record<string, Attachment[]>;
  onAttach: (slot: string, attachment: Attachment) => void;
  onDetach: (slot: string, attachmentId: string) => void;
}) {
  const lessonFiles = IEP_PLANS.flatMap((plan) =>
    followUpBySkill(sessions, studentId, plan.formId).map((skill) => ({ slot: lessonSlot(plan.formId, skill.skill), label: `${plan.label} — درس «${skill.skill}»` })),
  );
  // الملفات المستوردة تبقى ظاهرة حتى قبل تسجيل أي حصة أو إنجاز.
  for (const [slot, list] of Object.entries(files)) {
    if (!slot.startsWith("lesson:") || lessonFiles.some((item) => item.slot === slot)) continue;
    const subject = IEP_PLANS.find((plan) => slot.startsWith(`lesson:${plan.formId}:`))?.label ?? "درس";
    const lesson = list.find((item) => item.structured_content?.["lesson"])?.structured_content?.["lesson"]
      ?? slot.split(":").slice(2).join(":").replace(/-/g, " ");
    lessonFiles.push({ slot, label: `${subject} — درس «${lesson}»` });
  }
  return <div className="space-y-2">
    {lessonFiles.length === 0 && <p className="text-sm text-muted-foreground">لا توجد ملفات دروس محفوظة لهذه الطالبة بعد. أضيفيها من ملف الطالبة أو من سجل الحصص.</p>}
    {lessonFiles.map((item, i) => {
            const items = files[item.slot] ?? [];
            const status = lessonAttachmentStatus(items);
            return (
            <Section
              key={item.slot}
              sub
              icon="📄"
              tone={GOAL_TONES[i % GOAL_TONES.length] ?? "blue"}
              defaultOpen={false}
              title={item.label}
              badge={`${items.length} ملف · ${status.complete ? "✓ مكتمل المرفقات" : "⚠ يحتاج استكمال"}`}
            >
              <div role="region" aria-label={`اكتمال مرفقات ${item.label}`} className="mb-3 space-y-2 rounded-xl border bg-background p-3 text-sm">
                <p className="font-bold">{status.complete ? "✓ أنواع مرفقات الدرس مكتملة" : `⚠ للاستكمال: ${status.missing.join("، ")}`}</p>
                <ul className="space-y-1">
                  {status.parts.map((part) => <li key={part.label}>{part.present ? "✓ مرفق" : "⚠ غير مرفق"} — {part.label}</li>)}
                </ul>
                <p className="text-muted-foreground">العلامة بحسب أسماء الملفات، وليست اعتمادًا لاكتمال الصفحات أو مطابقة الكتاب. راجعي المحتوى قبل الاستخدام؛ الأوراق والحلول المضافة للتدريب ليست نسخة من الأصل. تقرير التنفيذ يُرفق عند توفره فقط، ولا تعني العلامة تسجيل حصة أو إتقان.</p>
              </div>
              <Attachments label={item.label} hint="أضيفي هنا تحضير الدرس وتقرير تنفيذه وورقة العمل وحلها. تحفظ الملفات في هذه القائمة دون تسجيل إنجاز أو تغيير الخطة." items={files[item.slot] ?? []} onAdd={(a) => onAttach(item.slot, a)} onRemove={(id) => onDetach(item.slot, id)} />
            </Section>
            );
          })}
  </div>;
}

/** ملف الطالبة المستقل: خطة كل مادة كاملة مع ملفاتها وجدولها وسجل متابعتها، في صفحة واحدة. */
export function StudentFile({
  student,
  caseFile,
  files,
  sessions,
  onAttach,
  onDetach,
  onExport,
  onEdit,
  onView,
  onSheet,
  onAi,
  schedule,
  drive,
}: {
  schedule?: ReactNode;
  /** مجلد Drive الخاص بالمعلمة؛ يغيب في رابط المراجعة وعند عدم تهيئته. */
  drive?: DriveApi | undefined;
  /** فتح المساعدة الذكية على درس بعينه (تبسيط ببلوم أو عرض توضيحي) */
  onAi: (starter: AiStarter) => void;
  student: Student;
  caseFile: Record<string, Values>;
  /** مرفقات الطالبة لكل موضع */
  files: Record<string, Attachment[]>;
  sessions: ToolRecord[];
  onAttach: (slot: string, attachment: Attachment) => void;
  onDetach: (slot: string, attachmentId: string) => void;
  /** طباعة أو Word لخطط المواد كلها مع جداولها وسجل متابعتها */
  onExport: (mode: "pdf" | "word") => void;
  onEdit: (formId: string) => void;
  onView: (view: SectionId) => void;
  /** طباعة أو Word لورقة متابعة واحدة (ملخص الأهداف، المسرد الاستراتيجي، نموذج 13) */
  onSheet: (sheet: FollowSheet, mode: "pdf" | "word") => void;
}) {
  const [doneOpen, setDoneOpen] = useState(false);
  const [driveLinks, setDriveLinks] = useState<Record<string, string>>({});
  const [certificate, setCertificate] = useState<{ planId: string; skill: string } | null>(null);
  const lessonAction = (action: LessonAction, planId: string, skill: string, detail?: string) => {
    if (action === "teach" || action === "bloom" || action === "slides" || action === "style" || action === "support") onAi({ planId, skill, kind: action, detail });
    else if (action === "certificate") {
      setCertificate({ planId, skill });
      document.getElementById("student-file-top")?.scrollIntoView({ block: "start" });
    }
    else if (action === "contact") onView("contact");
    else {
      setDoneOpen(true);
      document.getElementById("student-file-top")?.scrollIntoView({ block: "start" });
    }
  };
  const strategic = strategicSheet(sessions, student.id);
  const others = Object.entries(files).filter(([slot, list]) => !slot.startsWith("assessment:") && slot !== HOMEWORK_SLOT && !isIepForm(slot) && !isLessonSlot(slot) && list.length > 0);
  const slotLabel = (slot: string) => {
    if (slot === "timetable") return "نموذج (12): جدول برنامج الطالبة";
    if (slot === "official-forms") return "أصول النماذج الرسمية — للمادتين";
    const form = CASE_FORMS.find((item) => item.id === slot);
    return form ? `نموذج (${form.number}): ${form.title}` : "ملف الخطط";
  };
  const word = INSPIRING_WORDS[new Date().getDate() % INSPIRING_WORDS.length] ?? "";
  const perPlan = IEP_PLANS.map((plan) => {
    const goals = planGoals(caseFile[plan.formId] ?? {});
    const skills = followUpBySkill(sessions, student.id, plan.formId);
    return {
      plan,
      skills,
      goals: goals.length,
      goalsDone: goals.filter((goal) => goalLog(sessions, student.id, plan.formId, goal.number).done > 0).length,
    };
  });
  const allGoals = perPlan.reduce((sum, item) => sum + item.goals, 0);
  const stats = [
    { label: "حصة منفذة", value: String(sessions.filter((record) => record.studentId === student.id).length) },
    { label: "مهارة متحققة", value: String(perPlan.reduce((sum, item) => sum + item.skills.filter((skill) => skill.done > 0).length, 0)) },
    { label: "ملف محفوظ", value: String(Object.values(files).reduce((sum, list) => sum + list.length, 0)) },
    { label: "مؤشر الأداء", value: allGoals > 0 ? `${Math.round((perPlan.reduce((sum, item) => sum + item.goalsDone, 0) / allGoals) * 100)}%` : "—" },
  ];
  return (
    <>
      <div className="relative mb-4 overflow-hidden rounded-3xl bg-linear-to-l from-primary to-tone-violet p-5 text-primary-foreground shadow-lg" data-takafu-student-banner>
        <span aria-hidden="true" className="absolute -left-6 -top-8 size-32 rounded-full bg-primary-foreground/10" />
        <span aria-hidden="true" className="absolute -bottom-10 left-24 size-24 rounded-full bg-primary-foreground/10" />
        <p className="text-sm font-medium opacity-90">برنامج يسير التعليمي · ملف {student.name}</p>
        <p className="mt-1 text-xl font-extrabold leading-relaxed sm:text-2xl">«{word}»</p>
        <p className="mt-1 text-sm opacity-90">كلمة اليوم الملهمة — اقرئيها لطالبتكِ في بداية الحصة.</p>
        <dl className="relative mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {stats.map((item) => (
            <div key={item.label} className="rounded-2xl bg-primary-foreground/15 px-3 py-2 text-center">
              <dd className="text-2xl font-extrabold">{item.value}</dd>
              <dt className="text-xs font-medium opacity-90">{item.label}</dt>
            </div>
          ))}
        </dl>
      </div>
      <Section
        icon="🗂️"
        title={`ملف الطالبة — ${student.name} — ${student.grade}`}
        action={
          <span className="flex flex-wrap gap-1.5">
            <Button onClick={() => onExport("pdf")}>
              <Printer aria-hidden="true" />
              طباعة الملف PDF
            </Button>
            <Button variant="outline" onClick={() => onExport("word")}>
              الملف Word
            </Button>
            <Button variant="outline" aria-expanded={doneOpen} onClick={() => setDoneOpen((open) => !open)}>
              <Eye aria-hidden="true" />
              {doneOpen ? "إغلاق المعاينة" : "معاينة ما تم"}
            </Button>
            <Button variant="outline" onClick={() => onView("storage")}>
              <CloudUpload aria-hidden="true" />
              حفظ نسخة
            </Button>
          </span>
        }
      >
        <span id="student-file-top" />
        {certificate && (
          <div role="region" aria-label="شهادة التعزيز" className="mb-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold">شهادة تعزيز — «{certificate.skill}»</p>
              <span className="flex flex-wrap gap-1.5">
                <SheetButtons sheet={{ kind: "certificate", ...certificate }} onSheet={onSheet} />
                <Button size="sm" variant="outline" onClick={() => onView("reinforce")}>
                  سجل التعزيز
                </Button>
                <Button size="sm" variant="outline" onClick={() => setCertificate(null)}>
                  إغلاق
                </Button>
              </span>
            </div>
            <div className="overflow-x-auto rounded-xl border bg-white p-3">
              <FollowSheetReport screen student={student} sessions={sessions} sheet={{ kind: "certificate", ...certificate }} />
            </div>
          </div>
        )}
        {doneOpen && (
          <div role="region" aria-label="معاينة ما تم إنجازه" className="mb-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold">معاينة ما تم إنجازه — جدول وتقرير</p>
              <SheetButtons sheet={{ kind: "done" }} onSheet={onSheet} />
            </div>
            <div className="overflow-x-auto rounded-xl border bg-white p-3">
              <div className="min-w-[64rem]">
                <FollowSheetReport screen student={student} sessions={sessions} caseFile={caseFile} sheet={{ kind: "done" }} />
              </div>
            </div>
          </div>
        )}
        <p className="text-sm leading-relaxed text-muted-foreground">
          ملف مستقل لهذه الطالبة وحدها: خطة كل مادة بكل محتواها، وملفاتها المرفقة، وجدولها، وسجل متابعتها.
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="روابط ملف الطالبة">
          <Button size="sm" variant="outline" onClick={() => onView("cases")}>
            <FolderOpen aria-hidden="true" />
            ملف الحالة (النماذج)
          </Button>
          <Button size="sm" variant="outline" onClick={() => onView("sessions")}>
            <Clock aria-hidden="true" />
            الحصص
          </Button>
          <Button size="sm" variant="outline" onClick={() => onView("exit")}>
            <DoorOpen aria-hidden="true" />
            تسهيل خروج طالبة
          </Button>
          <Button size="sm" variant="outline" onClick={() => onView("transfer")}>
            <ArrowRightLeft aria-hidden="true" />
            انتقال طالبة
          </Button>
        </div>
      </Section>

      <Section icon="🗓️" defaultOpen={false} title={`جدول حصص ${student.name}`}>
        <Timetable data={caseFile} />
        {schedule}
      </Section>

      {IEP_PLANS.map((plan) => {
        const form = CASE_FORMS.find((item) => item.id === plan.formId);
        if (!form) return null;
        const planFiles = files[plan.formId] ?? [];
        const skills = followUpBySkill(sessions, student.id, plan.formId);
        const sheetRows = goalsSheet(sessions, student.id, plan.formId);
        return (
          <Section
            key={plan.formId}
            icon={plan.icon}
            defaultOpen={false}
            badge={`${skills.length} مهارة · ${planFiles.length} ملف`}
            title={`خطة ${plan.label} — ${student.name}`}
            action={
              <Button size="sm" variant="outline" onClick={() => onEdit(plan.formId)}>
                <Pencil aria-hidden="true" />
                تعديل الخطة
              </Button>
            }
          >
            <div className="space-y-3">
              <Section sub icon="📎" title={`ملفات خطة ${plan.label}`} badge={`${planFiles.length} ملف`} defaultOpen={false}>
                <Attachments
                  label={`ملفات خطة ${plan.label}`}
                  items={planFiles}
                  onAdd={(a) => onAttach(plan.formId, a)}
                  onRemove={(id) => onDetach(plan.formId, id)}
                />
              </Section>
              <Section sub icon="🎯" defaultOpen={false} title={`أهداف خطة ${plan.label}`}>
                <GoalsBoard
                  values={caseFile[plan.formId] ?? {}}
                  sessions={sessions}
                  studentId={student.id}
                  planId={plan.formId}
                  onView={onView}
                  onEdit={() => onEdit(plan.formId)}
                  onAi={onAi}
                />
              </Section>
              <OfficialLessonForms student={student} planId={plan.formId} label={plan.label} sessions={sessions} caseFile={caseFile} onSheet={onSheet} onView={onView} onEdit={onEdit} />
              <Section
                sub
                icon="📝"
                tone="teal"
                defaultOpen={false}
                title={`ملخص متابعة تدريس الأهداف — ${plan.label}`}
                badge={`${sheetRows.length} حصة`}
                action={<SheetButtons sheet={{ kind: "goals", planId: plan.formId }} onSheet={onSheet} />}
              >
                {sheetRows.length === 0 ? (
                  <p className="text-sm text-muted-foreground">لا حصص مسجلة لهذه المادة بعد. كل حصة تسجّلينها تُضاف هنا صفاً تلقائياً.</p>
                ) : (
                  <>
                    <div className="overflow-x-auto">
                      <div className="min-w-[64rem]">
                        <GoalsSheetTable rows={sheetRows} label={`ملخص متابعة تدريس الأهداف — ${plan.label}`} />
                      </div>
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">{GOALS_SHEET_NOTE}</p>
                  </>
                )}
              </Section>
              <Section
                sub
                icon="🗒️"
                tone="amber"
                defaultOpen={false}
                title={`نموذج (13) إجراءات التدريس اليومي — ${plan.label}`}
                badge={`${sheetRows.length} حصة`}
                action={
                  <Button size="sm" variant="outline" onClick={() => onView("sessions")}>
                    <Plus aria-hidden="true" />
                    إضافة
                  </Button>
                }
              >
                {sheetRows.length === 0 ? (
                  <p className="text-sm text-muted-foreground">لا حصص مسجلة لهذه المادة بعد.</p>
                ) : (
                  <div className="space-y-2">
                    {sheetRows.map((row, i) => (
                      <Section
                        key={row.record.id}
                        sub
                        icon="📄"
                        tone={GOAL_TONES[i % GOAL_TONES.length] ?? "blue"}
                        defaultOpen={false}
                        title={`${row.skill || "حصة بلا عنوان"}${row.day ? ` — ${row.day}` : ""}${row.record.values["date"] ? ` ${hijriDate(row.record.values["date"])}` : ""}`}
                        action={<SheetButtons sheet={{ kind: "daily", recordId: row.record.id }} onSheet={onSheet} />}
                      >
                        <div className="overflow-x-auto">
                          <div className="min-w-[34rem]">
                            <DailyForm record={row.record} />
                          </div>
                        </div>
                        <p className="mt-2 text-sm text-muted-foreground">لتعبئة الفقرات الفارغة أو تعديلها افتحي الحصة من قسم «الحصص» واضغطي «تعديل».</p>
                      </Section>
                    ))}
                  </div>
                )}
              </Section>
              <Section
                sub
                icon="🧩"
                defaultOpen={false}
                title={`محتوى خطة ${plan.label} كاملاً`}
                action={
                  <Button size="sm" variant="outline" onClick={() => onEdit(plan.formId)}>
                    <Pencil aria-hidden="true" />
                    تعديل
                  </Button>
                }
              >
                <Preview fields={form.fields} values={caseFile[plan.formId] ?? {}} />
              </Section>
              <Section
                sub
                icon="📖"
                defaultOpen={false}
                title={`الدروس وسجل المتابعة — ${plan.label}`}
                badge={`${skills.length} مهارة`}
                action={
                  <Button size="sm" variant="outline" onClick={() => onView("sessions")}>
                    <Plus aria-hidden="true" />
                    إضافة حصة
                  </Button>
                }
              >
                <CompletedLessons records={sessions} studentId={student.id} planId={plan.formId} caseFile={caseFile} files={files} onAttach={onAttach} onDetach={onDetach} onAction={lessonAction} />
              </Section>
            </div>
          </Section>
        );
      })}

      <Section
        icon="🧭"
        tone="violet"
        defaultOpen={false}
        title={`ملخص متابعة التدريس الاستراتيجي — ${student.name}`}
        badge={`${strategic.length} حصة`}
        action={<SheetButtons sheet={{ kind: "strategic" }} onSheet={onSheet} />}
      >
        <div className="mb-3">
          <Attachments
            label="ملفات التدريس الاستراتيجي"
            hint="تقارير حصص التدريس الاستراتيجي وشواهدها."
            items={files[STRATEGIC_SLOT] ?? []}
            onAdd={(a) => onAttach(STRATEGIC_SLOT, a)}
            onRemove={(id) => onDetach(STRATEGIC_SLOT, id)}
          />
        </div>
        {strategic.length === 0 ? (
          <p className="text-sm text-muted-foreground">لا حصص مسجلة لهذه الطالبة بعد.</p>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[48rem]">
              <StrategicTable rows={strategic} label="ملخص متابعة التدريس الاستراتيجي" />
            </div>
          </div>
        )}
      </Section>

      {drive && <DriveFolder student={student} reports={reportAttachments(files)} drive={drive} onLinks={setDriveLinks} />}

      <Section
        icon="📎"
        tone="amber"
        defaultOpen={false}
        title={`ملفات ${student.name}`}
        badge={`${Object.values(files).reduce((sum, list) => sum + list.length, 0)} ملف`}
      >
        <p className="mb-3 flex items-center gap-2 text-sm text-muted-foreground">
          <ClipboardList aria-hidden="true" className="size-4" />
          كل ملفات الطالبة مرتبة في قوائم: الخطط، ثم ملفات كل درس، ثم التدريس الاستراتيجي، ثم بقية النماذج.
        </p>
        <div className="space-y-2" data-takafu-file-grid>
          <Section sub icon="📝" tone="amber" defaultOpen={false} title="الواجب وورقة العمل" badge={`${(files[HOMEWORK_SLOT] ?? []).length} ملف`}>
            <Attachments
              label="أوراق الواجب والعمل"
              hint="افتحي الورقة باسمها لمعاينتها أو حفظها. إرفاق الورقة لا يسجل حصة أو إنجازاً."
              items={files[HOMEWORK_SLOT] ?? []}
              onAdd={(a) => onAttach(HOMEWORK_SLOT, a)}
              onRemove={(id) => onDetach(HOMEWORK_SLOT, id)}
            />
          </Section>
          {IEP_PLANS.map((plan) => (
            <Section key={plan.formId} sub icon="📎" tone="blue" defaultOpen={false} title={`ملفات خطة ${plan.label}`} badge={`${(files[plan.formId] ?? []).length} ملف`}>
              <Attachments
                label={`ملفات خطة ${plan.label}`}
                items={files[plan.formId] ?? []}
                onAdd={(a) => onAttach(plan.formId, a)}
                onRemove={(id) => onDetach(plan.formId, id)}
              />
            </Section>
          ))}
          <StudentLessonFiles studentId={student.id} sessions={sessions} files={files} onAttach={onAttach} onDetach={onDetach} />
          <Section sub icon="🧭" tone="violet" defaultOpen={false} title="ملفات التدريس الاستراتيجي" badge={`${(files[STRATEGIC_SLOT] ?? []).length} ملف`}>
            <Attachments
              label="ملفات التدريس الاستراتيجي"
              items={files[STRATEGIC_SLOT] ?? []}
              onAdd={(a) => onAttach(STRATEGIC_SLOT, a)}
              onRemove={(id) => onDetach(STRATEGIC_SLOT, id)}
            />
          </Section>
          {others.map(([slot, list]) => (
            <Section key={slot} sub icon="📎" tone="green" defaultOpen={false} title={slotLabel(slot)} badge={`${list.length} ملف`}>
              <Attachments label={slotLabel(slot)} items={list} links={driveLinks} onAdd={(a) => onAttach(slot, a)} onRemove={(id) => onDetach(slot, id)} />
            </Section>
          ))}
        </div>
      </Section>
    </>
  );
}
