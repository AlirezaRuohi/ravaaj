import Header from "@/components/layout/Header";
import styles from "./PublicHeader.module.css";

// Public pages must stay cacheable. Session state is resolved by the shared
// client hook after hydration; reading cookies here would opt every public route
// into request-time rendering and make CDN/ISR ineffective.
function RavajHeader() {
  return <Header className={styles.publicHeader} />;
}

export default function PublicHeader() {
  return <RavajHeader />;
}
