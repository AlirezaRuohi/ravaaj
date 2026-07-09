import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { DEFAULT_NEED_TIMELINE_STEPS } from "@/lib/data/needs";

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

function truthyDone(value: unknown): boolean | undefined {
  if (typeof value === "boolean") return value;
  const clean = str(value).toLowerCase();
  if (["true", "1", "done", "yes", "completed", "انجام شده", "انجام‌شده", "تکمیل شده", "تکمیل‌شده"].includes(clean)) return true;
  if (["false", "0", "todo", "no", "pending", "planned", "در انتظار", "انجام نشده", "انجام‌نشده"].includes(clean)) return false;
  return undefined;
}

function timelineDateFrom(value: unknown): string {
  const text = str(value);
  if (!text) return "";
  return truthyDone(text) === undefined ? text : "";
}

function normalizeTimeline(value: unknown) {
  const rows = objectArray(value)
    .map((item) => ({
      title: str(item.title ?? item.name ?? item.label),
      date: timelineDateFrom(item.date ?? item.time ?? item.dueAt ?? item.status),
      done: truthyDone(item.done ?? item.completed ?? item.isDone ?? item.status) ?? false,
    }))
    .filter((item) => item.title);
  return rows.length ? rows : DEFAULT_NEED_TIMELINE_STEPS.map((step) => ({ ...step }));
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
