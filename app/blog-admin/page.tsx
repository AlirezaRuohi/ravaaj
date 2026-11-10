import { redirect } from "next/navigation";

export default function LegacyBlogAdminPage() {
  redirect("/admin/articles");
}
