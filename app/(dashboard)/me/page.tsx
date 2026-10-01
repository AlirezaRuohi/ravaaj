import MeDashboardClient from "./MeDashboardClient";
import AccountDataExportPortal from "./_components/AccountDataExportPortal";

type MePageSearchParams = Record<string, string | string[] | undefined>;

type MePageProps = {
  searchParams?: Promise<MePageSearchParams>;
};

function firstQueryValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function MePage({ searchParams }: MePageProps) {
  const params = (await searchParams) ?? {};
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
