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
- App data is held in memory by `src/lib/masarat/store.ts` and loaded from/saved to Lovable Cloud after sign-in; device storage is never written with app data. `deviceRescue.ts` only reads the pre-Cloud localStorage/IndexedDB copy so `DeviceRescue.tsx` can offer moving it into the account via `mergeDeviceState` (additive, account wins). Why: the owner chose database-only persistence, and data left on her device must not be lost.
- PDF export is `window.print()` of the `#masarat-report` element styled in `src/styles.css`; Word export reuses the same element. Why: browser PDF libraries break Arabic letter shaping.
- Archive entries are immutable snapshots. A session counts as achieved on `achievementDate` (report date, else the preparation-file date); the per-subject follow-up log (`followUpBySkill`, CompletedLessons) derives from sessions, never stored. Why: the teacher ruled the preparation date is the achievement date.
- The standalone HTML build is retired; do not recreate `scripts/build-standalone.mjs` or `public/downloads/masarat.html`. Why: the owner chose mandatory sign-in and Cloud-only data.
- Case-file forms are data in `src/lib/masarat/caseForms.ts`, rendered generically by `CaseFile.tsx`; add or change a form there, not in components. Why: the forms mirror Ministry documents and must be editable without touching UI code.
- Every print/Word export goes through the export job state in `MasaratApp.tsx`, which decides what `#masarat-report` holds. Why: the student report and case forms share that one print element.
- Assistant and cloud-storage rules: `src/lib/masarat/AGENTS.md`.
- The AI intervention plan runs in `src/lib/masarat/plan.server.ts` behind `plan.functions.ts`; `MasaratApp` only receives it as the `planner` prop from the route. Why: server code must stay out of client components.
- Real students' data never goes into the repo; it reaches the app only through "استيراد ملف طالبة" (`parseStudentFile`/`applyStudentFile`), from a JSON file kept in the user's Files. Why: the repository is not a private student-data store.
- The IEP PDF agent reads the PDF in the browser with `readPdf` (`pdfRead.ts`: PDF.js text, Tesseract.js OCR for image-only pages, lazy-loaded), redacts the selected student's name and ID numbers, sends only that text through `extractIndividualPlan` in parts (`readPlanInParts`, `splitPlanText`, `mergeIepSuggestions`), then adds it at once via `iepSuggestionValues`/`fillCaseValues` (empty fields only; replace on request) and marks the file `readAt`. OCR text is shown to the teacher for review before it is sent. Why: automate form filling without transmitting student identity, and OCR can misspell a name so redaction cannot be trusted alone.
- Adding a student from a PDF (`PdfStudentImport.tsx`) gets her name on-device via `guessStudentIdentity` (or the teacher types it) before any model call; PDF text passes `repairPdfArabic` and redaction matches both orders of «لا». Why: redaction needs the name first, and PDF.js reverses the lam-alef ligature.
- Platform sections and teacher tools are data in `src/lib/masarat/tools.ts` (`SECTIONS`, `RECORD_TOOLS`), rendered by `Tools.tsx`; data under `state.tools`. The open section is the route's `view` search param. «ملفات العمل» cards are `WORK_HUB`; `hub` sections open only from them. Line icons per section/form id live in `icons.tsx`.
- The «الخطة الفردية» wizard (`IepWizard.tsx`, `IEP_STEPS`) edits the case form itself, no data of its own. One IEP form per subject from `IEP_PLANS` (`iep` = لغتي, `iep-math`); never mix subjects in one form. The case-file timetable is derived from each plan's `grid` field by `studentTimetable`, never stored.
- Dialog forms fire their handler with `fireSubmit`, never a real submit button. Why: sandboxed viewers block form submission.
- `RecordsTool`: every record has preview, edit, Word download and archive (`archived` value via `setToolValue`; archived = read-only). `cards`/`pickStudent` in `tools.ts` add entry cards and the in-page student picker.
- Printing a subject plan (`CaseReport` with `sessions`) appends its follow-up-by-skill table; the timetable prints from the plan's `grid`.
- Performance evidence (`PERFORMANCE_ELEMENTS`): platform counts via `evidenceCount`, never stored; uploads under `state.attachments[TEACHER_FILES_ID]`, slot `performanceSlot(n)`; prints via `job.performance` → `PerformanceReport`, and the job effect waits for report images before `window.print()`.
- `StudentPlans.tsx` (students/cases/plans views) and `StudentFile.tsx` (view `student-file`) show a student's subject plans, files, timetable and follow-up; they store nothing. Why: the teacher looks for plans inside the student's file.
- Follow-up sheets, lesson files and lesson icons, student-name privacy for model input and attached PDFs: `src/lib/masarat/AGENTS.md`.
- The home «جدول الحصص» (`WeekSchedule`) derives each dated day from plan grids plus sessions via `daySchedule`/`schoolWeek`; it stores nothing. Why: the timetable has one source, the subject plan's grid.
- Tenants and invitations: `src/lib/masarat/AGENTS.md`.
- Student status (`Student.track`: `yaseer` | `ld`) adapts guides, tests, forms and fields from data in `src/lib/masarat/tracks.ts` through `trackForms`/`trackFields`/`trackTests`; a filled field or form is never hidden, and no track shows everything. The LD waitlist is the `waitlist` record tool, activated by `activateWaitlist`. Why: the teacher edits the adaptation lists, and nothing she wrote may disappear.
- Dropdowns use `Picker` (`parts.tsx`, Radix Select in a portal, RTL), never a native `<select>`. Why: the teacher asked that lists open whole above sections, dialogs and tables.
- External hosting (Vercel/Netlify) builds the same SSR app; Nitro auto-selects the host preset. Never add an SPA rewrite to `/index.html` (`vercel.json`, Netlify `[[redirects]]`) or a Vite `base`. Why: the app has no `index.html` and its server functions would stop working.
