import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

/** Adds a credential to the verified current account; never signs up or changes ownership. */
export function AccountPassword({ email }: { email: string }) {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [current, setCurrent] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const save = async () => {
    setMessage(null);
    if (password.length < 8) {
      setMessage({ ok: false, text: "اختاري كلمة مرور من 8 أحرف على الأقل." });
      return;
    }
    if (password !== confirmation) {
      setMessage({ ok: false, text: "كلمتا المرور غير متطابقتين؛ لم يتغير شيء." });
      return;
    }
    setBusy(true);
    try {
      const account = await supabase.auth.getUser();
      const user = account.data.user;
      if (account.error || !user || user.email !== email) {
        setMessage({ ok: false, text: "انتهت الجلسة أو تغيّر الحساب. سجّلي الدخول بحسابكِ المطلوب ثم أعيدي المحاولة." });
        return;
      }
      const result = await supabase.auth.updateUser({ password, ...(current ? { current_password: current } : {}) });
      if (result.error) {
        const code = result.error.code;
        const text = /current.password/i.test(result.error.message)
          ? "يلزم إدخال كلمة المرور الحالية. إن كان دخولكِ بـ Google فقط ولا تملكينها، لا تنشئي حساباً جديداً؛ أخبريني بهذه الرسالة."
          : code === "reauthentication_needed" || code === "reauthentication_not_valid"
            ? "يلزم تسجيل الدخول من جديد قبل حفظ كلمة المرور؛ سجّلي الدخول بـ Google ثم أعيدي المحاولة."
            : code === "weak_password" || /weak|same.password/i.test(result.error.message)
              ? "لم تُقبل كلمة المرور. اختاري كلمة أطول وغير شائعة ومختلفة عن السابقة."
              : "تعذّر حفظ كلمة المرور. تحققي من الاتصال وأعيدي المحاولة؛ لا تنشئي حساباً جديداً.";
        setMessage({ ok: false, text });
        return;
      }
      if (result.data.user?.id !== user.id) {
        setMessage({ ok: false, text: "تعذّر تأكيد الحساب؛ سجّلي الدخول من جديد قبل المتابعة." });
        return;
      }
      setPassword("");
      setConfirmation("");
      setCurrent("");
      setMessage({ ok: true, text: "حُفظت كلمة المرور للحساب نفسه. يمكنكِ الدخول بالبريد الظاهر أعلاه وكلمة المرور على Vercel، ويبقى دخول Google متاحاً في معاينة Lovable." });
    } catch {
      setMessage({ ok: false, text: "تعذّر الاتصال لحفظ كلمة المرور. أعيدي المحاولة." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-5 rounded-xl border p-4">
      <h3 className="font-bold">كلمة مرور للحساب الحالي</h3>
      <p className="mt-2 leading-relaxed text-muted-foreground">أضيفي كلمة مرور للدخول من Vercel بالبريد نفسه. لا ينشئ هذا حساباً جديداً ولا ينقل ملفاتكِ. اكتبيها هنا فقط، ولا ترسليها في المحادثة.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div><Label htmlFor="account-new-password">كلمة المرور الجديدة</Label><Input id="account-new-password" type="password" dir="ltr" autoComplete="new-password" disabled={busy} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1" /></div>
        <div><Label htmlFor="account-confirm-password">تأكيد كلمة المرور الجديدة</Label><Input id="account-confirm-password" type="password" dir="ltr" autoComplete="new-password" disabled={busy} value={confirmation} onChange={(event) => setConfirmation(event.target.value)} className="mt-1" /></div>
        <div><Label htmlFor="account-current-password">كلمة المرور الحالية (إن سبق تعيينها)</Label><Input id="account-current-password" type="password" dir="ltr" autoComplete="current-password" disabled={busy} value={current} onChange={(event) => setCurrent(event.target.value)} className="mt-1" /><p className="mt-1 text-sm text-muted-foreground">اتركيها فارغة عند إضافة كلمة مرور لأول مرة لحساب Google.</p></div>
      </div>
      <Button type="button" className="mt-3" disabled={busy} onClick={() => void save()}>{busy ? "جارٍ حفظ كلمة المرور…" : "حفظ كلمة المرور للحساب نفسه"}</Button>
      {message && <p role={message.ok ? "status" : "alert"} className={`mt-3 text-sm font-bold ${message.ok ? "text-primary" : "text-destructive"}`}>{message.text}</p>}
    </div>
  );
}