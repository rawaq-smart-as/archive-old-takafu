import { Award, BookOpen, Brain, ChartNoAxesColumn, ChevronDown, GraduationCap, LifeBuoy, MessageCircle, Presentation, Sparkles } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { BLOOM_SIMPLE, LEARNING_STYLES, PRAISE_WORDS, SUPPORT_STRATEGIES, TEACH_PARTS } from "@/lib/masarat/lessonKit";
import { cn } from "@/lib/utils";

import { TONE_PANEL, TONE_TILE } from "./icons";
import type { Tone } from "./icons";

/** ما تطلبه المعلمة من أيقونة درس: طلب للمساعدة الذكية أو فتح شيء في المنصة. */
export type LessonAction = "teach" | "bloom" | "slides" | "style" | "support" | "certificate" | "progress" | "contact";

/** بوابة عين الوطنية: دروس وزارة التعليم وكتب الطالبة الإلكترونية. */
const IEN_URL = "https://ien.edu.sa";

const TILES: { id: string; label: string; icon: LucideIcon; tone: Tone }[] = [
  { id: "teach", label: "تدريس الهدف", icon: GraduationCap, tone: "teal" },
  { id: "bloom", label: "تبسيط (بلوم)", icon: Sparkles, tone: "violet" },
  { id: "support", label: "استراتيجيات مساندة", icon: LifeBuoy, tone: "blue" },
  { id: "styles", label: "الأنماط التعليمية", icon: Brain, tone: "rose" },
  { id: "slides", label: "عرض توضيحي", icon: Presentation, tone: "amber" },
  { id: "praise", label: "تعزيز وشهادة", icon: Award, tone: "green" },
  { id: "progress", label: "تقرير التقدم", icon: ChartNoAxesColumn, tone: "blue" },
  { id: "contact", label: "تواصل", icon: MessageCircle, tone: "violet" },
  { id: "books", label: "عين والكتاب", icon: BookOpen, tone: "teal" },
];

