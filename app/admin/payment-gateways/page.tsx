import { PaymentGatewaysAdminClient } from "../_components/PaymentGatewaysAdminClient";
import Phase71PaymentSettings from "../_components/Phase71PaymentSettings";
export default function PaymentGatewaysPage() {
  return <div className="space-y-6"><Phase71PaymentSettings /><PaymentGatewaysAdminClient /></div>;
}
