import { redirect } from "next/navigation";

export default async function NewProductRedirectPage({ searchParams }: { searchParams: Promise<{ need?: string }> }) {
  const { need } = await searchParams;
  const query = new URLSearchParams({ view: "product-submit" });
  if (need?.trim()) query.set("need", need.trim());
  redirect(`/me?${query.toString()}`);
}
