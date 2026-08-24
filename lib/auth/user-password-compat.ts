import { prisma } from "@/lib/db/prisma";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";

export type UserPasswordCredentialSnapshot = {
  passwordHash: string;
  mustChangePassword: boolean;
  temporaryExpiresAt: Date | null;
};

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
