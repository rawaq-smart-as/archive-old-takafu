import { DAY_PERIODS, IEP_GRID_ID, IEP_PLANS } from "@/lib/masarat/caseForms";
import { achievementDate, dayName, followUpBySkill, hijriDate, sessionSchedule } from "@/lib/masarat/logic";
import type { ToolRecord } from "@/lib/masarat/types";

/** سجل متابعة الطالبة: حصص كل مهارة في خطة كل مادة، بتاريخ تنفيذها وشاهدها وملاحظة المتابعة. */
export function CompletedLessons({
  records,
  studentId,
  planId,
  caseFile,
  onFollow,
}: {
  records: ToolRecord[];
  studentId: string;
  /** خطة مادة واحدة؛ بدونها تُعرض المادتان كل واحدة في جدولها */
  planId?: string;
  caseFile: Record<string, Record<string, string>>;
  /** حفظ ملاحظة المتابعة على الحصة نفسها */
  onFollow?: (recordId: string, text: string) => void;
}) {
  const plans = IEP_PLANS.filter((plan) => !planId || plan.formId === planId);
  return (
    <section aria-label="سجل المتابعة بحسب المهارة" className="mt-4 space-y-4 rounded-2xl border bg-card p-4">
      <div>
        <h3 className="text-lg font-bold">📋 سجل المتابعة بحسب المهارة</h3>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          كل مهارة وتحتها حصصها من قسم «الحصص». تاريخ التحقق والإنجاز هو التاريخ المكتوب في ملف التحضير المرفق، وإن
          وُجد تقرير تنفيذ بتاريخه فتاريخ التقرير.
        </p>
      </div>
      {plans.map((plan) => {
        const skills = followUpBySkill(records, studentId, plan.formId);
        const done = skills.filter((skill) => skill.done > 0).length;
        return (
          <div key={plan.formId} className="space-y-2">
            <h4 className="font-bold text-primary">
              <span aria-hidden="true">{plan.icon}</span> {plan.label} — {done} من {skills.length} مهارة متحققة
            </h4>
            {skills.length === 0 && (
              <p className="text-sm text-muted-foreground">لا توجد حصص مسجلة لهذه المادة بعد. أضيفيها من قسم «الحصص».</p>
            )}
            <ul className="space-y-2">
              {skills.map((skill) => (
                <li key={skill.skill} className="min-w-0 space-y-2 rounded-xl border bg-background p-3">
                  <div className="grid gap-1 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-baseline">
                    <h5 className="min-w-0 font-bold leading-snug">
                      {skill.done > 0 ? "✅" : "🕓"} {skill.skill}
                      {skill.goal && <span className="font-normal text-muted-foreground"> · الهدف قصير المدى {skill.goal}</span>}
                    </h5>
                    <p className="text-sm font-medium">
                      {skill.done > 0
                        ? `متحققة · ${skill.done} حصة · آخرها ${skill.lastDone}`
                        : "لم تتحقق بعد"}
                    </p>
                  </div>
                  <ul className="space-y-2">
                    {skill.rows.map(({ record, date, documented }) => {
                      const v = record.values;
                      const source = achievementDate(v)?.source;
                      const period = (source === "report" ? v["donePeriod"] : v["period"]) ?? "";
                      const schedule = date ? sessionSchedule(caseFile, { ...v, date, period }, IEP_GRID_ID, DAY_PERIODS) : null;
                      const inputId = `follow-${record.id}`;
                      return (
                        <li key={record.id} className="space-y-1 rounded-lg bg-muted p-2 text-sm">
                          <p className="font-medium">
                            {documented
                              ? `✅ متحققة ومنجزة (${source === "report" ? "بتاريخ تقرير التنفيذ" : "بتاريخ ملف التحضير"})`
                              : "🕓 مسجلة بلا تحضير أو بلا تاريخ صحيح"}
                            {" · "}
                            {date ? `${dayName(date)} ${date} · ${hijriDate(date)}` : "بلا تاريخ"}
                            {" · "}الحصة {period || "غير محددة"}
                          </p>
                          {v["evidence"] && <p>الشاهد: {v["evidence"]}</p>}
                          {v["completionNote"] && <p className="text-muted-foreground">مراجعة التقرير: {v["completionNote"]}</p>}
                          {schedule && (schedule.status !== "ok" || !period) && (
                            <p className="text-muted-foreground">⚠ التوقيت لا يطابق جدول المادة أو رقم الحصة غير محدد؛ يحتاج مراجعتكِ.</p>
                          )}
                          {onFollow ? (
                            <div>
                              <label htmlFor={inputId} className="text-xs font-bold">
                                ملاحظة المتابعة
                              </label>
                              <textarea
                                id={inputId}
                                rows={2}
                                value={v["follow"] ?? ""}
                                onChange={(event) => onFollow(record.id, event.target.value)}
                                placeholder="مثال: أتقنت المهارة مع مساعدة، تحتاج إعادة، تُراجع الأسبوع القادم…"
                                className="mt-1 w-full rounded-md border bg-background p-2 text-sm leading-relaxed"
                              />
                            </div>
                          ) : (
                            v["follow"] && <p>ملاحظة المتابعة: {v["follow"]}</p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
