import { databaseFailure } from "@/lib/db/error-policy";
import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { WorkspaceType } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { dbListNeedsForOwner, dbListNeedsForWorkspace, DEFAULT_NEED_TIMELINE_STEPS } from "@/lib/data/needs";
import { normalizeContentCategory, normalizeNeedTags, normalizeNeedUrgency } from "@/lib/content-taxonomy";
import { getNeedSignalCountsForSlugs } from "@/lib/data/interactions";
import { getActiveWorkspaceForUser } from "@/lib/workspaces/context";
import { getWorkspaceMembership } from "@/lib/workspaces/service";
import { canManageWorkspaceContent } from "@/lib/workspaces/types";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";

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

export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ needs: [], loggedIn: false }, { status: 401 });

  const requestedWorkspaceId =
    new URL(request.url).searchParams.get("workspaceId")?.trim() || null;
  let resolvedWorkspaceId: string | null = null;

  try {
    // This read intentionally uses the schema-compatible needs path. Prisma's
    // default findMany selects every model column and can take the whole
    // dashboard down when production is one migration behind.
    let rows;
    try {
      const activeMembership = requestedWorkspaceId
        ? await getWorkspaceMembership(userId, requestedWorkspaceId)
        : await getActiveWorkspaceForUser(userId);

      if (
        !activeMembership ||
        activeMembership.status !== "active" ||
        activeMembership.workspace.status !== "active"
      ) {
        return NextResponse.json(
          { needs: [], loggedIn: true, message: "به این هویت دسترسی نداری." },
          { status: 403, headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" } },
        );
      }
      if (!canManageWorkspaceContent(activeMembership.role)) {
        return NextResponse.json(
          { needs: [], loggedIn: true, message: "سطح دسترسی تو اجازه مدیریت نیازهای این هویت را نمی‌دهد." },
          { status: 403, headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" } },
        );
      }

      resolvedWorkspaceId = activeMembership.workspace.id;
      rows = await dbListNeedsForWorkspace(
        activeMembership.workspace.id,
        activeMembership.workspace.type === WorkspaceType.personal ? userId : null,
      );
    } catch (error) {
      if (!isDatabaseSchemaDriftError(error)) throw error;
      if (requestedWorkspaceId) {
        return NextResponse.json(
          {
            needs: [],
            loggedIn: true,
            code: "WORKSPACE_SCHEMA_PENDING",
            message: "اطلاعات این هویت هنوز با نسخه جدید هماهنگ نشده است.",
          },
          { status: 503, headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" } },
        );
      }
      console.warn("[me:needs] workspace schema unavailable; using legacy author ownership");
      rows = await dbListNeedsForOwner(userId);
    }

    let signals = new Map<string, { support: number; follow: number; tester: number; willingToPay: number }>();
    let degraded = false;
    try {
      signals = await getNeedSignalCountsForSlugs(rows.map((row) => row.slug));
    } catch (error) {
      degraded = true;
      console.error("[me:needs] interaction enrichment failed; returning stored counters", error);
    }
    const verifiedFunding = new Map<string, { supporters: number; total: number }>();
    try {
      if (rows.length) {
        const grouped = await prisma.payment.groupBy({
          by: ["needId", "userId"],
          where: {
            needId: { in: rows.map((row) => row.id) },
            userId: { not: null },
            purpose: "need_support",
            method: "manual_card_to_card",
            status: "success",
            mock: false,
            verifiedAt: { not: null },
            cardTransferTopup: { status: "approved" },
          },
          _sum: { amount: true },
        });
        for (const payment of grouped) {
          if (!payment.needId) continue;
          const current = verifiedFunding.get(payment.needId) ?? { supporters: 0, total: 0 };
          verifiedFunding.set(payment.needId, {
            supporters: current.supporters + 1,
            total: current.total + (payment._sum.amount ?? 0),
          });
        }
      }
    } catch (error) {
      degraded = true;
      console.error("[me:needs] real funding summary unavailable", error);
    }
    const needs = rows.map((n) => {
      const meta = asRecord(n.metadata);
      const verified = verifiedFunding.get(n.id) ?? { supporters: 0, total: 0 };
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
        willingToPay: verified.supporters,
        followers: counts?.follow ?? n.followerCount,
        collectedAmount: verified.total,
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

    return NextResponse.json({ needs, loggedIn: true, degraded, workspaceId: resolvedWorkspaceId }, {
      headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" },
    });
  } catch (error) {
    const prismaCode = typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code ?? "")
      : "";
    const rawMessage = error instanceof Error ? error.message : String(error ?? "");
    const missingNeedsTable = prismaCode === "P2021" && /(?:public\.)?needs/i.test(rawMessage);
    const outdatedNeedSchema = isDatabaseSchemaDriftError(error);
    const databaseUnavailable = databaseFailure(error)?.body.code === "DATABASE_UNAVAILABLE";

    const code = missingNeedsTable
      ? "NEEDS_TABLE_MISSING"
      : outdatedNeedSchema
        ? "NEEDS_SCHEMA_OUT_OF_DATE"
        : databaseUnavailable
          ? "DATABASE_UNAVAILABLE"
          : "MY_NEEDS_QUERY_FAILED";
    const message = missingNeedsTable
      ? "بخش نیازهای حساب هنوز آماده دریافت اطلاعات نیست. کمی بعد دوباره تلاش کن؛ اگر مشکل ادامه داشت، به پشتیبانی اطلاع بده."
      : outdatedNeedSchema
        ? "اطلاعات نیازهای حساب با نسخه جدید هماهنگ نیست. کمی بعد دوباره تلاش کن؛ اگر مشکل ادامه داشت، به پشتیبانی اطلاع بده."
        : databaseUnavailable
          ? "ارتباط با دیتابیس برقرار نشد. چند لحظه بعد دوباره تلاش کن."
          : "دریافت نیازهای حساب انجام نشد. صفحه را تازه کن؛ اگر مشکل ادامه داشت، به پشتیبانی اطلاع بده.";

    console.error("[me:needs] failed", { code, prismaCode, error });
    return NextResponse.json(
      { needs: [], loggedIn: true, code, message },
      { status: databaseUnavailable || missingNeedsTable || outdatedNeedSchema ? 503 : 500, headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" } },
    );
  }
}
