/**
 * قراءة فقط لما كان محفوظاً على هذا الجهاز قبل أن يصير الحفظ في حساب المعلمة:
 * حالة المنصة في localStorage وملفات PDF في IndexedDB. لا يُكتب فيهما ولا يُمسح منهما شيء؛
 * تُكتب علامة صغيرة فقط تدل على أن البيانات نُقلت إلى حساب بعينه.
 */
import { normalizeState } from "./store";
import type { AppState } from "./types";

const KEY = "masarat-takafu-v1";
const MOVED = `${KEY}-moved-to`;
const DB = "masarat-files-v1";
const STORE = "files";

export function readDeviceState(): AppState | null {
  try {
    const raw = localStorage.getItem(KEY);
    const state = raw ? normalizeState(JSON.parse(raw)) : null;
    return state && state.students.length > 0 ? state : null;
  } catch {
    return null;
  }
}

export function deviceMovedTo(email: string): boolean {
  try {
    return (localStorage.getItem(MOVED) ?? "").split("\n").includes(email);
  } catch {
    return false;
  }
}

export function markDeviceMoved(email: string): void {
  try {
    const done = (localStorage.getItem(MOVED) ?? "").split("\n").filter(Boolean);
    if (!done.includes(email)) localStorage.setItem(MOVED, [...done, email].join("\n"));
  } catch {
    // تعذّر كتابة العلامة: يظهر عرض النقل مرة أخرى ولا يضيع شيء
  }
}

/** ملف مرفق من مخزن الجهاز القديم؛ null إن لم يوجد المخزن أو الملف. لا يُنشئ مخزناً جديداً. */
export function readDeviceFile(id: string): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB);
      request.onupgradeneeded = () => request.transaction?.abort();
      request.onerror = () => resolve(null);
      request.onsuccess = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE)) {
          db.close();
          resolve(null);
          return;
        }
        const get = db.transaction(STORE, "readonly").objectStore(STORE).get(id);
        get.onsuccess = () => {
          db.close();
          resolve(get.result instanceof Blob ? get.result : null);
        };
        get.onerror = () => {
          db.close();
          resolve(null);
        };
      };
    } catch {
      resolve(null);
    }
  });
}
