import { NextResponse } from "next/server";
import { dbAddDiscussion, dbGetProductBySlug } from "@/lib/data/products";
import { getSessionUserId } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await dbGetProductBySlug(slug);

  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  return NextResponse.json({ discussions: product.discussions });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const body = (await request.json().catch(() => ({}))) as {
    question?: string;
    tag?: string;
    user?: string;
    role?: string;
  };
  const userId = (await getSessionUserId()) ?? undefined;

  const result = await dbAddDiscussion(slug, { ...body, userId });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ discussion: result.data }, { status: 201 });
}
