import type { AdminSession } from "@/lib/auth/admin-auth";

/**
 * Do not make access dependent on a mutable or user-supplied email alone.
 * This is the immutable database ID verified against the production admin_users table.
 * Both the current DB-backed admin session and MFA are mandatory for any backup action.
 */
export const BACKUP_OWNER_ID = "cmr37pppd0000jifuwhacp13n";
export const BACKUP_OWNER_EMAIL = "rohialireza111@gmail.com";

export function isBackupOwner(session: Pick<AdminSession, "adminId" | "email" | "role" | "mustChangePassword"> | null | undefined) {
  return Boolean(session
    && session.adminId === BACKUP_OWNER_ID
    && session.email.trim().toLowerCase() === BACKUP_OWNER_EMAIL
    && session.role.trim().toLowerCase().replace(/[ -]/g, "_") === "super_admin"
    && !session.mustChangePassword);
}

export function canOperateBackups(session: Pick<AdminSession, "adminId" | "email" | "role" | "mustChangePassword" | "mfaEnabled"> | null | undefined) {
  return isBackupOwner(session) && session?.mfaEnabled === true;
}
