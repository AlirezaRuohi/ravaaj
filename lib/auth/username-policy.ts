export const USERNAME_MIN_LENGTH = 3;
export const USERNAME_MAX_LENGTH = 24;

const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,24}$/;
const USERNAME_LETTER_PATTERN = /[a-zA-Z]/;

export type UsernameValidationResult =
  | { ok: true; username: string | null }
  | { ok: false; message: string };

export const USERNAME_POLICY_MESSAGE =
  "نام کاربری باید ۳ تا ۲۴ کاراکتر، فقط شامل حروف انگلیسی، عدد یا _ باشد و حداقل یک حرف انگلیسی داشته باشد.";

export function normalizeUsername(value: unknown) {
  return typeof value === "string" ? value.normalize("NFKC").trim() : "";
}

export function validateUsernamePolicy(
  value: unknown,
  options: { optional?: boolean } = {},
): UsernameValidationResult {
  const username = normalizeUsername(value);
  if (!username) {
    return options.optional !== false
      ? { ok: true, username: null }
      : { ok: false, message: "نام کاربری را وارد کن." };
  }

  if (
    !USERNAME_PATTERN.test(username) ||
    !USERNAME_LETTER_PATTERN.test(username)
  ) {
    return { ok: false, message: USERNAME_POLICY_MESSAGE };
  }

  return { ok: true, username };
}

// Existing public-profile URL eligibility is intentionally broader than new
// username registration. Keep older accounts published without a retroactive block.
export function isPublicProfileUsernameReady(value: unknown): value is string {
  return typeof value === "string" && USERNAME_PATTERN.test(value);
}
