import { useCallback, useEffect, useState } from "react";

import type { AppState } from "./types";

const KEY = "masarat-takafu-v1";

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
  };
}

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (!Array.isArray(parsed.students) || parsed.students.length === 0) return defaultState();
    return { ...defaultState(), ...parsed };
  } catch {
    return defaultState();
  }
}

/** كل بيانات المنصة تُحفظ تلقائياً على هذا الجهاز. */
export function useMasarat() {
  const [state, setState] = useState<AppState | null>(null);

  useEffect(() => {
    setState(loadState());
  }, []);

  useEffect(() => {
    if (!state) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      // التخزين ممتلئ أو محجوب: تبقى البيانات في الجلسة الحالية
    }
  }, [state]);

  const update = useCallback((fn: (s: AppState) => AppState) => {
    setState((s) => (s ? fn(s) : s));
  }, []);

  return { state, update };
}
