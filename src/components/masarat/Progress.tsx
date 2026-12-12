import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { speakArabic } from "@/lib/masarat/browser";
import {
  ARCHIVE_COLUMNS,
  BASELINE,
  agentAdvice,
  archiveRow,
  equityIndex,
  growth,
  hijriDate,
  indexStatus,
  studentIndex,
} from "@/lib/masarat/logic";
import type { Audience } from "@/lib/masarat/logic";
import type { ArchiveEntry, Lesson, LessonRecord, Score, Student } from "@/lib/masarat/types";

import { Section } from "./parts";

export function AgentCard({ lesson, record }: { lesson: Lesson; record: LessonRecord }) {
  const [audience, setAudience] = useState<Audience>("student");
  const [hint, setHint] = useState(0);
  const advice = agentAdvice(record, audience);
  const hintText = lesson.hints[hint % Math.max(lesson.hints.length, 1)] ?? "";
  return (
    <Section
      icon="🤖"
      title="الوكيل الذكي"
      className="bg-primary-soft"
      action={
        <div className="flex gap-1">
          {(["student", "teacher"] as const).map((a) => (
            <Button
              key={a}
              size="sm"
              variant={audience === a ? "default" : "outline"}
              aria-pressed={audience === a}
              onClick={() => setAudience(a)}
            >
              {a === "student" ? "للطالبة" : "للمعلمة"}
            </Button>
          ))}
        </div>
      }
    >
      <div className="grid gap-3 md:grid-cols-3">
        <div className="rounded-xl bg-card p-3">
          <h3 className="font-bold">➡️ الخطوة التالية</h3>
          <p className="mt-1 leading-relaxed">{advice.next}</p>
        </div>
        <div className="rounded-xl bg-card p-3">
          <h3 className="font-bold">💡 تلميح داعم</h3>
          <p className="mt-1 leading-relaxed">{hintText}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setHint((h) => h + 1)}>
              تلميح آخر
            </Button>
            <Button size="sm" variant="secondary" onClick={() => speakArabic(hintText)}>
              🔊 استماع
            </Button>
          </div>
        </div>
        <div className="rounded-xl bg-card p-3">
          <h3 className="font-bold">{audience === "student" ? "🌟 تشجيع" : "🧭 اقتراح"}</h3>
          <p className="mt-1 leading-relaxed">{advice.cheer}</p>
        </div>
      </div>
    </Section>
  );
}

function ScoreInput({
  name,
  label,
  value,
  disabled,
  onChange,
}: {
  name: string;
  label: string;
  value: number | null;
  disabled: boolean;
  onChange: (value: number | null) => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-lg font-bold">{label}</span>
        <span className="flex items-center gap-1 text-sm text-muted-foreground">
          <input
            type="number"
            min={0}
            max={100}
            inputMode="numeric"
            aria-label={`${name} ${label}`}
            value={value ?? ""}
            disabled={disabled}
            placeholder="—"
            onChange={(e) => {
              const raw = e.target.value;
              onChange(raw === "" ? null : Math.min(100, Math.max(0, Math.round(Number(raw)))));
            }}
            className="h-10 w-20 rounded-lg border border-input bg-background px-2 text-center text-lg font-bold text-foreground disabled:opacity-70"
          />
          من 100
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        aria-label={`مؤشر ${name} ${label}`}
        value={value ?? 0}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
        className="mt-2 w-full accent-primary"
      />
    </div>
  );
}

function MeasureCard({
  icon,
  name,
  hint,
  score,
  disabled,
  onChange,
}: {
  icon: string;
  name: string;
  hint: string;
  score: Score;
  disabled: boolean;
  onChange: (score: Score) => void;
}) {
  return (
    <Section icon={icon} title={name}>
      <p className="mb-3 text-sm text-muted-foreground">{hint}</p>
      <div className="space-y-4">
        <ScoreInput
          name={name}
          label="نطقاً"
          value={score.oral}
          disabled={disabled}
          onChange={(oral) => onChange({ ...score, oral })}
        />
        <ScoreInput
          name={name}
          label="كتابةً"
          value={score.written}
          disabled={disabled}
          onChange={(written) => onChange({ ...score, written })}
        />
      </div>
    </Section>
  );
}

