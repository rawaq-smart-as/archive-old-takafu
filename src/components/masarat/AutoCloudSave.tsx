import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cloudStateKey, cloudSyncDecision } from "@/lib/masarat/logic";
import { loadFile, saveFile } from "@/lib/masarat/files";
import { defaultState, keepRestorePoint, normalizeState } from "@/lib/masarat/store";
import type { AppState, CloudApi } from "@/lib/masarat/types";

const OWNER_KEY = "masarat-cloud-owner";
type Phase = "checking" | "ready" | "saving" | "error" | "conflict";

/** One app-wide writer: reads first, never auto-replaces a nonempty device. */
export function AutoCloudSave({ state, update, cloud, onStorage }: {
  state: AppState;
  update: (run: (state: AppState) => AppState) => void;
  cloud: CloudApi;
  onStorage: () => void;
}) {
  const [phase, setPhase] = useState<Phase>("checking");
  const [note, setNote] = useState("جارٍ التحقق من نسختكِ الخاصة…");
  const [retry, setRetry] = useState(0);
  const current = useRef(state);
  const api = useRef(cloud);
  const saved = useRef<string | null>(null);
  const [writing, setWriting] = useState(false);
  const checked = useRef<string | null>(null);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  current.current = state;
  api.current = cloud;
  const email = cloud.email;
  const accountReady = cloud.ready;

  useEffect(() => {
    if (!email || !accountReady) return;
    let live = true;
    checked.current = null;
    saved.current = null;
    setPhase("checking");
    setNote("جارٍ التحقق من نسختكِ الخاصة…");
    void (async () => {
      try {
        let owner: string | null = null;
        try { owner = localStorage.getItem(OWNER_KEY); } catch { /* local saving warning is separate */ }
        if (owner && owner !== email) {
          if (live) { setPhase("conflict"); setNote("بيانات الجهاز مرتبطة بحساب آخر. لم تُرفع ولم تُستبدل؛ راجعي التخزين والسحابة."); }
          return;
        }
        const connection = api.current;
        const copy = await connection.latest();
        if (!live) return;
        if (!copy) {
          try { localStorage.setItem(OWNER_KEY, email); } catch { /* no identity stored outside this origin */ }
          checked.current = email;
          setPhase("ready");
          return;
        }
        const incoming = await connection.restore(() => undefined);
        if (!live) return;
        if ("error" in incoming) throw new Error(incoming.error);
        const remote = normalizeState(incoming.state);
        if (!remote) throw new Error("تعذّر قراءة النسخة؛ بيانات الجهاز لم تتغير.");
        if (incoming.missing) throw new Error(`النسخة تفتقد ${incoming.missing} ملفاً؛ أُوقف الاسترجاع التلقائي لحماية بياناتكِ.`);
        const decision = cloudSyncDecision(current.current, remote, defaultState());
        if (decision === "conflict") {
          setPhase("conflict");
          setNote("توجد بيانات مختلفة على الجهاز وفي السحابة. أُوقف الحفظ التلقائي حتى تختاري، ولم تُحذف أي نسخة.");
          return;
        }
        const before = cloudStateKey(current.current);
        if (decision === "restore" && !keepRestorePoint(current.current)) throw new Error("تعذّر حفظ نقطة الرجوع؛ أُوقف الاسترجاع لحماية بياناتكِ.");
        // Existing file bytes are immutable here; never overwrite an overlapping id.
        for (const file of incoming.files) {
          if (!live) return;
          const existing = await loadFile(file.id);
          if (!live) return;
          if (existing) {
            const a = new Uint8Array(await existing.arrayBuffer());
            const b = new Uint8Array(await file.blob.arrayBuffer());
            if (a.length !== b.length || a.some((byte, i) => byte !== b[i])) throw new Error("يوجد ملف مختلف بالمعرّف نفسه؛ أُوقف الاسترجاع ولم يُستبدل الملف.");
          } else await saveFile(file.id, file.blob);
        }
        if (!live) return;
        if (before !== cloudStateKey(current.current)) {
          setPhase("conflict"); setNote("أدخلتِ بيانات أثناء قراءة النسخة؛ أبقيناها دون استبدال. راجعي التخزين والسحابة."); return;
        }
        if (decision === "restore") {
          update((local) => cloudSyncDecision(local, remote, defaultState()) === "restore" ? remote : local);
        }
        saved.current = cloudStateKey(remote);
        checked.current = email;
        try { localStorage.setItem(OWNER_KEY, email); } catch { /* session remains usable */ }
        setPhase("ready");
        setNote(decision === "restore" ? "عادت خططكِ وحصصكِ وملفاتكِ تلقائياً من نسختكِ الخاصة." : "الحفظ التلقائي الخاص جاهز؛ نسختكِ محفوظة.");
      } catch (error) {
        if (live) { setPhase("error"); setNote(error instanceof Error ? error.message : "تعذّر الاتصال؛ بيانات الجهاز باقية. أعيدي المحاولة."); }
      }
    })();
    return () => { live = false; };
  }, [email, accountReady, retry, update]);

  useEffect(() => {
    if (!email || !accountReady || phase !== "ready" || writing || checked.current !== email) return;
    const key = cloudStateKey(state);
    if (saved.current === key) return;
    const timer = setTimeout(() => {
      setWriting(true);
      setPhase("saving");
      setNote("جارٍ حفظ الخطط والحصص والملفات في نسختكِ الخاصة…");
      void api.current.save(state, () => undefined).then((result) => {
        if (!mounted.current || api.current.email !== email) return;
        setWriting(false);
        if (result.error) { setPhase("error"); setNote(result.error); }
        else { saved.current = key; setPhase("ready"); setNote("حُفظت الخطط والحصص والتقدم والملفات تلقائياً في حسابكِ."); }
      }).catch(() => {
        if (mounted.current && api.current.email === email) { setWriting(false); setPhase("error"); setNote("تعذّر الحفظ السحابي؛ بيانات الجهاز باقية. أعيدي المحاولة."); }
      }).finally(() => { if (mounted.current) setWriting(false); });
    }, 1500);
    // The save itself must survive its own phase transition, but not account changes.
    return () => { clearTimeout(timer); };
  }, [state, email, accountReady, phase, writing]);

  if (!accountReady) return <p role="status" className="no-print border-b bg-muted px-4 py-2 text-sm">جارٍ التحقق من حساب الحفظ…</p>;
  if (!email) return (
    <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b bg-muted px-4 py-2 text-sm">
      <p>الحفظ الآن على هذا المتصفح فقط. سجّلي الدخول ليُحفظ كل شيء تلقائياً في حسابكِ ويعود عند فتح المنصة.</p>
      <Button size="sm" variant="outline" onClick={onStorage}>تفعيل الحفظ الخاص</Button>
    </div>
  );
  return (
    <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b bg-muted px-4 py-2 text-sm">
      <p role={phase === "error" || phase === "conflict" ? "alert" : "status"}>{note}</p>
      {(phase === "error" || phase === "conflict") && <Button size="sm" variant="outline" onClick={() => setRetry((n) => n + 1)}>إعادة التحقق من الحفظ</Button>}
      {phase === "conflict" && <Button size="sm" variant="outline" onClick={() => {
        if (!email || !window.confirm("حفظ بيانات هذا الجهاز كنسخة جديدة في حسابكِ؟ ستبقى النسخ السحابية السابقة دون حذف.")) return;
        try {
          const owner = localStorage.getItem(OWNER_KEY);
          if (owner && owner !== email) { setNote("سجّلي الدخول بالحساب المرتبط ببيانات الجهاز أولاً؛ لم نرفعها إلى حساب آخر."); return; }
          localStorage.setItem(OWNER_KEY, email);
        } catch { setNote("تعذّر تأكيد حساب بيانات الجهاز؛ لم يتغير شيء."); return; }
        checked.current = email; saved.current = null;
        setPhase("ready"); setNote("ستُحفظ بيانات الجهاز كنسخة جديدة مع إبقاء النسخ السابقة.");
      }}>حفظ بيانات الجهاز كنسخة جديدة</Button>}
      <Button size="sm" variant="outline" onClick={onStorage}>التخزين والسحابة</Button>
    </div>
  );
}