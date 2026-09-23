export const USER_PASSWORD_MIN_LENGTH = 8;
export const USER_PASSWORD_MAX_LENGTH = 128;

export const PASSWORD_POLICY_HINT =
  "حداقل ۸ کاراکتر و شامل حرف کوچک، حرف بزرگ، عدد و کاراکتر ویژه.";

export type PasswordPolicyResult =
  | { ok: true; password: string }
  | { ok: false; message: string };

/** One password policy for users, admins, recovery, and admin-assisted resets. */
export function validatePasswordPolicy(value: unknown): PasswordPolicyResult {
  if (typeof value !== "string") {
    return { ok: false, message: "رمز عبور معتبر نیست." };
  }

  const password = value.normalize("NFKC");
  if (password.length < USER_PASSWORD_MIN_LENGTH) {
    return { ok: false, message: `رمز جدید باید حداقل ${USER_PASSWORD_MIN_LENGTH} کاراکتر داشته باشد.` };
  }
  if (password.length > USER_PASSWORD_MAX_LENGTH) {
    return { ok: false, message: `رمز جدید نباید بیشتر از ${USER_PASSWORD_MAX_LENGTH} کاراکتر داشته باشد.` };
  }

  const hasLowercase = /\p{Ll}/u.test(password);
  const hasUppercase = /\p{Lu}/u.test(password);
  const hasNumber = /\p{N}/u.test(password);
  const hasSpecial = /[^\p{L}\p{N}\s]/u.test(password);
  if (!hasLowercase || !hasUppercase || !hasNumber || !hasSpecial) {
    return {
      ok: false,
      message: "رمز جدید باید حداقل یک حرف کوچک، یک حرف بزرگ، یک عدد و یک کاراکتر ویژه داشته باشد.",
    };
  }

  return { ok: true, password };
}
