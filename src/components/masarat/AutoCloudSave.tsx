import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cloudStateKey } from "@/lib/masarat/logic";
import type { AppState, CloudApi } from "@/lib/masarat/types";

type Phase = "checking" | "ready" | "saving" | "error";

/** الكاتب الوحيد لحالة المنصة: يقرأ حساب المعلمة أولاً، ثم يحفظ نسخاً جديدة دون حذف. */
export function AutoCloudSave({ state, update, cloud, onStorage, onReady }: {
  state: AppState;
  update: (run: (state: AppState) => AppState) => void;
  cloud: CloudApi;
  onStorage: () => void;
  onReady: () => void;
}) {
  const [phase, setPhase] = useState<Phase>("checking");
  const [note, setNote] = useState("جارٍ تحميل بياناتكِ من حسابكِ…");
  const [retry, setRetry] = useState(0);
  const current = useRef(state);
  const api = useRef(cloud);
  const readyCallback = useRef(onReady);
  const saved = useRef<string | null>(null);
  const [writing, setWriting] = useState(false);
  const checked = useRef<string | null>(null);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  current.current = state;
  api.current = cloud;
  readyCallback.current = onReady;
  const email = cloud.email;
  const accountReady = cloud.ready;

  useEffect(() => {
    if (!email || !accountReady) return;
    let live = true;
    checked.current = null;
    saved.current = null;
    setPhase("checking");
    setNote("جارٍ تحميل بياناتكِ من حسابكِ…");
    void (async () => {
      try {
        const remote = await api.current.load();
        if (!live) return;
        if (remote) {
          update(() => remote);
          saved.current = cloudStateKey(remote);
        } else {
          saved.current = cloudStateKey(current.current);
        }
        checked.current = email;
        setPhase("ready");
        setNote(remote ? "عادت خططكِ وحصصكِ وملفاتكِ من حسابكِ." : "الحفظ التلقائي جاهز؛ ستُحفظ بياناتكِ في حسابكِ.");
        readyCallback.current();
      } catch {
        if (live) {
          setPhase("error");
          setNote("تعذّر تحميل بياناتكِ من حسابكِ. تحققي من الإنترنت ثم أعيدي المحاولة.");
        }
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
      setNote("جارٍ حفظ الخطط والحصص والملفات في حسابكِ…");
      void api.current.save(state, () => undefined).then((result) => {
        if (!mounted.current || api.current.email !== email) return;
        if (result.error) { setPhase("error"); setNote(result.error); }
        else { saved.current = key; setPhase("ready"); setNote(result.missing ? `حُفظت بياناتكِ في حسابكِ، لكن ${result.missing} ملف مرفق غير موجود في الحساب؛ أعيدي إرفاقه.` : "حُفظت الخطط والحصص والتقدم والملفات تلقائياً في حسابكِ."); }
      }).catch(() => {
        if (mounted.current && api.current.email === email) { setPhase("error"); setNote("تعذّر الحفظ في حسابكِ. أعيدي المحاولة."); }
      }).finally(() => { if (mounted.current) setWriting(false); });
    }, 600);
    return () => { clearTimeout(timer); };
  }, [state, email, accountReady, phase, writing]);

  // تغيير لم يُحفظ بعد: يسأل المتصفح قبل إغلاق الصفحة أو تحديثها حتى لا يضيع
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (checked.current === null || checked.current !== email) return;
      if (saved.current === cloudStateKey(current.current)) return;
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => { window.removeEventListener("beforeunload", warn); };
  }, [email]);

  if (!accountReady) return <p role="status" className="no-print border-b bg-muted px-4 py-2 text-sm">جارٍ التحقق من حسابكِ…</p>;
  if (!email) return <p role="status" className="no-print border-b bg-muted px-4 py-2 text-sm">الدخول مطلوب لاستخدام المنصة وحفظ بياناتكِ.</p>;
  return (
    <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b bg-muted px-4 py-2 text-sm md:ms-52">
      <p role={phase === "error" ? "alert" : "status"}>{phase === "ready" && saved.current !== cloudStateKey(state) ? "تغييرات جديدة لم تُحفظ بعد؛ انتظري تأكيد الحفظ قبل إغلاق الصفحة." : note}</p>
      {phase === "error" && <Button size="sm" variant="outline" onClick={() => setRetry((n) => n + 1)}>إعادة المحاولة</Button>}
      <Button size="sm" variant="outline" onClick={onStorage}>التخزين والسحابة</Button>
    </div>
  );
}
