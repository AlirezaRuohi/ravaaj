import { CommunicationsOperationsClient } from "../_components/CommunicationsOperationsClient";
import { NotificationPhase2AdminPanel } from "../_components/NotificationPhase2AdminPanel";

export default function Page() {
  return <div className="space-y-6"><NotificationPhase2AdminPanel /><CommunicationsOperationsClient /></div>;
}
