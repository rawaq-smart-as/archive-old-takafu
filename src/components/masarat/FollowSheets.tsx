import { IEP_PLANS } from "@/lib/masarat/caseForms";
import { dayName, followUpBySkill, goalLog, goalsSheet, hijriDate, strategicSheet, tableKey } from "@/lib/masarat/logic";
import type { GoalSheetRow, StrategicRow } from "@/lib/masarat/logic";
import type { Student, ToolRecord } from "@/lib/masarat/types";

/** الورقة المطلوب طباعتها من ملف الطالبة: ملخص الأهداف لمادة، المسرد الاستراتيجي، أو نموذج 13 لحصة. */
export type FollowSheet = { kind: "goals"; planId: string } | { kind: "strategic" } | { kind: "daily"; recordId: string } | { kind: "done" }
  | { kind: "certificate"; planId: string; skill: string };

const SCHOOL = "متوسطة فاطمة بنت الخطاب";
const tick = (on: boolean) => (on ? "✓" : "");
const hijri = (iso: string) => (iso ? hijriDate(iso) : "");

const GOAL_HEADS = [
  "رقم الهدف قصير المدى",
  "رقم الهدف التدريسي",
  "المهارة",
  "الاستراتيجية",
  "اليوم",
  "الحصة",
  "تاريخ التحقق*",
  "نسبة التحقق",
  "يستكمل",
  "تعويضية",
  "يعاد",
  "غياب",
  "الواجب",
  "عدد الحصص",
  "ملحوظات",
];

export const GOALS_SHEET_NOTE =
  "* خانة «تاريخ التحقق» يوثَّق بها تاريخ الدرس الذي تحقق فقط، أما حصص الاستكمال أو الغياب فتوثَّق باليوم والتاريخ في الملحوظات.";

