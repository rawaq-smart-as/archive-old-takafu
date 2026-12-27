import { ClientOnly, createFileRoute } from "@tanstack/react-router";

import { TeamPage } from "@/components/masarat/Team";
import { reviewOwnerApi } from "@/lib/masarat/review";
import { useTeam } from "@/lib/masarat/team";

export const Route = createFileRoute("/team")({
  head: () => ({
    meta: [
      { title: "الجهة والدعوات — منصة تكافؤ الفرص – يسير" },
      { name: "description", content: "إدارة الجهة ودعوات المشرفات والمعلمات والطالبات في منصة تكافؤ الفرص – يسير." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "الجهة والدعوات — منصة تكافؤ الفرص – يسير" },
      { property: "og:description", content: "إدارة الجهة ودعوات المشرفات والمعلمات والطالبات في منصة تكافؤ الفرص – يسير." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Team,
});

function TeamClient() {
  return <TeamPage api={useTeam()} review={reviewOwnerApi} />;
}

function Team() {
  return (
    <ClientOnly fallback={null}>
      <TeamClient />
    </ClientOnly>
  );
}
