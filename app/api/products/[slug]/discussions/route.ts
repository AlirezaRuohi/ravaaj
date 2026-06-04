import { addDiscussion, getProductBySlug } from "@/lib/ravaj-products";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: { slug: string } }) {
  const product = getProductBySlug(params.slug);

  if (!product) {
    return Response.json({ error: "Product not found" }, { status: 404 });
  }

  return Response.json({ discussions: product.discussions });
}

export async function POST(request: Request, { params }: { params: { slug: string } }) {
  const body = (await request.json().catch(() => ({}))) as {
    question?: string;
    tag?: string;
    user?: string;
    role?: string;
  };

  const result = addDiscussion(params.slug, body);

  if (!result.ok) {
    return Response.json({ error: result.error }, { status: result.status });
  }

  return Response.json({ discussion: result.data }, { status: 201 });
}
