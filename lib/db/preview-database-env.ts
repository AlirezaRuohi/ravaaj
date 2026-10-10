type Environment = {
  [key: string]: string | undefined;
  VERCEL_ENV?: string;
  RAWAG_BETA_USE_SHARED_DATABASE?: string;
  DATABASE_URL?: string;
  POSTGRES_PRISMA_URL?: string;
};

export function configureSharedPreviewDatabase(env: Environment): boolean {
  if (env.VERCEL_ENV !== "preview" || env.RAWAG_BETA_USE_SHARED_DATABASE !== "true") {
    return false;
  }
  if (env.DATABASE_URL?.trim()) return false;
  const url = env.POSTGRES_PRISMA_URL?.trim();
  if (!url) return false;
  env.DATABASE_URL = url;
  return true;
}
