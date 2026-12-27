import { ClientOnly, createFileRoute } from "@tanstack/react-router";

import { TeamPage } from "@/components/masarat/Team";
import { useTeam } from "@/lib/masarat/team";

export const Route = createFileRoute("/team")({
  head: () => ({
    meta: [
      { title: "الجهة والدعوات — منصة تكافؤ" },
      { name: "description", content: "إدارة الجهة ودعوات المشرفات والمعلمات والطالبات في منصة تكافؤ." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Team,
});

function TeamClient() {
  return <TeamPage api={useTeam()} />;
}

function Team() {
  return (
    <ClientOnly fallback={null}>
      <TeamClient />
    </ClientOnly>
  );
}
