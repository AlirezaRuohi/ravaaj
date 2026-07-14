import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { publicUser } from "@/lib/auth/user-payload";

export const dynamic = "force-dynamic";

function privateNoStore(data: unknown) {
  return NextResponse.json(data, {
    headers: {
      "Cache-Control": "private, no-store, max-age=0, must-revalidate",
      Pragma: "no-cache",
    },
  });
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return privateNoStore({ user: null });
  return privateNoStore({ user: publicUser(user) });
}
