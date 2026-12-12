import { BookOpenCheck, Copy, Download, Eraser, Save, Send, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ReactMarkdown from "react-markdown";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { deliverFile, wordBlob } from "@/lib/masarat/browser";
import { IEP_PLANS } from "@/lib/masarat/caseForms";
import {
  ASSISTANT_SAVED_ID,
  assistantBrief,
  followUpBySkill,
  hideStudentNames,
  removeToolRecord,
  saveToolRecord,
  toolRecords,
} from "@/lib/masarat/logic";
import type { AppState, Assistant, AssistantTurn, Student } from "@/lib/masarat/types";

import { Section } from "./parts";

/** طلب جاهز يصل من أيقونات الدرس في ملف الطالبة: يفتح المساعدة على المادة والمهارة ويضع الطلب في خانة الكتابة. */
export interface AiStarter {
  planId: string;
  skill: string;
  kind: "bloom" | "slides" | "teach" | "style" | "support";
  /** اسم النمط التعليمي أو الاستراتيجية المختارة */
  detail?: string | undefined;
}

const STARTER_ASK: Record<AiStarter["kind"], (subject: string, skill: string, detail?: string) => string> = {
  style: (subject, skill, detail) =>
    `كيّفي درس «${skill}» في ${subject} لطالبة نمطها التعليمي ${detail ?? "البصري"}: ثلاثة أنشطة قصيرة تناسب هذا النمط، ووسيلة واحدة بسيطة، وطريقة تقويم تناسبه.`,
  support: (subject, skill, detail) =>
    `طبّقي استراتيجية «${detail ?? "تحليل المهمة"}» على درس «${skill}» في ${subject}: خطوات التنفيذ في الحصة بالترتيب، ومثال واحد محلول، وما أقوله للطالبة في كل خطوة.`,
  bloom: (subject, skill) =>
    `بسّطي مهارة «${skill}» في ${subject} للطالبة، واربطيها بمواقف من واقعها اليومي، ورتّبي الشرح على هرم بلوم بشكل مبسط: نشاط قصير واحد لكل مستوى (أتذكّر، أفهم، أطبّق، أحلّل، أقوّم، أبتكر) يبدأ من الأسهل.`,
  teach: (subject, skill) =>
    `حضّري تحضيراً متكاملاً مبسطاً لتدريس «${skill}» في ${subject} في حصة واحدة، بهذه العناوين بالترتيب: التمهيد، الشرح المبسط، القاعدة في جملة واحدة، لعبة تفاعلية، استراتيجيات التدريس النشطة المستخدمة، التقويم، الإغلاق، الواجب المنزلي، ثم ورقة عمل قصيرة متدرجة مبنية على ما دُرّس للطالبة في هذه المهارة مع مفتاح الإجابة.`,
  slides: (subject, skill) =>
    `صمّمي عرضاً توضيحياً (بوربوينت) لدرس «${skill}» في ${subject} من 8 شرائح على الأكثر. لكل شريحة: العنوان، نص قصير جداً، وصف الصورة المقترحة، تفاعل أو سؤال للطالبة، وعبارة تعزيز صوتية تقولها المعلمة.`,
};

const QUICK: { label: string; ask: (subject: string, skill: string) => string }[] = [
  { label: "تدريس الهدف (تحضير متكامل)", ask: STARTER_ASK.teach },
  { label: "بسّطي واربطي بالواقع (بلوم)", ask: STARTER_ASK.bloom },
  { label: "شرائح عرض توضيحي", ask: STARTER_ASK.slides },
  {
    label: "حضّري درساً",
    ask: (subject, skill) =>
      `حضّري لي درساً مبسطاً بطريقة الجسر لمهارة «${skill}» في ${subject}، يبدأ من المهارة السابقة ويناسب حصة واحدة.`,
  },
  {
    label: "ابتكري أنشطة",
    ask: (subject, skill) => `ابتكري ثلاثة أنشطة أو ألعاب قصيرة بأدوات بسيطة لتثبيت مهارة «${skill}» في ${subject}.`,
  },
  {
    label: "ورقة عمل متدرجة",
    ask: (subject, skill) => `اكتبي ورقة عمل قصيرة متدرجة من السهل إلى الأصعب لمهارة «${skill}» في ${subject} مع مفتاح الإجابة.`,
  },
  {
    label: "الدرس القادم",
    ask: (subject) => `من سجل المتابعة والأهداف المحفوظة في خطة ${subject}: ما المهارة التالية المناسبة، وكيف أجسّر إليها؟`,
  },
  {
    label: "نسّقي تحضيري",
    ask: () => "نسّقي نص التحضير الآتي بالعناوين المعتمدة دون تغيير مضمونه، ونبّهيني إلى ما ينقصه:\n\n",
  },
];

function Markdown({ text }: { text: string }) {
  return (
    <div className="assistant-md">
      <ReactMarkdown>{text}</ReactMarkdown>
    </div>
  );
}

function titleOf(text: string): string {
  const first = text.split("\n").find((line) => line.trim()) ?? "رد المساعدة";
  return first.replace(/^[#>*\-\s]+/, "").replace(/[*_`]/g, "").trim().slice(0, 80) || "رد المساعدة";
}

/** المساعدة الذكية: محادثة تحضّر الدروس وتنسّقها وتبتكرها من خطة الطالبة المختارة، دون إرسال اسمها. */
export function AiAssistant({
  state,
  update,
  student,
  assistant,
  starter,
}: {
  state: AppState;
  update: (fn: (s: AppState) => AppState) => void;
  student: Student;
  assistant: Assistant | undefined;
  starter?: AiStarter | undefined;
}) {
  const [turns, setTurns] = useState<AssistantTurn[]>([]);
  const starterPlan = IEP_PLANS.find((item) => item.formId === starter?.planId);
  const [draft, setDraft] = useState(starter && starterPlan ? STARTER_ASK[starter.kind](starterPlan.label, starter.skill, starter.detail) : "");
  const [planId, setPlanId] = useState(starterPlan?.formId ?? IEP_PLANS[0]?.formId ?? "iep");
  const [skill, setSkill] = useState(starter?.skill ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [savedIds, setSavedIds] = useState<number[]>([]);
  const [openSaved, setOpenSaved] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);

  const plan = IEP_PLANS.find((item) => item.formId === planId) ?? IEP_PLANS[0];
  const subject = plan?.label ?? "لغتي الخالدة";
  const names = state.students.map((item) => item.name);
  const skills = followUpBySkill(toolRecords(state, "sessions", student.id), student.id, planId).map((g) => g.skill);
  const saved = toolRecords(state, ASSISTANT_SAVED_ID, student.id);

  useEffect(() => {
    if (turns.length) end.current?.scrollIntoView({ block: "nearest" });
  }, [turns.length, busy]);

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || busy || !assistant) return;
    const next: AssistantTurn[] = [...turns, { role: "user", content }];
    setTurns(next);
    setDraft("");
    setError("");
    setBusy(true);
    try {
      const result = await assistant({
        brief: assistantBrief(state, student, IEP_PLANS),
        turns: next.slice(-12).map((turn) => ({
          role: turn.role,
          content: hideStudentNames(turn.content, names).slice(0, 11_000),
        })),
      });
      if (result.ok) setTurns([...next, { role: "assistant", content: result.text }]);
      else setError(result.error);
    } catch {
      setError("تعذّر الاتصال بالمساعدة. تأكدي من الإنترنت ثم أعيدي المحاولة.");
    } finally {
      setBusy(false);
    }
  };

  const quick = (item: (typeof QUICK)[number]) => {
    const text = item.ask(subject, skill.trim() || "المهارة الحالية في خطتها");
    if (text.endsWith("\n\n")) setDraft(text);
    else void send(text);
  };

  const keep = (index: number, text: string) => {
    const now = new Date().toISOString();
    update((s) =>
      saveToolRecord(
        s,
        ASSISTANT_SAVED_ID,
        { id: `ai-${now}-${index}`, studentId: student.id, values: { title: titleOf(text), subject, body: text } },
        false,
        now,
      ),
    );
    setSavedIds((ids) => [...ids, index]);
  };

  const word = (title: string, body: string) => {
    const html = `<h1>${title.replace(/[<>&]/g, "")}</h1>${renderToStaticMarkup(<ReactMarkdown>{body}</ReactMarkdown>)}`;
    void deliverFile(wordBlob(title.replace(/[<>&]/g, ""), html), `${title.replace(/[\\/:*?"<>|]/g, "-")}.doc`);
  };

  return (
    <>
      <Section icon="🤝" title="المساعدة الذكية — تحضير الدروس كجسر مبسط للمهارات">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground" aria-hidden="true">
            <BookOpenCheck className="size-5" />
          </span>
          <p className="min-w-0 leading-relaxed text-muted-foreground">
            اطلبي تحضير درس أو تنسيق تحضيركِ أو أفكاراً جديدة. تعتمد المساعدة على خطة {student.name} المحفوظة وسجل
            متابعتها، ويُرسل لها الصف والأهداف والمهارات فقط <strong>دون اسم الطالبة</strong>. ردّها اقتراح تراجعينه، ولا
            تغيّر شيئاً في ملفات الطالبات.
          </p>
        </div>

        {!assistant ? (
          <p role="status" className="mt-3 rounded-xl border bg-muted p-3 font-bold">
            المساعدة الذكية تحتاج الإنترنت، فهي متاحة في المنصة على الرابط فقط وليست في هذا الملف المستقل.
          </p>
        ) : (
          <>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="ai-plan">المادة</Label>
                <select
                  id="ai-plan"
                  value={planId}
                  onChange={(event) => setPlanId(event.target.value)}
                  className="mt-1 h-10 w-full rounded-md border bg-background px-3"
                >
                  {IEP_PLANS.map((item) => (
                    <option key={item.formId} value={item.formId}>
                      {item.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="ai-skill">المهارة (اختياري)</Label>
                <Input
                  id="ai-skill"
                  list="ai-skills"
                  value={skill}
                  onChange={(event) => setSkill(event.target.value)}
                  placeholder="اكتبيها أو اختاري من مهارات سجل المتابعة"
                  className="mt-1"
                />
                <datalist id="ai-skills">
                  {skills.map((item) => (
                    <option key={item} value={item} />
                  ))}
                </datalist>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="طلبات سريعة">
              {QUICK.map((item) => (
                <Button key={item.label} size="sm" variant="outline" disabled={busy} onClick={() => quick(item)}>
                  {item.label}
                </Button>
              ))}
            </div>

            {turns.length > 0 && (
              <div role="log" aria-label="المحادثة مع المساعدة" className="mt-4 space-y-3">
                {turns.map((turn, index) =>
                  turn.role === "user" ? (
                    <div key={index} className="ms-auto w-fit max-w-[90%] whitespace-pre-wrap rounded-2xl bg-primary px-4 py-2.5 text-primary-foreground">
                      {turn.content}
                    </div>
                  ) : (
                    <article key={index} className="min-w-0 rounded-2xl border bg-background p-4">
                      <Markdown text={turn.content} />
                      <div className="mt-3 flex flex-wrap gap-2 border-t pt-3">
                        <Button size="sm" disabled={savedIds.includes(index)} onClick={() => keep(index, turn.content)}>
                          <Save aria-hidden="true" />
                          {savedIds.includes(index) ? "حُفظ في محفوظاتي" : "حفظ في محفوظاتي"}
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => word(titleOf(turn.content), turn.content)}>
                          <Download aria-hidden="true" />
                          تنزيل Word
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => void navigator.clipboard?.writeText(turn.content)}>
                          <Copy aria-hidden="true" />
                          نسخ
                        </Button>
                      </div>
                    </article>
                  ),
                )}
              </div>
            )}
            {busy && (
              <p role="status" className="mt-3 animate-pulse font-bold text-muted-foreground">
                المساعدة تكتب الآن… قد يستغرق التحضير دقيقة.
              </p>
            )}
            {error && (
              <p role="alert" className="mt-3 rounded-xl border border-destructive p-3 font-bold text-destructive">
                {error}
              </p>
            )}
            <div ref={end} />

            <div className="mt-4">
              <Label htmlFor="ai-message">رسالتكِ إلى المساعدة</Label>
              <Textarea
                id="ai-message"
                value={draft}
                rows={3}
                maxLength={8000}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    void send(draft);
                  }
                }}
                placeholder="مثال: حضّري درس «المثنى» بخطوات أبسط، أو الصقي تحضيركِ لأنسّقه"
                className="mt-1"
              />
              <div className="mt-2 flex flex-wrap gap-2">
                <Button disabled={busy || !draft.trim()} onClick={() => void send(draft)}>
                  <Send aria-hidden="true" />
                  إرسال
                </Button>
                {turns.length > 0 && (
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => {
                      setTurns([]);
                      setSavedIds([]);
                      setError("");
                    }}
                  >
                    <Eraser aria-hidden="true" />
                    محادثة جديدة
                  </Button>
                )}
              </div>
            </div>
          </>
        )}
      </Section>

      <Section icon="📌" title={`محفوظاتي من المساعدة — ${student.name}`}>
        {saved.length === 0 ? (
          <p className="text-muted-foreground">لم تحفظي رداً بعد. اضغطي «حفظ في محفوظاتي» تحت أي رد ليبقى هنا في ملف الطالبة.</p>
        ) : (
          <ul className="space-y-2">
            {saved.map((record) => {
              const title = record.values["title"] ?? "رد المساعدة";
              const body = record.values["body"] ?? "";
              const open = openSaved === record.id;
              return (
                <li key={record.id} className="min-w-0 rounded-xl border bg-background p-3">
                  <div className="grid grid-cols-[minmax(0,1fr)] gap-2 sm:flex sm:items-center sm:justify-between">
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenSaved(open ? null : record.id)}
                      className="min-w-0 text-start font-bold"
                    >
                      {open ? "▾" : "◂"} {title}
                      <span className="block text-sm font-normal text-muted-foreground">
                        {record.values["subject"] ?? ""} · {record.updatedAt.slice(0, 10)}
                      </span>
                    </button>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={() => word(title, body)}>
                        <Download aria-hidden="true" />
                        Word
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={`حذف ${title}`}
                        onClick={() => update((s) => removeToolRecord(s, ASSISTANT_SAVED_ID, record.id))}
                      >
                        <Trash2 aria-hidden="true" />
                        حذف
                      </Button>
                    </div>
                  </div>
                  {open && (
                    <div className="mt-3 border-t pt-3">
                      <Markdown text={body} />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Section>
    </>
  );
}
