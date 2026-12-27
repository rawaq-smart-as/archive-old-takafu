/** تحويل حالة المنصة إلى سطور جداول قاعدة البيانات: الدروس وخطط الدروس والتقارير والشواهد. */
import type { AppState } from "./types";

export interface DbRow {
  local_id: string;
  student_ref: string | null;
  title: string;
  data: unknown;
}

export type DbTable = "lessons" | "lesson_plans" | "reports" | "evidence";
export const DB_TABLES: DbTable[] = ["lessons", "lesson_plans", "reports", "evidence"];

export function mirrorRows(state: AppState): Record<DbTable, DbRow[]> {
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
        evidence.push({ local_id: file.id, student_ref: ownerId, title: file.title || file.name, data: { ...file, slot } });
      }
    }
  }
  return { lessons, lesson_plans, reports, evidence };
}

/** السطور التي تغيّرت منذ آخر إرسال فقط؛ sent يحفظ آخر نسخة أُرسلت لكل سطر. */
export function changedRows(rows: DbRow[], sent: Map<string, string>): DbRow[] {
  return rows.filter((row) => sent.get(row.local_id) !== JSON.stringify(row));
}
