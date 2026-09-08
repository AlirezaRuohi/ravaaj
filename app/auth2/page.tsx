import AuthFlowClient from "@/components/auth/AuthFlowClient";
import { isEmailLoginEnabled } from "@/lib/config/email-features";

// Legacy URL compatibility only. The implementation source of truth lives in components/auth/AuthFlowClient.
export default function Auth2Page() {
  return <AuthFlowClient emailEnabled={isEmailLoginEnabled()} />;
}
