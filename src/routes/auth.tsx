import { createFileRoute } from "@tanstack/react-router";

import { AuthPage } from "@/components/masarat/Auth";
import { useCloud } from "@/lib/masarat/cloud";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "تسجيل الدخول — منصة تكافؤ الفرص – يسير" },
      { name: "description", content: "الدخول إلى مساحة المعلمة الخاصة في منصة تكافؤ الفرص – يسير." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "تسجيل الدخول — منصة تكافؤ الفرص – يسير" },
      { property: "og:description", content: "الدخول إلى مساحة المعلمة الخاصة في منصة تكافؤ الفرص – يسير." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Auth,
});

function Auth() {
  return <AuthPage cloud={useCloud()} />;
}