/** جدول «ملخص متابعة تدريس الأهداف» بأعمدة النموذج الرسمي. */
export function GoalsSheetTable({ rows, label }: { rows: GoalSheetRow[]; label: string }) {
  return (
    <table aria-label={label} className="report-sheet w-full border-collapse text-sm">
      <thead>
        <tr>
          {GOAL_HEADS.map((head) => (
            <th key={head} scope="col">
              {head}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.record.id}>
            <td>{row.goal}</td>
            <td>{row.teachGoal}</td>
            <td>{row.skill}</td>
            <td>{row.strategy}</td>
            <td>{row.day}</td>
            <td>{row.period}</td>
            <td>{hijri(row.verified)}</td>
            <td>{row.percent}</td>
            <td>{tick(row.continued)}</td>
            <td>{tick(row.makeup)}</td>
            <td>{tick(row.redo)}</td>
            <td>{tick(row.absent)}</td>
            <td>{row.homework}</td>
            <td>{row.count ?? ""}</td>
            <td>{row.notes}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const STRATEGIC_HEADS = ["اليوم", "التاريخ", "المادة", "الموضوع", "الاستراتيجية المستخدمة", "أتقنت", "لم تتقن", "يستكمل الدرس", "يعاد الدرس", "ملاحظات"];

/** جدول «ملخص متابعة التدريس الاستراتيجي» بأعمدة النموذج المرفوع. */
export function StrategicTable({ rows, label }: { rows: StrategicRow[]; label: string }) {
  return (
    <table aria-label={label} className="report-sheet w-full border-collapse text-sm">
      <thead>
        <tr>
          {STRATEGIC_HEADS.map((head) => (
            <th key={head} scope="col">
              {head}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.record.id}>
            <td>{row.day}</td>
            <td>{hijri(row.date)}</td>
            <td>{row.subject}</td>
            <td>{row.topic}</td>
            <td>{row.strategy}</td>
            <td>{tick(row.mastered)}</td>
            <td>{tick(row.notMastered)}</td>
            <td>{tick(row.continued)}</td>
            <td>{tick(row.redo)}</td>
            <td>{row.notes}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const box = (on: boolean, text: string) => `${on ? "☑" : "☐"} ${text}`;

/** نموذج رقم (13) إجراءات التدريس اليومي لحصة واحدة، بفقرات النموذج الرسمي. */
export function DailyForm({ record }: { record: ToolRecord }) {
  const v = record.values;
  const date = v["date"] ?? "";
  const outcome = v["outcome"] ?? "";
  const rows: [string, string][] = [
    ["المهارة / الدرس", v["lesson"] ?? ""],
    ["أسلوب التدريس", ["مباشر", "غير مباشر"].map((item) => box(v["style"] === item, item)).join("   ")],
    ["الاستراتيجية", v["strategy"] ?? ""],
    ["التهيئة", v["warmup"] ?? ""],
    ["إجراءات التدريس", v["procedure"] ?? ""],
    ["التقييم", v["assess"] ?? ""],
    ["الواجب المنزلي", v["homework"] ?? ""],
    ["الوسائل المستخدمة", v["aids"] ?? ""],
    ["التعزيز", ["الرمزي", "الاجتماعي", "أخرى"].map((item) => box(v["reinforce"] === item, item)).join("   ")],
    [
      "التقييم",
      [
        box(outcome === "أتقنت", "أتقنت"),
        box(outcome === "لم تتقن", "لم تتقن"),
        box(outcome === "يستكمل بنفس الطريقة", "يستكمل بنفس الطريقة"),
        box(outcome === "يعاد بطريقة أخرى", "يعاد بطريقة أخرى"),
        box(outcome === "تعديل الهدف التدريسي", "تعديل الهدف التدريسي"),
      ].join("   "),
    ],
    ["غياب الطالبة", box(outcome === "غياب الطالبة", "غائبة")],
    ["ملاحظات", [v["follow"] ?? "", v["notes"] ?? ""].filter(Boolean).join("\n")],
  ];
  return (
    <>
      <table className="report-sheet w-full border-collapse text-sm">
        <tbody>
          <tr>
            <th scope="row">اليوم</th>
            <td>{date ? dayName(date) : ""}</td>
            <th scope="row">التاريخ</th>
            <td>{hijri(date)}</td>
            <th scope="row">الحصة</th>
            <td>{v["period"] ?? ""}</td>
            <th scope="row">زمن التدريس</th>
            <td>{v["duration"] ?? ""}</td>
          </tr>
          <tr>
            <th scope="row">المادة</th>
            <td>{v["subject"] ?? ""}</td>
            <th scope="row">الهدف قصير المدى رقم</th>
            <td>{v["goal"] ?? ""}</td>
            <th scope="row">الهدف التدريسي رقم</th>
            <td>{v["teachGoal"] ?? ""}</td>
          </tr>
        </tbody>
      </table>
      <table className="report-sheet report-kv mt-2 w-full border-collapse text-sm">
        <tbody>
          {rows.map(([head, value], i) => (
            <tr key={i}>
              <th scope="row">{head}</th>
              <td>{value || "\u00a0"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function Head({ title, right }: { title: string; right: string }) {
  return (
    <>
      <div className="report-head">
        <p>
          المملكة العربية السعودية
          <br />
          وزارة التعليم
          <br />
          {SCHOOL}
        </p>
        <p>
          برنامج يسير التعليمي
          <br />
          {right}
        </p>
      </div>
      <h1>{title}</h1>
    </>
  );
}

/** النسخة المطبوعة (PDF أو Word) لورقة متابعة واحدة من ملف الطالبة، بترويسة المدرسة. */
export function FollowSheetReport({
  student,
  sessions,
  sheet,
  caseFile = {},
  screen,
}: {
  student: Student;
  sessions: ToolRecord[];
  sheet: FollowSheet;
  /** خطط الطالبة؛ يحتاجها تقرير «ما تم إنجازه» لقراءة الأهداف */
  caseFile?: Record<string, Record<string, string>>;
  /** معاينة على الشاشة بالشكل نفسه؛ بدونها نسخة الطباعة */
  screen?: boolean;
}) {
  const who = (extra: [string, string][]) => (
    <table className="report-sheet">
      <tbody>
        <tr>
          <th scope="row">اسم الطالبة</th>
          <td>{student.name}</td>
          <th scope="row">الصف</th>
          <td>{student.grade}</td>
          <th scope="row">رقم الطالبة</th>
          <td>{caseFile["assessment"]?.["studentNumber"] ?? "\u00a0"}</td>
          {extra.map(([head, value]) => [
            <th key={head} scope="row">
              {head}
            </th>,
            <td key={`${head}-v`}>{value || "\u00a0"}</td>,
          ])}
        </tr>
      </tbody>
    </table>
  );
  const record = sheet.kind === "daily" ? sessions.find((item) => item.id === sheet.recordId) : undefined;
  const plan = sheet.kind === "goals" ? IEP_PLANS.find((item) => item.formId === sheet.planId) : undefined;
  return (
    <div {...(screen ? {} : { id: "masarat-report" })} className={screen ? "report report-screen" : "report print-only"} dir="rtl">
      {sheet.kind === "certificate" && (
        <div className="certificate">
          <p className="certificate-school">
            المملكة العربية السعودية — وزارة التعليم
            <br />
            {SCHOOL} — برنامج يسير التعليمي
          </p>
          <p className="certificate-title">شهادة تميّز</p>
          <p>تُمنح هذه الشهادة للطالبة المتميزة</p>
          <p className="certificate-name">{student.name}</p>
          <p>
            تقديراً لاجتهادها وإتقانها مهارة «{sheet.skill}» في مادة {IEP_PLANS.find((item) => item.formId === sheet.planId)?.label ?? ""}
            {(() => {
              const group = followUpBySkill(sessions, student.id, sheet.planId).find((item) => item.skill === sheet.skill);
              return group?.lastDone ? `، بتاريخ ${hijri(group.lastDone)}` : "";
            })()}
            .
          </p>
          <p>بارك الله فيكِ، وإلى مزيد من التقدم والنجاح ⭐</p>
          <p className="certificate-signs">
            <span>معلمة صعوبات التعلم: ……………………</span>
            <span>مديرة المدرسة: ……………………</span>
          </p>
        </div>
      )}
      {sheet.kind === "done" && (
        <>
          <Head title="تقرير ما تم إنجازه" right="صعوبات التعلم" />
          {who([])}
          {IEP_PLANS.map((item) => {
            const values = caseFile[item.formId] ?? {};
            const skills = followUpBySkill(sessions, student.id, item.formId);
            const rows = goalsSheet(sessions, student.id, item.formId);
            const goals = Array.from({ length: 12 }, (_, row) => ({
              number: row + 1,
              text: (values[tableKey("goals", row, 0)] ?? "").trim() || (values[tableKey("goals", row, 1)] ?? "").trim(),
            })).filter((goal) => goal.text);
            const achieved = skills.filter((skill) => skill.done > 0).length;
            const goalsDone = goals.filter((goal) => goalLog(sessions, student.id, item.formId, goal.number).done > 0).length;
            const percent = goals.length > 0 ? Math.round((goalsDone / goals.length) * 100) : null;
            return (
              <div key={item.formId} className="keep">
                <h2>{item.label}</h2>
                <p>
                  {rows.length === 0
                    ? "لا حصص مسجلة لهذه المادة بعد."
                    : `نُفّذت ${rows.length} حصة في ${skills.length} مهارة، تحقق منها ${achieved} مهارة${
                        rows.some((row) => row.verified) ? `، وآخر تحقق بتاريخ ${hijri(rows.filter((row) => row.verified).map((row) => row.verified).sort().pop() ?? "")}` : ""
                      }.`}
                </p>
                {percent !== null && (
                  <p>
                    <strong>مؤشر الأداء: {percent}%</strong> — {goalsDone} من {goals.length} هدفاً قصير المدى فيه درس متحقق.
                  </p>
                )}
                {goals.length > 0 && (
                  <table className="report-sheet" aria-label={`أهداف ${item.label}`}>
                    <thead>
                      <tr>
                        {["م", "الهدف قصير المدى", "الحصص", "المتحقق", "تاريخ آخر تحقق", "الحالة"].map((head) => (
                          <th key={head} scope="col">
                            {head}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {goals.map((goal) => {
                        const log = goalLog(sessions, student.id, item.formId, goal.number);
                        return (
                          <tr key={goal.number}>
                            <td>{goal.number}</td>
                            <td>{goal.text}</td>
                            <td>{log.rows.length}</td>
                            <td>{log.done}</td>
                            <td>{hijri(log.lastDone)}</td>
                            <td>{log.done > 0 ? "منجز ✓" : log.rows.length > 0 ? "قيد المتابعة" : "لم يبدأ"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
                {rows.length > 0 && <GoalsSheetTable rows={rows} label={`الدروس المنفذة — ${item.label}`} />}
              </div>
            );
          })}
          <p>{GOALS_SHEET_NOTE}</p>
          <p className="report-signs">معلمة صعوبات التعلم: ……………………     مديرة المدرسة: ……………………</p>
        </>
      )}
      {sheet.kind === "goals" && (
        <>
          <Head title="ملخص متابعة تدريس الأهداف" right="صعوبات التعلم" />
          {who([
            ["مادة الصعوبة", plan?.label ?? ""],
            ["رقم المجموعة في التدريس الجماعي", caseFile[sheet.planId]?.["group"] ?? ""],
          ])}
          <GoalsSheetTable rows={goalsSheet(sessions, student.id, sheet.planId)} label="ملخص متابعة تدريس الأهداف" />
          <p>{GOALS_SHEET_NOTE}</p>
          <p className="report-signs">معلمة صعوبات التعلم: ……………………     القائدة التربوية: ……………………     التوقيع: ……………</p>
        </>
      )}
      {sheet.kind === "strategic" && (
        <>
          <Head title="ملخص متابعة التدريس الاستراتيجي" right="صعوبات التعلم" />
          {who([])}
          <StrategicTable rows={strategicSheet(sessions, student.id)} label="ملخص متابعة التدريس الاستراتيجي" />
          <p className="report-signs">معلمة الدعم والمساندة: ……………………     مديرة المدرسة: ……………………</p>
        </>
      )}
      {sheet.kind === "daily" && record && (
        <>
          <Head title="إجراءات التدريس اليومي" right="نموذج رقم (13)" />
          {who([])}
          <DailyForm record={record} />
          <p className="report-signs">معلمة ذوي صعوبات التعلم: ……………………     مديرة المدرسة: ……………………</p>
        </>
      )}
    </div>
  );
}
