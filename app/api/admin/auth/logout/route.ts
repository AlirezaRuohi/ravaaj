import { NextResponse } from "next/server";
import { adminLogout } from "@/lib/auth/admin-auth";
import { adminLoginPath } from "@/lib/auth/admin-entry-path";

export async function POST() {
  await adminLogout();
  return NextResponse.json(
    { ok: true, redirectTo: adminLoginPath() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
