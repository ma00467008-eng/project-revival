import { createFileRoute } from "@tanstack/react-router";
import AdminApp from "@/admin/AdminApp";

export const Route = createFileRoute("/admin")({
  component: AdminApp,
  head: () => ({
    meta: [
      { title: "Admin Panel | WINZO PLAY" },
      { name: "description", content: "WINZO PLAY Operator Management Console" },
      { property: "og:title", content: "Admin Panel | WINZO PLAY" },
      { property: "og:description", content: "WINZO PLAY Operator Management Console" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});
