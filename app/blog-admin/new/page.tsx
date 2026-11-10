import { redirect } from "next/navigation";

export default function LegacyNewBlogArticlePage() {
  redirect("/admin/articles/new");
}
