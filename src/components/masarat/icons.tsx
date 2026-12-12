import {
  Archive,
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

type Tone = keyof typeof TONES;

/** أيقونة ولون كل قسم أو بطاقة؛ المفتاح معرّف القسم أو معرّف نموذج ملف الحالة. */
const ICONS: Record<string, [LucideIcon, Tone]> = {
  home: [Home, "teal"],
  students: [GraduationCap, "teal"],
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