export function MeasureCards({
  record,
  onChange,
}: {
  record: LessonRecord;
  onChange: (patch: Partial<LessonRecord>) => void;
}) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <MeasureCard
        icon="📏"
        name="القياس القبلي"
        hint="مستوى الطالبة قبل التدخل."
        score={record.pre}
        disabled={record.archived}
        onChange={(pre) => onChange({ pre })}
      />
      <MeasureCard
        icon="📈"
        name="القياس البعدي"
        hint="مستوى الطالبة بعد التدخل."
        score={record.post}
        disabled={record.archived}
        onChange={(post) => onChange({ post })}
      />
    </div>
  );
}

export function WritingNotes({
  record,
  teacher,
  onChange,
}: {
  record: LessonRecord;
  teacher: boolean;
  onChange: (patch: Partial<LessonRecord>) => void;
}) {
  return (
    <div className={teacher ? "grid gap-3 md:grid-cols-2" : "grid gap-3"}>
      <Section icon="✍️" title="التطبيق الكتابي">
        <Textarea
          aria-label="التطبيق الكتابي للطالبة"
          value={record.writing}
          disabled={record.archived}
          placeholder="اكتبي هنا جملتك أو حلّك…"
          onChange={(e) => onChange({ writing: e.target.value })}
          className="min-h-40 text-xl leading-loose"
        />
      </Section>
      {teacher && (
        <Section icon="📝" title="ملاحظات المعلمة والتوصيات العلاجية والإثرائية">
          <Textarea
            aria-label="ملاحظات المعلمة والتوصيات العلاجية والإثرائية"
            value={record.notes}
            disabled={record.archived}
            placeholder="دوّني ملاحظاتك وتوصياتك لهذا الدرس…"
            onChange={(e) => onChange({ notes: e.target.value })}
            className="min-h-40 text-base leading-relaxed"
          />
          <p className="mt-2 text-sm text-muted-foreground">يُحفظ تلقائياً مع هذا الدرس.</p>
        </Section>
      )}
    </div>
  );
}

function statusText(value: number): string {
  const status = indexStatus(value);
  const diff = Math.abs(value - BASELINE);
  return status === "above"
    ? `أعلى من خط الأساس بـ ${diff}`
    : status === "at"
      ? "عند خط الأساس"
      : `أقل من خط الأساس بـ ${diff} — نواصل الدعم`;
}

export function IndexCard({ record, entries }: { record: LessonRecord; entries: ArchiveEntry[] }) {
  const value = equityIndex(record);
  const g = growth(record);
  const overall = studentIndex(entries);
  return (
    <Section icon="⚖️" title="مؤشر تكافؤ الفرص">
      <div className="grid items-center gap-4 sm:grid-cols-[auto_minmax(0,1fr)]">
        <div className="text-center">
          <div className="text-6xl font-extrabold text-primary" data-testid="equity-index">
            {value ?? "—"}
          </div>
          <div className="text-sm text-muted-foreground">مؤشر هذا الدرس</div>
        </div>
        <div className="min-w-0">
          <div className="relative h-5 rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-[width]"
              style={{ width: `${value ?? 0}%` }}
            />
            <div
              className="absolute -top-1 h-7 w-1 rounded bg-gold"
              style={{ insetInlineStart: `${BASELINE}%` }}
              aria-hidden="true"
            />
          </div>
          <p className="mt-2 text-sm">
            <span className="font-bold">خط الأساس المرجعي: {BASELINE}</span>
            {value !== null && <span> — {statusText(value)}</span>}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {g === null
              ? "يظهر تقدم الطالبة عن نفسها بعد تسجيل القياسين القبلي والبعدي."
              : g > 0
                ? `تقدّمت الطالبة ${g} درجة عن بدايتها في هذا الدرس.`
                : g === 0
                  ? "مستوى الطالبة ثابت عن بدايتها في هذا الدرس."
                  : `انخفض المستوى ${Math.abs(g)} درجة عن البداية، وتحتاج دعماً إضافياً.`}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {overall === null
              ? "لا توجد دروس مؤرشفة لهذه الطالبة بعد."
              : `متوسط مؤشرها في ${entries.length} درس مؤرشف: ${overall}`}
          </p>
        </div>
      </div>
    </Section>
  );
}

