import { useCallback, useEffect, useState } from "react";

import type { AppState, ToolsState } from "./types";

const KEY = "masarat-takafu-v1";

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
    students: [{ id: "s-demo", name: "طالبة تجريبية", grade: "أول متوسط" }],
    activeStudentId: "s-demo",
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

/** يكمّل حالة محفوظة (من الجهاز أو نسخة احتياطية) بالحقول المبدئية؛ null إن لم تكن حالة منصة. */
export function normalizeState(value: unknown): AppState | null {
  if (typeof value !== "object" || value === null) return null;
  const parsed = value as Partial<AppState>;
  if (!Array.isArray(parsed.students) || parsed.students.length === 0) return null;
  return { ...defaultState(), ...parsed, tools: { ...defaultTools(), ...(parsed.tools ?? {}) } };
}

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    return (raw ? normalizeState(JSON.parse(raw)) : null) ?? defaultState();
  } catch {
    return defaultState();
  }
}

const RESTORE_POINT = `${KEY}-before-restore`;

/** نقطة رجوع تُحفظ قبل أي استرجاع حتى لا تُفقد بيانات الجهاز؛ false إن تعذّر حفظها. */
export function keepRestorePoint(state: AppState): boolean {
  try {
    localStorage.setItem(RESTORE_POINT, JSON.stringify({ at: new Date().toISOString(), state }));
    return true;
  } catch {
    return false;
  }
}

export function readRestorePoint(): { at: string; state: AppState } | null {
  try {
    const raw = localStorage.getItem(RESTORE_POINT);
    if (!raw) return null;
    const data = JSON.parse(raw) as { at?: string; state?: unknown };
    const state = normalizeState(data.state);
    return state ? { at: data.at ?? "", state } : null;
  } catch {
    return null;
  }
}

/** هل يمنع المتصفح التخزين كلياً (نافذة عرض مقيّدة أو تصفح خاص)، لا أنه امتلأ فقط؟ */
function storageBlocked(): boolean {
  try {
    localStorage.setItem(`${KEY}-probe`, "1");
    localStorage.removeItem(`${KEY}-probe`);
    return false;
  } catch {
    return true;
  }
}

/** كل بيانات المنصة تُحفظ تلقائياً على هذا الجهاز. */
export function useMasarat() {
  const [state, setState] = useState<AppState | null>(null);
  const [saveProblem, setSaveProblem] = useState<"blocked" | "full" | null>(null);

  useEffect(() => {
    setState(loadState());
  }, []);

  useEffect(() => {
    if (!state) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      setSaveProblem(null);
    } catch {
      // التخزين ممتلئ أو محجوب: تبقى البيانات في الجلسة الحالية، وتُنبَّه المعلمة
      setSaveProblem(storageBlocked() ? "blocked" : "full");
    }
  }, [state]);

  const update = useCallback((fn: (s: AppState) => AppState) => {
    setState((s) => (s ? fn(s) : s));
  }, []);

  return { state, update, saveProblem };
}
