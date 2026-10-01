import type { ReactNode } from "react";

type IdentityManagementPanelProps = {
  displayName?: string;
  description?: string;
  logoPreview?: ReactNode;
};

export function IdentityManagementPanel({
  displayName,
  description,
  logoPreview,
}: IdentityManagementPanelProps) {
  return (
    <section aria-label="identity-management-panel">
      <div>
        {logoPreview}
      </div>

      <div>
        <h2>{displayName || "Public identity"}</h2>
        <p>{description || "Manage your public maker identity."}</p>
      </div>
    </section>
  );
}
