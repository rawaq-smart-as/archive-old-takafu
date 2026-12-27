import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CloudApi } from "@/lib/masarat/types";

import { NO_GOOGLE_HERE, useGoogleSignIn } from "./host";

function GoogleLogo() {
  return (
    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

export function AuthPage({ cloud }: { cloud: CloudApi }) {
  const navigate = useNavigate();
  const googleHere = useGoogleSignIn();
  const [mail, setMail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [linkBusy, setLinkBusy] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "bad"; text: string } | null>(null);

  useEffect(() => {
    if (cloud.ready && cloud.email) void navigate({ to: "/", replace: true });
  }, [cloud.ready, cloud.email, navigate]);

  const sign = async (mode: "in" | "up") => {
    setMessage(null);
    if (!/^\S+@\S+\.\S+$/.test(mail.trim()) || password.length < 8) {
      setMessage({ kind: "bad", text: "اكتبي بريداً صحيحاً وكلمة مرور من 8 أحرف على الأقل." });
      return;
    }
    setBusy(true);
    if (mode === "in") {
      const error = await cloud.signIn(mail.trim(), password);
      if (error) setMessage({ kind: "bad", text: error });
      else {
        setPassword("");
        await navigate({ to: "/", replace: true });
      }
    } else {
      const result = await cloud.signUp(mail.trim(), password);
      if (result.error) setMessage({ kind: "bad", text: result.error });
      else if (result.confirm) setMessage({ kind: "ok", text: "أُنشئ الحساب. افتحي رسالة التأكيد في بريدكِ واضغطي الرابط، ثم سجّلي الدخول هنا." });
      else {
        setPassword("");
        await navigate({ to: "/", replace: true });
      }
    }
    setBusy(false);
  };

  const sendLink = async () => {
    setMessage(null);
    if (!/^\S+@\S+\.\S+$/.test(mail.trim())) {
      setMessage({ kind: "bad", text: "اكتبي بريدكِ أولاً ثم أرسلي الرابط." });
      return;
    }
    setLinkBusy(true);
    const error = await cloud.emailLink(mail.trim());
    setLinkBusy(false);
    setMessage(error
      ? { kind: "bad", text: error }
      : { kind: "ok", text: "أرسلنا لكِ رابطاً إلى بريدكِ. افتحيه وسيفتح حسابكِ مباشرة دون كلمة مرور." });
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md rounded-3xl border bg-card p-6 shadow-soft sm:p-8">
        <p className="text-sm font-medium text-muted-foreground">متوسطة فاطمة بنت الخطاب</p>
        <h1 className="mt-2 font-display text-3xl font-extrabold">منصة تكافؤ الفرص – يسير</h1>
        <p className="mt-3 leading-relaxed text-muted-foreground">سجّلي الدخول لفتح مساحتكِ الخاصة. تُقرأ الخطط والحصص والمرفقات من حسابكِ وتُحفظ فيه تلقائياً.</p>
        {!cloud.ready ? (
          <p role="status" className="mt-6">جارٍ التحقق من الحساب…</p>
        ) : (
          <>
            {googleHere ? (
              <>
              <button
                type="button"
                disabled={busy}
                onClick={() => void cloud.google().then((error) => error && setMessage({ kind: "bad", text: error }))}
                className="mt-6 inline-flex h-10 w-full items-center justify-center gap-[10px] rounded-md border border-[#747775] bg-white px-3 text-sm font-medium leading-5 text-[#1F1F1F]"
              >
                <GoogleLogo />
                المتابعة باستخدام Google
              </button>
              <div className="my-5 flex items-center gap-3 text-sm text-muted-foreground" aria-hidden="true">
                <span className="h-px flex-1 bg-border" />أو بالبريد وكلمة مرور<span className="h-px flex-1 bg-border" />
              </div>
              </>
            ) : (
              <p className="mt-6 rounded-xl border bg-muted/40 p-3 text-sm leading-relaxed text-muted-foreground">{NO_GOOGLE_HERE}</p>
            )}
            <form className={googleHere ? "space-y-4" : "mt-5 space-y-4"} onSubmit={(event) => { event.preventDefault(); void sign("in"); }}>
              <div>
                <Label htmlFor="auth-mail">البريد الإلكتروني</Label>
                <Input id="auth-mail" type="email" dir="ltr" autoComplete="email" value={mail} onChange={(event) => setMail(event.target.value)} className="mt-1" />
              </div>
              <div>
                <Label htmlFor="auth-pass">كلمة المرور</Label>
                <Input id="auth-pass" type="password" dir="ltr" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1" />
              </div>
              {message && <p role={message.kind === "bad" ? "alert" : "status"} className={message.kind === "bad" ? "text-sm font-bold text-destructive" : "text-sm font-bold text-primary"}>{message.text}</p>}
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={busy}>تسجيل الدخول</Button>
                <Button type="button" variant="outline" disabled={busy} onClick={() => void sign("up")}>إنشاء حساب جديد</Button>
              </div>
            </form>
            <div className="mt-5 border-t pt-4">
              <p className="text-sm leading-relaxed text-muted-foreground">بدون كلمة مرور: أرسلي رابطاً إلى بريدكِ يفتح حسابكِ مباشرة.</p>
              <Button type="button" variant="outline" className="mt-2 w-full" disabled={busy || linkBusy} onClick={() => void sendLink()}>
                {linkBusy ? "جارٍ إرسال الرابط…" : "أرسلي لي رابط دخول إلى بريدي"}
              </Button>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
