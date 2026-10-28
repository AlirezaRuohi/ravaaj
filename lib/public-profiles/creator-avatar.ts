import { normalizePublicAvatarRef } from "@/lib/public-profiles/validation";

export function resolveCreatorAvatar(input: {
  identityComplete: boolean;
  personProfileVisible: boolean;
  followAccountIdentity: boolean;
  publicProfileAvatar?: string | null;
  accountAvatar?: string | null;
  workspaceAvatar?: string | null;
}) {
  if (!input.identityComplete) return null;
  const publicAvatar = input.personProfileVisible
    ? input.followAccountIdentity
      ? normalizePublicAvatarRef(input.accountAvatar) || normalizePublicAvatarRef(input.publicProfileAvatar)
      : normalizePublicAvatarRef(input.publicProfileAvatar)
    : null;
  return publicAvatar || normalizePublicAvatarRef(input.workspaceAvatar);
}
