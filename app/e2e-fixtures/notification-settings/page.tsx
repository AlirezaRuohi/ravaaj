import { notFound } from "next/navigation";
import AccountDashboardPanel from "@/app/(dashboard)/me/_components/AccountDashboardPanel";
import { NotificationSettingsDashboardPanel } from "@/app/(dashboard)/me/_components/NotificationCenterPanel";
import { NotificationSettingsV2Panel } from "@/components/notifications/NotificationSettingsV2Panel";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import LegacyNotificationNavigationFixture from "./LegacyNotificationNavigationFixture";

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
  const panel = panelParam === "account"
    ? "account"
    : panelParam === "legacy"
      ? "legacy"
      : panelParam === "admin"
        ? "admin"
        : "notifications";

  const content = panel === "account"
    ? <AccountDashboardPanel />
    : panel === "legacy"
      ? <LegacyNotificationNavigationFixture />
      : panel === "admin"
        ? <NotificationSettingsV2Panel scope="admin" />
        : <NotificationSettingsDashboardPanel />;

  return (
    <DashboardShell>
      <div data-testid="notification-settings-fixture" className="min-w-0">
        {content}
      </div>
    </DashboardShell>
  );
}
