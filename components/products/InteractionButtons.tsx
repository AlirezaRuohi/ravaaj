"use client";
import { StableActionLabel } from "@/components/ui/StableActionLabel";

import Link from "next/link";
import { Bell, Bookmark, Heart, Loader2 } from "lucide-react";
import { useEntityInteraction, type InteractionType } from "@/lib/hooks/useEntityInteraction";

const BUTTONS: { type: InteractionType; icon: typeof Heart; label: string; activeLabel: string }[] = [
  { type: "support", icon: Heart, label: "حمایت", activeLabel: "حمایت کردی" },
  { type: "save", icon: Bookmark, label: "ذخیره", activeLabel: "ذخیره شد" },
  { type: "follow", icon: Bell, label: "دنبال کردن", activeLabel: "دنبال می‌کنی" },
];

type InteractionLike = Pick<ReturnType<typeof useEntityInteraction>, "state" | "pending" | "needLogin" | "toggle" | "failedType" | "status" | "actionError">;

// presentational: driven by a hook instance passed from the parent (so stats can share state)
export function InteractionButtonsView({ state, pending, needLogin, failedType, status, actionError, toggle }: InteractionLike) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
        {BUTTONS.map(({ type, icon: Icon, label, activeLabel }) => {
          const on = state[type];
          return (
            <button
              key={type}
              type="button"
              onClick={() => toggle(type)}
              disabled={pending !== ""}
              aria-busy={pending === type}
              aria-pressed={on}
              className={[
                "group relative grid justify-items-end grid-cols-[minmax(1.25rem,1fr)_minmax(0,max-content)_minmax(1.25rem,1fr)] h-11 min-w-0 cursor-pointer items-center justify-center gap-1.5 overflow-hidden rounded-2xl border px-2 text-[11px] font-black transition-all duration-300 ease-out hover:-translate-y-0.5 active:scale-[0.98] focus:outline-none focus:ring-4 focus:ring-violet-100 disabled:opacity-60 sm:h-12 sm:gap-2 sm:px-3 sm:text-xs",
                on
                  ? "border-violet-300 bg-violet-600 text-white shadow-[0_10px_22px_rgba(88,28,135,0.18)]"
                  : "border-slate-200 bg-white text-slate-700 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700",
              ].join(" ")}
            >
              {pending === type ? (
                <Loader2 className="relative z-10 h-4 w-4 animate-spin" />
              ) : (
                <Icon className={["relative z-10 h-4 w-4 transition-transform", on ? "fill-current" : ""].join(" ")} />
              )}
              <StableActionLabel
                className="justify-self-center"
                pending={pending === type}
                label={failedType === type || status === "error" ? "تلاش دوباره" : on ? activeLabel : label}
                pendingLabel={type === "save" ? "در حال ذخیره" : "در حال ثبت"}
                alternatives={[label, activeLabel, "تلاش دوباره"]}
              />
            </button>
          );
        })}
      </div>

      {actionError ? <p role="status" className="text-center text-xs font-bold text-rose-600">{actionError}</p> : null}

      {needLogin ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-700">
          برای حمایت/ذخیره/دنبال‌کردن ابتدا{" "}
          <Link href="/auth2" className="underline">
            وارد شو
          </Link>
          . بعد از ورود همین انتخابت ذخیره می‌شود.
        </div>
      ) : null}
    </div>
  );
}

// self-owning wrapper for standalone use
export default function InteractionButtons({ slug }: { slug: string }) {
  const interaction = useEntityInteraction("product", slug);
  return <InteractionButtonsView {...interaction} />;
}
