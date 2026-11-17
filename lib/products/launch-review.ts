/**
 * A creator's requested date is only a proposal. Upcoming listings may expose
 * an unpublished product only after a privileged admin schedules its launch.
 */
export type ProductLaunchDecision = "scheduled" | "immediate";

export function readRequestedLaunchDate(metadata: Record<string, unknown>): Date | null {
  const value = metadata.requestedLaunchAt || metadata.launchAt;
  if (typeof value !== "string" || !value.trim()) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

export function isAdminApprovedScheduledLaunch(
  status: string,
  metadata: Record<string, unknown>,
  now = new Date(),
): boolean {
  if (status !== "pending_review" || metadata.launchDecision !== "scheduled") return false;
  if (typeof metadata.scheduledApprovalAt !== "string") return false;
  const due = new Date(metadata.scheduledApprovalAt);
  const launch = typeof metadata.launchAt === "string" ? new Date(metadata.launchAt) : null;
  return Number.isFinite(due.getTime())
    && Boolean(launch && Number.isFinite(launch.getTime()))
    && due.getTime() === launch?.getTime()
    && due.getTime() > now.getTime();
}
