import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SWAGGER_PATH = "/api-reference/user";
export const SWAGGER_COOKIE = "rawag_swagger_session";
export const SWAGGER_SESSION_SECONDS = 6 * 60 * 60;

type Config = { username: string; password: string; sessionSecret: string };

export function swaggerConfig(): Config | null {
  const username = process.env.RAWAG_SWAGGER_USERNAME?.trim() ?? "";
  const password = process.env.RAWAG_SWAGGER_PASSWORD ?? "";
  const sessionSecret = process.env.RAWAG_SWAGGER_SESSION_SECRET ?? "";
  if (!/^[A-Za-z0-9][A-Za-z0-9_.-]{2,63}$/.test(username)
      || password.length < 24 || sessionSecret.length < 32
      || username === password || password === sessionSecret) return null;
  return { username, password, sessionSecret };
}

function safeEqual(left: string, right: string) {
  const a = createHash("sha256").update(left).digest();
  const b = createHash("sha256").update(right).digest();
  return timingSafeEqual(a, b);
}

export function checkSwaggerPassword(username: string, password: string, config: Config) {
  const usernameMatches = safeEqual(username, config.username);
  const passwordMatches = safeEqual(password, config.password);
  return usernameMatches && passwordMatches;
}

function sign(expires: number, config: Config) {
  const fingerprint = createHash("sha256").update(config.password).digest("hex");
  return createHmac("sha256", config.sessionSecret)
    .update("rawag-swagger:v1:")
    .update(config.username)
    .update(":")
    .update(fingerprint)
    .update(":")
    .update(String(expires))
    .digest("hex");
}

export function createSwaggerSession(config: Config, now = Date.now()) {
  const expires = Math.floor(now / 1000) + SWAGGER_SESSION_SECONDS;
  return "v1." + expires + "." + sign(expires, config);
}

export function validSwaggerSession(session: string | undefined, config: Config, now = Date.now()) {
  if (!session) return false;
  const match = /^v1\.(\d{10})\.([a-f0-9]{64})$/.exec(session);
  if (!match) return false;
  const expires = Number(match[1]);
  const current = Math.floor(now / 1000);
  if (expires <= current || expires > current + SWAGGER_SESSION_SECONDS) return false;
  return safeEqual(match[2], sign(expires, config));
}

export function swaggerSecurityHeaders(extra: Record<string, string> = {}) {
  return {
    "Cache-Control": "private, no-store, max-age=0, must-revalidate",
    "Pragma": "no-cache",
    "X-Robots-Tag": "noindex, nofollow, noarchive",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    ...extra,
  };
}
