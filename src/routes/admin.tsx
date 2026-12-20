import { createFileRoute } from "@tanstack/react-router";
import AdminApp from "@/admin/AdminApp";

export const Route = createFileRoute("/admin")({
  component: AdminApp,
  head: () => ({
    meta: [
      { title: "Admin Panel | 92 FLASH" },
      { name: "description", content: "92 FLASH Operator Management Console" },
      { property: "og:title", content: "Admin Panel | 92 FLASH" },
      { property: "og:description", content: "92 FLASH Operator Management Console" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});
