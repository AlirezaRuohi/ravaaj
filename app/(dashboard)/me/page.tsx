import { redirect } from "next/navigation";
import MeDashboardClient from "./MeDashboardClient";
import AccountDataExportPortal from "./_components/AccountDataExportPortal";
import { normalizeLegacyNotificationSettingsParams } from "@/lib/notifications/dashboard-settings-navigation";

type MePageSearchParams = Record<string, string | string[] | undefined>;

type MePageProps = {
  searchParams?: Promise<MePageSearchParams>;
};

function firstQueryValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function toUrlSearchParams(params: MePageSearchParams) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) {
      value.forEach((item) => search.append(key, item));
    } else if (value !== undefined) {
      search.append(key, value);
    }
  }
  return search;
}

export default async function MePage({ searchParams }: MePageProps) {
  const params = (await searchParams) ?? {};
  const normalized = normalizeLegacyNotificationSettingsParams(toUrlSearchParams(params));
  if (normalized.redirected) {
    const query = normalized.params.toString();
    redirect(`/me${query ? `?${query}` : ""}`);
  }
  const initialView = firstQueryValue(params.view) ?? null;
  const initialSourceNeedSlug = firstQueryValue(params.need)?.trim() ?? null;

  return (
    <>
      <AccountDataExportPortal />
      <MeDashboardClient
        initialView={initialView}
        initialSourceNeedSlug={initialSourceNeedSlug}
        embedded
      />
    </>
  );
}
