function isRailwayHost(hostname) {
  const host = String(hostname || "").trim().toLowerCase();
  return (
    host === "railway.internal" ||
    host.endsWith(".railway.internal") ||
    host === "railway.app" ||
    host.endsWith(".railway.app") ||
    host === "rlwy.net" ||
    host.endsWith(".rlwy.net")
  );
}

function checkedHost(name, value) {
  if (!value) return null;
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${name} is not a valid database URL.`);
  }
  if (isRailwayHost(parsed.hostname)) {
    throw new Error(
      `${name} points to Railway (${parsed.hostname}). Rawag Production is not allowed to use Railway as an application database.`,
    );
  }
  return parsed.hostname;
}

if (process.env.VERCEL_ENV !== "production") {
  console.log("Production database-provider guard skipped outside Vercel Production.");
  process.exit(0);
}

const databaseHost = checkedHost("DATABASE_URL", process.env.DATABASE_URL);
const directHost = checkedHost("DIRECT_URL", process.env.DIRECT_URL);

if (!databaseHost || !directHost) {
  throw new Error("DATABASE_URL and DIRECT_URL are required for the Production database-provider guard.");
}

console.log(
  JSON.stringify({
    ok: true,
    guard: "production-database-provider",
    databaseHost,
    directHost,
    railwayBlocked: true,
  }),
);
