import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { speakArabic } from "@/lib/masarat/browser";
import { keepFinalDiacritics } from "@/lib/masarat/logic";
import type { Lesson } from "@/lib/masarat/types";

export function Smartboard({
  lesson,
  examples,
  onClose,
}: {
  lesson: Lesson;
  examples: string[];
  onClose: () => void;
}) {
  const [index, setIndex] = useState(0);
  const slides: { title: string; speak: string; body: ReactNode }[] = [
    {
      title: lesson.subject === "arabic" ? "نص القراءة" : "المسألة",
      speak: lesson.reading,
      body: <p className="leading-[2.2]">{keepFinalDiacritics(lesson.reading)}</p>,
    },
    {
      title: "الشرح والخطوات",
      speak: lesson.explanation,
      body: (
        <div>
          <p className="leading-loose">{lesson.explanation}</p>
          <ol className="mt-6 list-inside list-decimal space-y-3 text-[0.8em]">
            {lesson.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </div>
      ),
    },
    {
      title: "أمثلة ناطقة",
      speak: examples.join("، "),
      body: (
        <ul className="space-y-4">
          {examples.map((e, i) => (
            <li key={i}>
              <button
                type="button"
                className="w-full rounded-2xl border-2 bg-card px-6 py-4 text-start hover:bg-accent"
                onClick={() => speakArabic(e)}
              >
                🔊 {e}
              </button>
            </li>
          ))}
        </ul>
      ),
    },
    {
      title: "الربط الشامل",
      speak: Object.values(lesson.links).join(" "),
      body: (
        <ul className="space-y-4 text-[0.75em] leading-relaxed">
          <li>🕌 {lesson.links.religion}</li>
          <li>🇸🇦 {lesson.links.nation}</li>
          <li>🏡 {lesson.links.life}</li>
          <li>🔗 {lesson.links.subjects}</li>
        </ul>
      ),
    },
  ];
  const slide = slides[index] ?? slides[0];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") setIndex((i) => Math.min(i + 1, 3));
      if (e.key === "ArrowRight") setIndex((i) => Math.max(i - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  if (!slide) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="السبورة الذكية"
      className="no-print fixed inset-0 z-50 flex flex-col bg-background"
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b bg-card px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{lesson.title}</p>
          <h2 className="text-2xl font-extrabold">{slide.title}</h2>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => speakArabic(slide.speak)}>
            🔊 استماع
          </Button>
          <Button variant="outline" onClick={onClose}>
            ✕ إغلاق السبورة
          </Button>
        </div>
      </header>
      <div className="flex-1 overflow-y-auto px-6 py-8 sm:px-12">
        <div className="mx-auto max-w-5xl text-3xl font-medium sm:text-5xl">{slide.body}</div>
      </div>
      <footer className="flex items-center justify-between gap-2 border-t bg-card px-4 py-3">
        <Button size="lg" disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>
          → السابق
        </Button>
        <span className="text-lg font-bold">
          {index + 1} / {slides.length}
        </span>
        <Button
          size="lg"
          disabled={index === slides.length - 1}
          onClick={() => setIndex((i) => i + 1)}
        >
          التالي ←
        </Button>
      </footer>
    </div>
  );
}
