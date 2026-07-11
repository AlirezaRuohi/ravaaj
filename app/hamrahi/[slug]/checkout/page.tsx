import { redirect } from "next/navigation";

// Checkout is initiated from a real reward tier on the campaign detail page.
// Old direct links return to the campaign instead of presenting demo packages.
export default async function LegacyHamrahiCheckoutPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  redirect(`/hamrahi/${encodeURIComponent(slug)}`);
}
