export const USER_PASSWORD_MIN_LENGTH = 8;
export const USER_PASSWORD_MAX_LENGTH = 128;

export type PasswordPolicyResult =
  | { ok: true; password: string }
  | { ok: false; message: string };

/** The same policy is used by user login credentials and the admin reset form. */
export function validatePasswordPolicy(value: unknown): PasswordPolicyResult {
  if (typeof value !== "string") {
    return { ok: false, message: "رمز عبور معتبر نیست." };
  }

  const password = value.normalize("NFKC");
  if (password.length < USER_PASSWORD_MIN_LENGTH) {
    return { ok: false, message: `رمز جدید باید حداقل ${USER_PASSWORD_MIN_LENGTH} کاراکتر داشته باشد؛ تعداد کاراکترهای واردشده کمتر از حد مجاز است.` };
  }
  if (password.length > USER_PASSWORD_MAX_LENGTH) {
    return { ok: false, message: `رمز جدید نباید بیشتر از ${USER_PASSWORD_MAX_LENGTH} کاراکتر داشته باشد.` };
  }
  if (!/\p{L}/u.test(password) || !/\p{N}/u.test(password)) {
    return { ok: false, message: "رمز جدید باید حداقل یک حرف و یک عدد داشته باشد؛ لطفاً ترکیب رمز را بررسی کنید." };
  }

  return { ok: true, password };
}
