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

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!Array.isArray(parsed.students) || parsed.students.length === 0) return defaultState();
    return { ...defaultState(), ...parsed, tools: { ...defaultTools(), ...(parsed.tools ?? {}) } };
  } catch {
    return defaultState();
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
