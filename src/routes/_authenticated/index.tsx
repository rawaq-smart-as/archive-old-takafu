import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";

import { MasaratApp } from "@/components/masarat/MasaratApp";
import { useCloud } from "@/lib/masarat/cloud";
import { studentDriveFolder, syncReportToDrive } from "@/lib/masarat/drive.functions";
import { useDbMirror } from "@/lib/masarat/dbMirror";
import { askAssistant, extractIndividualPlan, generateInterventionPlan } from "@/lib/masarat/plan.functions";

const TITLE = "منصة تكافؤ الفرص – يسير";
const DESCRIPTION =
  "منصة متوسطة فاطمة بنت الخطاب: مسار فردي لكل طالبة في دروس تجسير المهارات بلغتي الخالدة والرياضيات، مع قياس قبلي وبعدي وسجل شواهد.";

export const Route = createFileRoute("/_authenticated/")({
  validateSearch: (search: Record<string, unknown>): { view?: string } =>
    typeof search["view"] === "string" ? { view: search["view"] } : {},
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  const plan = useServerFn(generateInterventionPlan);
  const readIep = useServerFn(extractIndividualPlan);
  const ask = useServerFn(askAssistant);
  const driveFolder = useServerFn(studentDriveFolder);
  const driveSync = useServerFn(syncReportToDrive);
  const cloud = useCloud();
  const mirror = useDbMirror();
  const { view } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <>
    <MasaratApp
      planner={(input) => plan({ data: input })}
      iepReader={(text) => readIep({ data: text })}
      assistant={(input) => ask({ data: input })}
      cloud={cloud}
      drive={{
        folder: (studentId) => driveFolder({ data: { studentId } }),
        sync: async (studentId, fileId, name) => (await driveSync({ data: { studentId, fileId, name } })).url,
      }}
      onState={mirror}
      view={view}
      onView={(next) => void navigate({ to: ".", search: next === "home" ? {} : { view: next } })}
    />
    <nav aria-label="الجهة والدعوات" className="no-print border-t bg-card px-4 py-3 text-center text-sm">
      <Link to="/team" className="font-bold text-primary underline-offset-4 hover:underline">
        الجهة والدعوات (المشرفات والمعلمات والطالبات)
      </Link>
    </nav>
    </>
  );
}
