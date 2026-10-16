import "server-only";
import { prisma } from "@/lib/db/prisma";

const ENTITY = "rawag_preview_public_mirror";
export type PreviewMirrorKind = "products" | "needs" | "hamrahi" | "launches";

export async function readPreviewPublicMirror<T>(kind: PreviewMirrorKind): Promise<T | null> {
  if (process.env.VERCEL_ENV !== "preview" ||
      process.env.VERCEL_GIT_COMMIT_REF !== "feat/rawag-phase11-release-go-no-go-20261016") {
    return null;
  }
  try {
    const record = await prisma.adminRecord.findUnique({
      where: { entity_recordId: { entity: ENTITY, recordId: kind } },
      select: { data: true },
    });
    const raw = record?.data;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    const container = raw as Record<string, unknown>;
    if (container.source !== "public-api" || !container.payload || typeof container.payload !== "object"
        || Array.isArray(container.payload)) return null;
    const value = container.payload as Record<string, unknown>;
    const collectionKey = kind === "hamrahi" ? "items" : kind;
    if (!Array.isArray(value[collectionKey])) return null;
    return value as T;
  } catch (error) {
    console.error("[preview-public-mirror] read failed", kind, error instanceof Error ? error.name : "unknown");
    return null;
  }
}
