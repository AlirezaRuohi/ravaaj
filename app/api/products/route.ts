import { NextResponse } from "next/server";
import { dbCreateProduct, dbListProducts, type ProductSubmission } from "@/lib/data/products";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ products: await dbListProducts() });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: "برای ثبت محصول ابتدا وارد شو." }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as Partial<ProductSubmission>;
  if (!body.name || !body.tagline || !body.shortDescription || !body.description || !body.category) {
    return NextResponse.json({ message: "اطلاعات اصلی محصول کامل نیست." }, { status: 400 });
  }

  const product = await dbCreateProduct(body as ProductSubmission, { id: user.id, name: user.name, avatar: user.avatar, bio: user.bio });
  return NextResponse.json(
    { ok: true, slug: product.slug, message: "محصول ثبت شد و برای بررسی ارسال شد." },
    { status: 201 }
  );
}
