import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { listManagedWorkspaceAttributableEntities } from "@/lib/workspaces/entity-contributors";
import { withWorkspaceErrors } from "@/lib/workspaces/errors";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return withWorkspaceErrors(
    "app/api/me/workspaces/[id]/entities/route.ts:GET",
    "دریافت محتوای مجموعه",
    async () => {
      const userId = await getSessionUserId();
      if (!userId) return NextResponse.json({ message: "ابتدا وارد رواج شو." }, { status: 401 });
      const { id } = await params;
      const entities = await listManagedWorkspaceAttributableEntities({
        actorUserId: userId,
        workspaceId: id,
      });
      return NextResponse.json({ entities }, { headers: { "Cache-Control": "private, no-store" } });
    },
  );
}
