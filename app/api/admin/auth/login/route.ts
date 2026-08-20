export { POST } from "@/app/api/system/admin-session/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(
    { ok: false, message: "Method not allowed" },
    { status: 405, headers: { "Cache-Control": "no-store", Allow: "POST" } },
  );
}
