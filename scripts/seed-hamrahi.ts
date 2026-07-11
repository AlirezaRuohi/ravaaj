// Kept as a compatibility command. Campaigns are no longer seeded from a
// second static source; this command only reconciles lifecycle/cached totals.
import { prisma } from "@/lib/db/prisma";
import { runCampaignLifecycle } from "@/lib/data/campaign-lifecycle";

runCampaignLifecycle()
  .then((result) => console.log("campaign lifecycle reconciled", result))
  .finally(() => prisma.$disconnect());
