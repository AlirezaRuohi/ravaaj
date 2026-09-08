import { permanentRedirect } from "next/navigation";

function safeNextPath(value: string | string[] | undefined) {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (!candidate || !candidate.startsWith("/") || candidate.startsWith("//")) return null;
  return candidate;
}

export default async function LegacyAuthPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  const target = safeNextPath(next);
  permanentRedirect(target ? `/auth?next=${encodeURIComponent(target)}` : "/auth");
}
