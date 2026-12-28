import { CurriculumLibrary } from "./CurriculumLibrary";
import { BridgeLessonPicker } from "./BridgeLessonPicker";
import { Printer, UserPlus, Archive, ArchiveRestore, ArrowRight, Download, Eye, EyeOff, Pencil, Plus, Save, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ReactNode, PointerEvent as ReactPointerEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DAY_PERIODS, IEP_GRID_ID, IEP_PLANS, SCHOOL_DAYS } from "@/lib/masarat/caseForms";
import {
  sessionSchedule,
  activateWaitlist,
  trackTests,
  daySchedule,
  attendanceKey,
  setAttendance,
  schoolWeek,
  achievementDate,
  teacherTimetable,
  approvePlan,
  cancelApproval,
  dayName,
  hijriDate,
  parseQuestionLines,
  planApproval,
  addAttachment,
  attachmentsOf,
  evidenceCount,
  removeAttachment,
  removeToolRecord,
  saveToolRecord,
  setToolValue,
  schoolWeeks,
  setApprovalStatus,
  todayIso,
  toolRecords,
} from "@/lib/masarat/logic";
import {
  ASSISTANT_ANSWERS,
  DEFAULT_WORK_FILES,
  PERFORMANCE_ELEMENTS,
  TEACHER_FILES_ID,
  performanceSlot,
  RECORD_TOOLS,
  SECTIONS,
  SURVEY_STATEMENTS,
  WORK_HUB,
  WORK_ORDER,
  WAITLIST_ACTIVE,
} from "@/lib/masarat/tools";
import type { RecordTool, SectionId, ToolField } from "@/lib/masarat/tools";
import { TRACK_DRAFT_NOTE } from "@/lib/masarat/tracks";
import { APPROVAL_STATUSES } from "@/lib/masarat/types";
import type {
  AppState,
  Assistant,
  CloudApi,
  ApprovalStatus,
  ChecklistItem,
  Student,
  ToolRecord,
} from "@/lib/masarat/types";
import { deliverFile, wordBlob } from "@/lib/masarat/browser";
import { loadFile } from "@/lib/masarat/files";
import { cn } from "@/lib/utils";

import { AiAssistant } from "./Assistant";
import type { AiStarter } from "./Assistant";
import { Attachments } from "./Attachments";
import { QuizGame } from "./Games";
import { SectionIcon } from "./icons";
import { Picker, Section } from "./parts";
import { StorageTool } from "./Storage";

type Update = (fn: (state: AppState) => AppState) => void;

const FIELD_CLASS =
  "h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-base font-medium";

function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

/** القائمة الجانبية: عمود أبيض بصفوف (أيقونة + اسم) في الشاشات الواسعة، وشريط أفقي يُمرَّر في الجوال. */
export function Rail({ view, onView }: { view: SectionId; onView: (view: SectionId) => void }) {
  const inHub = SECTIONS.some((section) => section.id === view && section.hub);
  return (
    <nav
      data-takafu-rail
      aria-label="أقسام المنصة"
      className="no-print z-40 flex gap-1 overflow-x-auto border-b bg-card p-1.5 md:fixed md:inset-y-0 md:start-0 md:w-52 md:flex-col md:overflow-x-hidden md:overflow-y-auto md:border-b-0 md:border-e md:p-3"
    >
      <p className="hidden px-2 pb-2 text-lg font-extrabold text-primary md:block">منصة تكافؤ الفرص – يسير</p>
      {SECTIONS.filter((section) => !section.hub).map((section) => {
        const active = section.id === view || (inHub && section.id === "workfiles");
        return (
          <button
            key={section.id}
            type="button"
            aria-current={active ? "page" : undefined}
            onClick={() => onView(section.id)}
            className={cn(
              "flex min-w-18 shrink-0 flex-col items-center gap-1 rounded-xl px-2 py-2 text-xs font-bold leading-tight transition-colors md:min-w-0 md:flex-row md:gap-2.5 md:px-3 md:text-start md:text-sm",
              active ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-primary-soft",
            )}
          >
            <SectionIcon id={section.id} className={active ? "" : "text-muted-foreground"} />
            {section.label}
          </button>
        );
      })}
    </nav>
  );
}

const CARD_CLASS =
  "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl border bg-card p-4 text-start shadow-soft transition-transform hover:-translate-y-0.5 hover:border-primary motion-reduce:transition-none motion-reduce:hover:translate-y-0";

function IconCard({ icon, title, hint, onClick }: { icon: string; title: string; hint: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={CARD_CLASS} data-takafu-card>
      <SectionIcon id={icon} tile />
      <span className="min-w-0">
        <span className="block text-base font-extrabold leading-snug">{title}</span>
        <span className="block text-sm leading-relaxed text-muted-foreground">{hint}</span>
      </span>
      <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
    </button>
  );
}

/** بطاقات الأدوات في الصفحة الرئيسية. */
export function HomeCards({ onView }: { onView: (view: SectionId) => void }) {
  return (
    <section aria-label="أدوات المنصة" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {SECTIONS.filter((section) => section.id !== "home" && !section.hub).map((section) => (
        <IconCard key={section.id} icon={section.id} title={section.label} hint={section.hint} onClick={() => onView(section.id)} />
      ))}
    </section>
  );
}

const TASK_TONES = [
  "border-s-tone-blue bg-tone-blue/8",
  "border-s-success bg-success/10",
  "border-s-tone-violet bg-tone-violet/8",
  "border-s-tone-amber bg-tone-amber/10",
  "border-s-tone-rose bg-tone-rose/8",
  "border-s-primary bg-primary-soft",
];

function AttendanceButtons({ state, update, studentId, date, period, subject }: {
  state: AppState; update: Update; studentId: string; date: string; period: number | null; subject: string;
}) {
  if (period === null) return <p className="px-3 pb-2 text-xs text-muted-foreground">حددي رقم الحصة في سجلها لتسجيل الحضور.</p>;
  const status = (state.tools.records["attendance"] ?? []).find((record) => record.id === attendanceKey(studentId, date, period, subject))?.values["status"];
  return (
    <div role="group" aria-label={`حضور ${subject} الحصة ${period} بتاريخ ${date}`} className="flex flex-wrap items-center gap-2 px-3 pb-2">
      {(["حضرت", "غياب", "متأخرة"] as const).map((value) => (
        <Button key={value} size="sm" variant={status === value ? "default" : "outline"} aria-pressed={status === value}
          onClick={() => update((s) => setAttendance(s, studentId, date, period, subject, value, new Date().toISOString()))}>
          {value}
        </Button>
      ))}
      <span className="text-xs text-muted-foreground">{status ? `الحالة: ${status}` : "لم يُسجل الحضور"}</span>
    </div>
  );
}

