import crypto from "crypto";

export type UserRole = "maker" | "explorer" | "both";

export type MockUser = {
  id: string;
  phone: string;
  name: string | null;
  username: string | null;
  role: UserRole | null;
  profileCompleted: boolean;
  createdAt: string;
  updatedAt: string;
};

export type OtpRecord = {
  phone: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
};

const DEV_FIXED_OTP = "12345";
const OTP_TTL_MS = 5 * 60 * 1000;
const MAX_ATTEMPTS = 5;

type Store = {
  users: Map<string, MockUser>;
  otps: Map<string, OtpRecord>;
};

const globalForAuth = globalThis as typeof globalThis & {
  __ravajAuthStore?: Store;
};

export const authStore: Store =
  globalForAuth.__ravajAuthStore ??
  (globalForAuth.__ravajAuthStore = {
    users: new Map<string, MockUser>(),
    otps: new Map<string, OtpRecord>(),
  });

const registeredCompletedPhone = "09123456789";

if (!authStore.users.has(registeredCompletedPhone)) {
  authStore.users.set(registeredCompletedPhone, {
    id: "user_registered_completed",
    phone: registeredCompletedPhone,
    name: "کاربر رواج",
    username: "ravaj_user",
    role: "explorer",
    profileCompleted: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });
}

export function hashValue(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function createOtpForPhone(phone: string) {
  const code = DEV_FIXED_OTP;

  authStore.otps.set(phone, {
    phone,
    codeHash: hashValue(code),
    expiresAt: Date.now() + OTP_TTL_MS,
    attempts: 0,
  });

  return {
    code,
    expiresIn: Math.floor(OTP_TTL_MS / 1000),
  };
}

export function verifyOtpForPhone(phone: string, code: string) {
  const otp = authStore.otps.get(phone);

  if (!otp) {
    return {
      ok: false as const,
      message: "کد تایید پیدا نشد. لطفاً دوباره کد بگیر.",
    };
  }

  if (Date.now() > otp.expiresAt) {
    authStore.otps.delete(phone);

    return {
      ok: false as const,
      message: "زمان کد تایید تمام شده. لطفاً دوباره کد بگیر.",
    };
  }

  if (otp.attempts >= MAX_ATTEMPTS) {
    authStore.otps.delete(phone);

    return {
      ok: false as const,
      message: "تعداد تلاش‌ها زیاد شد. لطفاً دوباره کد بگیر.",
    };
  }

  otp.attempts += 1;

  if (otp.codeHash !== hashValue(code)) {
    return {
      ok: false as const,
      message: "کد واردشده درست نیست.",
    };
  }

  authStore.otps.delete(phone);

  return {
    ok: true as const,
  };
}

export function findOrCreateUserByPhone(phone: string) {
  const existingUser = authStore.users.get(phone);

  if (existingUser) {
    return {
      user: existingUser,
      isNewUser: false,
    };
  }

  const now = new Date().toISOString();

  const user: MockUser = {
    id: crypto.randomUUID(),
    phone,
    name: null,
    username: null,
    role: null,
    profileCompleted: false,
    createdAt: now,
    updatedAt: now,
  };

  authStore.users.set(phone, user);

  return {
    user,
    isNewUser: true,
  };
}

export function updateUserProfile(
  phone: string,
  data: {
    name: string;
    username?: string;
    role: UserRole;
  }
) {
  const user = authStore.users.get(phone);

  if (!user) {
    return null;
  }

  const updatedUser: MockUser = {
    ...user,
    name: data.name,
    username: data.username || null,
    role: data.role,
    profileCompleted: true,
    updatedAt: new Date().toISOString(),
  };

  authStore.users.set(phone, updatedUser);

  return updatedUser;
}
