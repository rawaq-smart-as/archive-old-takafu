import { ClientOnly, createFileRoute } from "@tanstack/react-router";

import { InvitePage } from "@/components/masarat/Team";
import { useTeam } from "@/lib/masarat/team";

export const Route = createFileRoute("/invite/$token")({
  head: () => ({
    meta: [
      { title: "قبول الدعوة — منصة تكافؤ الفرص – يسير" },
      { name: "description", content: "قبول دعوة الانضمام إلى جهة في منصة تكافؤ الفرص – يسير." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "قبول الدعوة — منصة تكافؤ الفرص – يسير" },
      { property: "og:description", content: "قبول دعوة الانضمام إلى جهة في منصة تكافؤ الفرص – يسير." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Invite,
});

function InviteClient() {
  const { token } = Route.useParams();
  return <InvitePage api={useTeam()} token={token} />;
}

function Invite() {
  return (
    <ClientOnly fallback={null}>
      <InviteClient />
    </ClientOnly>
  );
}