export function ArchiveLog({ entries }: { entries: ArchiveEntry[] }) {
  return (
    <Section icon="🗂️" title="سجل الشواهد المتتابع">
      {entries.length === 0 ? (
        <p className="text-muted-foreground">
          لم يُؤرشف أي درس لهذه الطالبة بعد. بعد إتمام الدرس اضغطي «أرشفة الإنجاز والانتقال للتالي».
        </p>
      ) : (
        <ol className="space-y-3">
          {entries.map((e, i) => (
            <li key={e.id} className="rounded-xl border bg-background p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-bold">
                  {i + 1}. {e.lessonTitle}
                </h3>
                <span className="text-sm text-muted-foreground">
                  {e.day} {e.date} · {hijriDate(e.date)}
                </span>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {e.studentName} · {e.grade} · {e.subject} · {e.skill}
              </p>
              <dl className="mt-2 grid grid-cols-2 gap-2 text-sm sm:grid-cols-5">
                {[
                  ["القبلي نطقاً", e.pre.oral],
                  ["القبلي كتابةً", e.pre.written],
                  ["البعدي نطقاً", e.post.oral],
                  ["البعدي كتابةً", e.post.written],
                  ["المؤشر", e.index],
                ].map(([label, v]) => (
                  <div key={String(label)} className="rounded-lg bg-muted px-2 py-1 text-center">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="text-lg font-bold">{v ?? "—"}</dd>
                  </div>
                ))}
              </dl>
              {e.notes && <p className="mt-2 text-sm leading-relaxed">📝 {e.notes}</p>}
            </li>
          ))}
        </ol>
      )}
    </Section>
  );
}

/** مساحة توقيع يدوي فارغة لكل مسؤولة؛ لا تواقيع ولا أختام رقمية. */
const REPORT_SIGNERS = [
  "المعلمة / عذاء الحارثي",
  "الوكيلة التعليمية / أ. مريم القحطاني",
  "مديرة المدرسة / أ. أمنة الرشيدي",
];

/** تقرير الطالبة الفردي: يُطبع PDF ويُصدَّر Word. */
export function Report({ student, entries }: { student: Student; entries: ArchiveEntry[] }) {
  const overall = studentIndex(entries);
  return (
    <div id="masarat-report" className="report print-only" dir="rtl">
      <h1>منصة تكافؤ — برنامج يسير: تجسير المهارات</h1>
      <p>متوسطة فاطمة بنت الخطاب</p>
      <h2>ملف الطالبة: {student.name}</h2>
      <p>
        الصف: {student.grade} — عدد الدروس المؤرشفة: {entries.length} — خط الأساس المرجعي:{" "}
        {BASELINE} — متوسط مؤشر تكافؤ الفرص: {overall ?? "—"}
      </p>
      <h2>سجل الشواهد المتتابع</h2>
      {entries.length === 0 ? (
        <p>لا توجد دروس مؤرشفة بعد.</p>
      ) : (
        <table>
          <thead>
            <tr>
              {ARCHIVE_COLUMNS.slice(2).map((c) => (
                <th key={c}>{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id}>
                {archiveRow(e)
                  .slice(2)
                  .map((cell, i) => (
                    <td key={i}>{cell ?? "—"}</td>
                  ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="keep report-signs">
        <h2>الاعتماد والتوقيع اليدوي</h2>
        <table>
          <thead>
            <tr>
              {REPORT_SIGNERS.map((s) => (
                <th key={s}>{s}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              {REPORT_SIGNERS.map((s) => (
                <td key={s} className="sign-space" style={{ height: "2.4cm" }}>
                  التوقيع:
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
