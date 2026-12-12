import { DAY_PERIODS, IEP_GRID_ID, IEP_PLANS } from "@/lib/masarat/caseForms";
import { achievementDate, dayName, followUpBySkill, hijriDate, lessonSlot, sessionSchedule } from "@/lib/masarat/logic";
import type { Attachment, ToolRecord } from "@/lib/masarat/types";

import { Award, BookOpen, GraduationCap, ChartNoAxesColumn, MessageCircle, Presentation, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";

import { Attachments } from "./Attachments";

/** أيقونات الدرس: ما تفعله المعلمة بدرس اختارته من القائمة. */
export type LessonAction = "teach" | "bloom" | "slides" | "certificate" | "progress" | "contact";

/** بوابة عين الوطنية: دروس وزارة التعليم وكتب الطالبة الإلكترونية. */
const IEN_URL = "https://ien.edu.sa";

/** سجل متابعة الطالبة: حصص كل مهارة في خطة كل مادة، بتاريخ تنفيذها وشاهدها وملاحظة المتابعة. */
export function CompletedLessons({
  records,
  studentId,
  planId,
  caseFile,
  onFollow,
  files,
  onAttach,
  onDetach,
  onAction,
}: {
  /** أيقونات الدرس تظهر مع كل مهارة عند تمرير هذا المعالج */
  onAction?: (action: LessonAction, planId: string, skill: string) => void;
  /** مرفقات الطالبة لكل موضع؛ ملفات كل درس تُحفظ داخل درسه */
  files?: Record<string, Attachment[]>;
  onAttach?: (slot: string, attachment: Attachment) => void;
  onDetach?: (slot: string, attachmentId: string) => void;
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
                  {onAction && (
                    <div role="group" aria-label={`أيقونات درس ${skill.skill}`} className="flex flex-wrap gap-1.5">
                      <Button size="sm" onClick={() => onAction("teach", plan.formId, skill.skill)}>
                        <GraduationCap aria-hidden="true" />
                        تدريس الهدف
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => onAction("bloom", plan.formId, skill.skill)}>
                        <Sparkles aria-hidden="true" />
                        تبسيط المهارة (بلوم)
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => onAction("slides", plan.formId, skill.skill)}>
                        <Presentation aria-hidden="true" />
                        عرض توضيحي
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => onAction("certificate", plan.formId, skill.skill)}>
                        <Award aria-hidden="true" />
                        تعزيز وشهادة
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => onAction("progress", plan.formId, skill.skill)}>
                        <ChartNoAxesColumn aria-hidden="true" />
                        تقرير التقدم
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => onAction("contact", plan.formId, skill.skill)}>
                        <MessageCircle aria-hidden="true" />
                        تواصل
                      </Button>
                      <Button size="sm" variant="outline" asChild>
                        <a href={IEN_URL} target="_blank" rel="noreferrer">
                          <BookOpen aria-hidden="true" />
                          عين والكتاب الإلكتروني
                        </a>
                      </Button>
                    </div>
                  )}
                  {files && onAttach && onDetach && (
                    <Attachments
                      label={`ملفات درس «${skill.skill}»`}
                      hint="ملف التحضير (نموذج 13) وتقرير التنفيذ وشواهد هذا الدرس."
                      items={files[lessonSlot(plan.formId, skill.skill)] ?? []}
                      onAdd={(a) => onAttach(lessonSlot(plan.formId, skill.skill), a)}
                      onRemove={(id) => onDetach(lessonSlot(plan.formId, skill.skill), id)}
                    />
                  )}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </section>
  );
}
