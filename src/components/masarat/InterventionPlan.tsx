import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { hijriDate, parseScore, planInputProblem } from "@/lib/masarat/logic";
import { SUBJECTS } from "@/lib/masarat/types";
import type {
  Attachment,
  InterventionPlan,
  Lesson,
  LessonRecord,
  PlanInput,
  PlanEntry,
  Planner,
  StudentPlans,
  Score,
  Student,
  SubjectId,
} from "@/lib/masarat/types";

import { Attachments } from "./Attachments";
import { Section } from "./parts";

const SELECT_CLASS =
  "h-11 w-full min-w-0 rounded-lg border border-input bg-background px-3 text-base font-medium";

const PROBLEMS = {
  scores: "أدخلي نتيجة قياس واحدة على الأقل (نطقاً أو كتابةً).",
  difficulties: "اكتبي ملاحظاتك عن صعوبات الطالبة أولاً.",
  skill: "اكتبي المهارة المستهدفة.",
} as const;

function ScoreFields({
  title,
  score,
  onChange,
}: {
  title: string;
  score: Score;
  onChange: (score: Score) => void;
}) {
  return (
    <fieldset className="min-w-0 rounded-xl border p-3">
      <legend className="px-1 font-bold">{title}</legend>
      <div className="grid grid-cols-2 gap-2">
        {(["oral", "written"] as const).map((part) => (
          <label key={part} className="grid min-w-0 gap-1 text-sm">
            {part === "oral" ? "نطقاً" : "كتابةً"}
            <Input
              type="number"
              inputMode="numeric"
              min={0}
              max={100}
              aria-label={`${title} ${part === "oral" ? "نطقاً" : "كتابةً"} (خطة التدخل)`}
              value={score[part] ?? ""}
              placeholder="من 100"
              className="h-11 text-base"
              onChange={(e) => onChange({ ...score, [part]: parseScore(e.target.value) })}
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function PlanBody({ plan }: { plan: InterventionPlan }) {
  return (
    <>
      <h3>قراءة المستوى الحالي</h3>
      <p>{plan.summary}</p>
      <h3>الأهداف قصيرة المدى</h3>
      <ol>
        {plan.goals.map((g, i) => (
          <li key={i}>{g}</li>
        ))}
      </ol>
      <h3>استراتيجيات التدريس</h3>
      <ul>
        {plan.strategies.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ul>
      <h3>الأنشطة العلاجية</h3>
      {plan.activities.map((a, i) => (
        <div key={i} className="plan-activity keep">
          <h4>
            {i + 1}. {a.title} — {a.minutes} دقيقة
          </h4>
          <p>
            <strong>الهدف: </strong>
            {a.goal}
          </p>
          <ol>
            {a.steps.map((s, j) => (
              <li key={j}>{s}</li>
            ))}
          </ol>
          <p>
            <strong>الأدوات: </strong>
            {a.materials}
          </p>
        </div>
      ))}
      <h3>المتابعة وقياس التقدم</h3>
      <p>{plan.followUp}</p>
      <h3>دعم الأسرة</h3>
      <p>{plan.home}</p>
    </>
  );
}

export function defaultPlanInput(student: Student, lesson: Lesson): PlanInput {
  return {
    grade: student.grade,
    subject: lesson.subject,
    skill: lesson.skill,
    pre: { oral: null, written: null },
    post: { oral: null, written: null },
    difficulties: "",
  };
}

export function InterventionPlanCard({
  student,
  lesson,
  record,
  plans,
  planner,
  onDraft,
  onAdd,
  onRemove,
  onExport,
  files,
  onAttach,
  onDetach,
  attachHint,
}: {
  student: Student;
  lesson: Lesson;
  record: LessonRecord;
  plans: StudentPlans;
  /** غير متاح في الملف المستقل لأنه يعمل دون إنترنت */
  planner: Planner | undefined;
  onDraft: (input: PlanInput) => void;
  onAdd: (entry: PlanEntry) => void;
  onRemove: (entryId: string) => void;
  onExport: (entryId: string, mode: "pdf" | "word") => void;
  files: Attachment[];
  onAttach: (attachment: Attachment) => void;
  onDetach: (attachmentId: string) => void;
  attachHint: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(plans.entries[0]?.id ?? null);
  const input: PlanInput = { ...(plans.draft ?? defaultPlanInput(student, lesson)), grade: student.grade };
  const opened = plans.entries.find((e) => e.id === openId) ?? null;
  const setInput = (patch: Partial<PlanInput>) => onDraft({ ...input, ...patch });

  const generate = async () => {
    const problem = planInputProblem(input);
    if (problem) {
      setError(PROBLEMS[problem]);
      return;
    }
    if (!planner) return;
    setError(null);
    setBusy(true);
    try {
      const result = await planner(input);
      if (result.ok) {
        const id = `p-${Date.now().toString(36)}`;
        onAdd({ id, input, plan: result.plan, createdAt: new Date().toISOString() });
        setOpenId(id);
      } else setError(result.error);
    } catch {
      setError("تعذّر الاتصال. تأكدي من الإنترنت ثم أعيدي المحاولة.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section icon="✨" title={`خطة التدخل الذكية — ${student.name}`}>
      <p className="mb-3 text-sm leading-relaxed text-muted-foreground">
        أدخلي نتائج قياس الطالبة وملاحظاتك عن صعوباتها، فيقترح الذكاء الاصطناعي خطة تدخل وأنشطة
        علاجية تراجعينها وتعدّلينها. لا يُرسل اسم الطالبة.
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        <div className="grid min-w-0 gap-1">
          <Label htmlFor="plan-subject">المادة</Label>
          <select
            id="plan-subject"
            className={SELECT_CLASS}
            value={input.subject}
            onChange={(e) => setInput({ subject: e.target.value as SubjectId })}
          >
            {(Object.keys(SUBJECTS) as SubjectId[]).map((id) => (
              <option key={id} value={id}>
                {SUBJECTS[id].name}
              </option>
            ))}
          </select>
        </div>
        <div className="grid min-w-0 gap-1">
          <Label htmlFor="plan-skill">المهارة المستهدفة</Label>
          <Input
            id="plan-skill"
            className="h-11 text-base"
            value={input.skill}
            maxLength={200}
            onChange={(e) => setInput({ skill: e.target.value })}
          />
        </div>
        <ScoreFields title="القياس القبلي" score={input.pre} onChange={(pre) => setInput({ pre })} />
        <ScoreFields title="القياس البعدي" score={input.post} onChange={(post) => setInput({ post })} />
      </div>
      <Button
        size="sm"
        variant="outline"
        className="mt-2 h-auto min-h-9 whitespace-normal py-1.5"
        onClick={() =>
          setInput({ subject: lesson.subject, skill: lesson.skill, pre: record.pre, post: record.post })
        }
      >
        استخدام قياس الدرس الحالي
      </Button>
      <div className="mt-3 grid gap-1">
        <Label htmlFor="plan-difficulties">ملاحظات الصعوبات</Label>
        <Textarea
          id="plan-difficulties"
          value={input.difficulties}
          maxLength={2000}
          placeholder="مثال: تخلط بين التاء المربوطة والهاء عند الكتابة، وتتردد في قراءة الكلمات الطويلة…"
          className="min-h-28 text-base leading-relaxed"
          onChange={(e) => setInput({ difficulties: e.target.value })}
        />
      </div>
      {planner ? (
        <Button
          className="mt-3 h-auto min-h-11 whitespace-normal py-2 text-base font-bold"
          disabled={busy}
          onClick={() => void generate()}
        >
          {busy ? "جارٍ إعداد الخطة… قد يستغرق دقيقة" : "✨ إعداد خطة التدخل وحفظها في ملف الخطط"}
        </Button>
      ) : (
        <p className="mt-3 rounded-xl bg-muted px-3 py-2 text-sm font-medium">
          إعداد الخطة بالذكاء الاصطناعي يحتاج إلى الإنترنت، وهو متاح في المنصة على الرابط لا في هذا
          الملف المستقل.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-xl bg-accent px-3 py-2 font-bold text-accent-foreground">
          {error}
        </p>
      )}
      <div className="mt-5 border-t pt-4">
        <h3 className="text-lg font-bold">📂 ملف الخطط — {plans.entries.length} خطة</h3>
        {plans.entries.length === 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">
            لا توجد خطط محفوظة لهذه الطالبة بعد. كل خطة تُعدّينها تُحفظ هنا تلقائياً.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {plans.entries.map((entry) => {
              const isOpen = entry.id === opened?.id;
              return (
                <li key={entry.id} className="rounded-xl border p-3">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                    <p className="min-w-0 font-medium leading-relaxed">
                      {hijriDate(entry.createdAt.slice(0, 10))} · {SUBJECTS[entry.input.subject].name} ·{" "}
                      {entry.input.skill}
                    </p>
                    <Button
                      size="sm"
                      variant={isOpen ? "default" : "outline"}
                      aria-expanded={isOpen}
                      onClick={() => setOpenId(isOpen ? null : entry.id)}
                    >
                      {isOpen ? "إغلاق" : "فتح الخطة"}
                    </Button>
                  </div>
                  {isOpen && (
                    <div className="mt-3 rounded-xl bg-primary-soft p-4">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-medium">خطة مقترحة — راجعيها قبل التطبيق.</p>
                        <div className="flex flex-wrap gap-1">
                          <Button size="sm" variant="outline" onClick={() => onExport(entry.id, "pdf")}>
                            طباعة / PDF
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => onExport(entry.id, "word")}>
                            Word
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              if (window.confirm("حذف هذه الخطة من ملف الطالبة؟")) onRemove(entry.id);
                            }}
                          >
                            حذف
                          </Button>
                        </div>
                      </div>
                      <div className="plan-body">
                        <PlanBody plan={entry.plan} />
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <div className="mt-3">
          <Attachments
            label="خطط جاهزة مرفوعة (PDF)"
            items={files}
            onAdd={onAttach}
            onRemove={onDetach}
            hint={attachHint}
          />
        </div>
      </div>
    </Section>
  );
}

/** خطة التدخل المطبوعة لطالبة واحدة. */
export function PlanReport({ student, entry }: { student: Student; entry: PlanEntry }) {
  const { input, plan } = entry;
  const show = (n: number | null) => n ?? "—";
  return (
    <div id="masarat-report" className="report print-only" dir="rtl">
      <h1>خطة التدخل العلاجية</h1>
      <p>منصة تكافؤ — برنامج يسير: تجسير المهارات — متوسطة فاطمة بنت الخطاب</p>
      <p>
        الطالبة: {student.name} — الصف: {student.grade} — المادة: {SUBJECTS[input.subject].name} —
        المهارة: {input.skill}
      </p>
      <p>
        القياس القبلي: نطقاً {show(input.pre.oral)}، كتابةً {show(input.pre.written)} — القياس البعدي:
        نطقاً {show(input.post.oral)}، كتابةً {show(input.post.written)}
      </p>
      <p className="report-field">
        <strong>ملاحظات الصعوبات: </strong>
        {input.difficulties}
      </p>
      <p>تاريخ الإعداد: {hijriDate(entry.createdAt.slice(0, 10))}</p>
      <div className="plan-body">
        <PlanBody plan={plan} />
      </div>
      <p className="report-signs">خطة مقترحة بمساعدة الذكاء الاصطناعي، تعتمدها المعلمة بعد المراجعة.</p>
      <p className="report-signs">توقيع المعلمة: ........................................</p>
    </div>
  );
}
