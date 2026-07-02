-- AlterTable
ALTER TABLE "users" ADD COLUMN     "riskLevel" "RiskLevel" NOT NULL DEFAULT 'low',
ADD COLUMN     "status" TEXT NOT NULL DEFAULT 'active';
