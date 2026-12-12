<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules
- Platform logic (scores, index, archiving, diacritics, CSV) is pure code in `src/lib/masarat/logic.ts` with tests in `src/test/masarat-logic.test.ts`; components only call it. Why: these are the owner's rules and must stay testable.
- App data lives in one localStorage object managed by `src/lib/masarat/store.ts`, read after mount only. Why: the owner asked for on-device storage, and reading it during render breaks hydration.
- PDF export is `window.print()` of the `#masarat-report` element styled in `src/styles.css`; Word export reuses the same element. Why: browser PDF libraries break Arabic letter shaping.
- Archive entries are immutable snapshots. A session counts as achieved on `achievementDate` (report date, else the preparation-file date); the per-subject follow-up log (`followUpBySkill`, CompletedLessons) derives from sessions, never stored. Why: the teacher ruled the preparation date is the achievement date.
- Standalone HTML is packaged by `scripts/build-standalone.mjs` from the same Masarat components and styles, inline JS/CSS; inspect its temporary output before copying to public/downloads. Why: both formats share behaviour with no runtime network.
- Case-file forms are data in `src/lib/masarat/caseForms.ts`, rendered generically by `CaseFile.tsx`; add or change a form there, not in components. Why: the forms mirror Ministry documents and must be editable without touching UI code.
- Every print/Word export goes through the export job state in `MasaratApp.tsx`, which decides what `#masarat-report` holds. Why: the student report and case forms share that one print element.
- The AI intervention plan runs in `src/lib/masarat/plan.server.ts` behind `plan.functions.ts`; `MasaratApp` only receives it as the `planner` prop from the route. Why: the standalone HTML bundle shares the components and must not import server code.
- Never send a student's name or id to the model; the plan input carries grade, subject, skill, scores and teacher notes only.
- Attached PDFs: metadata lives in the localStorage state (`attachments`), the bytes in IndexedDB via `src/lib/masarat/files.ts`, touched only from event handlers. Why: localStorage cannot hold PDFs and the standalone file must work offline.
- Real students' data never goes into the repo or the standalone bundle; it reaches the app only through "استيراد ملف طالبة" (`parseStudentFile`/`applyStudentFile`), from a JSON file kept in the user's Files. Why: the app has no sign-in, so anything in code is public.
- The IEP PDF agent extracts text in the browser with PDF.js, redacts the selected student's name and ID numbers, sends only that text through `extractIndividualPlan`, and saves only after teacher review via `iepSuggestionValues`/`mergeCaseValues`. Why: automate form filling without embedding or transmitting student identity.
- Adding a student from a PDF (`PdfStudentImport.tsx`) gets her name on-device via `guessStudentIdentity` (or the teacher types it) before any model call; PDF text passes `repairPdfArabic` and redaction matches both orders of «لا». Why: redaction needs the name first, and PDF.js reverses the lam-alef ligature.
- Platform sections and teacher tools are data in `src/lib/masarat/tools.ts` (`SECTIONS`, `RECORD_TOOLS`), rendered by `Tools.tsx`; data under `state.tools`. The open section is the route's `view` search param, or local state in the standalone bundle (no router there). «ملفات العمل» cards are `WORK_HUB`; `hub` sections open only from them. Line icons per section/form id live in `icons.tsx`.
- The «الخطة الفردية» wizard (`IepWizard.tsx`, `IEP_STEPS`) edits the case form itself, no data of its own. One IEP form per subject from `IEP_PLANS` (`iep` = لغتي, `iep-math`); never mix subjects in one form. The case-file timetable is derived from each plan's `grid` field by `studentTimetable`, never stored.
- Dialog forms fire their handler with `fireSubmit`, never a real submit button. Why: sandboxed viewers block form submission.
- Record tools (`RecordsTool`) give every saved record preview, edit, Word download and archive actions; archiving is the `archived` value on the record (date), set with `setToolValue`, and archived records are read-only until restored. `cards`/`pickStudent` on a tool in `tools.ts` add the two entry cards and the in-page student picker. Why: the teacher wants the same actions on every form.
- Printing a subject plan (`CaseReport` with `sessions`) appends that subject's follow-up-by-skill table after its form; the timetable prints from the plan's `grid` field.
- Teacher performance evidence (`PERFORMANCE_ELEMENTS` in `tools.ts`, `PerformanceTool`): platform evidence is counted by `evidenceCount`, never stored; uploaded images/PDFs live under `state.attachments[TEACHER_FILES_ID]` in slot `performanceSlot(n)`. `StudentPlans.tsx` lists each student's subject plans on the students, cases and plans views. Why: the teacher looks for the plans inside the student's file.
- `StudentFile.tsx` (view `student-file`) is the one-page per-student file: each subject plan's full `Preview`, its attachments, timetable and follow-up log; it stores nothing. Performance evidence prints through the export job (`job.performance` → `PerformanceReport`), and the job effect waits for report images to load before `window.print()`.
