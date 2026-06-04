import { addDiscussionReply } from "@/lib/ravaj-products";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: { slug: string; discussionId: string } },
) {
  const body = (await request.json().catch(() => ({}))) as {
    text?: string;
    user?: string;
    role?: string;
  };

  const result = addDiscussionReply(params.slug, params.discussionId, body);

  if (!result.ok) {
    return Response.json({ error: result.error }, { status: result.status });
  }

  return Response.json({ reply: result.data }, { status: 201 });
}
