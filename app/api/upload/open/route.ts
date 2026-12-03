import { getSessionUserId } from "@/lib/auth/session";
import { getOpenUploadState } from "@/lib/media/open-uploads";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  const userId = await getSessionUserId();
  if (!userId) return Response.json({ ok: false }, { status: 401, headers });
  return Response.json(await getOpenUploadState(userId), { headers });
}
