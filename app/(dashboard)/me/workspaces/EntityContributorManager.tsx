"use client";

import Link from "next/link";
import { Check, ExternalLink, Loader2, Save, UserRoundPlus, UsersRound, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { UserAvatar } from "@/components/UserAvatar";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type EntityType = "product" | "need" | "campaign";

type EntityItem = {
  type: EntityType;
  slug: string;
  title: string;
  label: string;
  status: string;
  configured: boolean;
  contributorCount: number;
  updatedAt: string;
};

type TeamMember = {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  publicTitle: string;
  consentVisible: boolean;
  managerVisible: boolean;
  publiclyVisible: boolean;
  publicOrder: number;
};

type ContributorDraft = {
  teamMemberId: string;
  roleTitle: string;
  roles: string[];
  contribution: string;
  order: number;
};

type ContributorState = {
  entity: { type: EntityType; slug: string; title: string };
  configured: boolean;
  contributors: Array<{
    teamMemberId: string;
    roleTitle: string | null;
    roles: string[];
    contribution: string | null;
    order: number;
  }>;
  teamMembers: TeamMember[];
  roleSuggestions: string[];
};

function entityKey(entity: Pick<EntityItem, "type" | "slug">) {
  return `${entity.type}:${entity.slug}`;
}

function publicEntityHref(entity: Pick<EntityItem, "type" | "slug">) {
  if (entity.type === "product") return `/products/${encodeURIComponent(entity.slug)}`;
  if (entity.type === "campaign") return `/hamrahi/${encodeURIComponent(entity.slug)}`;
  return `/needs/${encodeURIComponent(entity.slug)}`;
}

function normalizeDraft(state: ContributorState): ContributorDraft[] {
  return [...state.contributors]
    .sort((a, b) => a.order - b.order)
    .map((item, index) => ({
      teamMemberId: item.teamMemberId,
      roleTitle: item.roleTitle ?? "",
      roles: item.roles ?? [],
      contribution: item.contribution ?? "",
      order: Number.isInteger(item.order) ? item.order : index,
    }));
}

function splitRoles(value: string) {
  return [...new Set(value.split(/[،,؛;\n]+/g).map((item) => item.trim()).filter(Boolean))].slice(0, 8);
}

export default function EntityContributorManager({ workspaceId }: { workspaceId: string }) {
  const [entities, setEntities] = useState<EntityItem[]>([]);
  const [selectedKey, setSelectedKey] = useState<string>("");
  const [state, setState] = useState<ContributorState | null>(null);
  const [draft, setDraft] = useState<ContributorDraft[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingEntity, setLoadingEntity] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const selectedEntity = useMemo(
    () => entities.find((item) => entityKey(item) === selectedKey) ?? null,
    [entities, selectedKey],
  );

  const memberById = useMemo(
    () => new Map((state?.teamMembers ?? []).map((member) => [member.id, member] as const)),
    [state],
  );

  const loadEntities = useCallback(async () => {
    const response = await fetch(`/api/me/workspaces/${encodeURIComponent(workspaceId)}/entities`, {
      credentials: "include",
      cache: "no-store",
    });
    const data = await response.json().catch(() => ({})) as { entities?: EntityItem[]; message?: string };
    if (!response.ok) throw new Error(data.message || "دریافت محتوای مجموعه ناموفق بود.");
    const next = data.entities ?? [];
    setEntities(next);
    setSelectedKey((current) => current && next.some((item) => entityKey(item) === current)
      ? current
      : next[0] ? entityKey(next[0]) : "");
  }, [workspaceId]);

  const loadEntity = useCallback(async (entity: EntityItem) => {
    setLoadingEntity(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/me/workspaces/${encodeURIComponent(workspaceId)}/entities/${encodeURIComponent(entity.type)}/${encodeURIComponent(entity.slug)}/contributors`,
        { credentials: "include", cache: "no-store" },
      );
      const data = await response.json().catch(() => ({})) as ContributorState & { message?: string };
      if (!response.ok) throw new Error(data.message || "دریافت نقش همکاران ناموفق بود.");
      setState(data);
      setDraft(normalizeDraft(data));
    } catch (error) {
      setState(null);
      setDraft([]);
      setMessage(error instanceof Error ? error.message : "دریافت نقش همکاران ناموفق بود.");
    } finally {
      setLoadingEntity(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    let alive = true;
    const cancel = scheduleEffectTask(async () => {
      try {
        await loadEntities();
      } catch (error) {
        if (alive) setMessage(error instanceof Error ? error.message : "خطا در دریافت محتوا.");
      } finally {
        if (alive) setLoading(false);
      }
    });
    return () => { alive = false; cancel(); };
  }, [loadEntities]);

  useEffect(() => {
    if (!selectedEntity) {
      return scheduleEffectTask(() => {
        setState(null);
        setDraft([]);
      });
    }
    return scheduleEffectTask(() => loadEntity(selectedEntity));
  }, [selectedEntity, loadEntity]);

  function addMember(member: TeamMember) {
    if (draft.some((item) => item.teamMemberId === member.id)) return;
    setDraft((current) => [
      ...current,
      {
        teamMemberId: member.id,
        roleTitle: member.publicTitle,
        roles: [],
        contribution: "",
        order: current.length,
      },
    ]);
  }

  function removeMember(teamMemberId: string) {
    setDraft((current) => current
      .filter((item) => item.teamMemberId !== teamMemberId)
      .map((item, index) => ({ ...item, order: index })));
  }

  function updateDraft(teamMemberId: string, patch: Partial<ContributorDraft>) {
    setDraft((current) => current.map((item) => item.teamMemberId === teamMemberId ? { ...item, ...patch } : item));
  }

  function addRole(teamMemberId: string, role: string) {
    const clean = role.trim();
    if (!clean) return;
    setDraft((current) => current.map((item) => {
      if (item.teamMemberId !== teamMemberId) return item;
      const roles = [...new Set([...item.roles, clean])].slice(0, 8);
      return { ...item, roles, roleTitle: item.roleTitle || roles.join(" و ") };
    }));
  }

  async function save() {
    if (!selectedEntity || !state) return;
    setSaving(true);
    setMessage("");
    try {
      const contributors = draft.map((item, index) => ({
        teamMemberId: item.teamMemberId,
        roleTitle: item.roleTitle.trim(),
        roles: item.roles,
        contribution: item.contribution.trim(),
        order: index,
      }));
      const response = await fetch(
        `/api/me/workspaces/${encodeURIComponent(workspaceId)}/entities/${encodeURIComponent(selectedEntity.type)}/${encodeURIComponent(selectedEntity.slug)}/contributors`,
        {
          method: "PUT",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contributors }),
        },
      );
      const data = await response.json().catch(() => ({})) as { message?: string };
      if (!response.ok) throw new Error(data.message || "ذخیره نقش همکاران ناموفق بود.");
      await Promise.all([loadEntities(), loadEntity(selectedEntity)]);
      setMessage(contributors.length
        ? "همکاران و نقش‌های این محتوا ذخیره شدند. صفحه عمومی فقط افراد دارای رضایت فعال را نشان می‌دهد."
        : "برای این محتوا فهرست همکاران عمداً خالی ثبت شد و بخش همکاری عمومی نمایش داده نمی‌شود.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "ذخیره نقش همکاران ناموفق بود.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-[28px] border border-violet-100 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <UsersRound className="h-5 w-5 text-violet-700" />
            <h3 className="text-base font-black text-slate-950">نقش افراد در هر محصول، ایده و همراهی</h3>
          </div>
          <p className="mt-1 max-w-3xl text-xs font-bold leading-6 text-slate-400">
            مشخص کن هر محتوا حاصل همکاری چه افرادی است و هر فرد چه نقش‌هایی داشته؛ یک نفر می‌تواند هم‌زمان برنامه‌نویس، طراح یا هر نقش سفارشی دیگری باشد.
          </p>
        </div>
        {selectedEntity ? (
          <Link href={publicEntityHref(selectedEntity)} target="_blank" className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-black text-slate-600 hover:border-violet-200 hover:text-violet-700">
            صفحه عمومی <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        ) : null}
      </div>

      {message ? <p className="mt-3 rounded-xl bg-violet-50 px-3 py-2 text-xs font-bold leading-6 text-violet-800">{message}</p> : null}

      {loading ? (
        <div className="mt-4 flex items-center gap-2 text-xs font-black text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> در حال دریافت محتوا...</div>
      ) : entities.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-slate-50 p-4 text-xs font-bold leading-6 text-slate-500">هنوز محصول، ایده/نیاز یا همراهی‌ای برای این مجموعه ثبت نشده است.</p>
      ) : (
        <>
          <div className="mt-5 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <select
              value={selectedKey}
              onChange={(event) => setSelectedKey(event.target.value)}
              className="h-11 min-w-0 rounded-xl border border-violet-100 bg-white px-3 text-sm font-black text-slate-800 outline-none focus:border-violet-300"
            >
              {entities.map((entity) => (
                <option key={entityKey(entity)} value={entityKey(entity)}>
                  {entity.label} — {entity.title}{entity.configured ? ` — ${entity.contributorCount.toLocaleString("fa-IR")} همکار` : " — تیم عمومی مجموعه"}
                </option>
              ))}
            </select>
            {selectedEntity ? (
              <span className={`rounded-full px-3 py-2 text-[11px] font-black ${selectedEntity.configured ? "bg-violet-50 text-violet-700" : "bg-amber-50 text-amber-700"}`}>
                {selectedEntity.configured ? "انتساب اختصاصی فعال" : "در حال استفاده از تیم عمومی مجموعه"}
              </span>
            ) : null}
          </div>

          {loadingEntity ? (
            <div className="mt-4 flex items-center gap-2 text-xs font-black text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> در حال دریافت همکاران...</div>
          ) : state ? (
            <div className="mt-5 space-y-4">
              {!state.configured ? (
                <p className="rounded-2xl border border-amber-100 bg-amber-50/70 p-3 text-xs font-bold leading-6 text-amber-800">
                  هنوز برای این محتوا افراد مشخص نشده‌اند؛ فعلاً صفحه عمومی تیم عمومی مجموعه را با عنوان‌های عمومی خود افراد نشان می‌دهد. با اولین ذخیره، انتساب اختصاصی فعال می‌شود.
                </p>
              ) : null}

              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {state.teamMembers.map((member) => {
                  const selected = draft.some((item) => item.teamMemberId === member.id);
                  return (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => selected ? removeMember(member.id) : addMember(member)}
                      className={`flex items-center gap-3 rounded-2xl border p-3 text-right transition ${selected ? "border-violet-300 bg-violet-50/60" : "border-slate-100 bg-white hover:border-violet-200"}`}
                    >
                      <UserAvatar avatar={member.avatarUrl} name={member.displayName} className="h-11 w-11 shrink-0 rounded-xl" />
                      <span className="min-w-0 flex-1">
                        <strong className="block truncate text-xs font-black text-slate-900">{member.displayName}</strong>
                        <span className="mt-1 block truncate text-[11px] font-bold text-slate-500">{member.publicTitle}</span>
                        {!member.publiclyVisible ? <span className="mt-1 block text-[10px] font-black text-amber-700">فعلاً در صفحه عمومی مخفی است</span> : null}
                      </span>
                      <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${selected ? "bg-violet-700 text-white" : "bg-slate-100 text-slate-400"}`}>
                        {selected ? <Check className="h-4 w-4" /> : <UserRoundPlus className="h-3.5 w-3.5" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              {draft.length ? (
                <div className="space-y-3 border-t border-slate-100 pt-4">
                  {draft.map((item, index) => {
                    const member = memberById.get(item.teamMemberId);
                    if (!member) return null;
                    return (
                      <article key={item.teamMemberId} className="rounded-2xl border border-slate-100 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <UserAvatar avatar={member.avatarUrl} name={member.displayName} className="h-10 w-10 shrink-0 rounded-xl" />
                            <div className="min-w-0"><strong className="block truncate text-sm font-black text-slate-900">{member.displayName}</strong><span className="text-[11px] font-bold text-slate-400">همکار {index + 1}</span></div>
                          </div>
                          <button type="button" onClick={() => removeMember(item.teamMemberId)} className="grid h-8 w-8 place-items-center rounded-lg bg-rose-50 text-rose-600" aria-label={`حذف ${member.displayName}`}><X className="h-4 w-4" /></button>
                        </div>

                        <div className="mt-4 grid gap-3 lg:grid-cols-2">
                          <label className="text-[11px] font-black text-slate-500">عنوان نقش در این محتوا<input value={item.roleTitle} onChange={(event) => updateDraft(item.teamMemberId, { roleTitle: event.target.value })} placeholder="مثلاً توسعه‌دهنده و طراح محصول" className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold text-slate-800 outline-none focus:border-violet-300" /></label>
                          <label className="text-[11px] font-black text-slate-500">نقش‌ها؛ چند نقش با ویرگول<input value={item.roles.join("، ")} onChange={(event) => updateDraft(item.teamMemberId, { roles: splitRoles(event.target.value) })} placeholder="برنامه‌نویسی، طراحی گرافیک" className="mt-1 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm font-bold text-slate-800 outline-none focus:border-violet-300" /></label>
                          <label className="text-[11px] font-black text-slate-500 lg:col-span-2">سهم یا مسئولیت این فرد<textarea value={item.contribution} onChange={(event) => updateDraft(item.teamMemberId, { contribution: event.target.value })} placeholder="مثلاً پیاده‌سازی فرانت‌اند و طراحی سیستم بصری" className="mt-1 min-h-20 w-full resize-y rounded-xl border border-slate-200 p-3 text-sm font-bold leading-6 text-slate-800 outline-none focus:border-violet-300" /></label>
                        </div>

                        {state.roleSuggestions.length ? (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {state.roleSuggestions.map((role) => {
                              const active = item.roles.includes(role);
                              return <button key={role} type="button" onClick={() => active ? updateDraft(item.teamMemberId, { roles: item.roles.filter((value) => value !== role) }) : addRole(item.teamMemberId, role)} className={`rounded-full px-2.5 py-1 text-[10px] font-black ${active ? "bg-violet-700 text-white" : "bg-slate-100 text-slate-600 hover:bg-violet-50 hover:text-violet-700"}`}>{role}</button>;
                            })}
                          </div>
                        ) : null}
                      </article>
                    );
                  })}
                </div>
              ) : (
                <p className="rounded-2xl border border-dashed border-slate-200 p-4 text-xs font-bold leading-6 text-slate-500">
                  هیچ فردی انتخاب نشده است. اگر همین وضعیت را ذخیره کنی، این محتوا عمداً بدون فهرست همکاران عمومی نمایش داده می‌شود؛ این با حالت «هنوز تنظیم نشده» فرق دارد.
                </p>
              )}

              <button type="button" disabled={saving} onClick={() => void save()} className="inline-flex h-11 items-center gap-2 rounded-xl bg-violet-700 px-4 text-xs font-black text-white disabled:opacity-60">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                ذخیره نقش‌ها و همکاران
              </button>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}