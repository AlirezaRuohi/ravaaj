import { addReaction } from "@/lib/ravaj-products";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: { slug: string } }) {
  const body = (await request.json().catch(() => ({}))) as { reactionKey?: string };
  const result = addReaction(params.slug, body.reactionKey ?? "");

  if (!result.ok) {
    return Response.json({ error: result.error }, { status: result.status });
  }

  return Response.json({ reaction: result.data });
}
