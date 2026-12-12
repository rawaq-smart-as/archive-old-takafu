import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { speakArabic } from "@/lib/masarat/browser";
import { keepFinalDiacritics } from "@/lib/masarat/logic";
import type { Lesson } from "@/lib/masarat/types";
import { cn } from "@/lib/utils";

import { Section } from "./parts";

const READING_SIZES = ["text-2xl", "text-3xl", "text-4xl"] as const;

export function ReadingCard({ lesson }: { lesson: Lesson }) {
  const [size, setSize] = useState(1);
  const text = keepFinalDiacritics(lesson.reading);
  return (
    <Section
      icon="📜"
      title={lesson.subject === "arabic" ? "نص القراءة" : "المسألة"}
      action={
        <div className="flex items-center gap-1">
          {["صغير", "متوسط", "كبير"].map((label, i) => (
            <Button
              key={label}
              size="sm"
              variant={size === i ? "default" : "outline"}
              aria-pressed={size === i}
              onClick={() => setSize(i)}
            >
              {label}
            </Button>
          ))}
          <Button size="sm" variant="secondary" onClick={() => speakArabic(lesson.reading)}>
            🔊 استماع
          </Button>
        </div>
      }
    >
      <p
        className={cn(
          "bg-reading rounded-xl border p-4 font-medium leading-[2.3] sm:p-6",
          READING_SIZES[size] ?? "text-3xl",
        )}
      >
        {text}
      </p>
      <p className="mt-2 text-sm text-muted-foreground">
        ضُبط آخر حرف فقط من كل كلمة لتسهيل القراءة.
      </p>
    </Section>
  );
}

export function ExplainCard({ lesson }: { lesson: Lesson }) {
  return (
    <Section icon="💡" title="شرح الدرس المبسّط">
      <p className="text-lg leading-loose">{lesson.explanation}</p>
      <h3 className="mt-4 font-bold">الخطوات التطبيقية</h3>
      <ol className="mt-2 space-y-2">
        {lesson.steps.map((step, i) => (
          <li key={step} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3">
            <span className="grid size-8 place-items-center rounded-full bg-primary font-bold text-primary-foreground">
              {i + 1}
            </span>
            <span className="pt-1 leading-relaxed">{step}</span>
          </li>
        ))}
      </ol>
    </Section>
  );
}

export function LinksGrid({ lesson }: { lesson: Lesson }) {
  const cards = [
    { icon: "🕌", title: "الربط بالدين", text: lesson.links.religion },
    { icon: "🇸🇦", title: "الربط بالوطن", text: lesson.links.nation },
    { icon: "🏡", title: "الربط بالحياة", text: lesson.links.life },
    { icon: "🔗", title: "الربط بالمواد الأخرى", text: lesson.links.subjects },
  ];
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => (
        <Section key={card.title} icon={card.icon} title={card.title} className="bg-primary-soft">
          <p className="leading-relaxed">{card.text}</p>
        </Section>
      ))}
    </div>
  );
}

export function StrategyBloom({ lesson }: { lesson: Lesson }) {
  return (
    <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <Section icon="🤝" title="استراتيجية التعلم النشط">
        <p className="leading-relaxed">{lesson.strategy}</p>
      </Section>
      <Section icon="🔺" title="مستويات هرم بلوم">
        <ol className="flex flex-col items-center gap-1.5">
          {[...lesson.bloom].reverse().map((level, i) => (
            <li
              key={level}
              className="rounded-lg bg-accent px-3 py-2 text-center text-sm font-medium text-accent-foreground"
              style={{ width: `${50 + i * 10}%`, minWidth: "min(100%, 14rem)" }}
            >
              {level}
            </li>
          ))}
        </ol>
      </Section>
    </div>
  );
}

export function SpeechExamples({
  examples,
  editable,
  onChange,
}: {
  examples: string[];
  editable: boolean;
  onChange: (examples: string[]) => void;
}) {
  const [rate, setRate] = useState(0.85);
  const [unsupported, setUnsupported] = useState(false);
  const say = (text: string) => {
    if (!speakArabic(text, rate)) setUnsupported(true);
  };
  return (
    <Section
      icon="🗣️"
      title="أمثلة توضيحية ناطقة"
      action={
        <label className="flex items-center gap-2 text-sm">
          سرعة النطق
          <input
            type="range"
            min={0.5}
            max={1.2}
            step={0.05}
            value={rate}
            onChange={(e) => setRate(Number(e.target.value))}
            className="w-24 accent-primary"
          />
        </label>
      }
    >
      <ul className="space-y-2">
        {examples.map((example, i) => (
          <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
            <Input
              value={example}
              readOnly={!editable}
              aria-label={`نص المثال ${i + 1}`}
              className="h-11 text-lg"
              onChange={(e) => onChange(examples.map((x, j) => (j === i ? e.target.value : x)))}
            />
            <div className="flex gap-1">
              <Button
                size="sm"
                className="h-11"
                aria-label={`انطقي المثال ${i + 1}`}
                onClick={() => say(example)}
              >
                🔊 نطق
              </Button>
              {editable && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-11"
                  aria-label={`حذف المثال ${i + 1}`}
                  onClick={() => onChange(examples.filter((_, j) => j !== i))}
                >
                  ✕
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {editable && (
        <Button
          size="sm"
          variant="outline"
          className="mt-3"
          onClick={() => onChange([...examples, "مثال جديد"])}
        >
          + مثال
        </Button>
      )}
      {unsupported && (
        <p role="status" className="mt-2 text-sm text-destructive">
          النطق الآلي غير متاح في هذا المتصفح. جرّبي متصفح Chrome أو Edge.
        </p>
      )}
      <p className="mt-2 text-sm text-muted-foreground">
        اضغطي «نطق» كلما أردتِ إعادة السماع، ويمكن تعديل نص أي مثال.
      </p>
    </Section>
  );
}
