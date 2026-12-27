/** تعريف مكتبة المعلمة؛ القواعد والتحويل إلى خطة الطالبة في logic.ts. */
import { z } from "zod";
import { GRADES } from "./types";

export const LIBRARY_DISTRIBUTIONS = "library-distributions";
export const LIBRARY_TEMPLATES = "library-templates";
export const LIBRARY_VERSIONS = "library-versions";
export const LIBRARY_STUDENT_PLANS = "library-student-plans";
export const LIBRARY_ARCHIVE = "library-archive";
export const LIBRARY_OWNER = "teacher";
export const LIBRARY_TERMS = ["الأول", "الثاني"] as const;
export const LIBRARY_TERM_OPTIONS = LIBRARY_TERMS.map((value) => ({value, label:`الفصل الدراسي ${value}`}));
// Accept saved legacy terms without making them available for new plans.
const SAVED_TERMS = ["الأول", "الثاني", "الثالث"] as const;
export const libraryRowSchema = z.object({
  skill: z.string().trim().min(1).max(2000),
  goal: z.string().trim().min(1).max(4000),
  week: z.number().int().min(1).max(20),
  lessons: z.number().int().min(1).max(35),
  day: z.string().default(""),
  period: z.number().int().min(0).max(7).default(0),
});
export const libraryPlanSchema = z.object({
  title: z.string().trim().min(1).max(300),
  grade: z.enum(GRADES),
  subject: z.enum(["arabic", "math"]),
  track: z.enum(["yaseer", "ld"]),
  term: z.enum(SAVED_TERMS),
  rows: z.array(libraryRowSchema).min(1).max(12),
});
export type LibraryPlan = z.infer<typeof libraryPlanSchema>;
export type LibraryRow = LibraryPlan["rows"][number];
const libraryAttachmentSchema = z.object({id:z.string(),name:z.string(),size:z.number(),addedAt:z.string(),readAt:z.string().optional(),file_url:z.string().optional(),term:z.string().optional(),extracted_text:z.string().optional(),structured_content:z.record(z.string(),z.string()).optional(),parse_status:z.enum(["parsed","needs_manual","failed"]).optional()});
const libraryEntrySchema = z.object({id:z.string().min(1).max(100),plan:libraryPlanSchema,files:z.array(libraryAttachmentSchema).optional()});
export const libraryBundleSchema = z.object({
  format: z.literal("takafu-library-v1"),
  distributions: z.array(libraryEntrySchema).max(500),
  templates: z.array(libraryEntrySchema).max(500),
});
