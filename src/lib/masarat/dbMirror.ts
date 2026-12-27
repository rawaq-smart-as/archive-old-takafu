/**
 * حفظ الدروس وخطط الدروس والتقارير والشواهد في جداول قاعدة البيانات بحساب المعلمة.
 * يستورده المسار فقط. لا يحذف شيئاً: ما أُزيل من الجهاز يبقى سطره في القاعدة.
 */
import { useCallback, useEffect, useRef } from "react";

import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

import { DB_TABLES, changedRows, mirrorRows } from "./dbRows";
import type { DbTable } from "./dbRows";
import type { AppState } from "./types";

const DELAY = 1200;
const CHUNK = 100;

export function useDbMirror(): (state: AppState) => void {
  const latest = useRef<AppState | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const running = useRef(false);
  const again = useRef(false);
  const owner = useRef<string | null>(null);
  const sent = useRef<Record<DbTable, Map<string, string>>>({
    lessons: new Map(),
    lesson_plans: new Map(),
    reports: new Map(),
    evidence: new Map(),
    curriculum_distributions: new Map(),
    plan_templates: new Map(),
    student_plans: new Map(),
  });

  const flush = useCallback(async () => {
    if (running.current) {
      again.current = true;
      return;
    }
    const state = latest.current;
    if (!state) return;
    running.current = true;
    try {
      const { data } = await supabase.auth.getSession();
      const userId = data.session?.user.id ?? null;
      if (!userId) return;
      if (owner.current !== userId) {
        owner.current = userId;
        for (const table of DB_TABLES) sent.current[table].clear();
      }
      const rows = mirrorRows(state);
      for (const table of DB_TABLES) {
        const pending = changedRows(rows[table], sent.current[table]);
        for (let start = 0; start < pending.length; start += CHUNK) {
          const batch = pending.slice(start, start + CHUNK);
          const payload = await Promise.all(batch.map(async (row) => {
            // Content-addressed immutable plan snapshots: no UPDATE of a previous version.
            const digest = table === "student_plans" ? Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(JSON.stringify({data:row.data,saved:row.saved}))))).map((b) => b.toString(16).padStart(2,"0")).join("") : "";
            return {
              ...(row.saved ? {...row.saved,structured_content:JSON.parse(JSON.stringify(row.saved.structured_content)) as Json} : {}),
              local_id: digest ? `${row.local_id}-${digest}` : row.local_id,
              student_ref: row.student_ref,
              title: row.title,
              data: JSON.parse(JSON.stringify(row.data)) as NonNullable<Json>,
            };
          }));
          const { error } = table === "evidence" || table === "curriculum_distributions" || table === "plan_templates" || table === "student_plans"
            ? await supabase.from(table).upsert(payload, {onConflict:"teacher_id,local_id",ignoreDuplicates:table === "student_plans"})
            : await supabase.from(table).upsert(payload.map(({local_id,student_ref,title,data})=>({local_id,student_ref,title,data})), {onConflict:"teacher_id,local_id"});
          if (error) {
            console.error(`تعذّر الحفظ في ${table}: ${error.message}`);
            break;
          }
          for (const row of batch) sent.current[table].set(row.local_id, JSON.stringify(row));
        }
      }
    } finally {
      running.current = false;
      if (again.current) {
        again.current = false;
        void flush();
      }
    }
  }, []);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN") void flush();
    });
    return () => {
      data.subscription.unsubscribe();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [flush]);

  return useCallback(
    (state: AppState) => {
      latest.current = state;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), DELAY);
    },
    [flush],
  );
}
