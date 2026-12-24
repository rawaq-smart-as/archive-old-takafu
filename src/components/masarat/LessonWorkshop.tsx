import { createContext, useContext, useId, useState } from "react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Lesson, Student } from "@/lib/masarat/types";
import { matchedSteps } from "@/lib/masarat/logic";

import { Section } from "./parts";

/** Presentation-only activities. No scores, student records or network calls. */
function ShortText({ text }: { text: string }) {
  const words = text.split(/\s+/).filter(Boolean);
  return <div className="space-y-2">{Array.from({ length: Math.ceil(words.length / 25) }, (_, i) => (
    <p key={i} className="leading-relaxed">{words.slice(i * 25, (i + 1) * 25).join(" ")}</p>
  ))}</div>;
}

const DraftContext = createContext<{ values: Record<string, string>; change: (field: string, value: string) => void; disabled: boolean }>({ values: {}, change: () => {}, disabled: false });

function Draft({ label }: { label: string }) {
  const id = useId();
  const draft = useContext(DraftContext);
  return <div className="space-y-1"><Label htmlFor={id}>{label}</Label><Textarea id={id} disabled={draft.disabled} value={draft.values[label] ?? ""} onChange={e => draft.change(label, e.target.value)} /></div>;
}

const STAGES = [
  { title: "تهيئة", prompt: "ماذا تعرفين عن المهارة؟ اذكري مثالاً من يومكِ." },
  { title: "استكشاف", prompt: "جرّبي أحد أمثلة الدرس قبل قراءة الشرح. ماذا لاحظتِ؟" },
  { title: "تفسير", prompt: "اقرئي الشرح، ثم عبّري عن الفكرة بكلماتكِ." },
  { title: "توسع", prompt: "طبّقي المهارة في موقف جديد من البيت أو المدرسة." },
  { title: "تقويم", prompt: "اشرحي ما تعلمتِه واذكري خطوة تحتاجين إلى تدريب عليها." },
];
const READING = ["فهم المحتوى: ما الفكرة الأساسية؟", "استخلاص المعنى: ما الذي تستنتجينه؟", "إكمال المعلومات: ما المعلومة التي تحتاج إلى توضيح؟", "إضافة وإثراء: أضيفي مثالاً من عندكِ."];
const CHALLENGES = ["حلّلي الموقف", "قارني واختاري", "اكتشفي الخطأ", "ماذا لو؟", "صنّفي", "صمّمي حلاً"];
const ROOMS = ["الجذور", "المعاني", "الدلالات", "الذاكرة", "الجمال", "الإبداع"];

