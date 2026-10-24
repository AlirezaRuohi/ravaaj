"use client";

import { useCallback, useEffect, useState } from "react";
import { DecisionDrawer, PermissionNotice } from "./AdminPrimitives";
import { OperationalDetailPanels } from "./OperationalDetailPanels";
import { ActionHub } from "./ActionHub";
import { routeBySlug, type AdminOperation, type AnyRecord } from "../_lib/admin-config";
import type { EntityKind } from "../_data/ravaj-template-db";
import { submitAdminDecisionRequest } from "../_lib/admin-decision-client";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

async function readEntityDetailJson(res: Response) {
  const text = await res.text();
  try { return JSON.parse(text); }
  catch { return { error: text.slice(0, 180) || "پاسخ API قابل خواندن نیست" }; }
}

function normalizeEntityDetailId(value: unknown) {
  try {
    return decodeURIComponent(String(value ?? ""))
      .replace(/[\u200c\u200d\u200e\u200f\ufeff]/g, "")
      .trim()
      .toUpperCase();
  } catch {
    return String(value ?? "").trim().toUpperCase();
  }
}

export function EntityDetailClient({ slug, id }: { slug: string; id: string }) {
  const config = routeBySlug[slug];
  const entity = config.entity as EntityKind;
  const [record, setRecord] = useState<AnyRecord | null>(null);
  const [related, setRelated] = useState<Record<string, AnyRecord[]>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [drawer, setDrawer] = useState(false);
  const [selectedOp, setSelectedOp] = useState<AdminOperation | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const safeId = encodeURIComponent(String(id).trim());

    const fetchDetail = async () => {
      const [detailRes, relatedRes] = await Promise.all([
        fetch(`/api/admin/${slug}/${safeId}`, { cache: "no-store" }),
        fetch(`/api/admin/${slug}/${safeId}/related`, { cache: "no-store" }),
      ]);
      const detail = await readEntityDetailJson(detailRes);
      const rel = await readEntityDetailJson(relatedRes);
      return { detailRes, detail, rel };
    };

    try {
      let result = await fetchDetail();

      if (!result.detailRes.ok && result.detail?.error_code === "ENTITY_NOT_FOUND") {
        await fetch("/api/admin/reset", { method: "POST", cache: "no-store" });
        result = await fetchDetail();
      }

      if (!result.detailRes.ok) {
        const listRes = await fetch(`/api/admin/${slug}?pageSize=200`, { cache: "no-store" });
        const list = await readEntityDetailJson(listRes);
        const fallbackRecord = Array.isArray(list?.data)
          ? list.data.find((item: AnyRecord) =>
              normalizeEntityDetailId(item.id ?? item.role ?? item.key ?? item.title ?? item.name) ===
              normalizeEntityDetailId(id),
            )
          : null;

        if (fallbackRecord) {
          setRecord(fallbackRecord);
          setRelated(result.rel?.related ?? {});
          setError("");
          return;
        }

        const available = Array.isArray(result.detail?.available_ids)
          ? ` شناسه‌های موجود: ${result.detail.available_ids.join("، ")}`
          : "";
        const normalized = result.detail?.normalized_id
          ? ` | normalized: ${result.detail.normalized_id}`
          : "";
        throw new Error(`${result.detail?.error ?? "آیتم پیدا نشد"}.${available}${normalized}`);
      }

      setRecord(result.detail.data ?? result.detail.item ?? null);
      setRelated(result.rel.related ?? {});
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setLoading(false);
    }
  }, [id, slug]);

  useEffect(() => scheduleEffectTask(load), [load]);

  async function submitDecision(payload: AnyRecord) {
    const res = await submitAdminDecisionRequest(payload);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      alert(body?.error || "ثبت تصمیم ناموفق بود");
      return false;
    }
    await load();
    return true;
  }

  if (loading) return <div className="rounded-2xl bg-white p-10 text-center text-sm font-black text-slate-400">در حال دریافت اطلاعات پرونده…</div>;
  if (error || !record) return <div className="rounded-2xl bg-rose-50 p-4 text-sm font-black text-rose-700">{error || "آیتم پیدا نشد"}</div>;

  return (
    <div className="space-y-4">
      <PermissionNotice critical={config.critical} />
      <OperationalDetailPanels slug={slug} entity={entity} record={record} related={related} onAction={(op) => { setSelectedOp(op ?? null); setDrawer(true); }} />
      <ActionHub slug={slug} entity={entity} record={record} onDone={load} />
      <DecisionDrawer open={drawer} onClose={() => { setDrawer(false); setSelectedOp(null); }} entity={entity} record={record} operation={selectedOp} onSubmit={submitDecision} />
    </div>
  );
}
