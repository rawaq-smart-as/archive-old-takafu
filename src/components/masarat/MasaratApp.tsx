import { CurriculumLibrary, LibraryChooser, LibraryReport } from "./CurriculumLibrary";
import { ZipArchive } from "./ZipArchive";
import { ClipboardPlus, FolderInput } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";

import { Button } from "@/components/ui/button";
import { AutoCloudSave } from "./AutoCloudSave";
import { DeviceRescue } from "./DeviceRescue";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { csvBlob, deliverFile, wordBlob } from "@/lib/masarat/browser";
import { saveFile } from "@/lib/masarat/files";
import { buildCustomLesson, lessonsFor } from "@/lib/masarat/lessons";
import {
  PLANS_SLOT,
  planApproval,
  setToolValue,
  addAttachment,
  saveAttachmentResult,
  addPlanEntry,
  applyStudentFile,
  studentPath,
  attachmentsOf,
  removeAttachment,
  archiveLesson,
  dayName,
  emptyRecord,
  hijriDate,
  lessonGames,
  mergeCaseValues,
  fillCaseValues,
  markAttachmentRead,
  parseStudentFile,
  recordKey,
  removePlanEntry,
  setCaseValue,
  setPlanDraft,
  studentPlans,
  toCsv,
  todayIso,
  addStudents,
  setStudentTrack,
  parseStudentNames,
  setWorkshopValue,
  workshopValues,
  assessmentSlot,
  addAssessmentAudio,
} from "@/lib/masarat/logic";
import { useMasarat } from "@/lib/masarat/store";
import { SECTIONS, isSectionId } from "@/lib/masarat/tools";
import type { SectionId } from "@/lib/masarat/tools";
import { TRACKS, TRACK_IDS } from "@/lib/masarat/tracks";
import { GRADES, SUBJECTS } from "@/lib/masarat/types";
import type {
  AppState,
  Attachment,
  Grade,
  IepReader,
  Assistant,
  CloudApi,
  Lesson,
  LessonRecord,
  Planner,
  SubjectId,
  TrackId,
} from "@/lib/masarat/types";
import { cn } from "@/lib/utils";

import { OrderGameCard, QuizGame } from "./Games";
import { CaseFile, CaseReport } from "./CaseFile";
import { IEP_GRID_ID, IEP_PLANS } from "@/lib/masarat/caseForms";
import { StudentPlans } from "./StudentPlans";
import type { AiStarter } from "./Assistant";
import { FollowSheetReport } from "./FollowSheets";
import type { FollowSheet } from "./FollowSheets";
import { StudentFile, StudentLessonFiles } from "./StudentFile";
import { BridgeLessonPicker } from "./BridgeLessonPicker";
import type { DriveApi } from "@/lib/masarat/drive";
import { StudentLearningRecord, LearningSummary } from "./StudentLearningRecord";
import { AssessmentEvidence } from "./AssessmentEvidence";
import { Attachments } from "./Attachments";
import { InterventionPlanCard, PlanReport } from "./InterventionPlan";
import { IepWizard } from "./IepWizard";
import { CompletedLessons } from "./CompletedLessons";
import { Lab3D } from "./Lab";
import { LessonWorkshop, WorksheetReport } from "./LessonWorkshop";
import { PdfStudentImport } from "./PdfStudentImport";
import {
  ExplainCard,
  LinksGrid,
  ReadingCard,
  SpeechExamples,
  StrategyBloom,
} from "./LessonContent";
import { AgentCard, ArchiveLog, IndexCard, MeasureCards, Report, WritingNotes } from "./Progress";
import { SectionIcon } from "./icons";
import { Picker, Section } from "./parts";
import { Smartboard } from "./Smartboard";
import { HomeCards,
  TodayTasks,
  WeekSchedule, PerformanceReport, PlanApprovalCard, Rail, ToolView } from "./Tools";
import type { LibraryPlan } from "@/lib/masarat/curriculumLibrary";
import type { EvidenceImages } from "./Tools";

const SELECT_CLASS =
  "h-11 min-w-0 rounded-lg border border-input bg-background px-3 text-base font-medium";

/** يشغّل معالج النموذج دون إرسال فعلي؛ نوافذ العرض المقيّدة تمنع إرسال النماذج فيتعطل الزر. */
function fireSubmit(event: ReactMouseEvent<HTMLButtonElement>) {
  event.currentTarget.form?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
}

function Logo() {
  return (
    <svg viewBox="0 0 64 64" className="size-10 shrink-0 text-primary" aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="currentColor" />
      <path
        d="M14 46c10 0 12-28 22-28M14 32c12 0 14-6 22-6M14 20c8 0 12 14 22 14"
        fill="none"
        className="stroke-primary-foreground"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="46" cy="26" r="7" className="fill-gold" />
    </svg>
  );
}

