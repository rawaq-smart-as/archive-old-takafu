import { DAY_PERIODS, IEP_GRID_ID } from "@/lib/masarat/caseForms";
import { completedSessions, dayName, hijriDate, sessionSchedule } from "@/lib/masarat/logic";
import type { ToolRecord } from "@/lib/masarat/types";

export function CompletedLessons({ records, studentId, planId, caseFile }: {
  records: ToolRecord[];
  studentId: string;
  planId?: string;
  caseFile: Record<string, Record<string, string>>;
}) {
  const completed = completedSessions(records, studentId, planId);
  return (
    <section aria-label="إنجاز الدروس الموثق" className="mt-4 space-y-3 rounded-2xl border bg-card p-4">
      <h3 className="text-lg font-bold">إنجاز الدروس الموثق ({completed.length})</h3>
      <p className="text-sm text-muted-foreground">تنفيذ الدرس مثبت بتقريره، وليس حكماً بتحقق الهدف أو درجة إتقانه. تاريخ الإنجاز من التقرير؛ لا نغيّر تاريخ التحضير أو الأهداف.</p>
      {!completed.length && <p>لا توجد دروس موثقة بتاريخ إنجاز وشاهد تنفيذ لهذه المادة بعد.</p>}
      <ul className="space-y-2">
        {completed.map(({ id, values: v }) => {
          const done = v["done"] ?? "";
          const schedule = sessionSchedule(caseFile, { ...v, date: done, period: v["donePeriod"] ?? "" }, IEP_GRID_ID, DAY_PERIODS);
          return (
            <li key={id} className="space-y-1 rounded-xl border bg-background p-3">
              <h4 className="font-bold">✅ {v["lesson"]} — {v["subject"]}</h4>
              <p className="text-sm">تاريخ الإنجاز: {dayName(done)} · {done} · {hijriDate(done)} · الحصة {v["donePeriod"] || "غير محددة"}</p>
              <p className="text-sm">الشاهد: {v["evidence"]}</p>
              {v["completionNote"] && <p className="text-sm text-muted-foreground">مراجعة التقرير: {v["completionNote"]}</p>}
              {schedule && (schedule.status !== "ok" || !v["donePeriod"]) && <p className="text-sm text-muted-foreground">⚠ توقيت التقرير لا يطابق جدول المادة أو رقم الحصة غير محدد؛ يبقى التنفيذ موثقاً والتوقيت للمراجعة.</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}