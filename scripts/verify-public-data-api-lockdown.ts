import "dotenv/config";
import { Prisma } from "@prisma/client";
import { prisma } from "../lib/db/prisma";

type SecuritySnapshot = {
  currentRole: string;
  currentRoleBypassesRls: boolean;
  currentRoleOwnershipGaps: bigint;
  currentRoleSchemaUsage: boolean;
  currentRoleTableAccessGaps: bigint;
  tableCount: bigint;
  rlsEnabledCount: bigint;
  forcedRlsCount: bigint;
  anonSchemaUsage: boolean;
  authenticatedSchemaUsage: boolean;
  serviceRoleSchemaUsage: boolean;
  anonTableAccessCount: bigint;
  authenticatedTableAccessCount: bigint;
  serviceRoleTableAccessGaps: bigint;
  serviceRoleFunctionExecuteGaps: bigint;
  postgresDefaultAclLeaks: bigint;
};

async function main() {
  const [snapshot] = await prisma.$queryRaw<SecuritySnapshot[]>(Prisma.sql`
    SELECT
      current_user::text AS "currentRole",
      COALESCE((
        SELECT role.rolbypassrls OR role.rolsuper
        FROM pg_roles AS role
        WHERE role.rolname = current_user
      ), false) AS "currentRoleBypassesRls",
      (
        SELECT count(*)::bigint
        FROM pg_class AS owned
        JOIN pg_namespace AS owned_schema ON owned_schema.oid = owned.relnamespace
        WHERE owned_schema.nspname = 'public'
          AND owned.relkind IN ('r', 'p')
          AND owned.relowner <> (
            SELECT oid FROM pg_roles WHERE rolname = current_user
          )
      ) AS "currentRoleOwnershipGaps",
      has_schema_privilege(current_user, 'public', 'USAGE') AS "currentRoleSchemaUsage",
      count(*) FILTER (WHERE NOT (
        has_table_privilege(current_user, c.oid, 'SELECT')
        AND has_table_privilege(current_user, c.oid, 'INSERT')
        AND has_table_privilege(current_user, c.oid, 'UPDATE')
        AND has_table_privilege(current_user, c.oid, 'DELETE')
      ))::bigint AS "currentRoleTableAccessGaps",
      count(*)::bigint AS "tableCount",
      count(*) FILTER (WHERE c.relrowsecurity)::bigint AS "rlsEnabledCount",
      count(*) FILTER (WHERE c.relforcerowsecurity)::bigint AS "forcedRlsCount",
      has_schema_privilege('anon', 'public', 'USAGE') AS "anonSchemaUsage",
      has_schema_privilege('authenticated', 'public', 'USAGE') AS "authenticatedSchemaUsage",
      has_schema_privilege('service_role', 'public', 'USAGE') AS "serviceRoleSchemaUsage",
      count(*) FILTER (WHERE
        has_table_privilege('anon', c.oid, 'SELECT')
        OR has_table_privilege('anon', c.oid, 'INSERT')
        OR has_table_privilege('anon', c.oid, 'UPDATE')
        OR has_table_privilege('anon', c.oid, 'DELETE')
      )::bigint AS "anonTableAccessCount",
      count(*) FILTER (WHERE
        has_table_privilege('authenticated', c.oid, 'SELECT')
        OR has_table_privilege('authenticated', c.oid, 'INSERT')
        OR has_table_privilege('authenticated', c.oid, 'UPDATE')
        OR has_table_privilege('authenticated', c.oid, 'DELETE')
      )::bigint AS "authenticatedTableAccessCount",
      count(*) FILTER (WHERE NOT (
        has_table_privilege('service_role', c.oid, 'SELECT')
        AND has_table_privilege('service_role', c.oid, 'INSERT')
        AND has_table_privilege('service_role', c.oid, 'UPDATE')
        AND has_table_privilege('service_role', c.oid, 'DELETE')
      ))::bigint AS "serviceRoleTableAccessGaps",
      (
        SELECT count(*)::bigint
        FROM pg_proc AS fn
        JOIN pg_namespace AS fn_schema ON fn_schema.oid = fn.pronamespace
        WHERE fn_schema.nspname = 'public'
          AND NOT has_function_privilege('service_role', fn.oid, 'EXECUTE')
      ) AS "serviceRoleFunctionExecuteGaps",
      (
        SELECT count(*)::bigint
        FROM pg_default_acl AS defaults
        CROSS JOIN LATERAL aclexplode(defaults.defaclacl) AS grant_entry
        WHERE defaults.defaclnamespace = 'public'::regnamespace
          AND defaults.defaclrole = (SELECT oid FROM pg_roles WHERE rolname = 'postgres')
          AND grant_entry.grantee IN (
            0,
            (SELECT oid FROM pg_roles WHERE rolname = 'anon'),
            (SELECT oid FROM pg_roles WHERE rolname = 'authenticated')
          )
      ) AS "postgresDefaultAclLeaks"
    FROM pg_class AS c
    JOIN pg_namespace AS n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relkind IN ('r', 'p')
  `);

  if (!snapshot) throw new Error("Security verification returned no database snapshot.");

  const serverRoleCanSafelyUseRls =
    snapshot.currentRoleBypassesRls || snapshot.currentRoleOwnershipGaps === BigInt(0);

  const checks = {
    publicTablesExist: snapshot.tableCount > BigInt(0),
    rlsEnabledOnEveryPublicTable: snapshot.rlsEnabledCount === snapshot.tableCount,
    noForcedRls: snapshot.forcedRlsCount === BigInt(0),
    anonymousSchemaAccessBlocked: !snapshot.anonSchemaUsage,
    authenticatedSchemaAccessBlocked: !snapshot.authenticatedSchemaUsage,
    anonymousTableAccessBlocked: snapshot.anonTableAccessCount === BigInt(0),
    authenticatedTableAccessBlocked: snapshot.authenticatedTableAccessCount === BigInt(0),
    trustedServerSchemaAccessPreserved: snapshot.currentRoleSchemaUsage && snapshot.serviceRoleSchemaUsage,
    trustedServerRoleCanUseRls: serverRoleCanSafelyUseRls,
    currentPrismaTableAccessPreserved: snapshot.currentRoleTableAccessGaps === BigInt(0),
    serviceRoleTableAccessPreserved: snapshot.serviceRoleTableAccessGaps === BigInt(0),
    serviceRoleFunctionAccessPreserved: snapshot.serviceRoleFunctionExecuteGaps === BigInt(0),
    postgresFutureDefaultsLocked: snapshot.postgresDefaultAclLeaks === BigInt(0),
  };

  const report = {
    ok: Object.values(checks).every(Boolean),
    currentRole: snapshot.currentRole,
    publicTables: Number(snapshot.tableCount),
    rlsEnabled: Number(snapshot.rlsEnabledCount),
    checks,
  };

  console.log(JSON.stringify(report, null, 2));
  if (!report.ok) {
    throw new Error("Public Data API lockdown verification failed; Production deployment must stop.");
  }
}

main()
  .catch((error) => {
    console.error("Public Data API lockdown verification failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
