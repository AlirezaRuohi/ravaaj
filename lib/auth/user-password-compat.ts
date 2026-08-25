import { prisma } from "@/lib/db/prisma";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";

export type UserPasswordCredentialSnapshot = {
  passwordHash: string;
  mustChangePassword: boolean;
  temporaryExpiresAt: Date | null;
};

export type UserPasswordCredentialState = {
  /** `false` only when the optional credential table/columns are still missing. */
  schemaReady: boolean;
  hasPassword: boolean;
  mustChangePassword: boolean;
  changedAt: Date | null;
};

/**
 * The account settings card has to tell "this account never set a password"
 * apart from "the credential table is not deployed yet" — the first offers
 * تعیین رمز, the second can only ask the operator to run the migration.
 */
export async function readUserPasswordCredentialState(userId: string): Promise<UserPasswordCredentialState> {
  try {
    const credential = await prisma.userPasswordCredential.findUnique({
      where: { userId },
      select: { mustChangePassword: true, changedAt: true },
    });
    return {
      schemaReady: true,
      hasPassword: Boolean(credential),
      mustChangePassword: credential?.mustChangePassword ?? false,
      changedAt: credential?.changedAt ?? null,
    };
  } catch (error) {
    if (!isDatabaseSchemaDriftError(error)) throw error;
    return { schemaReady: false, hasPassword: false, mustChangePassword: false, changedAt: null };
  }
}

/**
 * Password credentials are an optional rollout feature. A legacy database
 * without the table/columns must behave exactly like a user without a
 * password credential, so OTP sessions and `/api/auth/me` remain available.
 */
export async function findUserPasswordCredential(userId: string): Promise<UserPasswordCredentialSnapshot | null> {
  try {
    return await prisma.userPasswordCredential.findUnique({
      where: { userId },
      select: {
        passwordHash: true,
        mustChangePassword: true,
        temporaryExpiresAt: true,
      },
    });
  } catch (error) {
    if (!isDatabaseSchemaDriftError(error)) throw error;
    console.warn("Optional user password credential schema is unavailable", {
      userId,
      code: typeof error === "object" && error !== null && "code" in error
        ? String((error as { code?: unknown }).code ?? "")
        : undefined,
    });
    return null;
  }
}
