import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { DEFAULT_NEED_TIMELINE_STEPS } from "@/lib/data/needs";
import { normalizeContentCategory, normalizeNeedTags, normalizeNeedUrgency } from "@/lib/content-taxonomy";
import { getNeedSignalCountsForSlugs } from "@/lib/data/interactions";

export const dynamic = "force-dynamic";

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as JsonRecord) : {};
}

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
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

function normalizeTimelineStatus(value: unknown, legacyDone?: unknown): "done" | "current" | "planned" {
  const raw = str(value).toLowerCase();
  if (["done", "completed", "انجام شده", "انجام‌شده", "تکمیل شده", "تکمیل‌شده"].includes(raw)) return "done";
  if (["current", "active", "مرحله فعلی", "فعلی", "در حال انجام"].includes(raw)) return "current";
  if (typeof legacyDone === "boolean") return legacyDone ? "done" : "planned";
  return "planned";
}

function normalizeTimeline(value: unknown, hasStoredValue: boolean) {
  const rows = objectArray(value)
    .map((item) => ({
      title: str(item.title ?? item.name ?? item.label),
      date: str(item.date ?? item.time ?? item.dueAt),
      status: normalizeTimelineStatus(item.status, item.done ?? item.completed ?? item.isDone),
    }))
    .filter((item) => item.title);
  return hasStoredValue ? rows : DEFAULT_NEED_TIMELINE_STEPS.map((step) => ({ ...step }));
}

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ needs: [], loggedIn: false }, { status: 401 });

  try {
    const rows = await prisma.need.findMany({
      where: { authorUserId: userId, contentKind: "need", status: { not: "removed" } },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    const signals = await getNeedSignalCountsForSlugs(rows.map((row) => row.slug));
    const needs = rows.map((n) => {
      const meta = asRecord(n.metadata);
      const counts = signals.get(n.slug);
      const summary = str(meta.summary ?? meta.subtitle) || n.description.slice(0, 120);
      const cover = str(meta.coverImage ?? meta.cover ?? meta.image);
      return {
        slug: n.slug,
        title: n.title,
        subtitle: summary,
        summary,
        description: n.description,
        category: normalizeContentCategory(n.category),
        status: n.status,
        wants: counts?.support ?? n.wantsCount,
        testers: counts?.tester ?? n.testersCount,
        willingToPay: counts?.willingToPay ?? n.willingToPayCount,
        followers: counts?.follow ?? n.followerCount,
        collectedAmount: n.collectedAmount,
        cover,
        expectedPrice: meta.expectedPrice == null ? "" : String(meta.expectedPrice),
        urgency: normalizeNeedUrgency(meta.urgency),
        tags: normalizeNeedTags(meta.tags),
        referenceUrl: str(meta.referenceUrl),
        targetAudience: n.audience ?? "",
        currentSolutions: normalizeCurrentSolutions(meta.currentSolutions),
        relatedProducts: normalizeRelatedProducts(meta.relatedProducts),
        similarNeeds: normalizeSimilarNeeds(meta.similarNeeds),
        timelineSteps: normalizeTimeline(meta.timelineSteps ?? meta.customTimeline, Object.prototype.hasOwnProperty.call(meta, "timelineSteps") || Object.prototype.hasOwnProperty.call(meta, "customTimeline")),
        showTimeline: meta.showTimeline !== false,
        allowPublic: meta.allowPublic !== false,
        builderUpdateText: str(meta.builderUpdateText ?? asRecord(meta.builderUpdate).text),
        builderUpdateAt: str(meta.builderUpdateAt ?? asRecord(meta.builderUpdate).date),
        problem: n.problem ?? "",
        solution: n.solution ?? "",
        demoUrl: n.demoUrl ?? "",
        createdAt: n.createdAt.toISOString(),
      };
    });

    return NextResponse.json({ needs, loggedIn: true }, {
      headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" },
    });
  } catch (error) {
    console.error("[me:needs] failed", error);
    return NextResponse.json(
      { needs: [], loggedIn: true, message: "دریافت نیازهای حساب از دیتابیس ناموفق بود." },
      { status: 500, headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" } },
    );
  }
}
