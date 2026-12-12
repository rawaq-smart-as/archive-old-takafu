import { createFileRoute } from "@tanstack/react-router";

import { MasaratApp } from "@/components/masarat/MasaratApp";

const TITLE = "مسارات التكافؤ — برنامج يسير التعليمي";
const DESCRIPTION =
  "منصة متوسطة فاطمة بنت الخطاب: مسار فردي لكل طالبة في دروس الجسر بلغتي الخالدة والرياضيات، مع قياس قبلي وبعدي وسجل شواهد.";

export const Route = createFileRoute("/")({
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
  return <MasaratApp />;
}
