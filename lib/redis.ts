import Redis from "ioredis";

// Singleton — one shared ioredis connection across hot reloads / route handlers.
const globalForRedis = globalThis as unknown as { redis?: Redis };

function createClient() {
  const configuredUrl = process.env.REDIS_URL?.trim();
  const isProductionRuntime = process.env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build";
  if (!configuredUrl && isProductionRuntime) {
    throw new Error("REDIS_URL must be configured in production; sessions and OTP cannot use localhost.");
  }
  const client = new Redis(configuredUrl || "redis://localhost:6379", {
    maxRetriesPerRequest: 3,
    // Connect on first command so the build/prerender step doesn't open sockets.
    lazyConnect: true,
  });
  // Avoid crashing on transient connection errors (logged in dev only).
  client.on("error", (err) => {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[redis]", err.message);
    }
  });
  return client;
}

export const redis = globalForRedis.redis ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForRedis.redis = redis;
}
