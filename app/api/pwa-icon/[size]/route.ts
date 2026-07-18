import { NextResponse } from "next/server";

// Legacy compatibility only. PWA icons now reference the existing static
// public favicon directly; this endpoint never creates or transforms images.
export function GET(request: Request) {
  return NextResponse.redirect(new URL("/icons/ravaj.svg", request.url), 308);
}
