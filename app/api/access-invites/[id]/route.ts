import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isSameOriginMutation } from "@/lib/http/same-origin";

export const dynamic = "force-dynamic";
const MAX_BODY_BYTES = 4 * 1024;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store, max-age=0, must-revalidate",
      "Referrer-Policy": "no-referrer",
    },
  });
}

function matches(rawToken: string, expectedHash: string) {
  const actual = Buffer.from(crypto.createHash("sha256").update(rawToken).digest("hex"), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!isSameOriginMutation(request)) return json({ message: "Origin درخواست معتبر نیست." }, 403);
  const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) return json({ message: bodyResult.message }, bodyResult.status);
  const token = typeof bodyResult.value.token === "string" ? bodyResult.value.token.trim() : "";
  if (!token) return json({ message: "لینک دعوت کامل نیست." }, 400);

  const { id } = await params;
  const invite = await prisma.workspaceInvite.findUnique({
    where: { id },
    include: { workspace: { select: { displayName: true, status: true } } },
  });
  if (
    !invite ||
    invite.status !== "pending" ||
    invite.expiresAt <= new Date() ||
    invite.workspace.status !== "active" ||
    !matches(token, invite.tokenHash)
  ) {
    return json({ message: "این دعوت معتبر نیست یا منقضی شده است." }, 404);
  }

  return json({
    invite: {
      id: invite.id,
      workspaceName: invite.workspace.displayName,
      role: invite.role,
      expiresAt: invite.expiresAt.toISOString(),
    },
  });
}
