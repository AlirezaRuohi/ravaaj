import { redirect } from "next/navigation";

export const metadata = { title: "داشبورد من | رواج" };
export const dynamic = "force-dynamic";

export default function WorkspaceManagementPage() {
  redirect("/me");
}
