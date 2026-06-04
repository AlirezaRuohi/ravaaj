import { listProducts } from "@/lib/ravaj-products";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({ products: listProducts() });
}
