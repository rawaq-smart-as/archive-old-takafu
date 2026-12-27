import { ClientOnly, createFileRoute } from "@tanstack/react-router";

import { ReviewPage } from "@/components/masarat/Review";
import { reviewApi } from "@/lib/masarat/review";

const TITLE = "تقييم المنصة — منصة تكافؤ الفرص – يسير";
const DESCRIPTION = "عرض منصة تكافؤ الفرص – يسير للإدارة والإشراف للاطلاع والتعليق.";

export const Route = createFileRoute("/review/$token")({
  validateSearch: (search: Record<string, unknown>): { view?: string } =>
    typeof search["view"] === "string" ? { view: search["view"] } : {},
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { name: "robots", content: "noindex, nofollow" },
      { name: "referrer", content: "no-referrer" },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Review,
});

function ReviewClient() {
  const { token } = Route.useParams();
  const { view } = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <ReviewPage
      api={reviewApi}
      token={token}
      view={view}
      onView={(next) => void navigate({ to: ".", search: next === "home" ? {} : { view: next } })}
    />
  );
}

function Review() {
  return (
    <ClientOnly fallback={null}>
      <ReviewClient />
    </ClientOnly>
  );
}
