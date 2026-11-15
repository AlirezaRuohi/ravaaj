import { SiteNoticeAdminPanel } from "../_components/SiteNoticeAdminPanel";
import { DirectUserMessageAdminPanel } from "../_components/DirectUserMessageAdminPanel";
import { CommunicationsOperationsClient } from "../_components/CommunicationsOperationsClient";
import { NotificationPhase2AdminPanel } from "../_components/NotificationPhase2AdminPanel";
import { NotificationPhase4AdminPanel } from "../_components/NotificationPhase4AdminPanel";
import { NotificationPhase5ReadinessPanel } from "../_components/NotificationPhase5ReadinessPanel";

export default function Page() {
  return <div className="space-y-6"><SiteNoticeAdminPanel /><DirectUserMessageAdminPanel /><NotificationPhase5ReadinessPanel /><NotificationPhase4AdminPanel /><NotificationPhase2AdminPanel /><CommunicationsOperationsClient /></div>;
}
