export type PostLoginState = {
  next: "password-change" | "complete-profile" | "me";
  redirectTo: "/auth/password/change" | "/complete-profile" | "/me";
};

export function resolvePostLoginState(input: {
  profileCompleted: boolean;
  mustChangePassword?: boolean | null;
}): PostLoginState {
  if (input.mustChangePassword) {
    return { next: "password-change", redirectTo: "/auth/password/change" };
  }
  if (!input.profileCompleted) {
    return { next: "complete-profile", redirectTo: "/complete-profile" };
  }
  return { next: "me", redirectTo: "/me" };
}
