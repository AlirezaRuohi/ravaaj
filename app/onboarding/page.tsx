import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { OnboardingPanel } from "@/components/onboarding/OnboardingPanel";
import { getCurrentUser } from "@/lib/auth/session";
import { safeOnboardingDestination } from "@/lib/onboarding/navigation";

export const metadata: Metadata = {
  title: "آشنایی با شما | رواج",
  robots: { index: false, follow: false },
};

export default async function OnboardingPage({ searchParams }: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/auth");
  if (!user.profileCompleted) redirect("/complete-profile");
  const { next } = await searchParams;
  return <OnboardingPanel mode="registration" destination={safeOnboardingDestination(typeof next === "string" ? next : null)} />;
}