function AddStudentDialog({
  existing,
  onAdd,
}: {
  existing: string[];
  onAdd: (names: string[], grade: Grade, track: TrackId) => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [grade, setGrade] = useState<Grade>("أول متوسط");
  const [track, setTrack] = useState<TrackId | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="h-11">
          + طالبة
        </Button>
      </DialogTrigger>
      <DialogContent dir="rtl">
        <DialogHeader className="text-start sm:text-start">
          <DialogTitle>إضافة طالبات</DialogTitle>
          <DialogDescription>
            اكتبي اسماً واحداً أو عدة أسماء، كل اسم في سطر. يُنشأ لكل طالبة ملف مستقل خاص بها.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            const names = parseStudentNames(name, existing);
            if (names.length === 0) {
              setProblem(
                name.trim()
                  ? "هذه الأسماء مضافة من قبل؛ تجدينها في قائمة «الطالبة»."
                  : "اكتبي اسم الطالبة أولاً.",
              );
              return;
            }
            if (!track) {
              setProblem("اختاري حالة الطالبة: مسار تعليمي ميسّر أو صعوبات تعلم.");
              return;
            }
            onAdd(names, grade, track);
            setProblem(null);
            setName("");
            setTrack(null);
            setOpen(false);
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="new-student-name">اسم الطالبة</Label>
            <Textarea
              id="new-student-name"
              rows={4}
              value={name}
              placeholder="اسم في كل سطر"
              onChange={(e) => setName(e.target.value)}
            />
            {problem && (
              <p role="alert" className="text-sm font-bold text-destructive">
                {problem}
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-student-grade">الصف الدراسي</Label>
            <Picker
              id="new-student-grade"
              className={cn(SELECT_CLASS, "w-full")}
              value={grade}
              onChange={(next) => setGrade(next as Grade)}
              options={GRADES}
            />
          </div>
          <div className="space-y-2" role="radiogroup" aria-label="حالة الطالبة">
            <span className="text-sm font-medium">حالة الطالبة</span>
            <div className="grid gap-2 sm:grid-cols-2">
              {TRACK_IDS.map((id) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={track === id}
                  onClick={() => {
                    setTrack(id);
                    setProblem(null);
                  }}
                  className={cn(
                    "min-w-0 rounded-xl border-2 p-3 text-start transition-colors",
                    track === id ? "border-primary bg-primary-soft" : "border-border bg-background hover:border-primary/50",
                  )}
                >
                  <span className="block font-bold">{TRACKS[id].label}</span>
                  <span className="block text-sm leading-relaxed text-muted-foreground">{TRACKS[id].hint}</span>
                </button>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button type="button" onClick={fireSubmit}>
              إضافة الطالبة
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** يستورد ملف طالبة جاهزاً (بياناتها ونماذجها ومرفقاتها) إلى هذا الجهاز. */
function ImportStudentButton({
  onImport,
  onPdf,
}: {
  onImport: (run: (state: AppState) => AppState, message: string) => void;
  /** في المنصة على الرابط: ملف PDF يذهب إلى الوكيل ليُنشئ ملف الطالبة منه */
  onPdf: ((file: File) => void) | undefined;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** يستورد ملفاً واحداً ويعيد اسم الطالبة، أو null إن لم يُستورد. order يميّز معرّفات ملفات اختيرت معاً. */
  const load = async (source: File, order = 0): Promise<string | null> => {
    // خطأ ملف سابق في المجموعة نفسها يبقى ظاهراً
    if (order === 0) setError(null);
    if (onPdf && /\.pdf$/i.test(source.name)) {
      onPdf(source);
      return null;
    }
    setBusy(true);
    try {
      let raw: unknown;
      try {
        raw = JSON.parse((await source.text()).replace(/^\uFEFF/, ""));
      } catch {
        setError(
          /\.pdf$/i.test(source.name)
            ? "اخترتِ ملف PDF. اختاري هنا ملف الطالبة الذي ينتهي اسمه بـ json، أما خطة PDF فتُعبّأ من «ملف الحالة» ← نموذج رقم (9) ← «قراءة خطة PDF»."
            : `الملف «${source.name}» ليس ملف طالبة. اختاري الملف الذي ينتهي اسمه بـ json كما نزّلتِه دون تعديل.`,
        );
        return null;
      }
      const file = parseStudentFile(raw);
      if (!file) {
        setError(`الملف «${source.name}» ليس ملف طالبة صالحاً للمنصة.`);
        return null;
      }
      const stamp = (Date.now() + order).toString(36);
      const attachments: { slot: string; attachment: Attachment }[] = [];
      let skipped = 0;
      for (const [i, item] of file.files.entries()) {
        // تعذّر حفظ مرفق لا يمنع إدخال بيانات النماذج نفسها.
        try {
          const bytes = Uint8Array.from(atob(item.data), (ch) => ch.charCodeAt(0));
          const id = `f-${stamp}-${i}`;
          await saveFile(id, new Blob([bytes], { type: "application/pdf" }));
          attachments.push({
            slot: item.slot,
            attachment: {
              id,
              name: item.name,
              size: bytes.length,
              addedAt: new Date().toISOString(),
            },
          });
        } catch (cause) {
          console.error("masarat import: attachment not saved", cause);
          skipped += 1;
        }
      }
      const lessonCount = (file.lessons ?? []).length;
      onImport(
        (state) => applyStudentFile(state, file, `s-${stamp}`, attachments).state,
        `تم استيراد ملف ${file.student.name}: افتحي ملف الحالة وملف الخطط لمراجعته.` +
          (lessonCount > 0
            ? ` فيه ${lessonCount} درساً: الناقص منها أُضيف بتاريخه، والمسجل من قبل بقي بتاريخه واستُكملت حقوله الفارغة، وملفات كل درس داخل درسه في «ملف الطالبة».`
            : "") +
          (skipped > 0
            ? " تعذّر حفظ ملف PDF المرفق على هذا المتصفح؛ أرفقيه من زر «إرفاق PDF»."
            : ""),
      );
      return file.student.name;
    } catch (cause) {
      console.error("masarat import failed", cause);
      setError("تعذّر إدخال الملف في المنصة. حدّثي الصفحة ثم أعيدي المحاولة.");
      return null;
    } finally {
      setBusy(false);
    }
  };
  /** عدة ملفات تُستورد واحداً بعد الآخر، ثم تُذكر أسماء من استُوردت ملفاتهن. */
  const loadAll = async (sources: File[]) => {
    const names: string[] = [];
    for (const [order, source] of sources.entries()) {
      const name = await load(source, order);
      if (name) names.push(name);
    }
    if (sources.length > 1 && names.length > 0)
      onImport(
        (state) => state,
        `تم استيراد ${names.length} من ${sources.length} ملفات: ${[...new Set(names)].join("، ")}. الدروس المسجلة من قبل لم تتكرر، وملفات كل طالبة داخل «ملف الطالبة».`,
      );
  };
  return (
    <div className="grid gap-1">
      <input
        ref={input}
        type="file"
        accept={onPdf ? "application/json,.json,application/pdf,.pdf" : "application/json,.json"}
        className="sr-only"
        aria-label="اختيار ملف طالبة للاستيراد"
        multiple
        onChange={(e) => {
          const sources = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (sources.length > 0) void loadAll(sources);
        }}
      />
      <Button
        variant="outline"
        className="h-11"
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        <FolderInput aria-hidden="true" />
        {busy ? "جارٍ الاستيراد…" : "استيراد ملف طالبة"}
      </Button>
      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

interface NewLesson {
  title: string;
  skill: string;
  explanation: string;
  reading: string;
  examples: string[];
}

function AddLessonDialog({
  subject,
  studentName,
  onAdd,
  disabled = false,
}: {
  subject: SubjectId;
  studentName: string;
  onAdd: (lesson: NewLesson) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [skill, setSkill] = useState("");
  const [explanation, setExplanation] = useState("");
  const [reading, setReading] = useState("");
  const [examples, setExamples] = useState("");
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" disabled={disabled}>+ درس</Button>
      </DialogTrigger>
      <DialogContent dir="rtl" className="max-h-[90vh] overflow-y-auto" data-takafu-lesson-form>
        <DialogHeader className="text-start sm:text-start">
          <DialogTitle>درس جسر جديد في {SUBJECTS[subject].name}</DialogTitle>
          <DialogDescription>
            يُضاف لمسار {studentName} فقط، بحسب خطتها التربوية الفردية.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim() || !skill.trim()) return;
            onAdd({
              title: title.trim(),
              skill: skill.trim(),
              explanation: explanation.trim() || `نتعلّم في هذا الدرس مهارة: ${skill.trim()}.`,
              reading: reading.trim() || title.trim(),
              examples: examples
                .split("\n")
                .map((x) => x.trim())
                .filter((x) => x.length > 0),
            });
            setTitle("");
            setSkill("");
            setExplanation("");
            setReading("");
            setExamples("");
            setOpen(false);
          }}
        >
          <fieldset>
            <legend><span aria-hidden="true">١</span> هوية الدرس</legend>
            <p className="text-sm text-muted-foreground">ابدئي بعنوان واضح والمهارة التي تستهدفينها. الحقلان مطلوبان.</p>
          <div className="space-y-1">
            <Label htmlFor="lesson-title">عنوان الدرس</Label>
            <Input
              id="lesson-title"
              value={title}
              required
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="lesson-skill">المهارة الجسر المستهدفة (IEP)</Label>
            <Input
              id="lesson-skill"
              value={skill}
              required
              onChange={(e) => setSkill(e.target.value)}
            />
          </div>
          </fieldset>
          <fieldset>
            <legend><span aria-hidden="true">٢</span> محتوى التعلّم</legend>
            <p className="text-sm text-muted-foreground">أضيفي شرحاً قصيراً ونصاً مناسباً لطالبتكِ؛ يمكنكِ ترك هذه الحقول فارغة.</p>
          <div className="space-y-1">
            <Label htmlFor="lesson-explanation">شرح مبسّط</Label>
            <Textarea
              id="lesson-explanation"
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="lesson-reading">نص القراءة أو المسألة</Label>
            <Textarea
              id="lesson-reading"
              value={reading}
              onChange={(e) => setReading(e.target.value)}
            />
          </div>
          </fieldset>
          <fieldset>
            <legend><span aria-hidden="true">٣</span> أمثلة للتطبيق</legend>
          <div className="space-y-1">
            <Label htmlFor="lesson-examples">أمثلة ناطقة (مثال في كل سطر)</Label>
            <Textarea
              id="lesson-examples"
              value={examples}
              onChange={(e) => setExamples(e.target.value)}
            />
          </div>
          </fieldset>
          <DialogFooter>
            <Button type="button" onClick={fireSubmit}>
              إضافة الدرس
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function MasaratApp({
  planner,
  iepReader,
  assistant,
  cloud,
  view,
  onView,
  onState,
  review,
  drive,
}: {
  /** مجلدات Drive الخاصة بالمعلمة؛ تأتي من المسار مثل planner. */
  drive?: DriveApi;
  planner?: Planner;
  iepReader?: IepReader;
  assistant?: Assistant;
  cloud: CloudApi;
  /** القسم المفتوح في الرابط. */
  view?: string | undefined;
  onView?: (view: SectionId) => void;
  /** يُستدعى عند كل تغيير ليحفظ المسار السطور المرتبطة في قاعدة البيانات. */
  onState?: (state: AppState) => void;
  /** نسخة للاطلاع من رابط التقييم: تُعرض كما هي بلا تحميل من حساب ولا أي حفظ. */
  review?: AppState;
}) {
  const [localView, setLocalView] = useState<SectionId>("home");
  const section: SectionId = onView ? (isSectionId(view) ? view : "home") : localView;
  const openSection = onView ?? setLocalView;
  const { state, update } = useMasarat();
  const [cloudReady, setCloudReady] = useState(false);
  useEffect(() => {
    if (state) onState?.(state);
  }, [onState, state]);
  const hasState = state !== null;
  const [reviewShown, setReviewShown] = useState(false);
  useEffect(() => {
    if (!review || !hasState) return;
    update(() => review);
    setReviewShown(true);
  }, [review, hasState, update]);
  if (!state) {
    return (
      <div className="flex min-h-screen items-center justify-center text-lg text-muted-foreground">
        جارٍ تحميل المنصة…
      </div>
    );
  }
  if (review) {
    return reviewShown ? (
      <Workspace
        state={state}
        update={update}
        planner={undefined}
        drive={undefined}
        iepReader={undefined}
        assistant={undefined}
        cloud={cloud}
        view={section}
        onView={openSection}
      />
    ) : (
      <div className="flex min-h-screen items-center justify-center text-lg text-muted-foreground">
        جارٍ تحميل المنصة…
      </div>
    );
  }
  return (
    <>
      <AutoCloudSave state={state} update={update} cloud={cloud} onStorage={() => openSection("storage")} onReady={() => setCloudReady(true)} />
      {cloudReady && cloud.email && <DeviceRescue state={state} update={update} email={cloud.email} />}
      {cloudReady ? (
        <Workspace
          state={state}
          update={update}
          planner={planner}
          drive={drive}
          iepReader={iepReader}
          assistant={assistant}
          cloud={cloud}
          view={section}
          onView={openSection}
        />
      ) : (
        <div className="flex min-h-screen items-center justify-center text-lg text-muted-foreground">
          جارٍ تحميل بياناتكِ من حسابكِ…
        </div>
      )}
    </>
  );
}

function Workspace({
  state,
  update,
  planner,
  iepReader,
  assistant,
  cloud,
  view,
  onView,
  drive,
}: {
  drive: DriveApi | undefined;
  state: AppState;
  update: (fn: (s: AppState) => AppState) => void;
  planner: Planner | undefined;
  iepReader: IepReader | undefined;
  assistant: Assistant | undefined;
  cloud: CloudApi;
  view: SectionId;
  onView: (view: SectionId) => void;
}) {
  const [preview, setPreview] = useState(false);
  const [caseForm, setCaseForm] = useState<string | null>(null);
  const [iepPlan, setIepPlan] = useState("iep");
  const [iepStep, setIepStep] = useState<string | null>(null);
  const [zoom, setZoom] = useState(100);
  const [board, setBoard] = useState(false);
  const [aiStarter, setAiStarter] = useState<AiStarter | undefined>(undefined);
  const [notice, setNotice] = useState<string | null>(null);
  const [pdfSource, setPdfSource] = useState<File | null>(null);
  const [audioBusy, setAudioBusy] = useState({ pre: false, post: false });
  const recordingBusy = audioBusy.pre || audioBusy.post;
  // طلب تصدير: قائمة فارغة تعني تقرير الطالبة، وغيرها نماذج ملف الحالة، و plan خطة التدخل
  const [job, setJob] = useState<{
    formIds: string[];
    mode: "pdf" | "word";
    name: string;
    planId?: string;
    performance?: EvidenceImages;
    sheet?: FollowSheet;
    worksheet?: { lesson: Lesson; values: Record<string, string> };
    learning?: boolean;
    library?: LibraryPlan;
  } | null>(null);

  useEffect(() => {
    if (!job) return;
    if (job.mode === "word") {
      const report = document.getElementById("masarat-report");
      if (report) void deliverFile(wordBlob(job.name, report.innerHTML), `${job.name}.doc`);
      setJob(null);
      return;
    }
    const done = () => setJob(null);
    window.addEventListener("afterprint", done, { once: true });
    // صور الشواهد تُنتظر حتى تُحمَّل (بمهلة قصيرة) قبل فتح نافذة الطباعة حتى لا تخرج فارغة.
    let cancelled = false;
    const pending = Array.from(document.querySelectorAll<HTMLImageElement>("#masarat-report img"))
      .filter((img) => !img.complete)
      .map(
        (img) =>
          new Promise<void>((resolve) => {
            img.addEventListener("load", () => resolve(), { once: true });
            img.addEventListener("error", () => resolve(), { once: true });
          }),
      );
    if (pending.length === 0) {
      window.print();
    } else {
      const timeout = new Promise<void>((resolve) => setTimeout(resolve, 3000));
      void Promise.race([Promise.all(pending), timeout]).then(() => {
        if (!cancelled) window.print();
      });
    }
    return () => {
      cancelled = true;
      window.removeEventListener("afterprint", done);
    };
  }, [job]);

  useEffect(() => {
    document.documentElement.style.fontSize = `${zoom}%`;
    return () => {
      document.documentElement.style.fontSize = "";
    };
  }, [zoom]);

  const student = state.students.find((s) => s.id === state.activeStudentId) ?? state.students[0];
  const lessons = student ? lessonsFor(state.customLessons, student.id) : [];
  const lesson = lessons.find((l) => l.id === state.activeLessonId) ?? lessons[0];

  if (!student && view === "distribution") {
    return <main className="mx-auto min-h-screen w-full max-w-6xl space-y-4 px-4 py-10" dir="rtl">
      <Button variant="outline" onClick={() => onView("home")}>العودة لإضافة طالبة</Button>
      <CurriculumLibrary state={state} update={update} reader={iepReader} />
    </main>;
  }
  if (!student && view === "zip") {
    return <main className="mx-auto min-h-screen w-full max-w-6xl space-y-4 px-4 py-10" dir="rtl">
      <Button variant="outline" onClick={() => onView("home")}>العودة للرئيسية</Button>
      <ZipArchive state={state} update={update} />
    </main>;
  }
  if (!student) {
    return (
      <main className="flex min-h-screen items-center justify-center px-4 py-10">
        <div className="w-full max-w-md rounded-3xl border bg-card p-6 text-center shadow-soft">
          <h1 className="font-display text-2xl font-extrabold">ابدئي بإضافة طالبة</h1>
          <p className="mt-2 text-muted-foreground">سيُنشأ لها ملف مستقل في حسابكِ، ثم تُحفظ خططها وحصصها تلقائياً.</p>
          <Button variant="outline" className="mt-4" onClick={() => onView("distribution")}>إعداد مكتبة التوزيع أولاً</Button>
          <div className="mt-5 flex justify-center">
            <AddStudentDialog
              existing={[]}
              onAdd={(names, grade, track) => update((s) => addStudents(s, names, grade, `s-${Date.now().toString(36)}`, track))}
            />
          </div>
        </div>
      </main>
    );
  }
  if (!lesson) {
    return <div className="p-8 text-center">لا يوجد درس متاح لهذه الطالبة.</div>;
  }

  const key = recordKey(student.id, lesson.id);
  const record = state.records[key] ?? emptyRecord(todayIso());
  const entries = state.archive.filter((e) => e.studentId === student.id);
  const examples = record.examples ?? lesson.examples;
  const games = lessonGames({ ...lesson, examples });
  const subjectLessons = lessons.filter((l) => l.subject === lesson.subject);
  const isArchived = (l: Lesson) => state.records[recordKey(student.id, l.id)]?.archived === true;

  const setRecord = (patch: Partial<LessonRecord>) => {
    update((s) => {
      const current = s.records[key] ?? emptyRecord(todayIso());
      if (current.archived) return s;
      return { ...s, records: { ...s.records, [key]: { ...current, ...patch } } };
    });
  };

  const openLesson = (id: string) => {
    if (recordingBusy) { setNotice("أوقفي التسجيل وثبّتيه قبل تغيير الدرس."); return; }
    setNotice(null);
    update((s) => ({ ...s, activeLessonId: id }));
  };

  const openSubject = (subject: SubjectId) => {
    const list = lessons.filter((l) => l.subject === subject);
    const target = list.find((l) => !isArchived(l)) ?? list[0];
    if (target) openLesson(target.id);
  };

  const archive = () => {
    if (recordingBusy) { setNotice("أوقفي التسجيل وثبّتيه قبل الأرشفة."); return; }
    const result = archiveLesson(state, student, lesson, lessons, new Date().toISOString());
    if (!result.ok) {
      setNotice(
        result.reason === "archived"
          ? "هذا الدرس مؤرشف من قبل ولا يُعدَّل."
          : "أكملي القياس القبلي والبعدي (نطقاً وكتابةً) قبل الأرشفة.",
      );
      return;
    }
    update(() => result.state);
    setNotice(
      result.nextLessonId
        ? `تمت أرشفة «${lesson.title}» والانتقال إلى الدرس التالي.`
        : `تمت أرشفة «${lesson.title}». أتمّت الطالبة كل دروس مسارها، ويمكن إضافة درس جديد.`,
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const fileName = `منصة-تكافؤ-${student.name}`;
  const exportCsv = () => void deliverFile(csvBlob(toCsv(entries)), `${fileName}.csv`);
  const exportWord = () => setJob({ formIds: [], mode: "word", name: fileName });
  const exportCase = (formIds: string[], mode: "pdf" | "word") =>
    setJob({ formIds, mode, name: `ملف-الحالة-${student.name}` });
  const caseData = state.caseFiles[student.id] ?? {};
  const plans = studentPlans(state, student.id);
  const jobPlan = job?.planId ? plans.entries.find((e) => e.id === job.planId) : undefined;
  const sectionInfo = SECTIONS.find((item) => item.id === view);
  const showLessons = preview || view === "lessons";
  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      document.documentElement.requestFullscreen().catch(() => {
        setNotice("تعذّر تكبير الشاشة هنا. افتحي المنصة في نافذة مستقلة ثم أعيدي المحاولة.");
      });
    }
  };

  return (
    <div className="min-h-screen overflow-x-clip" data-takafu-ui>
      {!preview && (
        <Rail
          view={view}
          onView={(next) => {
            if (recordingBusy) { setNotice("أوقفي التسجيل وثبّتيه قبل التنقل."); return; }
            setNotice(null);
            onView(next);
          }}
        />
      )}
      <div className={cn("no-print", !preview && "md:ms-52")}>
        <header className="z-30 border-b bg-card/95 backdrop-blur sm:sticky sm:top-0">
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-2 sm:px-6">
            <div className="flex min-w-0 items-center gap-2">
              <Logo />
              <span className="truncate font-display text-lg font-extrabold">منصة تكافؤ الفرص – يسير</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="sm"
                variant={preview ? "default" : "outline"}
                aria-pressed={preview}
                onClick={() => { if (recordingBusy) { setNotice("أوقفي التسجيل وثبّتيه قبل المعاينة."); return; } setPreview((p) => !p); }}
              >
                👁️ معاينة
              </Button>
              <div
                className="flex items-center rounded-md border"
                role="group"
                aria-label="حجم العرض"
              >
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="تصغير"
                  onClick={() => setZoom((z) => Math.max(80, z - 10))}
                >
                  أ-
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="الحجم الأصلي"
                  onClick={() => setZoom(100)}
                >
                  {zoom}%
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label="تكبير"
                  onClick={() => setZoom((z) => Math.min(170, z + 10))}
                >
                  أ+
                </Button>
              </div>
              <Button size="sm" variant="outline" onClick={toggleFullscreen}>
                ⛶ تكبير الشاشة
              </Button>
              <Button size="sm" variant="secondary" onClick={() => setBoard(true)}>
                🖥️ السبورة الذكية
              </Button>
              <div className="flex items-center gap-1" role="group" aria-label="تصدير ملف الطالبة">
                <Button size="sm" variant="outline" onClick={exportWord}>
                  Word
                </Button>
                <Button size="sm" variant="outline" onClick={exportCsv}>
                  CSV
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setJob({ formIds: [], mode: "pdf", name: fileName })}
                >
                  PDF
                </Button>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl space-y-4 px-3 py-4 sm:px-6 sm:py-6">
          {!preview && view !== "home" && (
            <h1 className="flex items-center gap-2 text-2xl font-extrabold">
              <SectionIcon id={view} tile className="size-10" />
              {sectionInfo?.label}
            </h1>
          )}
          {!preview && view === "home" && (
            <section className="bg-hero rounded-3xl p-5 text-primary-foreground shadow-soft sm:p-8">
              <p className="text-sm font-medium opacity-90">متوسطة فاطمة بنت الخطاب</p>
              <h1 className="mt-1 text-3xl font-extrabold leading-snug sm:text-4xl">
                منصة تكافؤ الفرص – يسير
              </h1>
              <p className="mt-2 max-w-2xl leading-relaxed opacity-95">
                دروس جسر تسدّ فجوات المهارات في لغتي الخالدة والرياضيات؛ لكل طالبة مسارها وسجلها
                الخاص، ونقيس تقدمها عن نفسها خطوة بعد خطوة.
              </p>
              <ul className="mt-4 flex flex-wrap gap-2 text-sm">
                {[
                  "مصممة المبادرة: المعلمة / عذاء الحارثي",
                  "الوكيلة المدرسية: أ. مريم القحطاني",
                  "مديرة المدرسة: أ. أمنة الرشيدي",
                ].map((line) => (
                  <li key={line} className="rounded-full bg-primary-foreground/15 px-3 py-1.5">
                    {line}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {!preview && view === "home" && (
            <button
              type="button"
              onClick={() => onView("waitlist")}
              className="grid w-full grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl border-2 border-primary bg-primary-soft p-4 text-start shadow-soft transition-colors hover:bg-primary hover:text-primary-foreground"
            >
              <SectionIcon id="waitlist" tile />
              <span className="min-w-0">
                <span className="block text-lg font-extrabold leading-snug">تسجيل مسبق وقائمة الانتظار</span>
                <span className="block text-sm leading-relaxed opacity-80">
                  قائمة انتظار للمسار الميسّر وصعوبات التعلم بالاسم والصف وولي الأمر وحالة الطلب، ثم تحويل الطالبة إلى نشطة وفتح خطتها.
                </span>
              </span>
            </button>
          )}
          {!preview && view === "home" && <TodayTasks state={state} update={update} onView={onView} />}
          {!preview && view === "home" && <WeekSchedule state={state} update={update} onView={onView} />}
          {!preview && view === "home" && <HomeCards onView={onView} />}
          {preview ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-accent px-4 py-3 text-accent-foreground">
              <p className="font-bold">
                وضع المعاينة — {student.name} · {student.grade}
              </p>
              <Button size="sm" onClick={() => setPreview(false)}>
                الخروج من المعاينة
              </Button>
            </div>
          ) : !sectionInfo?.student ? null : (
            <section className="rounded-2xl border bg-card p-4 shadow-soft">
              <div className="grid gap-3 sm:grid-cols-2 sm:items-end xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto_auto_auto]">
                <div className="grid gap-1">
                  <Label htmlFor="student-select">الطالبة</Label>
                  <Picker
                    id="student-select"
                    className={SELECT_CLASS}
                    value={student.id}
                    disabled={recordingBusy}
                    onChange={(next) => {
                      setNotice(null);
                      update((s) => ({ ...s, activeStudentId: next }));
                    }}
                    options={state.students.map((s) => ({ value: s.id, label: s.name }))}
                  />
                </div>
                <div className="grid gap-1">
                  <Label htmlFor="grade-select">الصف الدراسي</Label>
                  <Picker
                    id="grade-select"
                    className={SELECT_CLASS}
                    value={student.grade}
                    onChange={(next) =>
                      update((s) => ({
                        ...s,
                        students: s.students.map((x) => (x.id === student.id ? { ...x, grade: next as Grade } : x)),
                      }))
                    }
                    options={GRADES}
                  />
                </div>
                <div className="grid gap-1">
                  <Label htmlFor="track-select">حالة الطالبة</Label>
                  <Picker
                    id="track-select"
                    className={SELECT_CLASS}
                    value={student.track ?? ""}
                    onChange={(next) => {
                      const track = TRACK_IDS.find((id) => id === next);
                      if (track) update((s) => setStudentTrack(s, student.id, track));
                    }}
                    options={TRACK_IDS.map((id) => ({ value: id, label: TRACKS[id].label }))}
                    {...(student.track ? {} : { placeholder: "لم تُحدَّد بعد" })}
                  />
                </div>
                <AddStudentDialog
                  existing={state.students.map((s) => s.name)}
                  onAdd={(names, grade, track) => {
                    const idBase = `s-${Date.now().toString(36)}`;
                    setNotice(
                      names.length === 1
                        ? `أُضيفت «${names[0]}» وفُتح ملفها.`
                        : `أُضيفت ${names.length} طالبات؛ اختاري أي واحدة من قائمة «الطالبة».`,
                    );
                    update((s) => addStudents(s, names, grade, idBase, track));
                  }}
                />
                {iepReader && (
                  <PdfStudentImport
                    reader={iepReader}
                    incoming={pdfSource}
                    onConsumed={() => setPdfSource(null)}
                    onSave={(run, message) => {
                      update(run);
                      setNotice(message);
                    }}
                  />
                )}
                <ImportStudentButton
                  onPdf={iepReader ? setPdfSource : undefined}
                  onImport={(run, message) => {
                    update(run);
                    setNotice(message);
                  }}
                />
              </div>
              <div className="mt-3 grid gap-2 rounded-xl bg-primary-soft p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <p className="min-w-0 text-sm leading-relaxed">
                  <span className="font-bold">
                    {student.track ? `حالة ${student.name}: ${TRACKS[student.track].label}.` : `لم تُحدَّد حالة ${student.name} بعد؛ تظهر لها كل النماذج.`}
                  </span>{" "}
                  {student.track ? TRACKS[student.track].hint : "اختاريها من قائمة «حالة الطالبة» لتتكيّف الأدلة والاختبارات والحقول معها."}
                </p>
                <Button className="h-11 gap-2" onClick={() => onView("waitlist")}>
                  <ClipboardPlus aria-hidden="true" />
                  تسجيل مسبق — قائمة الانتظار
                </Button>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                في القائمة{" "}
                {state.students.length === 1 ? "طالبة واحدة" : `${state.students.length} طالبات`}:
                الطالبات المضافات في حسابكِ. لإضافة طالبة اضغطي «+ طالبة»
                {iepReader ? " أو «إضافة من خطة PDF»" : ""}. ملف مستقل لكل طالبة، بلا مقارنة أو
                ترتيب بين الطالبات.
              </p>
            </section>
          )}

          {notice && !showLessons && (
            <p
              role="status"
              className="rounded-2xl bg-accent px-4 py-3 font-bold text-accent-foreground"
            >
              {notice}
            </p>
          )}

          {!preview && (
            <ToolView
              iepReader={iepReader}
              view={view}
              state={state}
              update={update}
              student={student}
              assistant={assistant}
              aiStarter={aiStarter}
              cloud={cloud}
              onView={onView}
              onOpenForm={(formId) => {
                setCaseForm(formId);
                onView("cases");
              }}
              onPrintPerformance={(images) =>
                setJob({ formIds: [], mode: "pdf", name: "شواهد-الأداء-الوظيفي", performance: images })
              }
            />
          )}

          {!preview && view === "student-file" && (
            <>
            <BridgeLessonPicker key={`bridge-${student.id}`} state={state} student={student} update={update} />
            <StudentFile
              drive={drive}
              student={student}
              schedule={<WeekSchedule state={state} update={update} onView={onView} studentId={student.id} />}
              caseFile={caseData}
              files={state.attachments[student.id] ?? {}}
              sessions={state.tools.records["sessions"] ?? []}
              onAttach={(slot, a) => update((s) => addAttachment(s, student.id, slot, a))}
              onDetach={(slot, id) => update((s) => removeAttachment(s, student.id, slot, id))}
              onExport={(mode) => exportCase(IEP_PLANS.map((plan) => plan.formId), mode)}
              onEdit={(formId) => {
                setIepPlan(formId);
                setIepStep(null);
                onView("iep");
              }}
              onView={onView}
              onAi={(starter) => {
                setAiStarter(starter);
                onView("assistant");
              }}
              onSheet={(sheet, mode) =>
                setJob({
                  formIds: [],
                  mode,
                  name: `${sheet.kind === "certificate" ? "شهادة" : sheet.kind === "done" ? "تقرير-ما-تم-إنجازه" : sheet.kind === "goals" ? "ملخص-متابعة-تدريس-الأهداف" : sheet.kind === "strategic" ? "ملخص-التدريس-الاستراتيجي" : "نموذج-13-إجراءات-التدريس"}-${student.name}`,
                  sheet,
                })
              }
            />
            <StudentLearningRecord key={student.id} state={state} student={student} update={update} onExport={mode => setJob({ formIds: [], mode, name: `تقارير-التقويم-${student.name}`, learning: true })} />
            </>
          )}

          {!preview && (view === "plans" || view === "student-file") && <LibraryChooser key={student.id} state={state} update={update} student={student} onPrint={(plan)=>setJob({formIds:[],mode:"pdf",name:`خطة-${plan.subject}-${plan.term}`,library:plan})} onOpen={(form) => { setCaseForm(form); onView("cases"); }} />}

          {!preview && (view === "cases" || view === "students" || view === "plans") && (
            <StudentPlans
              student={student}
              caseFile={caseData}
              files={state.attachments[student.id] ?? {}}
              sessions={state.tools.records["sessions"] ?? []}
              onOpen={(formId, stepId) => {
                setIepPlan(formId);
                setIepStep(stepId);
                onView("iep");
              }}
              onPrint={(formId) => exportCase([formId], "pdf")}
              onLink={onView}
              path={studentPath(student, caseData, state.tools.records["curriculum"] ?? [], state.tools.records["distribution"] ?? [], IEP_GRID_ID)}
              onStep={(id) => {
                if (id === "skills") onView("curriculum");
                else if (id === "weeks") onView("distribution");
                else {
                  setIepPlan(IEP_PLANS[0]?.formId ?? "iep");
                  setIepStep(id === "goals" ? "goals" : "schedule");
                  onView("iep");
                }
              }}
            />
          )}

          {!preview && (view === "cases" || view === "students") && (
            <CaseFile
              key={`${student.id}-${caseForm ?? ""}`}
              initialFormId={caseForm}
              onOpenWizard={(formId, stepId) => {
                setIepPlan(formId);
                setIepStep(stepId ?? null);
                onView("iep");
              }}
              student={student}
              data={caseData}
              onChange={(formId, k, value) =>
                update((s) => setCaseValue(s, student.id, formId, k, value))
              }
              onExport={exportCase}
              files={state.attachments[student.id] ?? {}}
              onAttach={(formId, a) => update((s) => addAttachment(s, student.id, formId, a))}
              onDetach={(formId, id) => update((s) => removeAttachment(s, student.id, formId, id))}
              iepReader={iepReader}
              onPersistFile={(formId,a)=>update((s)=>saveAttachmentResult(s,student.id,formId,a))}
              onReadFile={(id) => update((s) => markAttachmentRead(s, student.id, id, new Date().toISOString()))}
              onApplyIep={(formId, values, mode) =>
                update((s) => (mode === "fill" ? fillCaseValues : mergeCaseValues)(s, student.id, formId, values))
              }
            />
          )}

          {!preview && view === "iep" && (
            <IepWizard
              key={`iep-${student.id}-${iepPlan}-${iepStep ?? ""}`}
              initialStep={iepStep}
              caseFile={caseData}
              sessions={state.tools.records["sessions"] ?? []}
              student={student}
              formId={iepPlan}
              onPlan={(id) => {
                setIepPlan(id);
                setIepStep(null);
              }}
              values={caseData[iepPlan] ?? {}}
              files={state.attachments[student.id] ?? {}}
              approval={planApproval(state, student.id).status}
              iepReader={iepReader}
              onPersistFile={(formId,a)=>update((s)=>saveAttachmentResult(s,student.id,formId,a))}
              onChange={(k, value) => update((s) => setCaseValue(s, student.id, iepPlan, k, value))}
              onReadFile={(id) => update((s) => markAttachmentRead(s, student.id, id, new Date().toISOString()))}
              onApplyIep={(formId, values, mode) =>
                update((s) => (mode === "fill" ? fillCaseValues : mergeCaseValues)(s, student.id, formId, values))
              }
              onAttach={(a) => update((s) => addAttachment(s, student.id, iepPlan, a))}
              onDetach={(id) => update((s) => removeAttachment(s, student.id, iepPlan, id))}
              onExport={(mode) => exportCase([iepPlan], mode)}
              onOpenForm={(formId) => {
                setCaseForm(formId);
                onView("cases");
              }}
              onOpenApproval={() => onView("plans")}
              onFollow={(id, text) => update((s) => setToolValue(s, "sessions", id, "follow", text, new Date().toISOString()))}
            />
          )}

          {!preview && view === "plans" && (
            <PlanApprovalCard state={state} update={update} student={student} />
          )}

          {!preview && view === "plans" && (
            <InterventionPlanCard
              key={`plan-${student.id}`}
              student={student}
              lesson={lesson}
              record={record}
              plans={plans}
              planner={planner}
              onDraft={(input) => update((s) => setPlanDraft(s, student.id, input))}
              onAdd={(entry) => update((s) => addPlanEntry(s, student.id, entry))}
              onRemove={(id) => update((s) => removePlanEntry(s, student.id, id))}
              files={attachmentsOf(state, student.id, PLANS_SLOT)}
              attachHint={
                iepReader
                  ? "الإرفاق يحفظ الملف بجميع الصيغ. لتعبئة البرنامج من خطة PDF: «ملف الحالة» ← نموذج رقم (9) ← «تعبئة البرنامج من…»."
                  : "الإرفاق يحفظ الملف فقط ولا يعبّئ النماذج. التعبئة التلقائية من PDF متاحة في المنصة على الرابط."
              }
              onAttach={(a) => update((s) => addAttachment(s, student.id, PLANS_SLOT, a))}
              onDetach={(id) => update((s) => removeAttachment(s, student.id, PLANS_SLOT, id))}
              onExport={(planId, mode) =>
                setJob({ formIds: [], mode, name: `خطة-التدخل-${student.name}`, planId })
              }
            />
          )}

          {!preview && view === "zip" && <ZipArchive state={state} update={update} />}

          {showLessons && (
            <>
              <Section icon="📎" title={`الدروس المحفوظة — ${student.name}`}>
                <p className="mb-3 text-sm text-muted-foreground">دروس ملف الطالبة الأصلية وتحضيرها وتقاريرها وأوراق عملها وحلولها، من الملفات نفسها دون نسخ. افتحي قائمة الدرس لمعاينة مرفقاته وإضافة الناقص؛ اكتمال المرفقات لا يسجّل إنجازًا. «مسار الدرس» أدناه محتوى تدريبي مستقل، وليس بديلًا عن هذه الملفات.</p>
                <StudentLessonFiles key={student.id} studentId={student.id} sessions={state.tools.records["sessions"] ?? []} files={state.attachments[student.id] ?? {}}
                  onAttach={(slot, a) => update(s => addAttachment(s, student.id, slot, a))}
                  onDetach={(slot, id) => update(s => removeAttachment(s, student.id, slot, id))} />
              </Section>
              <section className="rounded-2xl border bg-card p-4 shadow-soft" data-takafu-lesson-picker>
                <div className="mb-3">
                  <h2 className="text-lg font-extrabold">مسار الدرس</h2>
                  <p className="text-sm text-muted-foreground">اختاري المادة ثم الدرس، أو أضيفي درساً خاصاً بطالبتكِ.</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {(Object.keys(SUBJECTS) as SubjectId[]).map((id) => {
                    const active = lesson.subject === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => openSubject(id)}
                        className={cn(
                          "flex min-w-0 flex-col items-center gap-1 rounded-2xl border-2 p-3 text-center transition-colors sm:flex-row sm:justify-center sm:gap-3 sm:p-4",
                          id === "arabic" ? "bg-primary-soft" : "bg-math-soft",
                          active
                            ? id === "arabic"
                              ? "border-primary"
                              : "border-math"
                            : "border-transparent opacity-80 hover:opacity-100",
                        )}
                      >
                        <span className="subject-icon text-4xl" aria-hidden="true">
                          {SUBJECTS[id].icon}
                        </span>
                        <span className="font-display text-lg font-extrabold sm:text-xl">
                          {SUBJECTS[id].name}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {subjectLessons.map((l, i) => (
                    <Button
                      key={l.id}
                      variant={l.id === lesson.id ? "default" : "outline"}
                      aria-pressed={l.id === lesson.id}
                      className="h-auto min-h-9 whitespace-normal py-1.5 text-start"
                      onClick={() => openLesson(l.id)}
                    >
                      {isArchived(l) ? "✅" : `${i + 1}.`} {l.title}
                    </Button>
                  ))}
                  {!preview && (
                    <AddLessonDialog
                      disabled={recordingBusy}
                      subject={lesson.subject}
                      studentName={student.name}
                      onAdd={(input) => {
                        const id = `c-${Date.now().toString(36)}`;
                        update((s) => ({
                          ...s,
                          customLessons: [
                            ...s.customLessons,
                            buildCustomLesson({
                              ...input,
                              id,
                              ownerId: student.id,
                              subject: lesson.subject,
                            }),
                          ],
                          activeLessonId: id,
                        }));
                      }}
                    />
                  )}
                </div>
              </section>

              {notice && (
                <p
                  role="status"
                  className="rounded-2xl bg-accent px-4 py-3 font-bold text-accent-foreground"
                >
                  {notice}
                </p>
              )}

              <section className="rounded-2xl border bg-card p-4 shadow-soft sm:p-5" data-takafu-lesson-heading>
                <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-muted-foreground">
                      {SUBJECTS[lesson.subject].name} · درس تجسير المهارات
                    </p>
                    <h2 className="text-2xl font-extrabold leading-snug">{lesson.title}</h2>
                    <p className="mt-1 leading-relaxed">
                      <span className="font-bold">المهارة الجسر المستهدفة (IEP): </span>
                      {lesson.skill}
                    </p>
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor="lesson-date">اليوم والتاريخ</Label>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-accent px-3 py-2 font-bold text-accent-foreground">
                        {dayName(record.date)}
                      </span>
                      <input
                        id="lesson-date"
                        type="date"
                        value={record.date}
                        disabled={record.archived || preview}
                        onChange={(e) => {
                          if (e.target.value) setRecord({ date: e.target.value });
                        }}
                        className={SELECT_CLASS}
                      />
                    </div>
                    <p className="text-sm text-muted-foreground">{hijriDate(record.date)}</p>
                  </div>
                </div>
                {record.archived && (
                  <p className="mt-3 rounded-xl bg-muted px-3 py-2 text-sm font-medium">
                    🔒 هذا الدرس مؤرشف باسم {student.name}، وبياناته محفوظة كما هي ولا تُعدَّل.
                  </p>
                )}
              </section>

              <div className="grid gap-4 lg:grid-cols-2">
                <ReadingCard lesson={lesson} />
                <ExplainCard lesson={lesson} />
              </div>
              <LinksGrid lesson={lesson} />
              <LessonWorkshop key={`${student.id}-${lesson.id}`} lesson={lesson} values={workshopValues(state, student.id, lesson.id)} disabled={record.archived || preview}
                onChange={(field, value) => update(s => setWorkshopValue(s, student.id, lesson.id, field, value, new Date().toISOString()))}
                onExport={mode => setJob({ formIds: [], mode, name: `ورقة-عمل-${lesson.title}`, worksheet: { lesson, values: workshopValues(state, student.id, lesson.id) } })}
                files={!record.archived && !preview ? <Attachments label={`ورقة عمل ${lesson.title}`} items={attachmentsOf(state, student.id, `worksheet:${lesson.id}`)}
                  onAdd={file => update(s => addAttachment(s, student.id, `worksheet:${lesson.id}`, file))}
                  onRemove={id => update(s => removeAttachment(s, student.id, `worksheet:${lesson.id}`, id))} /> : null} />
              <StrategyBloom lesson={lesson} />
              <SpeechExamples
                examples={examples}
                editable={!record.archived && !preview}
                onChange={(next) => setRecord({ examples: next })}
              />
              <div className="grid gap-4 lg:grid-cols-2">
                <Lab3D lesson={lesson} />
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                <QuizGame key={`quiz-${lesson.id}`} quiz={games.quiz} />
                <OrderGameCard
                  key={`order-${lesson.id}-${games.order?.items.join("|") ?? ""}`}
                  game={games.order}
                />
              </div>
              <AgentCard lesson={lesson} record={record} />
              {!preview && <MeasureCards record={record} onChange={setRecord} />}
              {!preview && <div className="grid gap-3 md:grid-cols-2">
                {(["pre", "post"] as const).map(phase => <AssessmentEvidence key={`${student.id}-${lesson.id}-${phase}`} phase={phase}
                  text={(phase === "pre" ? record.preWriting : record.postWriting) ?? ""} date={record.date} disabled={record.archived || audioBusy[phase === "pre" ? "post" : "pre"]}
                  items={attachmentsOf(state, student.id, assessmentSlot(lesson.id, phase))}
                  onWriting={value => setRecord(phase === "pre" ? { preWriting: value } : { postWriting: value })}
                  onAttach={file => update(s => addAssessmentAudio(s, student.id, lesson.id, phase, file, record.date))}
                  onBusy={busy => setAudioBusy(previous => ({ ...previous, [phase]: busy }))} />)}
              </div>}
              <WritingNotes record={record} teacher={!preview} onChange={setRecord} />
              {!preview && (
                <>
                  <IndexCard record={record} entries={entries} />
                  <div className="flex flex-col items-stretch gap-2 sm:items-center">
                    <Button
                      size="lg"
                      className="h-auto min-h-14 whitespace-normal py-3 text-lg font-bold"
                      disabled={record.archived}
                      onClick={archive}
                    >
                      📦 أرشفة الإنجاز والانتقال للتالي
                    </Button>
                  </div>
                  <ArchiveLog entries={entries} />
                  <CompletedLessons records={state.tools.records["sessions"] ?? []} studentId={student.id} caseFile={caseData} files={state.attachments[student.id] ?? {}} onAttach={(slot, a) => update((s) => addAttachment(s, student.id, slot, a))} onDetach={(slot, id) => update((s) => removeAttachment(s, student.id, slot, id))} onFollow={(id, text) => update((s) => setToolValue(s, "sessions", id, "follow", text, new Date().toISOString()))} />
                  <p className="text-center text-sm text-muted-foreground">
                    تُحفظ كل البيانات تلقائياً في حسابكِ. ملفات Word و CSV و PDF تخص الطالبة
                    المختارة فقط.
                  </p>
                </>
              )}
            </>
          )}
        </main>
        {board && (
          <Smartboard lesson={lesson} examples={examples} onClose={() => setBoard(false)} />
        )}
      </div>
      {job?.library ? (
        <LibraryReport plan={job.library} name={student.name}/>
      ) : job?.learning ? (
        <div id="masarat-report" className="report print-only" dir="rtl"><h1>تقارير التقويم — {student.name}</h1><LearningSummary state={state} student={student} /></div>
      ) : job?.worksheet ? (
        <WorksheetReport student={student} lesson={job.worksheet.lesson} values={job.worksheet.values} />
      ) : job?.sheet ? (
        <FollowSheetReport student={student} sessions={state.tools.records["sessions"] ?? []} sheet={job.sheet} caseFile={caseData} />
      ) : job?.performance ? (
        <PerformanceReport state={state} images={job.performance} />
      ) : jobPlan ? (
        <PlanReport student={student} entry={jobPlan} />
      ) : job && job.formIds.length > 0 ? (
        <CaseReport
          student={student}
          data={caseData}
          formIds={job.formIds}
          sessions={state.tools.records["sessions"] ?? []}
        />
      ) : (
        <Report student={student} entries={entries} />
      )}
    </div>
  );
}
