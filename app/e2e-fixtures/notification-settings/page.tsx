import { notFound } from "next/navigation";
import AccountDashboardPanel from "@/app/(dashboard)/me/_components/AccountDashboardPanel";
import { NotificationsDashboardPanel, NotificationSettingsDashboardPanel } from "@/app/(dashboard)/me/_components/NotificationCenterPanel";
import LegacyNotificationNavigationFixture from "./LegacyNotificationNavigationFixture";
import { DashboardShell } from "@/components/dashboard/DashboardShell";

export const dynamic = "force-dynamic";

type Props = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function NotificationSettingsFixturePage({ searchParams }: Props) {
  if (process.env.DASHBOARD_MOBILE_E2E_FIXTURE_ENABLED !== "true") notFound();
  const params = (await searchParams) ?? {};
  const panelParam = first(params.panel);
  const panel = panelParam === "account" ? "account" : panelParam === "legacy" ? "legacy" : panelParam === "inbox" ? "inbox" : "notifications";

  return (
    <main
      dir="rtl"
      data-testid="notification-settings-fixture"
      className="min-h-screen overflow-x-hidden bg-[#fbf9ff] p-3 text-slate-950 sm:p-6 [font-family:var(--font-vazirmatn),var(--font-iransans),Tahoma,sans-serif]"
    >
      {panel === "legacy" ? (
        <div className="mx-auto w-full max-w-[1180px] min-w-0">
          <LegacyNotificationNavigationFixture />
        </div>
      ) : (
        <DashboardShell>
          {panel === "account" ? <AccountDashboardPanel /> : panel === "inbox" ? <NotificationsDashboardPanel /> : <NotificationSettingsDashboardPanel />}
        </DashboardShell>
      )}
    </main>
  );
}
