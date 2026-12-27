import { ClientOnly, createFileRoute } from "@tanstack/react-router";

import { InvitePage } from "@/components/masarat/Team";
import { useTeam } from "@/lib/masarat/team";

export const Route = createFileRoute("/invite/$token")({
  head: () => ({
    meta: [
      { title: "قبول الدعوة — منصة تكافؤ" },
      { name: "description", content: "قبول دعوة الانضمام إلى جهة في منصة تكافؤ." },
      { name: "robots", content: "noindex" },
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