export function LessonWorkshop({ lesson, values, onChange, disabled = false, onExport, files }: { lesson: Lesson; values?: Record<string, string>; onChange?: (field: string, value: string) => void; disabled?: boolean; onExport?: (mode: "pdf" | "word") => void; files?: ReactNode }) {
  const [local, setLocal] = useState<Record<string, string>>({});
  const draft = values ?? local;
  const change = (field: string, value: string) => { if (disabled) return; if (onChange) onChange(field, value); else setLocal(previous => ({ ...previous, [field]: value })); };
  const [worksheet, setWorksheet] = useState(false);
  const [recipient, setRecipient] = useState("ولي الأمر");
  const message = draft["_message"] ?? "";
  const setMessage = (value: string) => change("_message", value);
  const [copied, setCopied] = useState("");
  const messageId = useId();
  const worksheetId = useId();
  const [matches, setMatches] = useState<Record<string, string>>({});
  const [showMatches, setShowMatches] = useState(false);
  const [visualStage, setVisualStage] = useState(0);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied("نُسخت الرسالة؛ راجعيها قبل مشاركتها مع الشخص المصرّح له.");
    } catch {
      setCopied("تعذّر النسخ التلقائي؛ حددي نص الرسالة وانسخيه يدوياً.");
    }
  };
  return (
    <DraftContext.Provider value={{ values: draft, change, disabled }}>
    <Section icon="🎓" title="ورشة التعلم — تحضير وتطبيق" defaultOpen={false}>
      <p className="mb-3 text-sm text-muted-foreground">أنشطة مقترحة بصياغة المنصة، وليست نماذج رسمية. {onChange ? "تُحفظ الإجابات تلقائياً لهذا الدرس والطالبة، وتدخل في النسخة الخاصة بعد تسجيل الدخول." : "إجابات المعاينة مؤقتة."} {disabled ? "هذا الدرس مؤرشف؛ الإجابات للقراءة فقط." : ""}</p>
      <div className="space-y-3" data-takafu-workshop>
        <Section sub icon="📋" title="تحضير الدرس النموذجي" defaultOpen={false}>
          <div className="space-y-3">
            <p className="font-bold">المهارة المستهدفة: {lesson.skill}</p>
            <Section sub icon="🎯" title="التخطيط المسبق" defaultOpen={false}>
              <div className="space-y-2"><Draft label="الهدف السلوكي المقترح" /><ShortText text={lesson.strategy} /><Draft label="المصادر والوسائل المناسبة" /></div>
            </Section>
            <Section sub icon="💡" title="تنفيذ الدرس" defaultOpen={false}>
              <p className="mb-2">ابدئي بمثال، ثم طبّقي مع الطالبة، واتركي لها محاولة مستقلة. نوّعي الشرح حسب حاجتها، لا وفق تصنيف ثابت.</p>
              <Draft label="خطة الوقت وتنويع الشرح" />
            </Section>
            <Section sub icon="✅" title="التقويم والختام" defaultOpen={false}>
              <div className="space-y-2"><Draft label="سؤال التحقق أثناء التعلم" /><Draft label="سؤال ختامي وواجب قصير" /><Draft label="تأمل المعلمة بعد النشاط" /></div>
            </Section>
          </div>
        </Section>
        <Section sub icon="🔄" title="دورة التعلم الخماسية (5E)" defaultOpen={false}>
          <div className="space-y-2">
            <div className="rounded-xl border bg-primary-soft p-3" role="group" aria-label="مسار التعلم المصور">
              <svg viewBox="0 0 300 74" role="img" aria-label={`مرحلة التعلم الحالية: ${STAGES[visualStage]?.title ?? "تهيئة"}`} className="w-full text-primary">
                <path d="M30 36 H270" fill="none" stroke="currentColor" strokeWidth="3" />
                {STAGES.map((stage, index) => <g key={stage.title} transform={`translate(${270 - index * 60},36)`}>
                  <circle r={visualStage === index ? 22 : 16} fill={visualStage === index ? "var(--primary)" : "var(--card)"} stroke="currentColor" strokeWidth="2" data-takafu-stage />
                  <text textAnchor="middle" dy="5" fill={visualStage === index ? "var(--primary-foreground)" : "currentColor"}>{index + 1}</text>
                </g>)}
              </svg>
              <p className="mb-2 font-bold">{STAGES[visualStage]?.title}: {STAGES[visualStage]?.prompt}</p>
              <div className="flex flex-wrap gap-2">{STAGES.map((stage, index) => <Button type="button" key={stage.title} size="sm" variant="outline" aria-pressed={visualStage === index} onClick={() => setVisualStage(index)}>عرض مرحلة {stage.title}</Button>)}</div>
            </div>
            {STAGES.map((stage, i) => <Section key={stage.title} sub icon="💡" title={`${i + 1}. ${stage.title}`} defaultOpen={false}>
              <div className="space-y-2"><p>{stage.prompt}</p>
                {i === 1 && <ShortText text={lesson.examples[0] ?? lesson.reading} />}
                {i === 2 && <ShortText text={lesson.explanation} />}
                <Draft label={`إجابة مرحلة ${stage.title}`} />
              </div>
            </Section>)}
          </div>
        </Section>
        <Section sub icon="🧩" title="لعبة مطابقة خطوات المهارة" defaultOpen={false}>
          <p className="mb-2">اقرئي خطوات الدرس، ثم طابقي كل خطوة مع ترتيبها. جرّبي دون النظر إلى الشرح؛ يمكنكِ الرجوع إليه بعد المحاولة.</p>
          {lesson.steps.length === 0 ? <p>لا توجد خطوات لهذه المهارة بعد.</p> : <div className="space-y-2">
            {[...lesson.steps].reverse().map((step, reverseIndex) => {
              const index = lesson.steps.length - reverseIndex - 1;
              return <div key={index} className="space-y-1 rounded-xl border p-2"><Label htmlFor={`match-${lesson.id}-${index}`}>{step}</Label>
                <select id={`match-${lesson.id}-${index}`} value={matches[String(index)] ?? ""} className="h-11 w-full rounded-lg border bg-background px-2" onChange={e => { setMatches(previous => ({ ...previous, [String(index)]: e.target.value })); setShowMatches(false); }}>
                  <option value="">اختاري رقم الخطوة</option>{lesson.steps.map((_, n) => <option key={n} value={n + 1}>الخطوة {n + 1}</option>)}
                </select>
              </div>;
            })}
            <Button type="button" onClick={() => setShowMatches(true)}>تحققي من المطابقة</Button>
            {showMatches && <p role="status">طابقتِ {matchedSteps(lesson.steps, matches)} من {lesson.steps.length} خطوات. راجعي الشرح ثم حاولي من جديد؛ اللعبة لا تغيّر درجات التقويم.</p>}
          </div>}
        </Section>
        <Section sub icon="📖" title="بطاقة الفهم القرائي وخريطة الفكرة" defaultOpen={false}>
          <div className="space-y-3">
            <ShortText text={lesson.reading} />
            {READING.map(label => <Draft key={label} label={label} />)}
            <div role="group" aria-label="خريطة فكرة الدرس" className="grid gap-2 rounded-xl border bg-primary-soft p-3 sm:grid-cols-3">
              <p className="font-bold sm:col-span-3">{lesson.title}</p>
              <Draft label="الفكرة الرئيسية" /><Draft label="مثال يوضحها" /><Draft label="كيف أستخدمها؟" />
            </div>
            <Draft label="أربط الدرس بدرس: ما الدرس السابق وما العلاقة؟" />
          </div>
        </Section>
        <Section sub icon="🧠" title="تحديات التفكير العليا" defaultOpen={false}>
          <p className="mb-2">اختاري تحدياً واحداً يناسب مهارة «{lesson.skill}». أعطي الطالبة وقتاً للتفكير، ولا تحوّلي النشاط إلى اختبار مرهق.</p>
          <div className="space-y-2">{CHALLENGES.map(label => <Section key={label} sub icon="🎯" title={label} defaultOpen={false}>
            <div className="space-y-2"><Draft label={`موقف التحدي — ${label}`} /><Draft label={`إجابة الطالبة — ${label}`} /></div>
          </Section>)}</div>
        </Section>
        <Section sub icon="🏡" title="محطة المحاكاة والربط بالحياة" defaultOpen={false}>
          <div className="space-y-3">
            <p>تخيّلي أنكِ تشرحين مهارة «{lesson.skill}» لزميلتكِ. اختاري مثالاً، ثم اكتبي الخطوة الأولى وسبب اختياركِ.</p>
            <ShortText text={lesson.links.life} /><Draft label="قراري في الموقف وسببه" />
            <p className="font-bold">ربط بالمواد الدراسية</p><ShortText text={lesson.links.subjects} />
            <p className="font-bold">قيمة مساندة: التعاون واحترام المحاولة</p>
            <p>ساعدي زميلتكِ بلطف، واشكريها على محاولتها. لا نضيف آية أو حديثاً دون مصدر معتمد.</p>
          </div>
        </Section>
        {lesson.subject === "arabic" && <Section sub icon="🏛️" title="متحف الكلمة الواحدة" defaultOpen={false}>
          <div className="space-y-2"><Draft label="كلمة الدرس المختارة" />
            {ROOMS.map(room => <Section key={room} sub icon="📖" title={`قاعة ${room}`} defaultOpen={false}>
              <Draft label={`اكتشافي في قاعة ${room}`} />
            </Section>)}
            <p className="text-sm text-muted-foreground">نشاط لغوي من تصميم المنصة؛ اكتبي الجذر والمعنى بعد التحقق منهما، دون تخمين آلي.</p>
          </div>
        </Section>}
        <Section sub icon="📝" title="ختام النشاط وورقة العمل" defaultOpen={false}>
          <p className="mb-3">أحسنتِ المحاولة! عبّري عن شيء تعلمتِه، ثم جرّبي ورقة العمل المبنية على هذا الدرس.</p>
          <Button type="button" aria-expanded={worksheet} aria-controls={worksheetId} onClick={() => setWorksheet(value => !value)}>إغلاق النشاط ومعاينة ورقة العمل</Button>
          <div id={worksheetId} hidden={!worksheet} role="region" aria-label="معاينة ورقة العمل" className="mt-3 space-y-3 rounded-xl border bg-card p-3">
            <h3 className="font-bold">ورقة عمل — {lesson.title}</h3>
            <p>المهارة: {lesson.skill}</p><ShortText text={lesson.reading} />
            <Draft label="1. سؤال قصير: ماذا تعلمتِ من الدرس؟" />
            <Draft label="2. أكملي: أستخدم هذه المهارة عندما…" />
            <p>3. مطابقة: صِلي الفكرة بوظيفتها: المهارة ← ما أتعلمه، المثال ← ما يوضح الفكرة، التطبيق ← ما أجرّبه بنفسي.</p>
            <Draft label="3. اكتبي المطابقة بكلماتكِ" /><Draft label="4. تطبيق: اكتبي مثالاً جديداً من حياتكِ" />
            {onExport && <div className="flex flex-wrap gap-2"><Button type="button" onClick={() => onExport("pdf")}>طباعة ورقة العمل PDF</Button><Button type="button" variant="outline" onClick={() => onExport("word")}>ورقة العمل Word</Button></div>}
            <p className="text-sm text-muted-foreground">اختاري «حفظ بصيغة PDF» في نافذة الطباعة، ثم أرفقي الملف في ملف الطالبة إذا أردتِ حفظه الخاص. لا يسجل هذا النشاط إنجاز حصة.</p>
            {files}
          </div>
        </Section>
        <Section sub icon="💬" title="رسائل المتابعة الجاهزة" defaultOpen={false}>
          <div className="space-y-3">
            <div role="group" aria-label="اختيار جهة الرسالة" className="flex flex-wrap gap-2">
              {["ولي الأمر", "المرشدة الطلابية", "إدارة المدرسة"].map(who => <Button key={who} type="button" variant="outline" aria-pressed={recipient === who} onClick={() => {
                setRecipient(who); setCopied("");
              }}>{who}</Button>)}
            </div>
            <Button type="button" variant="secondary" onClick={() => {
              setMessage(`إلى ${recipient}، السلام عليكم. تناولنا اليوم درس «${lesson.title}» ومهارة «${lesson.skill}». نرجو التعاون في تدريب قصير يناسب الطالبة، وإفادتنا بملاحظاتكم. شكرًا لتعاونكم.`); setCopied("");
            }}>إعداد مسودة الرسالة</Button>
            <Label htmlFor={messageId}>نص الرسالة للمراجعة</Label><Textarea id={messageId} disabled={disabled} value={message} onChange={e => { setMessage(e.target.value); setCopied(""); }} />
            <Button type="button" disabled={!message.trim()} onClick={() => void copy()}>نسخ الرسالة</Button>
            <p role="status">{copied}</p>
            <p className="text-sm text-muted-foreground">لا تُرسل الرسالة تلقائياً. بعد النسخ، شاركيها بنفسكِ في البريد أو الواتساب مع الجهة المخوّلة فقط.</p>
          </div>
        </Section>
      </div>
    </Section>
    </DraftContext.Provider>
  );
}

export function WorksheetReport({ student, lesson, values }: { student: Student; lesson: Lesson; values: Record<string, string> }) {
  return <div id="masarat-report" className="report print-only" dir="rtl">
    <h1>ورقة عمل — {lesson.title}</h1><p>متوسطة فاطمة بنت الخطاب — برنامج يسير التعليمي</p>
    <p>الطالبة: {student.name} — الصف: {student.grade}</p><p>المهارة: {lesson.skill}</p>
    <ShortText text={lesson.reading} />
    <table><tbody>{["1. سؤال قصير: ماذا تعلمتِ من الدرس؟", "2. أكملي: أستخدم هذه المهارة عندما…", "3. اكتبي المطابقة بكلماتكِ", "4. تطبيق: اكتبي مثالاً جديداً من حياتكِ"].map(label => <tr key={label}><th>{label}</th><td>{values[label] || "................................................................................"}</td></tr>)}</tbody></table>
    <p>المطابقة: المهارة ← ما أتعلمه، المثال ← ما يوضح الفكرة، التطبيق ← ما أجرّبه بنفسي.</p>
    <p>نشاط تدريبي من صياغة المنصة، وليس نموذجاً رسمياً.</p>
  </div>;
}