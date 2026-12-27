/** تحويل حالة المنصة إلى سطور جداول قاعدة البيانات: الدروس وخطط الدروس والتقارير والشواهد. */
import type { AppState, Attachment } from "./types";

export interface DbRow {
  local_id: string;
  student_ref: string | null;
  title: string;
  data: unknown;
  saved?: {term:string|null; structured_content:unknown; extracted_text:string|null; parse_status:string|null; file_url:string|null};
}

export type DbTable = "lessons" | "lesson_plans" | "reports" | "evidence" | "curriculum_distributions" | "plan_templates" | "student_plans";
export const DB_TABLES: DbTable[] = ["lessons", "lesson_plans", "reports", "evidence", "curriculum_distributions", "plan_templates", "student_plans"];

export function mirrorRows(state: AppState): Record<DbTable, DbRow[]> {
  const fields = (file?: Attachment, term?:string, structured?:unknown): NonNullable<DbRow["saved"]> => ({term:term ?? file?.term ?? null,structured_content:structured ?? file?.structured_content ?? null,extracted_text:file?.extracted_text ?? null,parse_status:file?.parse_status ?? null,file_url:file?.file_url ?? null});
  const lessons = state.customLessons.map((lesson) => ({
    local_id: lesson.id,
    student_ref: lesson.ownerId,
    title: lesson.title,
    data: lesson,
  }));
  const lesson_plans = Object.entries(state.plans).flatMap(([studentId, plans]) =>
    plans.entries.map((entry) => ({ local_id: entry.id, student_ref: studentId, title: entry.input.skill, data: entry })),
  );
  const reports = state.archive.map((entry) => ({
    local_id: entry.id,
    student_ref: entry.studentId,
    title: entry.lessonTitle,
    data: entry,
  }));
  const seen = new Set<string>();
  const evidence: DbRow[] = [];
  for (const [ownerId, slots] of Object.entries(state.attachments)) {
    for (const [slot, files] of Object.entries(slots)) {
      for (const file of files) {
        if (seen.has(file.id)) continue;
        seen.add(file.id);
        evidence.push({ local_id: file.id, student_ref: ownerId, title: file.title || file.name, data: { ...file, slot }, saved:fields(file) });
      }
    }
  }
  const libraryRows = (tools: string[]) => tools.flatMap((tool) => (state.tools.records[tool] ?? []).map((record) => {
    const files = state.attachments[record.studentId ?? "teacher"]?.[record.id] ?? [];
    let structured:unknown = null;
    try {structured=JSON.parse(record.values["structured_content"] ?? record.values["plan"] ?? "null");} catch { /* retain unparsed text in data */ }
    return {local_id:record.id,student_ref:record.studentId,title:record.values["title"] ?? "",data:{...record,tool},saved:fields(files[files.length-1],record.values["term"],structured)};
  }));
  const curriculum_distributions = libraryRows(["library-distributions", "distribution"]);
  const plan_templates = libraryRows(["library-templates", "library-archive"]);
  const student_plans = [
    ...libraryRows(["library-versions", "library-student-plans"]),
    ...Object.entries(state.caseFiles).flatMap(([studentId, forms]) => ["iep", "iep-math", "weeks"].flatMap((form) => {
      const values = forms[form];
      return values && Object.keys(values).length ? [{local_id: `${studentId}-${form}`, student_ref: studentId, title: form, data: {form, values},saved:fields(undefined,values["term"],values)}] : [];
    })),
  ];
  return { lessons, lesson_plans, reports, evidence, curriculum_distributions, plan_templates, student_plans };
}

/** السطور التي تغيّرت منذ آخر إرسال فقط؛ sent يحفظ آخر نسخة أُرسلت لكل سطر. */
export function changedRows(rows: DbRow[], sent: Map<string, string>): DbRow[] {
  return rows.filter((row) => sent.get(row.local_id) !== JSON.stringify(row));
}
