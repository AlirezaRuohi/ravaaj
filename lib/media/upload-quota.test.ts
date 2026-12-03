import assert from "node:assert/strict";
import test from "node:test";
import {
  MediaQuotaDeniedError,
  reserveMediaUploadQuotaInTransaction,
} from "./upload-quota";

type QuotaTransaction = Parameters<typeof reserveMediaUploadQuotaInTransaction>[0];

function fakeQuotaTransaction(options: {
  existingSystemFiles?: number;
  openUserUploads?: number;
  systemFileLimit?: number;
  userDayBytes?: number;
} = {}) {
  let aggregateCalls = 0;
  let countCalls = 0;
  let created = 0;
  const tx = {
    mediaQuotaLedger: {
      findUnique: async () => null,
      aggregate: async () => {
        const reservedBytes = aggregateCalls === 0 ? (options.userDayBytes ?? 0) : 0;
        aggregateCalls += 1;
        return { _sum: { reservedBytes } };
      },
      count: async () => {
        countCalls += 1;
        return countCalls === 1 ? (options.openUserUploads ?? 0) : (options.existingSystemFiles ?? 5);
      },
      create: async ({ data }: { data: {
        reservationKey: string;
        userId: string;
        ipHash: string;
        reservedBytes: number;
      } }) => {
        created += 1;
        return { id: "quota-test-1", ...data };
      },
    },
    mediaRuntimeConfig: {
      findUnique: async () => ({
        uploadsEnabled: true,
        dailySystemBytes: BigInt(20 * 1024 * 1024 * 1024),
        dailySystemFiles: options.systemFileLimit ?? 10_000,
        privateIncomingMaxBytes: BigInt(50 * 1024 * 1024 * 1024),
        // Legacy setting remains in persisted rows but must not block onboarding.
        newAccountDailyFiles: 5,
      }),
    },
  } as unknown as QuotaTransaction;
  return { tx, created: () => created };
}

const input = {
  reservationKey: "first-product-gallery-sixth-image",
  userId: "new-user",
  ipAddress: "127.0.0.1",
  bytes: 1024,
  now: new Date("2026-11-05T12:00:00.000Z"),
};

test("first product is not blocked after five successful uploads by legacy new-account file cap", async () => {
  const fake = fakeQuotaTransaction({ existingSystemFiles: 5 });
  const result = await reserveMediaUploadQuotaInTransaction(fake.tx, input);
  assert.equal(result.reused, false);
  assert.equal(result.reservation.userId, "new-user");
  assert.equal(fake.created(), 1);
});

test("system-wide daily file limit still protects uploads", async () => {
  const fake = fakeQuotaTransaction({ existingSystemFiles: 5, systemFileLimit: 5 });
  await assert.rejects(
    reserveMediaUploadQuotaInTransaction(fake.tx, input),
    (error: unknown) =>
      error instanceof MediaQuotaDeniedError && /سقف تعداد فایل روزانه سامانه/.test(error.message),
  );
  assert.equal(fake.created(), 0);
});

test("per-user daily byte quota still protects uploads", async () => {
  const fake = fakeQuotaTransaction({ userDayBytes: 200 * 1024 * 1024 });
  await assert.rejects(
    reserveMediaUploadQuotaInTransaction(fake.tx, input),
    (error: unknown) =>
      error instanceof MediaQuotaDeniedError && /سهمیه روزانه رسانه/.test(error.message),
  );
  assert.equal(fake.created(), 0);
});

test("an exhausted concurrent quota exposes a dedicated error code", async () => {
  const fake = fakeQuotaTransaction({ openUserUploads: Number.MAX_SAFE_INTEGER });
  await assert.rejects(
    reserveMediaUploadQuotaInTransaction(fake.tx, input),
    (error: unknown) => error instanceof MediaQuotaDeniedError
      && error.code === "open_upload_limit"
      && error.message === "سقف آپلود هم‌زمان پر شده",
  );
  assert.equal(fake.created(), 0);
});
