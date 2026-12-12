import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";

import { Button } from "@/components/ui/button";
import type { Lesson } from "@/lib/masarat/types";

import { Section } from "./parts";

interface Rotation {
  x: number;
  y: number;
}

const FACE_TRANSFORMS = [
  "translateZ(4.5rem)",
  "rotateY(90deg) translateZ(4.5rem)",
  "rotateY(180deg) translateZ(4.5rem)",
  "rotateY(-90deg) translateZ(4.5rem)",
  "rotateX(90deg) translateZ(4.5rem)",
  "rotateX(-90deg) translateZ(4.5rem)",
];
const FACE_VIEWS: Rotation[] = [
  { x: 0, y: 0 },
  { x: 0, y: -90 },
  { x: 0, y: -180 },
  { x: 0, y: 90 },
  { x: -90, y: 0 },
  { x: 90, y: 0 },
];
const FACE_COLORS = [
  "bg-primary text-primary-foreground",
  "bg-math text-math-foreground",
  "bg-gold text-gold-foreground",
];

function Cube({
  faces,
  rotation,
  onRotate,
  spin,
}: {
  faces: string[];
  rotation: Rotation;
  onRotate: (r: Rotation) => void;
  spin: boolean;
}) {
  const last = useRef<{ x: number; y: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    last.current = { x: e.clientX, y: e.clientY };
    setDragging(true);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (!last.current) return;
    const dx = e.clientX - last.current.x;
    const dy = e.clientY - last.current.y;
    last.current = { x: e.clientX, y: e.clientY };
    onRotate({ x: rotation.x - dy * 0.6, y: rotation.y + dx * 0.6 });
  };
  const up = () => {
    last.current = null;
    setDragging(false);
  };

  return (
    <div
      className="cube-stage"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <div className={spin ? "cube-spin" : undefined} style={{ transformStyle: "preserve-3d" }}>
        <div
          className="cube"
          data-dragging={dragging}
          style={{ transform: `rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)` }}
        >
          {FACE_TRANSFORMS.map((transform, i) => (
            <div
              key={transform}
              className={`cube-face ${FACE_COLORS[i % FACE_COLORS.length] ?? ""}`}
              style={{ transform }}
            >
              {faces[i] ?? ""}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const START: Rotation = { x: -18, y: -28 };

export function Lab3D({ lesson }: { lesson: Lesson }) {
  const [rotation, setRotation] = useState(START);
  const [spin, setSpin] = useState(false);
  return (
    <Section
      icon="🧊"
      title="مختبر 3D"
      action={
        <Button size="sm" variant="outline" aria-pressed={spin} onClick={() => setSpin((s) => !s)}>
          {spin ? "⏸ إيقاف الدوران" : "▶ دوران تلقائي"}
        </Button>
      }
    >
      <p className="leading-relaxed">{lesson.labNote}</p>
      <div className="mt-2 rounded-xl bg-muted">
        <Cube faces={lesson.faces} rotation={rotation} onRotate={setRotation} spin={spin} />
      </div>
      <p className="mt-2 text-sm text-muted-foreground">اسحبي المكعب لتدويره، أو اختاري وجهاً:</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {lesson.faces.map((face, i) => (
          <Button
            key={`${face}-${i}`}
            size="sm"
            variant="secondary"
            onClick={() => {
              setSpin(false);
              setRotation(FACE_VIEWS[i] ?? START);
            }}
          >
            {face}
          </Button>
        ))}
      </div>
    </Section>
  );
}

export function ArView({ lesson }: { lesson: Lesson }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rotation, setRotation] = useState(START);
  const [scale, setScale] = useState(1);

  const stop = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setActive(false);
  };

  useEffect(
    () => () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    },
    [],
  );

  const start = async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      setActive(true);
      requestAnimationFrame(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      });
    } catch {
      setError("تعذّر تشغيل الكاميرا. اسمحي للمتصفح باستخدامها ثم أعيدي المحاولة.");
    }
  };

  return (
    <Section
      icon="📷"
      title="الواقع المعزز AR"
      action={
        active ? (
          <Button size="sm" variant="outline" onClick={stop}>
            إيقاف الكاميرا
          </Button>
        ) : (
          <Button size="sm" onClick={start}>
            تشغيل الكاميرا
          </Button>
        )
      }
    >
      <p className="leading-relaxed">
        وجّهي الكاميرا إلى طاولتك ليظهر مجسّم الدرس فوق المشهد الحقيقي، ثم حرّكيه وكبّريه.
      </p>
      <div className="relative mt-2 h-64 overflow-hidden rounded-xl bg-muted">
        {active && (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="absolute inset-0 size-full object-cover"
          />
        )}
        <div className="absolute inset-0 grid place-items-center" style={{ transform: `scale(${scale})` }}>
          <Cube faces={lesson.faces} rotation={rotation} onRotate={setRotation} spin={false} />
        </div>
      </div>
      <label className="mt-3 flex items-center gap-3 text-sm">
        حجم المجسّم
        <input
          type="range"
          min={0.5}
          max={1.4}
          step={0.05}
          value={scale}
          onChange={(e) => setScale(Number(e.target.value))}
          className="min-w-0 flex-1 accent-primary"
        />
      </label>
      {error && (
        <p role="status" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </Section>
  );
}
