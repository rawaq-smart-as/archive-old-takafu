import {
  Archive,
  ClipboardPlus,
  ArrowRightLeft,
  Award,
  BadgeCheck,
  BookOpen,
  Briefcase,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CalendarRange,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Compass,
  DoorOpen,
  FileCheck,
  FilePenLine,
  FileText,
  FileWarning,
  FileArchive,
  Files,
  FlaskConical,
  FolderOpen,
  GraduationCap,
  Home,
  Info,
  ListChecks,
  Medal,
  Megaphone,
  MessageCircle,
  CloudUpload,
  MessagesSquare,
  ScanSearch,
  Send,
  Star,
  UserCheck,
  Puzzle,
  Handshake,
  Database,
  Paperclip,
  Pin,
  HardDrive,
  Lightbulb,
  Target,
  CircleHelp,
  PenLine,
  TriangleAlert,
  Scale,
  Cloud,
  Package,
  NotebookPen,
  Pyramid,
  Trophy,
  Calculator,
  Sprout,
  Monitor,
  Mic,
  TrendingUp,
  Search,
  Users,
  Link,
  Wand2,
  Eye,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

const TONES = {
  teal: "bg-primary-soft text-primary",
  green: "bg-success/15 text-success",
  blue: "bg-tone-blue/12 text-tone-blue",
  violet: "bg-tone-violet/12 text-tone-violet",
  rose: "bg-tone-rose/12 text-tone-rose",
  amber: "bg-tone-amber/15 text-tone-amber",
} as const;

export type Tone = keyof typeof TONES;

/** ألوان ترويسة القائمة المنسدلة لكل درجة: [خلفية الترويسة، الإطار، الشريط الجانبي]. */
export const TONE_PANEL: Record<Tone, { head: string; border: string; bar: string }> = {
  teal: { head: "bg-primary-soft", border: "border-primary/25", bar: "bg-primary" },
  green: { head: "bg-success/10", border: "border-success/30", bar: "bg-success" },
  blue: { head: "bg-tone-blue/8", border: "border-tone-blue/25", bar: "bg-tone-blue" },
  violet: { head: "bg-tone-violet/8", border: "border-tone-violet/25", bar: "bg-tone-violet" },
  rose: { head: "bg-tone-rose/8", border: "border-tone-rose/25", bar: "bg-tone-rose" },
  amber: { head: "bg-tone-amber/10", border: "border-tone-amber/30", bar: "bg-tone-amber" },
};

/** الرمز القديم لعنوان القسم ← أيقونته الخطية ولونه، حتى تتلوّن كل قائمة بحسب عنوانها. */
const TITLE_ICONS: Record<string, [LucideIcon, Tone]> = {
  "🗂️": [FolderOpen, "blue"],
  "🧩": [Puzzle, "violet"],
  "🤝": [Handshake, "teal"],
  "🗓️": [CalendarDays, "amber"],
  "📅": [CalendarRange, "blue"],
  "🗄️": [Database, "blue"],
  "🔺": [Pyramid, "amber"],
  "📦": [Package, "amber"],
  "📝": [NotebookPen, "violet"],
  "📎": [Paperclip, "rose"],
  "📌": [Pin, "rose"],
  "💾": [HardDrive, "teal"],
  "💡": [Lightbulb, "amber"],
  "🎯": [Target, "rose"],
  "⭐": [Star, "amber"],
  "❓": [CircleHelp, "blue"],
  "✨": [Wand2, "violet"],
  "✍️": [PenLine, "green"],
  "⚠️": [TriangleAlert, "rose"],
  "⚖️": [Scale, "teal"],
  "☁️": [Cloud, "blue"],
  "ℹ️": [Info, "blue"],
  "📖": [BookOpen, "green"],
  "🔢": [Calculator, "amber"],
  "⏱️": [Clock, "amber"],
  "🏆": [Trophy, "amber"],
  "🏅": [Award, "amber"],
  "🌱": [Sprout, "green"],
  "🖥️": [Monitor, "blue"],
  "🎤": [Mic, "rose"],
  "📈": [TrendingUp, "green"],
  "🔍": [Search, "blue"],
  "👩‍🎓": [GraduationCap, "teal"],
  "👥": [Users, "teal"],
  "🔗": [Link, "blue"],
  "👁️": [Eye, "blue"],
  "💬": [MessageCircle, "teal"],
  "🧭": [Compass, "green"],
  "📁": [FolderOpen, "amber"],
  "🚪": [DoorOpen, "rose"],
  "🔁": [ArrowRightLeft, "violet"],
  "✅": [ListChecks, "green"],
  "📣": [Megaphone, "rose"],
};
const TONE_ORDER: Tone[] = ["teal", "blue", "violet", "amber", "green", "rose"];

/** أيقونة ولون ترويسة قسم من رمزه؛ الرمز غير المعروف يأخذ لوناً ثابتاً بحسب عنوانه. */
export function titleIcon(icon: string, title: string): { Icon: LucideIcon; tone: Tone } {
  const known = TITLE_ICONS[icon] ?? TITLE_ICONS[`${icon}\uFE0F`];
  if (known) return { Icon: known[0], tone: known[1] };
  let sum = 0;
  for (const char of title) sum += char.codePointAt(0) ?? 0;
  return { Icon: Files, tone: TONE_ORDER[sum % TONE_ORDER.length] ?? "teal" };
}

export const TONE_TILE = TONES;

/** أيقونة ولون كل قسم أو بطاقة؛ المفتاح معرّف القسم أو معرّف نموذج ملف الحالة. */
const ICONS: Record<string, [LucideIcon, Tone]> = {
  home: [Home, "teal"],
  students: [GraduationCap, "teal"],
  waitlist: [ClipboardPlus, "green"],
  "student-file": [FolderOpen, "blue"],
  plans: [FileText, "blue"],
  iep: [ClipboardList, "violet"],
  sessions: [Clock, "amber"],
  lessons: [BookOpen, "green"],
  tests: [FlaskConical, "violet"],
  calendar: [CalendarDays, "amber"],
  workfiles: [Files, "teal"],
  minutes: [FilePenLine, "violet"],
  development: [Briefcase, "blue"],
  curriculum: [Compass, "green"],
  cases: [FolderOpen, "amber"],
  distribution: [CalendarRange, "blue"],
  assistant: [MessageCircle, "teal"],
  storage: [CloudUpload, "blue"],
  about: [Info, "blue"],
  survey: [Star, "amber"],
  contact: [MessagesSquare, "violet"],
  meetings: [CalendarClock, "amber"],
  "teacher-table": [CalendarCheck, "blue"],
  performance: [Medal, "amber"],
  exit: [DoorOpen, "rose"],
  archive: [Archive, "violet"],
  transfer: [ArrowRightLeft, "violet"],
  tasks: [ListChecks, "green"],
  events: [Megaphone, "rose"],
  reinforce: [Award, "amber"],
  zip: [FileArchive, "teal"],
  assessment: [ScanSearch, "blue"],
  eligibility: [BadgeCheck, "green"],
  "iep-review": [ClipboardCheck, "violet"],
  final: [FileCheck, "rose"],
  "technical-report": [FileWarning, "amber"],
  "diagnosis-referral": [Send, "blue"],
  "guardian-request": [UserCheck, "rose"],
};

/** أيقونة خطية للقسم؛ مع tile تُرسم داخل مربع ملوّن فاتح كما في بطاقات المنصة. */
export function SectionIcon({ id, tile, className }: { id: string; tile?: boolean; className?: string }) {
  const [Icon, tone] = ICONS[id] ?? [Files, "teal" as const];
  if (!tile) return <Icon aria-hidden="true" className={cn("size-5 shrink-0", className)} />;
  return (
    <span aria-hidden="true" className={cn("grid size-12 shrink-0 place-items-center rounded-xl", TONES[tone], className)}>
      <Icon className="size-6" />
    </span>
  );
}
