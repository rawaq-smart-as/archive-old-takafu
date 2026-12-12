# Masarat: assistant and storage
- Chat assistant (`Assistant.tsx`, `assistant.server.ts`) sends `assistantBrief` + turns via `hideStudentNames`. Cloud (`cloud.ts`, `cloud` prop, `Storage.tsx`): insert-only `teacher_backups` + private `teacher-files/<uid>/`; every restore calls `keepRestorePoint` first, never deletes.
- Why: student names never reach a model, and the teacher ruled nothing she entered may be lost.
- `Section` (`components/masarat/parts.tsx`) is the one collapsible coloured panel for every page; its tone and line icon come from `titleIcon` in `icons.tsx`, collapsed content stays mounted (`hidden`). Why: the teacher wants every block as a coloured dropdown, and typed input must survive collapsing.
