import { useCallback, useEffect, useState } from "react";

import type { AppState, ToolsState } from "./types";

export function defaultTools(): ToolsState {
  return {
    records: {},
    checklist: null,
    calendar: { start: "", end: "", holidays: [] },
    survey: { ratings: [], notes: "", savedAt: null },
    approvals: {},
  };
}

export function defaultState(): AppState {
  return {
    students: [],
    activeStudentId: null,
    activeLessonId: "ar-1",
    customLessons: [],
    records: {},
    archive: [],
    caseFiles: {},
    plans: {},
    attachments: {},
    tools: defaultTools(),
  };
}

/** يكمّل حالة محفوظة في حساب المعلمة بالحقول المبدئية؛ null إن لم تكن حالة منصة. */
export function normalizeState(value: unknown): AppState | null {
  if (typeof value !== "object" || value === null) return null;
  const parsed = value as Partial<AppState>;
  if (!Array.isArray(parsed.students)) return null;
  return { ...defaultState(), ...parsed, tools: { ...defaultTools(), ...(parsed.tools ?? {}) } };
}

/** حالة العمل الحالية فقط؛ القراءة والحفظ الدائمان يمرّان عبر حساب المعلمة في AutoCloudSave. */
export function useMasarat() {
  const [state, setState] = useState<AppState | null>(null);

  useEffect(() => {
    setState(defaultState());
  }, []);

  const update = useCallback((fn: (s: AppState) => AppState) => {
    setState((s) => (s ? fn(s) : s));
  }, []);

  return { state, update };
}
