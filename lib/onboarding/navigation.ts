export const ONBOARDING_PATH = "/onboarding";
export const SUPPLEMENTARY_PROFILE_API = "/api/me/supplementary-profile";

export function safeOnboardingDestination(value?: string | null) {
  if (!value || value.length > 2048 || !value.startsWith("/") || value.startsWith("//") ||
      /[\\\s\p{Cc}]/u.test(value)) return "/me";

  try {
    const path = decodeURIComponent(new URL(value, "https://ravaaj.invalid").pathname);
    if (path.startsWith("//") || path.includes("\\") ||
        /^\/(?:auth[^/]*|onboarding|complete-profile|api)(?:\/|$)/i.test(path)) return "/me";
  } catch {
    return "/me";
  }
  return value;
}

export function onboardingHref(next: string) {
  return ONBOARDING_PATH + "?" + new URLSearchParams({ next: safeOnboardingDestination(next) });
}
