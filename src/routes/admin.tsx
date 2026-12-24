import { createFileRoute } from "@tanstack/react-router";
import AdminApp from "@/admin/AdminApp";

export const Route = createFileRoute("/admin")({
  component: AdminApp,
  head: () => ({
    meta: [
      { title: "Admin Panel | STAR CLUB" },
      { name: "description", content: "STAR CLUB Operator Management Console" },
      { property: "og:title", content: "Admin Panel | STAR CLUB" },
      { property: "og:description", content: "STAR CLUB Operator Management Console" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});
