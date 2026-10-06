"use client";

import { useEffect, useState } from "react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { normalizeLegacyNotificationSettingsParams } from "@/lib/notifications/dashboard-settings-navigation";

export default function LegacyNotificationNavigationFixture() {
  const [snapshot, setSnapshot] = useState({ view: "", workspace: "", accountTab: "" });

  useEffect(() => {
    const sync = () => {
      const url = new URL(window.location.href);
      const normalized = normalizeLegacyNotificationSettingsParams(url.searchParams);
      if (normalized.redirected) {
        const query = normalized.params.toString();
        window.history.replaceState(
          window.history.state,
          "",
          `${url.pathname}${query ? `?${query}` : ""}${url.hash}`,
        );
      }
      setSnapshot({
        view: normalized.params.get("view") ?? "",
        workspace: normalized.params.get("workspace") ?? "",
        accountTab: normalized.params.get("accountTab") ?? "",
      });
    };

    const cancel = scheduleEffectTask(sync);
    window.addEventListener("popstate", sync);
    return () => {
      cancel();
      window.removeEventListener("popstate", sync);
    };
  }, []);

  return (
    <section data-testid="legacy-navigation-fixture" className="rounded-2xl border border-violet-100 bg-white p-4">
      <p data-testid="legacy-view">{snapshot.view}</p>
      <p data-testid="legacy-workspace">{snapshot.workspace}</p>
      <p data-testid="legacy-account-tab">{snapshot.accountTab}</p>
    </section>
  );
}
