import { isIP } from "node:net";
import { randomUUID } from "node:crypto";

export const ACTIVITY_RETENTION_DAYS = 30;
export const VOTE_BURST_MIN_USERS = 3;
export const VOTE_BURST_WINDOW_MINUTES = 60;
export const VOTE_BURST_MAX_ACCOUNT_HOURS = 24;

export function securityRequestContext(request: Request, isRailway: boolean) {
  const edgeId = isRailway ? request.headers.get("x-railway-request-id")?.trim() : null;
  if (!edgeId || !/^[\w-]{8,100}$/.test(edgeId)) {
    return { requestId: randomUUID(), ipAddress: null };
  }
  const ip = request.headers.get("x-real-ip")?.trim();
  return { requestId: edgeId, ipAddress: ip && isIP(ip) ? ip : null };
}
