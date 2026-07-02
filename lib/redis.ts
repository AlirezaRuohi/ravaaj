import Redis from "ioredis";

// Singleton — one shared ioredis connection across hot reloads / route handlers.
const globalForRedis = globalThis as unknown as { redis?: Redis };

function createClient() {
  const client = new Redis(process.env.REDIS_URL ?? "redis://localhost:6379", {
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
