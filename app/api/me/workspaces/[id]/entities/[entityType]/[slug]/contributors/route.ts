import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import {
  ENTITY_CONTRIBUTOR_ROLE_SUGGESTIONS,
  PUBLIC_ENTITY_TYPES,
  type PublicEntityType,
} from "@/lib/public-profiles/entity-contributors";
import {
  getManagedEntityContributorState,
  setManagedEntityContributors,
} from "@/lib/workspaces/entity-contributors";
import { withWorkspaceErrors } from "@/lib/workspaces/errors";

export const dynamic = "force-dynamic";

function parseEntityType(value: string): PublicEntityType | null {
  return PUBLIC_ENTITY_TYPES.includes(value as PublicEntityType)
    ? value as PublicEntityType
    : null;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; entityType: string; slug: string }> },
) {
  return withWorkspaceErrors(
    "app/api/me/workspaces/[id]/entities/[entityType]/[slug]/contributors/route.ts:GET",
    "دریافت همکاران محتوا",
    async () => {
      const userId = await getSessionUserId();
      if (!userId) return NextResponse.json({ message: "ابتدا وارد رواج شو." }, { status: 401 });
      const { id, entityType: rawEntityType, slug } = await params;
      const entityType = parseEntityType(rawEntityType);
      if (!entityType) return NextResponse.json({ message: "نوع محتوا معتبر نیست." }, { status: 400 });

      const state = await getManagedEntityContributorState({
        actorUserId: userId,
        workspaceId: id,
        entityType,
        entitySlug: slug,
      });
      return NextResponse.json(
        { ...state, roleSuggestions: ENTITY_CONTRIBUTOR_ROLE_SUGGESTIONS },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    },
  );
}

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string; entityType: string; slug: string }> },
) {
  return withWorkspaceErrors(
    "app/api/me/workspaces/[id]/entities/[entityType]/[slug]/contributors/route.ts:PUT",
    "ثبت همکاران محتوا",
    async () => {
      if (!isSameOriginMutation(request)) {
        return NextResponse.json({ message: "Origin درخواست معتبر نیست." }, { status: 403 });
      }
      const userId = await getSessionUserId();
      if (!userId) return NextResponse.json({ message: "ابتدا وارد رواج شو." }, { status: 401 });
      const rateLimited = await authenticatedWriteRateLimit("entity-contributors", userId, {
        limit: 40,
        windowSeconds: 10 * 60,
      });
      if (rateLimited) return rateLimited;

      const { id, entityType: rawEntityType, slug } = await params;
      const entityType = parseEntityType(rawEntityType);
      if (!entityType) return NextResponse.json({ message: "نوع محتوا معتبر نیست." }, { status: 400 });
      const body = await request.json().catch(() => null) as { contributors?: unknown } | null;
      if (!body || typeof body !== "object" || Array.isArray(body) || !Array.isArray(body.contributors)) {
        return NextResponse.json({ message: "فهرست همکاران معتبر نیست." }, { status: 400 });
      }

      const result = await setManagedEntityContributors({
        actorUserId: userId,
        workspaceId: id,
        entityType,
        entitySlug: slug,
        contributors: body.contributors,
      });
      return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
    },
  );
}