/** حصص اليوم من جداول حصص المواد في خطط الطالبات؛ الضغط يفتح ملف الطالبة. لا يُخزَّن شيء. */
export function TodayTasks({ state, update, onView }: { state: AppState; update: Update; onView: (view: SectionId) => void }) {
  const today = todayIso();
  const day = SCHOOL_DAYS.indexOf(dayName(today));
  const table = teacherTimetable(state.students, state.caseFiles, IEP_PLANS.map((plan) => plan.formId), IEP_GRID_ID, SCHOOL_DAYS.length, DAY_PERIODS);
  const rows = (table[day] ?? []).flatMap((slots, period) => slots.map((slot) => ({ ...slot, period })));
  return (
    <Section icon="✅" title="حصص اليوم" badge={`${dayName(today)} · ${hijriDate(today)}`}>
      {rows.length === 0 ? (
        <p className="text-muted-foreground">
          {day < 0 ? "اليوم إجازة نهاية الأسبوع." : "لا حصص مسجّلة لهذا اليوم."} تُؤخذ الحصص من «جدول الحصص» في الخطة الفردية
          لكل مادة.
        </p>
      ) : (
        <ul className="space-y-2">
          {rows.map((row, i) => (
            <li key={`${row.studentId}-${row.planId}-${row.period}`}>
              <button
                type="button"
                onClick={() => {
                  update((s) => ({ ...s, activeStudentId: row.studentId }));
                  onView("student-file");
                }}
                className={cn(
                  "grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-xl border border-s-4 px-3 py-2.5 text-start sm:grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]",
                  TASK_TONES[i % TASK_TONES.length],
                )}
              >
                <span className="grid size-9 place-items-center rounded-lg bg-card text-sm font-extrabold" aria-label={`الحصة ${row.period + 1}`}>
                  {row.period + 1}
                </span>
                <span className="min-w-0 font-bold">{row.name}</span>
                <span className="min-w-0 text-sm">{IEP_PLANS.find((plan) => plan.formId === row.planId)?.label}</span>
                <span className="min-w-0 text-sm text-muted-foreground">{row.text}</span>
              </button>
              <AttendanceButtons state={state} update={update} studentId={row.studentId} date={today} period={row.period + 1}
                subject={IEP_PLANS.find((plan) => plan.formId === row.planId)?.label ?? ""} />
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}

/** جدول الحصص الأسبوعي في الرئيسية: كل يوم بتاريخه، وفيه المجدول من خطط الطالبات وما نُفّذ فعلاً في ذلك التاريخ. */
export function WeekSchedule({ state, update, onView, studentId }: { state: AppState; update: Update; onView: (view: SectionId) => void; studentId?: string }) {
  const [offset, setOffset] = useState(0);
  const today = todayIso();
  const anchor = new Date(`${today}T00:00:00Z`);
  anchor.setUTCDate(anchor.getUTCDate() + offset * 7);
  const week = schoolWeek(anchor.toISOString().slice(0, 10), SCHOOL_DAYS.length);
  const sessions = state.tools.records["sessions"] ?? [];
  const days = week.map((iso) => ({
    iso,
    rows: daySchedule(state.students, state.caseFiles, sessions, iso, IEP_PLANS, IEP_GRID_ID, DAY_PERIODS).filter((row) => !studentId || row.studentId === studentId),
  }));
  const total = days.reduce((sum, day) => sum + day.rows.length, 0);
  const first = week[0] ?? today;
  const last = week[week.length - 1] ?? today;
  return (
    <Section icon="🗓️" title="جدول الحصص" badge={`${hijriDate(first)} – ${hijriDate(last)} · ${total} حصة`}>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" onClick={() => setOffset((n) => n - 1)}>
          الأسبوع السابق
        </Button>
        <Button size="sm" variant={offset === 0 ? "default" : "outline"} onClick={() => setOffset(0)}>
          هذا الأسبوع
        </Button>
        <Button size="sm" variant="outline" onClick={() => setOffset((n) => n + 1)}>
          الأسبوع التالي
        </Button>
      </div>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        المجدول يُؤخذ من «جدول الحصص» في الخطة الفردية لكل مادة، وعلامة «نُفّذت» تظهر للحصة المسجلة بتاريخ ذلك اليوم.
        الحضور والغياب يُحفظان لكل حصة بتاريخها؛ «حضرت» لا تعني إتقان الهدف.
      </p>
      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        {days.map((day, d) => (
          <article
            key={day.iso}
            aria-label={`حصص ${dayName(day.iso)} ${day.iso}`}
            className={cn("min-w-0 overflow-hidden rounded-xl border bg-background", day.iso === today && "border-primary ring-2 ring-primary/30")}
          >
            <header className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-s-4 px-3 py-2", TASK_TONES[d % TASK_TONES.length])}>
              <h3 className="min-w-0 font-extrabold">
                {dayName(day.iso)}
                {day.iso === today && <span className="ms-2 rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">اليوم</span>}
              </h3>
              <p className="text-sm font-bold">
                {hijriDate(day.iso)} · <bdi dir="ltr">{day.iso}</bdi>
              </p>
            </header>
            {day.rows.length === 0 ? (
              <p className="px-3 py-3 text-sm text-muted-foreground">لا حصص في هذا اليوم.</p>
            ) : (
              <ul className="divide-y">
                {day.rows.map((row, i) => (
                  <li key={`${row.studentId}-${row.subject}-${row.period ?? "x"}-${i}`}>
                    <button
                      type="button"
                      onClick={() => {
                        update((s) => ({ ...s, activeStudentId: row.studentId }));
                        onView("student-file");
                      }}
                      className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2 text-start hover:bg-muted"
                    >
                      <span className="grid size-9 place-items-center rounded-lg bg-muted text-sm font-extrabold" aria-label={row.period ? `الحصة ${row.period}` : "الحصة غير محددة"}>
                        {row.period ?? "–"}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-bold">{row.name}</span>
                        <span className="block text-sm text-muted-foreground">
                          {[row.subject, row.lesson || row.text].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      {row.lesson ? (
                        <span className="rounded-full bg-success/15 px-2 py-0.5 text-xs font-bold text-success">نُفّذت ✓</span>
                      ) : (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-bold text-muted-foreground">مجدولة</span>
                      )}
                    </button>
                    <AttendanceButtons state={state} update={update} studentId={row.studentId} date={day.iso} period={row.period} subject={row.subject} />
                  </li>
                ))}
              </ul>
            )}
          </article>
        ))}
      </div>
    </Section>
  );
}

function FieldEditor({
  field,
  value,
  idPrefix,
  onChange,
}: {
  field: ToolField;
  value: string;
  idPrefix: string;
  onChange: (value: string) => void;
}) {
  const id = `${idPrefix}-${field.id}`;
  return (
    <div className={cn("grid gap-1", field.kind === "textarea" && "md:col-span-2")}>
      <Label htmlFor={id}>{field.label}</Label>
      {field.kind === "textarea" ? (
        <Textarea
          id={id}
          rows={3}
          value={value}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : field.kind === "select" ? (
        <Picker id={id} className={FIELD_CLASS} value={value} onChange={onChange} options={field.options ?? []} placeholder="— اختاري —" />
      ) : (
        <Input
          id={id}
          type={field.kind === "number" ? "number" : field.kind}
          min={field.kind === "number" ? 0 : undefined}
          max={field.kind === "number" ? 100 : undefined}
          value={value}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}

/** يوم الحصة محسوباً من تاريخها، ومطابقتها لجدول حصص المادة في الخطة الفردية. */
function ScheduleNote({
  caseFile,
  values,
}: {
  caseFile: Record<string, Record<string, string>>;
  values: Record<string, string>;
}) {
  const info = sessionSchedule(caseFile, values, IEP_GRID_ID, DAY_PERIODS);
  if (!info) return null;
  const periods = info.scheduled.map((p) => `الحصة ${p}`).join(" و");
  const subject = values["subject"] ?? "المادة";
  return (
    <p
      className={cn(
        "mt-1 rounded-lg px-2 py-1 text-sm font-medium",
        info.status === "ok" ? "bg-primary-soft text-primary" : "bg-accent text-accent-foreground",
      )}
    >
      {info.day} {info.hijri} ·{" "}
      {info.status === "ok" && `✅ مطابقة لجدول ${subject} (${periods})`}
      {info.status === "period" && `⚠ جدول ${subject} يوم ${info.day}: ${periods}، والمسجّل غيرها`}
      {info.status === "day" && `⚠ لا حصة لمادة ${subject} يوم ${info.day} في جدولها`}
      {info.status === "unknown" && "اختاري المادة لمطابقة الجدول"}
    </p>
  );
}

function recordTitle(tool: RecordTool, record: ToolRecord): string {
  const parts = tool.titleFields.map((id) => record.values[id]).filter((part) => part);
  return parts.length > 0 ? parts.join(" · ") : "سجل بلا عنوان";
}

const SHEET_SCHOOL = "متوسطة فاطمة بنت الخطاب — برنامج يسير التعليمي";
const SHEET_SIGNS = ["معلمة صعوبات التعلم", "مديرة المدرسة"];

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function sheetRows(tool: RecordTool, record: ToolRecord): { label: string; value: string }[] {
  return tool.fields
    .map((field) => ({ label: field.label, value: record.values[field.id] ?? "" }))
    .filter((row) => row.value);
}

/** السجل كمستند Word: ترويسة المدرسة والعنوان والحقول المعبّأة ومساحة التوقيع. */
function sheetHtml(tool: RecordTool, record: ToolRecord, studentName: string | null): string {
  const rows = sheetRows(tool, record)
    .map((row) => `<tr><th style="width:30%">${escapeHtml(row.label)}</th><td>${escapeHtml(row.value).replace(/\n/g, "<br>")}</td></tr>`)
    .join("");
  const who = studentName ? `<p>اسم الطالبة: ${escapeHtml(studentName)}</p>` : "";
  const signs = SHEET_SIGNS.map((sign) => `${sign}: ……………………`).join("&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;");
  return `<p>${SHEET_SCHOOL}</p><h1>${escapeHtml(tool.title)}</h1>${who}<table>${rows}</table><p style="margin-top:24pt">${signs}</p>`;
}

/** معاينة السجل كما سيُنزَّل. */
function RecordSheet({ tool, record, studentName }: { tool: RecordTool; record: ToolRecord; studentName: string | null }) {
  return (
    <div aria-label={`معاينة ${recordTitle(tool, record)}`} role="region" className="mt-2 rounded-xl border-2 bg-card p-4 leading-relaxed">
      <p className="text-sm text-muted-foreground">{SHEET_SCHOOL}</p>
      <h4 className="mt-1 text-lg font-extrabold">{tool.title}</h4>
      {studentName && <p>اسم الطالبة: {studentName}</p>}
      <div className="overflow-x-auto"><table className="mt-2 w-full border-collapse text-sm">
        <tbody>
          {sheetRows(tool, record).map((row) => (
            <tr key={row.label} className="border align-top">
              <th scope="row" className="w-1/3 border bg-muted p-2 text-start font-bold">
                {row.label}
              </th>
              <td className="whitespace-pre-wrap border p-2">{row.value}</td>
            </tr>
          ))}
        </tbody>
      </table></div>
      <p className="mt-6 flex flex-wrap gap-x-10 gap-y-2 text-sm">
        {SHEET_SIGNS.map((sign) => (
          <span key={sign}>{sign}: ……………………</span>
        ))}
      </p>
    </div>
  );
}

/** قسم بسجلات قابلة للتحرير (محاضر، تطوير، اختبارات، منهج، توزيع) يُرسم من بياناته. */
function RecordsTool({
  tool,
  state,
  update,
  student,
  onView,
}: {
  tool: RecordTool;
  state: AppState;
  update: Update;
  student: Student;
  onView: (view: SectionId) => void;
}) {
  const studentId = tool.perStudent ? student.id : null;
  // قائمة الاختبارات تتبع حالة الطالبة؛ بقية الأقسام كما في بياناتها
  const fields =
    tool.id === "tests"
      ? tool.fields.map((field) =>
          field.id === "test" ? { ...field, options: trackTests(student.track, field.options ?? []) } : field,
        )
      : tool.id === "distribution"
        ? tool.fields.map((field) => field.id === "week" ? { ...field, options: Array.from({ length: 20 }, (_, i) => `الأسبوع ${i + 1}`) } : field)
        : tool.fields;
  const records = toolRecords(state, tool.id, studentId);
  const [draft, setDraft] = useState<{ id: string; values: Record<string, string> } | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [archive, setArchive] = useState(false);
  const [shown, setShown] = useState<string | null>(null);
  const studentName = tool.perStudent ? student.name : null;
  const filed = (record: ToolRecord) => Boolean(record.values["archived"]);
  const setFiled = (record: ToolRecord, value: string) =>
    update((s) => setToolValue(s, tool.id, record.id, "archived", value, new Date().toISOString()));
  const ordered = [...records.filter((record) => !filed(record)), ...records.filter(filed)];
  const menu = tool.cards !== undefined && !archive && !draft;

  const save = () => {
    if (!draft) return;
    if (!Object.values(draft.values).some((value) => value.trim())) {
      setProblem("اكتبي حقلاً واحداً على الأقل قبل الحفظ.");
      return;
    }
    update((s) =>
      saveToolRecord(
        s,
        tool.id,
        { id: draft.id, studentId, values: draft.values },
        tool.keepHistory,
        new Date().toISOString(),
      ),
    );
    setProblem(null);
    setDraft(null);
    setArchive(true);
  };

  return (
    <Section
      icon={tool.icon}
      title={tool.perStudent ? `${tool.title} — ${student.name}` : tool.title}
      action={
        !draft && !menu && (
          <Button onClick={() => setDraft({ id: newId(tool.id), values: {} })}>
            <Plus aria-hidden="true" />
            {tool.addLabel}
          </Button>
        )
      }
    >
      <p className="leading-relaxed text-muted-foreground">{tool.intro}</p>
      {tool.id === "distribution" && (
        <p className="mt-2 rounded-xl bg-muted px-3 py-2 text-sm leading-relaxed">
          هذا توزيع المنهج المرجعي، وليس خطة تدخل للطالبة. اختاري منه موضوع الصف، ثم حددي في خطة الطالبة المهارة التي تحتاج دعمًا والهدف الفردي؛ حضّري درسًا جسريًا يربطهما بموضوع المنهج. لا يعني إدراج الأسبوع أن الطالبة درسته أو أتقنته.
        </p>
      )}
      {tool.pickStudent && (
        <div className="mt-3 rounded-2xl border bg-background p-3">
          <Label htmlFor={`${tool.id}-student`} className="font-bold">
            اختاري الطالبة
          </Label>
          <Picker
            id={`${tool.id}-student`}
            value={student.id}
            onChange={(id) => update((s) => ({ ...s, activeStudentId: id }))}
            className={cn(FIELD_CLASS, "mt-1")}
            options={state.students.map((item) => ({ value: item.id, label: item.name }))}
          />
        </div>
      )}
      {tool.cards && menu && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <IconCard
            icon={tool.id}
            title={tool.cards.fill.title}
            hint={tool.cards.fill.hint}
            onClick={() => setDraft({ id: newId(tool.id), values: {} })}
          />
          <IconCard
            icon="archive"
            title={tool.cards.archive.title}
            hint={`${tool.cards.archive.hint} · ${records.length} محفوظ`}
            onClick={() => setArchive(true)}
          />
        </div>
      )}
      {tool.cards && archive && !draft && (
        <Button variant="outline" className="mt-3" onClick={() => setArchive(false)}>
          <ArrowRight aria-hidden="true" />
          العودة إلى {tool.title}
        </Button>
      )}
      {tool.id === "tests" && student.track && (
        <p className="mt-2 rounded-xl bg-muted px-3 py-2 text-sm leading-relaxed">{TRACK_DRAFT_NOTE}</p>
      )}
      {tool.draftNote && (
        <p className="mt-2 rounded-xl bg-accent px-3 py-2 text-sm font-bold text-accent-foreground">
          ⚠️ {tool.draftNote}
        </p>
      )}
      {draft && (
        <div className="mt-3 rounded-2xl border-2 border-primary/25 bg-primary-soft p-3">
          <div className="grid gap-3 md:grid-cols-2">
            {fields.map((field) => (
              <FieldEditor
                key={field.id}
                field={field}
                idPrefix={`${tool.id}-draft`}
                value={draft.values[field.id] ?? ""}
                onChange={(value) =>
                  setDraft({ ...draft, values: { ...draft.values, [field.id]: value } })
                }
              />
            ))}
          </div>
          {tool.schedule && (
            <ScheduleNote caseFile={state.caseFiles[student.id] ?? {}} values={draft.values} />
          )}
          {problem && (
            <p role="alert" className="mt-2 text-sm font-bold text-destructive">
              {problem}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={save}>
              <Save aria-hidden="true" />
              حفظ
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setProblem(null);
                setDraft(null);
              }}
            >
              إلغاء
            </Button>
          </div>
        </div>
      )}
      {menu ? null : records.length === 0 && !draft ? (
        <p className="mt-3 rounded-xl bg-muted p-4 text-center">
          لا توجد سجلات بعد. اضغطي «{tool.addLabel}».
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {ordered.map((record) => {
            const questions = tool.quizField
              ? parseQuestionLines(record.values[tool.quizField] ?? "")
              : [];
            return (
              <li key={record.id} className={cn("rounded-xl border bg-background p-3", filed(record) && "bg-muted")}>
                <div className="grid gap-2">
                  <div className="min-w-0">
                    <p className="font-bold">
                      {recordTitle(tool, record)}
                      {filed(record) && (
                        <span className="ms-2 rounded-full border px-2 py-0.5 text-xs font-medium">
                          مؤرشف {record.values["archived"]}
                        </span>
                      )}
                      {(tool.id === "sessions" ? achievementDate(record.values)?.date : record.values["done"]) && (
                        <span className="ms-2 rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">
                          منجز {tool.id === "sessions" ? achievementDate(record.values)?.date : record.values["done"]}
                        </span>
                      )}
                    </p>
                    {tool.schedule && (
                      <ScheduleNote caseFile={state.caseFiles[student.id] ?? {}} values={record.values} />
                    )}
                    <dl className="mt-1 space-y-1 text-sm">
                      {tool.fields
                        .filter(
                          (field) =>
                            !tool.titleFields.includes(field.id) && record.values[field.id] && shown !== record.id,
                        )
                        .map((field) => (
                          <div key={field.id}>
                            <dt className="inline font-bold text-muted-foreground">
                              {field.label}:{" "}
                            </dt>
                            <dd className="inline whitespace-pre-wrap">
                              {record.values[field.id]}
                            </dd>
                          </div>
                        ))}
                    </dl>
                    {tool.id === "distribution" && record.values["source"] && (
                      <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
                        المصدر: {record.values["source"]}
                        {record.values["dateRange"] && ` · ${record.values["dateRange"]}`}
                        {record.values["sourceNote"] && `\n${record.values["sourceNote"]}`}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1" role="group" aria-label={`إجراءات ${recordTitle(tool, record)}`}>
                    {tool.id === "waitlist" && !filed(record) && (
                      <Button
                        size="sm"
                        disabled={!record.values["name"]}
                        onClick={() => {
                          const idBase = `s-${Date.now().toString(36)}`;
                          const now = new Date().toISOString();
                          update((s) => activateWaitlist(s, record.id, idBase, now)?.state ?? s);
                          onView("iep");
                        }}
                      >
                        <UserPlus aria-hidden="true" />
                        {record.values["status"] === WAITLIST_ACTIVE ? "فتح خطة الطالبة" : "تحويل إلى طالبة نشطة وفتح خطتها"}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      aria-expanded={shown === record.id}
                      onClick={() => setShown(shown === record.id ? null : record.id)}
                    >
                      {shown === record.id ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                      {shown === record.id ? "إغلاق المعاينة" : "معاينة"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={filed(record)}
                      aria-label={`تعديل ${recordTitle(tool, record)}`}
                      onClick={() => setDraft({ id: record.id, values: { ...record.values } })}
                    >
                      <Pencil aria-hidden="true" />
                      تعديل
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const name = `${tool.title}${studentName ? `-${studentName}` : ""}`;
                        void deliverFile(wordBlob(name, sheetHtml(tool, record, studentName)), `${name}.doc`);
                      }}
                    >
                      <Download aria-hidden="true" />
                      تنزيل
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setFiled(record, filed(record) ? "" : todayIso())}
                    >
                      {filed(record) ? <ArchiveRestore aria-hidden="true" /> : <Archive aria-hidden="true" />}
                      {filed(record) ? "إلغاء الأرشفة" : "أرشفة"}
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      disabled={filed(record)}
                      aria-label={`حذف ${recordTitle(tool, record)}`}
                      onClick={() => {
                        if (window.confirm(`حذف «${recordTitle(tool, record)}»؟`)) {
                          update((s) => removeToolRecord(s, tool.id, record.id));
                        }
                      }}
                    >
                      <Trash2 aria-hidden="true" />
                    </Button>
                  </div>
                </div>
                {shown === record.id && <RecordSheet tool={tool} record={record} studentName={studentName} />}
                {questions.length > 0 && (
                  <div className="mt-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setPlaying(playing === record.id ? null : record.id)}
                    >
                      {playing === record.id
                        ? "إغلاق العرض التفاعلي"
                        : `▶ عرض تفاعلي (${questions.length} أسئلة)`}
                    </Button>
                    {playing === record.id && (
                      <div className="mt-2">
                        <QuizGame quiz={questions} />
                      </div>
                    )}
                  </div>
                )}
                {record.history.length > 0 && (
                  <details className="mt-2 text-sm">
                    <summary className="cursor-pointer font-bold text-primary">
                      السجل السابق ({record.history.length})
                    </summary>
                    <ul className="mt-1 space-y-1">
                      {record.history.map((old) => (
                        <li key={old.at} className="rounded-lg bg-muted px-2 py-1">
                          <bdi>{old.at.slice(0, 10)}</bdi>:{" "}
                          {tool.fields
                            .filter((field) => old.values[field.id])
                            .map((field) => `${field.label}: ${old.values[field.id]}`)
                            .join(" · ")}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Section>
  );
}

/** شواهد الأداء الوظيفي للمعلمة: لكل عنصر شواهده من المنصة وما ترفعه من صور وملفات PDF. */
export type EvidenceImages = Record<string, { name: string; url: string }[]>;

function performanceRows(state: AppState) {
  return PERFORMANCE_ELEMENTS.map((element) => {
    const files = attachmentsOf(state, TEACHER_FILES_ID, performanceSlot(element.n));
    const sources = element.sources.map((source) => ({ source, count: evidenceCount(state, source) }));
    return { element, files, sources };
  });
}

/** ملف شواهد الأداء الوظيفي للطباعة PDF: جدول العناصر على شكل جدول المعلمة، ثم ملحق بصور الشواهد. */
export function PerformanceReport({ state, images }: { state: AppState; images: EvidenceImages }) {
  const rows = performanceRows(state);
  return (
    <div id="masarat-report" className="report print-only" dir="rtl">
      <p>{SHEET_SCHOOL}</p>
      <h1>شواهد الأداء الوظيفي للمعلمة</h1>
      <p>المعلمة: عذاء الحارثي — معلمة صعوبات التعلم</p>
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>العنصر</th>
            <th>الوزن النسبي</th>
            <th>أمثلة على تحقق العنصر</th>
            <th>الشواهد من المنصة</th>
            <th>الشواهد المرفقة</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ element, files, sources }) => (
            <tr key={element.n}>
              <td>{element.n}</td>
              <td>{element.title}</td>
              <td>{element.weight}%</td>
              <td>{element.achieved.map((line) => `- ${line}`).join("\n")}</td>
              <td>
                {sources
                  .filter((item) => item.count > 0)
                  .map((item) => `- ${item.source.label}: ${item.count}`)
                  .join("\n") || "\u00a0"}
              </td>
              <td>{files.map((file) => `- ${file.name}`).join("\n") || "\u00a0"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="report-signs">المعلمة: ……………………     مديرة المدرسة: ……………………</p>
      {rows
        .filter(({ element }) => (images[performanceSlot(element.n)] ?? []).length > 0)
        .map(({ element }) => (
          <div key={element.n} className="report-form">
            <h2>
              ملحق الشواهد — {element.n}. {element.title}
            </h2>
            {(images[performanceSlot(element.n)] ?? []).map((image) => (
              <figure key={image.url} className="keep report-evidence">
                <img src={image.url} alt={image.name} />
                <figcaption>{image.name}</figcaption>
              </figure>
            ))}
          </div>
        ))}
    </div>
  );
}

function PerformanceTool({
  state,
  update,
  onView,
  onPrint,
}: {
  state: AppState;
  update: Update;
  onView: (view: SectionId) => void;
  onPrint: (images: EvidenceImages) => void;
}) {
  const [busy, setBusy] = useState(false);
  // الصور تُقرأ من الجهاز وتُجهَّز قبل فتح نافذة الطباعة حتى تظهر في ملف PDF.
  const print = async () => {
    setBusy(true);
    const images: EvidenceImages = {};
    try {
      for (const element of PERFORMANCE_ELEMENTS) {
        const slot = performanceSlot(element.n);
        for (const file of attachmentsOf(state, TEACHER_FILES_ID, slot)) {
          if (/\.pdf$/i.test(file.name)) continue;
          const blob = await loadFile(file.id).catch(() => null);
          if (!blob) continue;
          const url = URL.createObjectURL(blob);
          images[slot] = [...(images[slot] ?? []), { name: file.name, url }];
        }
      }
    } finally {
      setBusy(false);
    }
    onPrint(images);
  };
  const rows = PERFORMANCE_ELEMENTS.map((element) => {
    const files = attachmentsOf(state, TEACHER_FILES_ID, performanceSlot(element.n));
    const sources = element.sources.map((source) => ({ source, count: evidenceCount(state, source) }));
    const platform = sources.reduce((sum, item) => sum + item.count, 0);
    return { element, files, sources, platform };
  });
  const covered = rows.filter((row) => row.files.length > 0 || row.platform > 0).length;
  const uploaded = rows.reduce((sum, row) => sum + row.files.length, 0);

  const download = () => {
    const body = rows
      .map(
        (row) =>
          `<tr><td>${row.element.n}</td><td>${escapeHtml(row.element.title)}</td><td>${row.element.weight}%</td><td>${
            row.sources
              .filter((item) => item.count > 0)
              .map((item) => `${escapeHtml(item.source.label)}: ${item.count}`)
              .join("<br>") || "&nbsp;"
          }</td><td>${row.files.map((file) => escapeHtml(file.name)).join("<br>") || "&nbsp;"}</td></tr>`,
      )
      .join("");
    const html = `<p>${SHEET_SCHOOL}</p><h1>شواهد الأداء الوظيفي</h1><table><thead><tr><th>م</th><th>العنصر</th><th>الوزن</th><th>شواهد من المنصة</th><th>الشواهد المرفوعة</th></tr></thead><tbody>${body}</tbody></table><p style="margin-top:24pt">المعلمة: ……………………&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;مديرة المدرسة: ……………………</p>`;
    void deliverFile(wordBlob("شواهد-الأداء-الوظيفي", html), "شواهد-الأداء-الوظيفي.doc");
  };

  return (
    <Section
      icon="🏆"
      title="شواهد الأداء الوظيفي"
      action={
        <span className="flex flex-wrap gap-1.5">
          <Button disabled={busy} onClick={() => void print()}>
            <Printer aria-hidden="true" />
            {busy ? "جارٍ التجهيز…" : "طباعة الشواهد PDF"}
          </Button>
          <Button variant="outline" onClick={download}>
            <Download aria-hidden="true" />
            تنزيل Word
          </Button>
        </span>
      }
    >
      <p className="leading-relaxed text-muted-foreground">
        لكل عنصر من عناصر تقويم الأداء: شواهدكِ الموجودة في المنصة تُعدّ تلقائياً، وأضيفي إليها صوراً أو ملفات PDF.
        الشواهد تخصكِ أنتِ، وأعداد المنصة مجموعة من ملفات الطالبات كلها دون أسماء.
      </p>
      <p className="mt-2 rounded-xl bg-accent px-3 py-2 text-sm font-bold text-accent-foreground">
        ⚠️ العناصر والأوزان وأمثلة الشواهد من الجدول الذي أرفقتِه، وليست نصاً رسمياً متحققاً منه؛ بانتظار التحقق من الدليل المعتمد.
      </p>
      <p className="mt-2 font-bold">
        عناصر لها شواهد: {covered} من {rows.length} · الملفات المرفوعة: {uploaded}
      </p>
      <ol className="mt-3 space-y-3">
        {rows.map(({ element, files, sources }) => (
          <li key={element.n} className="min-w-0 space-y-2 rounded-2xl border bg-background p-3">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2">
              <h3 className="min-w-0 text-lg font-extrabold leading-snug">
                {element.n}. {element.title}
              </h3>
              <span className="rounded-full bg-primary-soft px-2 py-0.5 text-sm font-bold text-primary">
                الوزن {element.weight}%
              </span>
            </div>
            <p className="text-sm text-muted-foreground">أمثلة شواهد: {element.examples.join("، ")}.</p>
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={`شواهد المنصة — ${element.title}`}>
              <span className="text-sm font-bold">من المنصة:</span>
              {sources.map(({ source, count }) => (
                <Button
                  key={source.label}
                  size="sm"
                  variant={count > 0 ? "secondary" : "ghost"}
                  className="h-auto min-h-8 whitespace-normal py-1"
                  onClick={() => onView(source.view)}
                >
                  {source.label}: {count}
                </Button>
              ))}
            </div>
            <Attachments
              images
              label={`شواهد مرفوعة — ${element.title}`}
              items={files}
              onAdd={(a) => update((s) => addAttachment(s, TEACHER_FILES_ID, performanceSlot(element.n), a))}
              onRemove={(id) => update((s) => removeAttachment(s, TEACHER_FILES_ID, performanceSlot(element.n), id))}
            />
          </li>
        ))}
      </ol>
    </Section>
  );
}

type OpenForm = (formId: string) => void;

/** بطاقات «ملفات العمل»: كل بطاقة تفتح بنداً من المنصة أو نموذجاً في ملف حالة الطالبة المختارة. */
function WorkHub({ student, onView, onOpenForm }: { student: Student; onView: (view: SectionId) => void; onOpenForm: OpenForm }) {
  return (
    <section aria-label="بنود ملفات العمل" className="space-y-2">
      <p className="text-sm text-muted-foreground">
        اضغطي أي بطاقة لفتحها. البطاقات التي فيها رقم نموذج تفتح النموذج في ملف حالة الطالبة المختارة: {student.name}.
      </p>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {WORK_HUB.map((card) => {
          const target = card.target;
          return (
            <IconCard
              key={card.title}
              icon={card.icon}
              title={card.title}
              hint={card.hint}
              onClick={() => ("view" in target ? onView(target.view) : onOpenForm(target.form))}
            />
          );
        })}
      </div>
    </section>
  );
}

/** جدول المعلمة الأسبوعي، مجموعاً من جداول حصص المواد في خطط الطالبات. */
function TeacherTable({ state }: { state: AppState }) {
  const [names, setNames] = useState(true);
  const table = teacherTimetable(
    state.students,
    state.caseFiles,
    IEP_PLANS.map((plan) => plan.formId),
    IEP_GRID_ID,
    SCHOOL_DAYS.length,
    DAY_PERIODS,
  );
  const empty = table.flat(2).length === 0;
  return (
    <Section icon="🗓️" title="جدول المعلمة">
      <p className="leading-relaxed text-muted-foreground">
        يُبنى تلقائياً من جدول حصص كل مادة في «الخطة الفردية» لكل طالبة. لتعديله عدّلي جدول الحصص في خطة الطالبة.
      </p>
      <label className="mt-2 flex cursor-pointer items-center gap-2 font-medium">
        <input type="checkbox" className="size-5 accent-primary" checked={names} onChange={(e) => setNames(e.target.checked)} />
        إظهار أسماء الطالبات مع الحصص
      </label>
      {empty ? (
        <p className="mt-3 rounded-xl bg-muted p-3">لا توجد حصص في جداول الطالبات بعد.</p>
      ) : (
        <div className="mt-3 overflow-x-auto rounded-xl border">
          <table className="w-full min-w-[44rem] border-collapse text-sm">
            <thead>
              <tr className="bg-muted">
                <th className="p-2 text-start font-bold">اليوم</th>
                {Array.from({ length: DAY_PERIODS }, (_, p) => (
                  <th key={p} className="p-2 text-start font-bold">
                    الحصة {p + 1}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {table.map((row, day) => (
                <tr key={day} className="border-t align-top">
                  <th scope="row" className="whitespace-nowrap p-2 text-start">
                    {SCHOOL_DAYS[day]}
                  </th>
                  {row.map((slots, p) => {
                    const subjects = [...new Set(slots.map((slot) => slot.planId))];
                    return (
                      <td key={p} className={cn("p-2", slots.length > 0 && "bg-primary-soft")}>
                        {names
                          ? slots.map((slot) => (
                              <p key={`${slot.studentId}-${slot.planId}`} className="leading-snug">
                                <strong>{IEP_PLANS.find((plan) => plan.formId === slot.planId)?.label}</strong>
                                <br />
                                {slot.name}
                              </p>
                            ))
                          : subjects.map((planId) => (
                              <p key={planId} className="font-bold leading-snug">
                                {IEP_PLANS.find((plan) => plan.formId === planId)?.label}
                              </p>
                            ))}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}

function WorkFileDetails({ item, onSave, children }: {
  item: ChecklistItem;
  onSave: (item: ChecklistItem) => void;
  children: ReactNode;
}) {
  const [label, setLabel] = useState(item.label);
  const [date, setDate] = useState(item.fileDate ?? "");
  const [notes, setNotes] = useState(item.notes ?? "");
  const [saved, setSaved] = useState(false);
  return (
    <Section icon="🗂️" title={`تفاصيل — ${item.label}`} sub defaultOpen={false}>
      <div className="grid gap-2">
        <Label htmlFor={`${item.id}-label`}>اسم ملف العمل</Label>
        <Input id={`${item.id}-label`} value={label} onChange={(e) => { setLabel(e.target.value); setSaved(false); }} />
        <Label htmlFor={`${item.id}-date`}>تاريخ ملف العمل</Label>
        <Input id={`${item.id}-date`} type="date" value={date} onChange={(e) => { setDate(e.target.value); setSaved(false); }} />
        <Label htmlFor={`${item.id}-notes`}>ملاحظات ملف العمل</Label>
        <Textarea id={`${item.id}-notes`} value={notes} onChange={(e) => { setNotes(e.target.value); setSaved(false); }} />
        <Button type="button" disabled={!label.trim()} onClick={() => {
          onSave({ ...item, label: label.trim(), fileDate: date, notes }); setSaved(true);
        }}>حفظ بيانات ملف العمل</Button>
        {saved && <p role="status">حُفظت بيانات ملف العمل.</p>}
        {children}
      </div>
    </Section>
  );
}

function WorkFiles({ state, update }: { state: AppState; update: Update }) {
  const items: ChecklistItem[] =
    state.tools.checklist ??
    DEFAULT_WORK_FILES.map((label, i) => ({ id: `w${i}`, label, done: false }));
  const [label, setLabel] = useState("");
  const [fileDate, setFileDate] = useState("");
  const setItems = (next: ChecklistItem[]) =>
    update((s) => ({ ...s, tools: { ...s.tools, checklist: next } }));
  const done = items.filter((item) => item.done).length;
  const add = () => {
    if (!label.trim()) return;
    setItems([...items, { id: newId("w"), label: label.trim(), done: false, ...(fileDate ? { fileDate } : {}) }]);
    setLabel("");
  };
  return (
    <Section icon="🗂️" title="قائمة متابعة ملفات العمل">
      <p className="font-bold" role="status">
        أُنجز {done} من {items.length}
      </p>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
        <div
          className="h-full bg-primary transition-[width] motion-reduce:transition-none"
          style={{ width: `${items.length ? (done / items.length) * 100 : 0}%` }}
        />
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        قائمة مبدئية من صياغة المنصة وليست نصاً رسمياً؛ احذفي ما لا يخصكِ وأضيفي ملفاتكِ.
      </p>
      <ul className="mt-3 grid gap-2 sm:grid-cols-2">
        {items.map((item) => (
          <li
            key={item.id}
            className={cn(
              "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-xl border px-3 py-2 transition-colors",
              item.done ? "border-primary bg-primary-soft" : "bg-background",
            )}
          >
            <label className="flex min-w-0 cursor-pointer items-center gap-2 font-medium">
              <input
                type="checkbox"
                className="size-5 shrink-0 accent-primary"
                checked={item.done}
                onChange={(e) =>
                  setItems(
                    items.map((x) => (x.id === item.id ? { ...x, done: e.target.checked } : x)),
                  )
                }
              />
              <span className="min-w-0">{item.label}</span>
            </label>
            <Button
              size="icon"
              variant="ghost"
              aria-label={`حذف ${item.label} من القائمة`}
              onClick={() => {
                if (window.confirm(`حذف «${item.label}» من القائمة؟`))
                  setItems(items.filter((x) => x.id !== item.id));
              }}
            >
              <Trash2 aria-hidden="true" />
            </Button>
            <div className="col-span-full min-w-0 space-y-1">
              <p className="text-sm text-muted-foreground">التاريخ: <bdi>{item.fileDate || "لم تختاري تاريخاً"}</bdi></p>
              <WorkFileDetails item={item} onSave={(next) => update((s) => ({
                ...s, tools: { ...s.tools, checklist: (s.tools.checklist ?? items).map((x) => x.id === next.id ? { ...x, label: next.label, fileDate: next.fileDate ?? "", notes: next.notes ?? "" } : x) },
              }))}>
                <Attachments label={`مرفقات ${item.label}`} images
                  items={attachmentsOf(state, TEACHER_FILES_ID, `workfile-${item.id}`)}
                  onAdd={(a) => update((s) => addAttachment(s, TEACHER_FILES_ID, `workfile-${item.id}`, a))}
                  onRemove={(id) => update((s) => removeAttachment(s, TEACHER_FILES_ID, `workfile-${item.id}`, id))}
                />
              </WorkFileDetails>
            </div>
          </li>
        ))}
      </ul>
      <div className="mt-3 grid gap-1">
        <Label htmlFor="workfile-new-date">تاريخ ملف العمل الجديد</Label>
        <Input id="workfile-new-date" type="date" value={fileDate} onChange={(e) => setFileDate(e.target.value)} />
        <p className="text-xs text-muted-foreground">التاريخ باختياركِ؛ لا يُضاف تاريخ اليوم تلقائياً.</p>
      </div>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
        <div className="grid gap-1">
          <Label htmlFor="workfile-new">إضافة ملف إلى القائمة</Label>
          <Input
            id="workfile-new"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && add()}
          />
        </div>
        <Button onClick={add}>إضافة</Button>
      </div>
    </Section>
  );
}

function CalendarTool({ state, update }: { state: AppState; update: Update }) {
  const calendar = state.tools.calendar;
  const set = (patch: Partial<typeof calendar>) =>
    update((s) => ({ ...s, tools: { ...s.tools, calendar: { ...s.tools.calendar, ...patch } } }));
  const [holiday, setHoliday] = useState({ name: "", from: "", to: "" });
  const weeks = schoolWeeks(calendar.start);
  const offIn = (from: string, to: string) =>
    calendar.holidays.filter((h) => h.from && h.from <= to && (h.to || h.from) >= from);
  return (
    <Section icon="🗓️" title="التقويم الدراسي">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1">
          <Label htmlFor="cal-start">بداية العام الدراسي</Label>
          <Input
            id="cal-start"
            type="date"
            value={calendar.start}
            onChange={(e) => set({ start: e.target.value })}
          />
          {calendar.start && (
            <p className="text-sm text-muted-foreground">{hijriDate(calendar.start)}</p>
          )}
        </div>
        <div className="grid gap-1">
          <Label htmlFor="cal-end">نهاية العام الدراسي</Label>
          <Input
            id="cal-end"
            type="date"
            value={calendar.end}
            onChange={(e) => set({ end: e.target.value })}
          />
          {calendar.end && (
            <p className="text-sm text-muted-foreground">{hijriDate(calendar.end)}</p>
          )}
        </div>
      </div>

      <h3 className="mt-4 font-bold">الإجازات</h3>
      {calendar.holidays.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {calendar.holidays.map((h) => (
            <li
              key={h.id}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg bg-muted px-3 py-1.5"
            >
              <span className="min-w-0">
                <span className="font-bold">{h.name}</span> <bdi>{h.from}</bdi>
                {h.to && h.to !== h.from && (
                  <>
                    {" "}
                    إلى <bdi>{h.to}</bdi>
                  </>
                )}
              </span>
              <Button
                size="icon"
                variant="ghost"
                aria-label={`حذف إجازة ${h.name}`}
                onClick={() => set({ holidays: calendar.holidays.filter((x) => x.id !== h.id) })}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-2 grid gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
        <div className="grid gap-1">
          <Label htmlFor="hol-name">اسم الإجازة</Label>
          <Input
            id="hol-name"
            value={holiday.name}
            onChange={(e) => setHoliday({ ...holiday, name: e.target.value })}
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="hol-from">من</Label>
          <Input
            id="hol-from"
            type="date"
            value={holiday.from}
            onChange={(e) => setHoliday({ ...holiday, from: e.target.value })}
          />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="hol-to">إلى</Label>
          <Input
            id="hol-to"
            type="date"
            value={holiday.to}
            onChange={(e) => setHoliday({ ...holiday, to: e.target.value })}
          />
        </div>
        <Button
          disabled={!holiday.name.trim() || !holiday.from}
          onClick={() => {
            set({
              holidays: [
                ...calendar.holidays,
                {
                  id: newId("h"),
                  name: holiday.name.trim(),
                  from: holiday.from,
                  to: holiday.to || holiday.from,
                },
              ],
            });
            setHoliday({ name: "", from: "", to: "" });
          }}
        >
          إضافة إجازة
        </Button>
      </div>

      <h3 className="mt-4 font-bold">جدول الأسابيع (18 أسبوعاً)</h3>
      <p className="text-sm text-muted-foreground">
        يُولَّد من تاريخ البداية الذي تدخلينه (الأحد إلى الخميس)، وليس نصاً رسمياً من التقويم
        الدراسي المعتمد.
      </p>
      {weeks.length === 0 ? (
        <p className="mt-2 rounded-xl bg-muted p-4 text-center">
          أدخلي تاريخ بداية العام ليظهر جدول الأسابيع.
        </p>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[30rem] border-collapse text-sm">
            <thead>
              <tr className="bg-muted text-start">
                <th className="border p-2 text-start">الأسبوع</th>
                <th className="border p-2 text-start">من (الأحد)</th>
                <th className="border p-2 text-start">إلى (الخميس)</th>
                <th className="border p-2 text-start">إجازات</th>
              </tr>
            </thead>
            <tbody>
              {weeks.map((week) => (
                <tr key={week.n}>
                  <td className="border p-2 font-bold">{week.n}</td>
                  <td className="border p-2">
                    <bdi>{week.from}</bdi> · {hijriDate(week.from)}
                  </td>
                  <td className="border p-2">
                    <bdi>{week.to}</bdi>
                  </td>
                  <td className="border p-2">
                    {offIn(week.from, week.to)
                      .map((h) => h.name)
                      .join("، ")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  );
}

function SurveyTool({ state, update }: { state: AppState; update: Update }) {
  const saved = state.tools.survey;
  const [ratings, setRatings] = useState<number[]>(saved.ratings);
  const [notes, setNotes] = useState(saved.notes);
  return (
    <Section icon="⭐" title="استبيان المنصة">
      <p className="text-muted-foreground">قيّمي كل عبارة من 1 (لا أوافق) إلى 5 (أوافق تماماً).</p>
      <ol className="mt-3 space-y-3">
        {SURVEY_STATEMENTS.map((statement, i) => (
          <li key={statement} className="rounded-xl border bg-background p-3">
            <p className="font-bold" id={`survey-${i}`}>
              {i + 1}. {statement}
            </p>
            <div
              className="mt-2 flex flex-wrap gap-2"
              role="radiogroup"
              aria-labelledby={`survey-${i}`}
            >
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={ratings[i] === value}
                  aria-label={`${value} من 5`}
                  onClick={() => {
                    const next = [...ratings];
                    next[i] = value;
                    setRatings(next);
                  }}
                  className={cn(
                    "size-11 rounded-full border-2 text-lg font-bold transition-colors",
                    ratings[i] === value
                      ? "border-primary bg-primary text-primary-foreground"
                      : "bg-background hover:border-primary",
                  )}
                >
                  {value}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-3 grid gap-1">
        <Label htmlFor="survey-notes">ملاحظاتكِ</Label>
        <Textarea
          id="survey-notes"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Button
          onClick={() =>
            update((s) => ({
              ...s,
              tools: {
                ...s.tools,
                survey: { ratings, notes: notes.trim(), savedAt: new Date().toISOString() },
              },
            }))
          }
        >
          حفظ الاستبيان
        </Button>
        {saved.savedAt && (
          <p role="status" className="text-sm text-muted-foreground">
            آخر حفظ: {dayName(saved.savedAt.slice(0, 10))} <bdi>{saved.savedAt.slice(0, 10)}</bdi>
          </p>
        )}
      </div>
    </Section>
  );
}

function AboutTool() {
  return (
    <Section icon="ℹ️" title="عن المنصة">
      <p className="leading-relaxed">
        منصة تكافؤ أداة لمعلمة صعوبات التعلم في برنامج يسير بمتوسطة فاطمة بنت الخطاب: ملف مستقل لكل
        طالبة، ودروس جسر تسدّ فجوات المهارات، وقياس لتقدّم الطالبة عن نفسها.
      </p>
      <h3 className="mt-4 font-bold">ترتيب العمل المقترح</h3>
      <ol className="mt-2 list-decimal space-y-1.5 pe-0 ps-6 leading-relaxed">
        {WORK_ORDER.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <ul className="mt-4 space-y-2 text-sm">
        <li className="rounded-xl bg-accent px-3 py-2 font-medium text-accent-foreground">
          صياغة القوائم والقوالب في المنصة من عمل المنصة وليست نصاً رسمياً؛ المرجع دائماً هو أدلة
          وزارة التعليم.
        </li>
        <li className="rounded-xl bg-muted px-3 py-2">
          الخطة الانتقالية: بانتظار التحقق من دليل موثّق.
        </li>
        <li className="rounded-xl bg-muted px-3 py-2">الفصل الدراسي الثاني: مؤجّل حتى يُحدَّد.</li>
        <li className="rounded-xl bg-muted px-3 py-2">
          خصوصية الطالبات: البيانات في حساب المعلمة الخاص. لا تُدخلي بيانات حساسة قبل موافقة أولياء
          الأمور.
        </li>
      </ul>
    </Section>
  );
}

function AssistantTool({ state }: { state: AppState }) {
  const [open, setOpen] = useState<number | null>(null);
  const files = Object.values(state.attachments).flatMap((slots) => Object.values(slots).flat());
  return (
    <>
      <Section icon="❓" title="أسئلة عن استخدام المنصة">
        <p className="text-muted-foreground">
          اختاري سؤالاً لتظهر إجابته. إجابات ثابتة أعدّتها المنصة، وليست محادثة مفتوحة.
        </p>
        <ul className="mt-3 space-y-2">
          {ASSISTANT_ANSWERS.map((item, i) => (
            <li key={item.q} className="rounded-xl border bg-background">
              <button
                type="button"
                aria-expanded={open === i}
                onClick={() => setOpen(open === i ? null : i)}
                className="w-full px-3 py-2.5 text-start font-bold"
              >
                {open === i ? "▾" : "◂"} {item.q}
              </button>
              {open === i && <p className="border-t px-3 py-2.5 leading-relaxed">{item.a}</p>}
            </li>
          ))}
        </ul>
      </Section>
      <Section icon="🗄️" title="وكيل الملفات">
        <p className="leading-relaxed">
          النماذج والخطط والسجلات تُحفظ تلقائياً في هذا المتصفح، وملفات PDF المرفقة تُحفظ معها على
          هذا الجهاز. مسح بيانات المتصفح يمحوها، فاحتفظي بنسخ مطبوعة أو مصدَّرة مما يهمّكِ.
        </p>
        <p className="mt-2 font-bold" role="status">
          الطالبات: {state.students.length} · ملفات PDF المرفقة: {files.length}
        </p>
      </Section>
    </>
  );
}

/** لوحة توقيع بالمؤشر أو اللمس؛ تُخرج صورة PNG. */
function SignaturePad({ onSign }: { onSign: (png: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    const context = canvas.current?.getContext("2d");
    if (!context) return;
    context.lineWidth = 2.5;
    context.lineCap = "round";
    context.strokeStyle = "#111827";
  }, []);

  const point = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const el = event.currentTarget;
    const rect = el.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * el.width,
      y: ((event.clientY - rect.top) / rect.height) * el.height,
    };
  };

  return (
    <div>
      <canvas
        ref={canvas}
        width={600}
        height={180}
        aria-label="لوحة توقيع المديرة"
        className="w-full max-w-xl touch-none rounded-xl border-2 border-dashed bg-white"
        onPointerDown={(event) => {
          const context = event.currentTarget.getContext("2d");
          if (!context) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drawing.current = true;
          const { x, y } = point(event);
          context.beginPath();
          context.moveTo(x, y);
        }}
        onPointerMove={(event) => {
          if (!drawing.current) return;
          const context = event.currentTarget.getContext("2d");
          if (!context) return;
          const { x, y } = point(event);
          context.lineTo(x, y);
          context.stroke();
          setDrawn(true);
        }}
        onPointerUp={() => {
          drawing.current = false;
        }}
        onPointerCancel={() => {
          drawing.current = false;
        }}
      />
      <div className="mt-2 flex flex-wrap gap-2">
        <Button
          disabled={!drawn}
          onClick={() => canvas.current && onSign(canvas.current.toDataURL("image/png"))}
        >
          اعتماد الخطة بالتوقيع
        </Button>
        <Button
          variant="outline"
          disabled={!drawn}
          onClick={() => {
            const el = canvas.current;
            el?.getContext("2d")?.clearRect(0, 0, el.width, el.height);
            setDrawn(false);
          }}
        >
          مسح التوقيع
        </Button>
      </div>
    </div>
  );
}

/** مسار اعتماد خطة الطالبة المختارة: مسودة ← بانتظار الاعتماد ← معتمدة ← قيد التنفيذ. */
export function PlanApprovalCard({
  state,
  update,
  student,
}: {
  state: AppState;
  update: Update;
  student: Student;
}) {
  const approval = planApproval(state, student.id);
  const signed = approval.signature !== null;
  return (
    <Section icon="✍️" title={`مسار اعتماد الخطة — ${student.name}`}>
      <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="حالة الخطة">
        {APPROVAL_STATUSES.map((status: ApprovalStatus) => {
          const active = approval.status === status;
          const allowed = signed
            ? status === "معتمدة" || status === "قيد التنفيذ"
            : status === "مسودة" || status === "بانتظار الاعتماد";
          return (
            <li key={status}>
              <button
                type="button"
                aria-pressed={active}
                disabled={!allowed}
                onClick={() => update((s) => setApprovalStatus(s, student.id, status))}
                className={cn(
                  "w-full rounded-xl border-2 px-2 py-2.5 text-center font-bold transition-colors disabled:opacity-50",
                  active ? "border-primary bg-primary text-primary-foreground" : "bg-background",
                )}
              >
                {status}
              </button>
            </li>
          );
        })}
      </ol>
      {signed ? (
        <div className="mt-3">
          <p className="font-bold" role="status">
            اعتُمدت بتاريخ <bdi>{approval.date}</bdi>
            {approval.date && ` · ${hijriDate(approval.date)}`}
          </p>
          <img
            src={approval.signature ?? ""}
            alt="توقيع مديرة المدرسة"
            width={600}
            height={180}
            className="mt-2 h-auto w-full max-w-sm rounded-xl border bg-white"
          />
          <Button
            className="mt-2"
            variant="outline"
            onClick={() => {
              if (window.confirm("إلغاء اعتماد الخطة وحذف التوقيع؟"))
                update((s) => cancelApproval(s, student.id));
            }}
          >
            إلغاء الاعتماد
          </Button>
        </div>
      ) : (
        <div className="mt-3">
          <p className="mb-2 text-sm text-muted-foreground">
            توقّع مديرة المدرسة هنا بالإصبع أو المؤشر. الاعتماد يضع تاريخ اليوم وينقل الخطة إلى
            «معتمدة»، ويمكن إلغاؤه.
          </p>
          <SignaturePad
            onSign={(png) => update((s) => approvePlan(s, student.id, png, todayIso()))}
          />
        </div>
      )}
    </Section>
  );
}

/** يرسم القسم المختار من أقسام الأدوات؛ يعيد null للأقسام التي ترسمها الصفحة نفسها. */
export function ToolView({
  view,
  state,
  update,
  student,
  assistant,
  cloud,
  onView,
  onOpenForm,
  onPrintPerformance,
  aiStarter,
  iepReader,
}: {
  /** طلب جاهز من أيقونات الدرس يفتح المساعدة عليه */
  aiStarter?: AiStarter | undefined;
  iepReader?: import("@/lib/masarat/types").IepReader | undefined;
  view: SectionId;
  state: AppState;
  update: Update;
  student: Student;
  assistant: Assistant | undefined;
  cloud: CloudApi | undefined;
  onView: (view: SectionId) => void;
  onOpenForm: OpenForm;
  onPrintPerformance: (images: EvidenceImages) => void;
}) {
  const hub = SECTIONS.some((section) => section.id === view && section.hub);
  const back = hub && (
    <Button variant="outline" onClick={() => onView("workfiles")}>
      <ArrowRight aria-hidden="true" />
      العودة إلى ملفات العمل
    </Button>
  );
  const tool = RECORD_TOOLS.find((item) => item.id === view);
  if (tool)
    return (
      <>
        {back}
        {view === "distribution" && <CurriculumLibrary state={state} update={update} reader={iepReader} />}
        {view === "distribution" && <BridgeLessonPicker key={student.id} state={state} student={student} update={update} />}
        <RecordsTool key={`${tool.id}-${student.id}`} tool={tool} state={state} update={update} student={student} onView={onView} />
      </>
    );
  if (view === "teacher-table")
    return (
      <>
        {back}
        <TeacherTable state={state} />
      </>
    );
  if (view === "workfiles")
    return (
      <>
        <WorkHub student={student} onView={onView} onOpenForm={onOpenForm} />
        <WorkFiles state={state} update={update} />
      </>
    );
  if (view === "performance") return <PerformanceTool state={state} update={update} onView={onView} onPrint={onPrintPerformance} />;
  if (view === "calendar") return <CalendarTool state={state} update={update} />;
  if (view === "survey") return <SurveyTool state={state} update={update} />;
  if (view === "about") return <AboutTool />;
  if (view === "storage") return <StorageTool state={state} update={update} cloud={cloud} />;
  if (view === "assistant")
    return (
      <>
        <AiAssistant key={`ai-${student.id}-${aiStarter ? `${aiStarter.kind}-${aiStarter.detail ?? ""}-${aiStarter.planId}-${aiStarter.skill}` : ""}`} state={state} update={update} student={student} assistant={assistant} starter={aiStarter} />
        <AssistantTool state={state} />
      </>
    );
  return null;
}
