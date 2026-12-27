import { createFileRoute } from "@tanstack/react-router";

import { AuthPage } from "@/components/masarat/Auth";
import { useCloud } from "@/lib/masarat/cloud";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "تسجيل الدخول — منصة تكافؤ" },
      { name: "description", content: "الدخول إلى مساحة المعلمة الخاصة في منصة تكافؤ." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Auth,
});

function Auth() {
  return <AuthPage cloud={useCloud()} />;
}
