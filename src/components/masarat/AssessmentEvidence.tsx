import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { deliverFile } from "@/lib/masarat/browser";
import { loadFile, saveFile } from "@/lib/masarat/files";
import type { Attachment } from "@/lib/masarat/types";

import { Section } from "./parts";

export function SavedAudio({ file }: { file: Attachment }) {
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState("");
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    let live = true;
    let objectUrl = "";
    void loadFile(file.id).then(value => {
      if (!live) return;
      if (!value) { setMissing(true); return; }
      objectUrl = URL.createObjectURL(value); setBlob(value); setUrl(objectUrl);
    }).catch(() => { if (live) setMissing(true); });
    return () => { live = false; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [file.id]);
  return <li className="space-y-2 rounded-xl border p-3">
    <p>{file.title ?? file.name} — {file.fileDate ?? ""}</p>
    {url && <audio aria-label={`تسجيل ${file.title ?? file.name}`} controls src={url} className="w-full" preload="metadata" />}
    {blob && <Button type="button" variant="outline" size="sm" onClick={() => void deliverFile(blob, file.name)}>تنزيل التسجيل</Button>}
    {missing && <p role="status">التسجيل غير موجود على هذا الجهاز؛ استرجعي نسختكِ الخاصة من التخزين والسحابة.</p>}
  </li>;
}

export function AssessmentEvidence({ phase, text, items, disabled, date, onWriting, onAttach, onBusy }: {
  phase: "pre" | "post"; text: string; items: Attachment[]; disabled: boolean; date: string;
  onWriting: (value: string) => void; onAttach: (attachment: Attachment) => void; onBusy: (busy: boolean) => void;
}) {
  const name = phase === "pre" ? "القبلي" : "البعدي";
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [hasAudio, setHasAudio] = useState(false);
  const [pending, setPending] = useState<Blob | null>(null);
  const [status, setStatus] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const live = useRef(true);
  const input = useRef<HTMLInputElement>(null);
  const isBusy = busy || recording || pending !== null;
  useEffect(() => {
    live.current = true;
    return () => { live.current = false; stream.current?.getTracks().forEach(track => track.stop()); };
  }, []);
  useEffect(() => {
    if (!isBusy) return;
    const guard = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [isBusy]);
  const persist = async (blob: Blob) => {
    setBusy(true); onBusy(true); setStatus("جارٍ تثبيت التسجيل على الجهاز…");
    try {
      if (!blob.size || blob.size > 20 * 1024 * 1024) throw new Error("size");
      const id = `audio-${crypto.randomUUID()}`;
      await saveFile(id, blob);
      const ext = blob.type.includes("mp4") ? "m4a" : blob.type.includes("ogg") ? "ogg" : blob.type.includes("mpeg") ? "mp3" : blob.type.includes("wav") ? "wav" : "webm";
      onAttach({ id, name: `تسجيل-${name}-${id}.${ext}`, title: `تقويم ${name}`, size: blob.size, addedAt: new Date().toISOString(), fileDate: date });
      if (live.current) { setPending(null); setStatus("ثُبّت التسجيل في ملف الطالبة لهذا الدرس. يبقى التسجيل السابق محفوظاً."); }
      onBusy(false);
    } catch {
      if (live.current) { setPending(blob); setStatus("تعذّر تثبيت التسجيل. ما زال هنا؛ اضغطي إعادة محاولة الحفظ قبل التنقل."); }
    } finally { if (live.current) setBusy(false); }
  };
  const start = async () => {
    setStatus(""); setBusy(true); onBusy(true); setHasAudio(false);
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") throw new Error("unsupported");
      const media = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!live.current) { media.getTracks().forEach(track => track.stop()); onBusy(false); return; }
      stream.current = media;
      const mime = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find(type => MediaRecorder.isTypeSupported(type));
      const current = mime ? new MediaRecorder(media, { mimeType: mime }) : new MediaRecorder(media);
      recorder.current = current;
      const chunks: Blob[] = [];
      current.ondataavailable = event => { if (event.data.size) { chunks.push(event.data); if (live.current) setHasAudio(true); } };
      current.onstop = () => {
        media.getTracks().forEach(track => track.stop()); stream.current = null;
        if (live.current) setRecording(false);
        void persist(new Blob(chunks, { type: current.mimeType || "audio/webm" }));
      };
      current.onerror = () => { if (current.state !== "inactive") current.stop(); };
      current.start(250); setRecording(true); setStatus("التسجيل جارٍ؛ اضغطي إيقاف وتثبيت عند الانتهاء.");
    } catch { stream.current?.getTracks().forEach(track => track.stop()); stream.current = null; setStatus("تعذّر تشغيل الميكروفون. اسمحي بالتسجيل أو أرفقي ملفاً صوتياً من جهازكِ."); onBusy(false); }
    finally { if (live.current) setBusy(false); }
  };
  return <Section icon="🎙️" title={`إجابات التقويم ${name}`} defaultOpen={false}>
    <div className="space-y-3">
      <Section sub icon="✍️" title={`كتابة ${name}`} defaultOpen={false}>
        <Textarea aria-label={`الإجابة الكتابية ${name}`} value={text} disabled={disabled} onChange={e => onWriting(e.target.value)} />
        <p className="mt-2 text-sm text-muted-foreground">تُحفظ الكتابة تلقائياً لهذا الدرس، مستقلة عن التقويم الآخر والدرجة.</p>
      </Section>
      <Section sub icon="🎙️" title={`صوت ${name}`} defaultOpen={false}>
        <div className="flex flex-wrap gap-2">
          <Button type="button" disabled={disabled || isBusy} onClick={() => void start()}>بدء تسجيل {name}</Button>
          {recording && <Button type="button" disabled={busy} onClick={() => recorder.current?.stop()}>إيقاف وتثبيت {name}</Button>}
          <Button type="button" variant="outline" disabled={disabled || isBusy} onClick={() => input.current?.click()}>إرفاق صوت {name}</Button>
          <input ref={input} type="file" accept="audio/*" hidden aria-label={`ملف صوتي ${name}`} onChange={event => {
            const file = event.target.files?.[0]; event.target.value = "";
            if (!file) return;
            if (!file.type.startsWith("audio/") || file.size > 20 * 1024 * 1024) { setStatus("اختاري ملفاً صوتياً لا يتجاوز 20 ميغابايت."); return; }
            void persist(file);
          }} />
          {pending && <Button type="button" disabled={busy} onClick={() => void persist(pending)}>إعادة محاولة حفظ {name}</Button>}
        </div>
        <p role="status" className="mt-2">{status}</p>
        {recording && hasAudio && <p>وصلت بيانات الصوت؛ يمكنكِ إيقاف التسجيل وتثبيته.</p>}
        <ul className="mt-3 space-y-2">{items.map(file => <SavedAudio key={file.id} file={file} />)}</ul>
      </Section>
    </div>
  </Section>;
}