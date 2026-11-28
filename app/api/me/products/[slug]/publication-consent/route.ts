import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { isDraftPublicationRequestId, respondToDraftPublication } from "@/lib/products/draft-publication";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ message: "درخواست نامعتبر است." }, { status: 403 });
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "برای ثبت پاسخ وارد حساب خود شو." }, { status: 401 });
  const body = await readBoundedJsonObject(request, 1024);
  if (!body.ok) return NextResponse.json({ message: body.message }, { status: body.status });
  const { requestId, choice } = body.value;
  if (!isDraftPublicationRequestId(requestId) || (choice !== "allowed" && choice !== "declined")) {
    return NextResponse.json({ message: "درخواست نامعتبر است." }, { status: 400 });
  }
  const { slug } = await params;
  const result = await respondToDraftPublication(slug, requestId, userId, choice);
  return NextResponse.json(result, { status: result.ok ? 200 : result.status });
}
