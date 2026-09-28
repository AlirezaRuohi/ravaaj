import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

type Command = "create" | "close" | "backfilled";

function arg(name: string) {
  const prefix = `--${name}=`;
  const item = process.argv.find((value) => value.startsWith(prefix));
  return item ? item.slice(prefix.length).trim() : "";
}

function parsedDate(name: string): Date;
function parsedDate(name: string, required: false): Date | null;
function parsedDate(name: string, required = true): Date | null {
  const raw = arg(name);
  if (!raw && !required) return null;
  const value = new Date(raw);
  if (!raw || Number.isNaN(value.getTime())) {
    throw new Error(`--${name} must be an ISO timestamp.`);
  }
  return value;
}

function assertMaintenanceAccess() {
  if (process.env.ALLOW_PRODUCT_ANALYTICS_COVERAGE_MAINTENANCE !== "true") {
    throw new Error(
      "Coverage maintenance is disabled. Set ALLOW_PRODUCT_ANALYTICS_COVERAGE_MAINTENANCE=true explicitly.",
    );
  }
  const environment = process.env.PRODUCT_ANALYTICS_COVERAGE_ENV;
  if (!["isolated-staging", "production-manual"].includes(environment || "")) {
    throw new Error(
      "Set PRODUCT_ANALYTICS_COVERAGE_ENV=isolated-staging or production-manual.",
    );
  }
  return environment!;
}

async function createIncident(environment: string) {
  const reason = arg("reason");
  if (!["ingestion_error", "ingestion_disabled", "continuity_unknown"].includes(reason)) {
    throw new Error(
      "--reason must be ingestion_error, ingestion_disabled, or continuity_unknown.",
    );
  }
  const sourceKey = arg("source-key");
  if (!sourceKey) {
    throw new Error("--source-key is required so repeated execution is idempotent.");
  }
  const startedAt = parsedDate("started-at");
  const startUpperBoundAt = parsedDate("start-upper-bound-at", false);
  const endedAt = parsedDate("ended-at", false);
  const precision = arg("precision") || "exact";
  const certainty = arg("certainty") || "medium";
  const source = arg("source") || "operator";
  const evidenceText = arg("evidence");
  if (!evidenceText) throw new Error("--evidence is required.");

  const incident = await prisma.productAnalyticsCoverageIncident.upsert({
    where: { sourceKey },
    create: {
      scope: "browser_events",
      reason,
      status: endedAt ? "closed" : "open",
      startedAt,
      startUpperBoundAt,
      endedAt,
      startPrecision: precision,
      endPrecision: endedAt ? "external_evidence" : null,
      certainty,
      affectsCoverage: true,
      source,
      sourceKey,
      detectedAt: new Date(),
      resolvedAt: endedAt,
      evidence: {
        environment,
        evidence: evidenceText,
        createdBy: "product-analytics-coverage-maintenance",
      },
    },
    update: {},
  });

  console.log(
    JSON.stringify(
      {
        action: "create",
        id: incident.id,
        sourceKey: incident.sourceKey,
        status: incident.status,
        startedAt: incident.startedAt,
        endedAt: incident.endedAt,
        affectsCoverage: incident.affectsCoverage,
      },
      null,
      2,
    ),
  );
}

async function closeIncident(environment: string, backfilled: boolean) {
  const id = arg("id");
  if (!id) throw new Error("--id is required.");
  const evidenceText = arg("evidence");
  if (!evidenceText) throw new Error("--evidence is required.");
  const endedAt = backfilled ? null : parsedDate("ended-at");

  const current = await prisma.productAnalyticsCoverageIncident.findUnique({
    where: { id },
  });
  if (!current) throw new Error("Coverage incident not found.");

  const evidence =
    current.evidence && typeof current.evidence === "object" && !Array.isArray(current.evidence)
      ? current.evidence
      : {};

  const updated = await prisma.productAnalyticsCoverageIncident.update({
    where: { id },
    data: backfilled
      ? {
          status: "backfilled",
          affectsCoverage: false,
          resolvedAt: new Date(),
          evidence: {
            ...evidence,
            backfillResolution: {
              environment,
              evidence: evidenceText,
              recordedAt: new Date().toISOString(),
            },
          },
        }
      : {
          status: "closed",
          endedAt,
          endPrecision: arg("precision") || "external_evidence",
          resolvedAt: endedAt,
          evidence: {
            ...evidence,
            closeResolution: {
              environment,
              evidence: evidenceText,
              recordedAt: new Date().toISOString(),
            },
          },
        },
  });

  console.log(
    JSON.stringify(
      {
        action: backfilled ? "backfilled" : "close",
        id: updated.id,
        status: updated.status,
        startedAt: updated.startedAt,
        endedAt: updated.endedAt,
        affectsCoverage: updated.affectsCoverage,
      },
      null,
      2,
    ),
  );
}

async function main() {
  const environment = assertMaintenanceAccess();
  const command = process.argv[2] as Command | undefined;
  if (command === "create") return createIncident(environment);
  if (command === "close") return closeIncident(environment, false);
  if (command === "backfilled") return closeIncident(environment, true);
  throw new Error("Usage: coverage-maintenance <create|close|backfilled> [options]");
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
