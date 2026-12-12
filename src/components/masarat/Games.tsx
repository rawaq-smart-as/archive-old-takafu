import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { OrderGame, QuizQuestion } from "@/lib/masarat/types";
import { cn } from "@/lib/utils";

import { Section } from "./parts";

function shuffledIndexes(n: number): number[] {
  const idx = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const a = idx[i] ?? i;
    idx[i] = idx[j] ?? j;
    idx[j] = a;
  }
  if (n > 1 && idx.every((v, i) => v === i)) idx.reverse();
  return idx;
}

export function QuizGame({ quiz }: { quiz: QuizQuestion[] }) {
  const [step, setStep] = useState(0);
  const [wrong, setWrong] = useState<number | null>(null);
  const [right, setRight] = useState(false);
  const question = quiz[step];

  const choose = (i: number) => {
    if (!question || right) return;
    if (i === question.answer) {
      setRight(true);
      setWrong(null);
    } else {
      setWrong(i);
    }
  };
  const restart = () => {
    setStep(0);
    setWrong(null);
    setRight(false);
  };

  return (
    <Section icon="🎯" title="اللعبة الأولى: اختاري الإجابة">
      {quiz.length === 0 ? (
        <p className="text-muted-foreground">أضيفي أمثلة للدرس لتظهر اللعبة.</p>
      ) : !question ? (
        <div className="text-center">
          <p className="text-2xl font-bold text-success">🌟 أحسنتِ! أنهيتِ اللعبة</p>
          <Button className="mt-3" variant="outline" onClick={restart}>
            العب مرة أخرى
          </Button>
        </div>
      ) : (
        <div>
          <p className="text-sm text-muted-foreground">
            سؤال {step + 1} من {quiz.length}
          </p>
          <p className="mt-1 text-xl font-bold leading-relaxed">{question.q}</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {question.options.map((option, i) => (
              <button
                key={`${option}-${i}`}
                type="button"
                onClick={() => choose(i)}
                className={cn(
                  "min-h-12 rounded-xl border-2 bg-background px-3 py-2 text-lg font-medium transition-colors hover:bg-accent",
                  right && i === question.answer && "border-success bg-success text-success-foreground hover:bg-success",
                  wrong === i && "border-gold bg-accent",
                )}
              >
                {option}
              </button>
            ))}
          </div>
          <p role="status" className="mt-3 min-h-6 font-medium">
            {right ? "✅ إجابة صحيحة، ممتازة!" : wrong !== null ? "قريبة! فكّري وجرّبي مرة أخرى 💪" : ""}
          </p>
          {right && (
            <Button
              onClick={() => {
                setStep((s) => s + 1);
                setRight(false);
              }}
            >
              {step + 1 < quiz.length ? "السؤال التالي" : "إنهاء اللعبة"}
            </Button>
          )}
        </div>
      )}
    </Section>
  );
}

export function OrderGameCard({ game }: { game: OrderGame | null }) {
  const [pool, setPool] = useState<number[]>(() => shuffledIndexes(game?.items.length ?? 0));
  const [picked, setPicked] = useState<number[]>([]);

  if (!game) {
    return (
      <Section icon="🧩" title="اللعبة الثانية: رتّبي">
        <p className="text-muted-foreground">أضيفي مثالاً من ثلاث كلمات أو أكثر لتظهر اللعبة.</p>
      </Section>
    );
  }

  const done = pool.length === 0;
  const correct = done && picked.every((v, i) => v === i);
  const reset = () => {
    setPool(shuffledIndexes(game.items.length));
    setPicked([]);
  };

  return (
    <Section icon="🧩" title="اللعبة الثانية: رتّبي">
      <p className="text-lg font-bold">{game.prompt}</p>
      <div
        aria-label="ترتيبك"
        className="mt-3 flex min-h-14 flex-wrap items-center gap-2 rounded-xl border-2 border-dashed p-2"
      >
        {picked.length === 0 && <span className="text-muted-foreground">اضغطي البطاقات بالترتيب…</span>}
        {picked.map((item, pos) => (
          <button
            key={item}
            type="button"
            className="rounded-lg bg-primary px-3 py-2 text-lg font-medium text-primary-foreground"
            onClick={() => {
              setPicked(picked.filter((_, i) => i !== pos));
              setPool([...pool, item]);
            }}
          >
            {game.items[item]}
          </button>
        ))}
      </div>
      <div aria-label="البطاقات" className="mt-3 flex flex-wrap gap-2">
        {pool.map((item) => (
          <button
            key={item}
            type="button"
            className="rounded-lg border-2 bg-background px-3 py-2 text-lg font-medium hover:bg-accent"
            onClick={() => {
              setPool(pool.filter((v) => v !== item));
              setPicked([...picked, item]);
            }}
          >
            {game.items[item]}
          </button>
        ))}
      </div>
      <p role="status" className="mt-3 min-h-6 font-medium">
        {!done ? "" : correct ? "🌟 ترتيب صحيح، أحسنتِ!" : "قريبة! أعيدي الترتيب وجرّبي من جديد 💪"}
      </p>
      {done && (
        <Button variant="outline" onClick={reset}>
          {correct ? "العب مرة أخرى" : "إعادة المحاولة"}
        </Button>
      )}
    </Section>
  );
}
