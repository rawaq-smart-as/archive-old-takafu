# Masarat: assistant and storage
- Chat assistant (`Assistant.tsx`, `assistant.server.ts`) sends `assistantBrief` + turns via `hideStudentNames`. Cloud (`cloud.ts`, `cloud` prop, `Storage.tsx`): insert-only `teacher_backups` + private `teacher-files/<uid>/`; every restore calls `keepRestorePoint` first, never deletes.
- Why: student names never reach a model, and the teacher ruled nothing she entered may be lost.
