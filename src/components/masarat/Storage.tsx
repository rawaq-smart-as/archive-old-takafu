import { CloudDownload, CloudUpload, Download, LogOut, ShieldCheck, Undo2, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { downloadBlob } from "@/lib/masarat/browser";
import { loadFile, saveFile } from "@/lib/masarat/files";
import { BACKUP_APP, allAttachments, parseBackupFile, studentsLostByRestore, todayIso } from "@/lib/masarat/logic";
import { keepRestorePoint, normalizeState, readRestorePoint } from "@/lib/masarat/store";
import type { AppState, CloudApi, CloudCopy } from "@/lib/masarat/types";

import { Section } from "./parts";

type Update = (fn: (s: AppState) => AppState) => void;

function size(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} ج.ب`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} م.ب`;
  return `${Math.max(1, Math.round(bytes / 1024))} ك.ب`;
}

function dataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("read"));
    reader.readAsDataURL(blob);
  });
}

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

/** التخزين: سعة الجهاز، نسخة احتياطية كاملة، وسحابة المنصة بحساب المعلمة. لا استرجاع بلا نقطة رجوع. */
export function StorageTool({ state, update, cloud }: { state: AppState; update: Update; cloud: CloudApi | undefined }) {
  const [usage, setUsage] = useState<{ used: number; quota: number } | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState<{ kind: "ok" | "bad"; text: string } | null>(null);
  const [point, setPoint] = useState<{ at: string; state: AppState } | null>(null);
  const [pending, setPending] = useState<{ next: AppState; files: { id: string; blob: Blob }[]; lost: string[]; from: string; missing: number } | null>(null);
  const [copy, setCopy] = useState<CloudCopy | null>(null);
  const [mail, setMail] = useState("");
  const [password, setPassword] = useState("");
  const picker = useRef<HTMLInputElement>(null);

  const files = allAttachments(state);
  const signedIn = cloud?.email ?? null;
  const latest = cloud?.latest;

  useEffect(() => {
    setPoint(readRestorePoint());
    void navigator.storage?.estimate?.().then((e) => setUsage({ used: e.usage ?? 0, quota: e.quota ?? 0 }));
    void navigator.storage?.persisted?.().then(setPersisted);
  }, []);

  useEffect(() => {
    if (!signedIn || !latest) {
      setCopy(null);
      return;
    }
    let live = true;
    latest()
      .then((value) => live && setCopy(value))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [signedIn, latest]);

  const ok = (text: string) => setNote({ kind: "ok", text });
  const bad = (text: string) => setNote({ kind: "bad", text });

  const protect = async () => {
    const granted = (await navigator.storage?.persist?.()) ?? false;
    setPersisted(granted);
    if (granted) ok("ثُبّت الحفظ: لن يمسح المتصفح بيانات المنصة تلقائياً عند امتلاء الجهاز.");
    else bad("لم يسمح المتصفح بتثبيت الحفظ على هذا الجهاز. احتفظي بنسخة احتياطية أو بنسخة في السحابة.");
  };

  const download = async () => {
    setBusy("جارٍ تجهيز النسخة الاحتياطية…");
    setNote(null);
    try {
      const parts: BlobPart[] = [`{"app":"${BACKUP_APP}","version":1,"savedAt":"${new Date().toISOString()}","state":${JSON.stringify(state)},"files":{`];
      let count = 0;
      let missing = 0;
      for (const file of files) {
        const blob = await loadFile(file.id).catch(() => null);
        if (!blob) {
          missing += 1;
          continue;
        }
        parts.push(`${count ? "," : ""}${JSON.stringify(file.id)}:${JSON.stringify(await dataUrl(blob))}`);
        count += 1;
      }
      parts.push("}}");
      downloadBlob(new Blob(parts, { type: "application/json" }), `نسخة-منصة-تكافؤ-${todayIso()}.json`);
      ok(
        `نُزّلت النسخة: ${state.students.length} طالبة و${count} ملفاً مرفقاً.${missing ? ` تعذّر العثور على ${missing} ملف على هذا الجهاز.` : ""} احفظيها في مكان آمن أو ارفعيها إلى قوقل درايف.`,
      );
    } catch {
      bad("تعذّر تجهيز النسخة الاحتياطية. أعيدي المحاولة.");
    } finally {
      setBusy("");
    }
  };

  const offer = (value: unknown, incoming: { id: string; blob: Blob }[], from: string, missing = 0) => {
    const next = normalizeState(value);
    if (!next) {
      bad("هذه النسخة لا تحوي بيانات منصة صالحة، فلم يتغير شيء.");
      return;
    }
    setPending({ next, files: incoming, lost: studentsLostByRestore(state, next), from, missing });
  };

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setBusy("جارٍ قراءة ملف النسخة…");
    setNote(null);
    try {
      const backup = parseBackupFile(await file.text());
      if (!backup) {
        bad("هذا ليس ملف نسخة احتياطية من المنصة، فلم يتغير شيء.");
        return;
      }
      const incoming: { id: string; blob: Blob }[] = [];
      for (const [id, url] of Object.entries(backup.files)) incoming.push({ id, blob: await (await fetch(url)).blob() });
      offer(backup.state, incoming, `ملف النسخة${backup.savedAt ? ` (${backup.savedAt.slice(0, 10)})` : ""}`);
    } catch {
      bad("تعذّرت قراءة الملف، فلم يتغير شيء.");
    } finally {
      setBusy("");
    }
  };

  const apply = async () => {
    if (!pending) return;
    setBusy("جارٍ الاسترجاع…");
    try {
      if (!keepRestorePoint(state)) {
        bad("تعذّر حفظ نقطة الرجوع لبيانات هذا الجهاز، فأُلغي الاسترجاع حتى لا تُفقد. نزّلي نسخة احتياطية أولاً ثم أعيدي المحاولة.");
        return;
      }
      // Check every overlap before writing anything: undo must retain original bytes.
      for (const file of pending.files) {
        const existing = await loadFile(file.id);
        if (!existing) continue;
        const a = new Uint8Array(await existing.arrayBuffer());
        const b = new Uint8Array(await file.blob.arrayBuffer());
        if (a.length !== b.length || a.some((byte, i) => byte !== b[i])) {
          bad("يوجد ملف مختلف بالمعرّف نفسه على الجهاز. أُلغي الاسترجاع ولم يُستبدل الملف؛ احتفظي بنسخة كاملة أولاً.");
          return;
        }
      }
      for (const file of pending.files) if (!await loadFile(file.id)) await saveFile(file.id, file.blob);
      const next = pending.next;
      update(() => next);
      setPoint(readRestorePoint());
      ok(`اكتمل الاسترجاع من ${pending.from}: ${next.students.length} طالبة و${pending.files.length} ملفاً. بيانات الجهاز السابقة محفوظة كنقطة رجوع.`);
      setPending(null);
    } catch {
      bad("تعذّر حفظ الملفات المسترجعة على هذا الجهاز، فلم تتغير بياناتكِ.");
    } finally {
      setBusy("");
    }
  };

  const undo = () => {
    if (!point) return;
    const before = point.state;
    if (!keepRestorePoint(state)) return;
    update(() => before);
    setPoint(readRestorePoint());
    ok("عادت بيانات الجهاز إلى ما كانت عليه قبل الاسترجاع.");
  };

  const cloudSave = async () => {
    if (!cloud) return;
    setNote(null);
    setBusy("جارٍ الرفع إلى السحابة…");
    const result = await cloud.save(state, (done, total) => setBusy(`جارٍ الرفع إلى السحابة… ${done} من ${total} ملف`));
    setBusy("");
    if (result.error) {
      bad(result.error);
      return;
    }
    setCopy(await cloud.latest().catch(() => null));
    ok(
      `حُفظت نسخة في السحابة: ${state.students.length} طالبة و${files.length - result.missing} ملفاً.${result.missing ? ` ${result.missing} ملف غير موجود على هذا الجهاز فلم يُرفع.` : ""}`,
    );
  };

  const cloudRestore = async () => {
    if (!cloud) return;
    setNote(null);
    setBusy("جارٍ التنزيل من السحابة…");
    const result = await cloud.restore((done, total) => setBusy(`جارٍ التنزيل من السحابة… ${done} من ${total} ملف`));
    setBusy("");
    if ("error" in result) {
      bad(result.error);
      return;
    }
    offer(result.state, result.files, "السحابة", result.missing);
  };

  const sign = async (mode: "in" | "up") => {
    if (!cloud) return;
    setNote(null);
    if (!/^\S+@\S+\.\S+$/.test(mail.trim()) || password.length < 8) {
      bad("اكتبي بريداً صحيحاً وكلمة مرور من 8 أحرف على الأقل.");
      return;
    }
    setBusy("جارٍ الدخول…");
    if (mode === "in") {
      const error = await cloud.signIn(mail.trim(), password);
      if (error) bad(error);
      else setPassword("");
    } else {
      const result = await cloud.signUp(mail.trim(), password);
      if (result.error) bad(result.error);
      else if (result.confirm) ok("أُنشئ الحساب. افتحي رسالة التأكيد في بريدكِ واضغطي الرابط، ثم سجّلي الدخول هنا.");
      else setPassword("");
    }
    setBusy("");
  };

  return (
    <>
      <div aria-live="polite">
        {busy && (
          <p role="status" className="rounded-xl border bg-muted p-3 font-bold">
            {busy}
          </p>
        )}
        {note && (
          <p
            role={note.kind === "bad" ? "alert" : "status"}
            className={`mt-2 rounded-xl border p-3 font-bold ${note.kind === "bad" ? "border-destructive text-destructive" : "border-primary text-primary"}`}
          >
            {note.text}
          </p>
        )}
      </div>

      {pending && (
        <Section icon="⚠️" title="تأكيد الاسترجاع">
          {pending.missing > 0 && <p role="alert" className="mb-2 font-bold text-destructive">النسخة تفتقد {pending.missing} ملفاً مذكوراً في بياناتها. راجعي النقص قبل تأكيد الاسترجاع.</p>}
          <p className="leading-relaxed">
            ستُستبدل بيانات المنصة على هذا الجهاز بما في {pending.from}: {pending.next.students.length} طالبة و
            {pending.files.length} ملفاً. بيانات الجهاز الحالية تُحفظ أولاً كنقطة رجوع يمكنكِ العودة إليها.
          </p>
          {pending.lost.length > 0 && (
            <p role="alert" className="mt-2 rounded-xl border border-destructive p-3 font-bold text-destructive">
              تنبيه: هؤلاء الطالبات على هذا الجهاز وغير موجودات في النسخة: {pending.lost.join("، ")}. إن أكملتِ فلن يظهرن
              حتى تعودي إلى نقطة الرجوع. الأفضل أن تحفظي نسخة من هذا الجهاز أولاً.
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button disabled={!!busy} onClick={() => void apply()}>
              نعم، استرجعي هذه النسخة
            </Button>
            <Button variant="outline" disabled={!!busy} onClick={() => setPending(null)}>
              إلغاء، أبقي بياناتي كما هي
            </Button>
          </div>
        </Section>
      )}

      <Section icon="💾" title="سعة هذا الجهاز">
        <p className="leading-relaxed" role="status">
          الطالبات: {state.students.length} · الملفات المرفقة: {files.length} ({size(files.reduce((sum, f) => sum + f.size, 0))})
          {usage && usage.quota > 0 && ` · المستخدم من مساحة المتصفح: ${size(usage.used)} من ${size(usage.quota)}`}
        </p>
        <p className="mt-2 leading-relaxed text-muted-foreground">
          الملفات المرفقة تُحفظ في مخزن الملفات الواسع بالمتصفح، وسعته من مساحة جهازكِ. «تثبيت الحفظ» يطلب من المتصفح ألا
          يمسحها تلقائياً.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button variant="outline" disabled={persisted === true} onClick={() => void protect()}>
            <ShieldCheck aria-hidden="true" />
            {persisted ? "الحفظ مثبّت على هذا الجهاز" : "تثبيت الحفظ على هذا الجهاز"}
          </Button>
        </div>
      </Section>

      <Section icon="📦" title="نسخة احتياطية كاملة">
        <p className="leading-relaxed text-muted-foreground">
          ملف واحد فيه كل ما أدخلتِه: الطالبات وخططهن وحصصهن وسجلاتكِ وكل الملفات المرفقة. احفظيه على جهازكِ أو ارفعيه إلى
          قوقل درايف، واسترجعيه على أي جهاز.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button disabled={!!busy} onClick={() => void download()}>
            <Download aria-hidden="true" />
            تنزيل نسخة احتياطية كاملة
          </Button>
          <Button variant="outline" disabled={!!busy} onClick={() => picker.current?.click()}>
            <Upload aria-hidden="true" />
            استرجاع من ملف نسخة
          </Button>
          <input
            ref={picker}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            aria-label="ملف النسخة الاحتياطية"
            onChange={(event) => {
              void pick(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          {point && (
            <Button variant="outline" disabled={!!busy} onClick={undo}>
              <Undo2 aria-hidden="true" />
              العودة إلى ما قبل آخر استرجاع{point.at ? ` (${point.at.slice(0, 10)})` : ""}
            </Button>
          )}
        </div>
      </Section>

      <Section icon="☁️" title="سحابة المنصة">
        {!cloud ? (
          <p role="status" className="rounded-xl border bg-muted p-3 font-bold">
            السحابة تحتاج الإنترنت وحساب دخول، فهي متاحة في المنصة على الرابط فقط. في هذا الملف المستقل استخدمي النسخة
            الاحتياطية الكاملة.
          </p>
        ) : !cloud.ready ? (
          <p className="text-muted-foreground">جارٍ التحقق من الحساب…</p>
        ) : signedIn ? (
          <>
            <p className="leading-relaxed">
              دخلتِ بحساب <strong dir="ltr">{signedIn}</strong>. نسخكِ في السحابة خاصة بحسابكِ ولا يراها غيركِ.
            </p>
            <p className="mt-2 font-bold" role="status">
              {copy
                ? `آخر نسخة في السحابة: ${new Date(copy.savedAt).toLocaleString("ar-SA-u-ca-gregory-nu-latn")} — ${copy.students} طالبة و${copy.files} ملفاً.`
                : "لا توجد نسخة في السحابة بعد."}
            </p>
            <p className="mt-2 leading-relaxed text-muted-foreground">
              الحفظ التلقائي يعمل بعد تسجيل الدخول ويشمل كل الخطط والحصص والتقدم والمرفقات. كل حفظ يضيف نسخة ولا يمسح السابقة؛ إذا اختلفت بيانات الجهاز عن السحابة يتوقف حتى تختاري النسخة المناسبة. أبقينا زر الحفظ اليدوي أيضاً.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button disabled={!!busy} onClick={() => void cloudSave()}>
                <CloudUpload aria-hidden="true" />
                حفظ نسخة في السحابة الآن
              </Button>
              <Button variant="outline" disabled={!!busy || !copy} onClick={() => void cloudRestore()}>
                <CloudDownload aria-hidden="true" />
                استرجاع آخر نسخة من السحابة
              </Button>
              <Button variant="ghost" disabled={!!busy} onClick={() => void cloud.signOut()}>
                <LogOut aria-hidden="true" />
                تسجيل الخروج
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="leading-relaxed text-muted-foreground">
              سجّلي الدخول لتحفظي نسخة من المنصة وملفاتها في سحابة خاصة بحسابكِ وتفتحيها من أي جهاز. بياناتكِ على هذا الجهاز
              تبقى كما هي.
            </p>
            <button
              type="button"
              disabled={!!busy}
              onClick={() => void cloud.google().then((error) => error && bad(error))}
              className="mt-3 inline-flex h-10 items-center gap-[10px] rounded-md border border-[#747775] bg-white px-3 text-sm font-medium leading-5 text-[#1F1F1F]"
            >
              <GoogleLogo />
              المتابعة باستخدام Google
            </button>
            <p className="mt-4 font-bold">أو بالبريد وكلمة مرور</p>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="cloud-mail">البريد الإلكتروني</Label>
                <Input id="cloud-mail" type="email" dir="ltr" autoComplete="email" value={mail} onChange={(e) => setMail(e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label htmlFor="cloud-pass">كلمة المرور</Label>
                <Input id="cloud-pass" type="password" dir="ltr" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1" />
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button disabled={!!busy} onClick={() => void sign("in")}>
                تسجيل الدخول
              </Button>
              <Button variant="outline" disabled={!!busy} onClick={() => void sign("up")}>
                إنشاء حساب جديد
              </Button>
            </div>
          </>
        )}
      </Section>

      <Section icon="🗂️" title="قوقل درايف">
        <p className="leading-relaxed text-muted-foreground">
          الربط المباشر بحسابكِ في قوقل درايف لم يُفعَّل بعد لأنه يحتاج إعداداً من حساب قوقل. إلى ذلك الحين: نزّلي «نسخة
          احتياطية كاملة» ثم ارفعي الملف إلى درايف، ومن الجوال اختاري «حفظ في Drive» عند التنزيل.
        </p>
      </Section>
    </>
  );
}