/** أيقونات الدرس: كل أيقونة قائمة منسدلة ملوّنة تُظهر ما بداخلها ثم زر التنفيذ. */
export function LessonKit({
  skill,
  sessions,
  done,
  lastDone,
  onAction,
}: {
  skill: string;
  sessions: number;
  done: number;
  lastDone: string;
  onAction: (action: LessonAction, detail?: string) => void;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const tile = TILES.find((item) => item.id === open);
  const panel = tile ? TONE_PANEL[tile.tone] : null;
  const ask = (action: LessonAction, label: string, detail?: string) => (
    <Button size="sm" onClick={() => onAction(action, detail)}>
      {label}
    </Button>
  );
  return (
    <div className="space-y-2">
      <div role="group" aria-label={`أيقونات درس ${skill}`} className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-9">
        {TILES.map((item) => {
          const Icon = item.icon;
          const active = open === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-expanded={active}
              onClick={() => setOpen(active ? null : item.id)}
              className={cn(
                "flex min-w-0 flex-col items-center gap-1 rounded-xl border bg-card p-2 text-center text-xs font-bold leading-tight transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                active && cn("shadow-md", TONE_PANEL[item.tone].border, TONE_PANEL[item.tone].head),
              )}
            >
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", TONE_TILE[item.tone])}>
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <span>{item.label}</span>
              <ChevronDown aria-hidden="true" className={cn("size-3.5 text-muted-foreground transition-transform", active && "rotate-180")} />
            </button>
          );
        })}
      </div>
      {tile && panel && (
        <div role="region" aria-label={`${tile.label} — ${skill}`} className={cn("space-y-2 rounded-xl border p-3 text-sm leading-relaxed", panel.border, panel.head)}>
          <p className="font-bold">{tile.label}</p>
          {tile.id === "teach" && (
            <>
              <p>تحضير متكامل مبسط لدرس «{skill}» في حصة واحدة، يحوي:</p>
              <ol className="grid gap-1 sm:grid-cols-3">
                {TEACH_PARTS.map((part, i) => (
                  <li key={part} className="rounded-lg bg-card px-2 py-1">
                    {i + 1}. {part}
                  </li>
                ))}
              </ol>
              <p className="text-muted-foreground">يُكتب في «المساعدة الذكية»، ثم تحفظينه في المنصة أو تنزّلينه Word.</p>
              {ask("teach", "افتحي التحضير في المساعدة الذكية")}
            </>
          )}
          {tile.id === "bloom" && (
            <>
              <p>المهارة مبسطة ومربوطة بواقع الطالبة، بنشاط قصير لكل مستوى من هرم بلوم:</p>
              <ol className="grid gap-1 sm:grid-cols-2">
                {BLOOM_SIMPLE.map((item, i) => (
                  <li key={item.level} className="rounded-lg bg-card px-2 py-1">
                    <strong>
                      {i + 1}. {item.level}:
                    </strong>{" "}
                    {item.means}
                  </li>
                ))}
              </ol>
              {ask("bloom", "بسّطي المهارة بهرم بلوم")}
            </>
          )}
          {tile.id === "support" && (
            <>
              <p>اختاري استراتيجية لتطلبي من المساعدة تطبيقها على درس «{skill}»:</p>
              <ul className="grid gap-1.5 sm:grid-cols-2">
                {SUPPORT_STRATEGIES.map((item) => (
                  <li key={item.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 rounded-lg bg-card px-2 py-1.5">
                    <span className="min-w-0">
                      <strong>{item.name}:</strong> {item.how}
                    </span>
                    <Button size="sm" variant="outline" aria-label={`طبّقي ${item.name}`} onClick={() => onAction("support", item.name)}>
                      طبّقي
                    </Button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {tile.id === "styles" && (
            <>
              <p>لكل طالبة نمط تتعلم به أسهل. اختاري نمط الطالبة ليُكيَّف درس «{skill}» عليه:</p>
              <ul className="grid gap-1.5 sm:grid-cols-2">
                {LEARNING_STYLES.map((item) => (
                  <li key={item.name} className="space-y-1 rounded-lg bg-card px-2 py-1.5">
                    <p className="font-bold">النمط {item.name}</p>
                    <p>{item.signs}</p>
                    <p className="text-muted-foreground">يناسبها: {item.tips}</p>
                    <Button size="sm" variant="outline" aria-label={`كيّفي الدرس للنمط ${item.name}`} onClick={() => onAction("style", item.name)}>
                      كيّفي الدرس لهذا النمط
                    </Button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {tile.id === "slides" && (
            <>
              <p>
                عرض توضيحي لدرس «{skill}» من 8 شرائح على الأكثر: لكل شريحة عنوان، نص قصير، وصف الصورة المقترحة، تفاعل أو سؤال،
                وعبارة تعزيز صوتية.
              </p>
              <p className="text-muted-foreground">الناتج نص الشرائح جاهزاً للنقل إلى بوربوينت أو كانفا.</p>
              {ask("slides", "صمّمي شرائح العرض")}
            </>
          )}
          {tile.id === "praise" && (
            <>
              <p>عبارات تعزيز تقولينها للطالبة:</p>
              <ul className="flex flex-wrap gap-1.5">
                {PRAISE_WORDS.map((word) => (
                  <li key={word} className="rounded-full bg-card px-3 py-1 font-medium">
                    ⭐ {word}
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap gap-1.5">{ask("certificate", "معاينة شهادة التميّز")}</div>
            </>
          )}
          {tile.id === "progress" && (
            <>
              <p>
                درس «{skill}»: {sessions} حصة، تحقق منها {done}
                {lastDone ? `، وآخر تحقق ${lastDone}` : ""}.
              </p>
              {ask("progress", "معاينة تقرير التقدم ومؤشر الأداء")}
            </>
          )}
          {tile.id === "contact" && (
            <>
              <p>وثّقي ملاحظتكِ عن درس «{skill}» وأرسليها إلى:</p>
              <ul className="flex flex-wrap gap-1.5">
                {["ولية الأمر", "المرشدة الطلابية", "إدارة المدرسة"].map((who) => (
                  <li key={who} className="rounded-full bg-card px-3 py-1 font-medium">
                    {who}
                  </li>
                ))}
              </ul>
              {ask("contact", "افتحي سجل التواصل")}
            </>
          )}
          {tile.id === "books" && (
            <>
              <p>بوابة عين الوطنية: دروس وزارة التعليم المصورة وكتب الطالبة الإلكترونية لكل صف ومادة.</p>
              <Button size="sm" asChild>
                <a href={IEN_URL} target="_blank" rel="noreferrer">
                  افتحي عين والكتاب الإلكتروني
                </a>
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
