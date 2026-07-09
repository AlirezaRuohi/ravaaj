import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as JsonRecord) : {};
}

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
}

function stringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(str).filter(Boolean);
  return str(value)
    .split(/[،,\n]/g)
    .map((item) => item.trim())
    .filter(Boolean);
}

function objectArray(value: unknown): JsonRecord[] {
  return Array.isArray(value)
    ? value.filter((item): item is JsonRecord => typeof item === "object" && item !== null && !Array.isArray(item)).map((item) => ({ ...item }))
    : [];
}

function normalizeCurrentSolutions(value: unknown) {
  return objectArray(value)
    .map((item) => ({ title: str(item.title), description: str(item.description ?? item.text ?? item.problem), badge: str(item.badge) }))
    .filter((item) => item.title || item.description)
    .map((item) => ({ title: item.title || "راه‌حل فعلی", description: item.description || item.title, badge: item.badge }));
}

function normalizeRelatedProducts(value: unknown) {
  return objectArray(value)
    .map((item) => ({ slug: str(item.slug), title: str(item.title), subtitle: str(item.subtitle ?? item.tagline ?? item.description) }))
    .filter((item) => item.slug || item.title);
}

function normalizeSimilarNeeds(value: unknown) {
  return objectArray(value)
    .map((item) => ({ slug: str(item.slug), title: str(item.title), support: Number(item.support ?? item.wantsCount ?? 0) || 0 }))
    .filter((item) => item.slug || item.title);
}

function normalizeTimeline(value: unknown) {
  return objectArray(value)
    .map((item) => ({ title: str(item.title), date: str(item.date), done: typeof item.done === "boolean" ? item.done : ["true", "1", "done", "yes", "انجام شده", "انجام‌شده"].includes(str(item.done).toLowerCase()) }))
    .filter((item) => item.title);
}

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ needs: [], loggedIn: false });

  const rows = await prisma.need.findMany({
    where: { authorUserId: userId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  const needs = rows.map((n) => {
    const meta = asRecord(n.metadata);
    const summary = str(meta.summary ?? meta.subtitle) || n.description.slice(0, 120);
    const cover = str(meta.coverImage ?? meta.cover ?? meta.image);
    return {
      slug: n.slug,
      title: n.title,
      subtitle: summary,
      summary,
      description: n.description,
      category: n.category ?? "",
      status: n.status,
      wants: n.wantsCount,
      testers: n.testersCount,
      willingToPay: n.willingToPayCount,
      followers: n.followerCount,
      collectedAmount: n.collectedAmount,
      cover,
      solutionStatus: str(meta.solutionStatus),
      expectedPrice: meta.expectedPrice == null ? "" : String(meta.expectedPrice),
      urgency: str(meta.urgency),
      tags: stringArray(meta.tags),
      referenceUrl: str(meta.referenceUrl),
      targetAudience: n.audience ?? "",
      currentSolution: n.currentSolution ?? "",
      currentSolutions: normalizeCurrentSolutions(meta.currentSolutions),
      relatedProducts: normalizeRelatedProducts(meta.relatedProducts),
      similarNeeds: normalizeSimilarNeeds(meta.similarNeeds),
      timelineSteps: normalizeTimeline(meta.timelineSteps ?? meta.customTimeline),
      builderUpdateText: str(meta.builderUpdateText ?? asRecord(meta.builderUpdate).text),
      builderUpdateAt: str(meta.builderUpdateAt ?? asRecord(meta.builderUpdate).date),
      stage: n.stage ?? "",
      problem: n.problem ?? "",
      solution: n.solution ?? "",
      demoUrl: n.demoUrl ?? "",
      createdAt: n.createdAt.toISOString(),
    };
  });

  return NextResponse.json({ needs, loggedIn: true });
}
