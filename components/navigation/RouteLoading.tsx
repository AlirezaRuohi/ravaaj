import type { ReactNode } from "react";
import styles from "./NavigationProgress.module.css";
import { isPublicSkeleton, PublicRouteSkeleton, type PublicSkeletonKind } from "./PublicRouteSkeletons";

type Kind = PublicSkeletonKind | "dashboard" | "product" | "need" | "campaign" | "detail" | "calendar" | "auth";

function Block({ className }: { className: string }) {
  return <div className={`rounded-xl bg-violet-100/80 motion-safe:animate-pulse ${className}`} />;
}

function Surface({ children }: { children: ReactNode }) {
  return <div className="space-y-4 rounded-3xl border border-violet-100 bg-white p-4 sm:p-6">{children}</div>;
}

function DashboardAccountSkeleton() {
  return (
    <div className="space-y-5">
      <Surface>
        <Block className="h-8 w-32 rounded-full" />
        <Block className="h-8 w-40" />
        <Block className="h-5 w-80 max-w-full" />
      </Surface>
      <div className="grid gap-2 rounded-3xl border border-violet-100 bg-white p-2 sm:grid-cols-3 sm:p-3">
        {[0, 1, 2].map((index) => (
          <div key={index} className="flex min-h-[76px] items-center gap-3 rounded-[22px] border border-violet-100 px-4 py-3">
            <Block className="h-11 w-11 shrink-0 !rounded-2xl" />
            <div className="space-y-2"><Block className="h-4 w-20" /><Block className="h-3 w-24" /></div>
          </div>
        ))}
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_390px]">
        <Surface>
          <Block className="h-6 w-36" />
          <div className="flex flex-col items-center gap-4 rounded-[28px] border border-violet-100 p-4 sm:flex-row">
            <Block className="h-20 w-20 shrink-0 !rounded-[28px]" />
            <div className="space-y-2"><Block className="h-5 w-32" /><Block className="h-4 w-24" /></div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[0, 1, 2, 3].map((index) => <div key={index} className="space-y-2"><Block className="h-3 w-20" /><Block className="h-12 w-full" /></div>)}
          </div>
          <Block className="h-11 w-32" />
        </Surface>
        <Surface>
          <Block className="h-6 w-28" />
          {[0, 1, 2].map((index) => <Block key={index} className="h-12 w-full" />)}
        </Surface>
      </div>
    </div>
  );
}

export function RouteLoading({ kind, label, embedded = false, routeBoundary = false }: { kind: Kind; label: string; embedded?: boolean; routeBoundary?: boolean }) {
  const isForm = kind === "product" || kind === "need" || kind === "campaign";
  const publicKind = isPublicSkeleton(kind) ? kind : null;
  const width = kind === "article" ? "max-w-[1200px]" : kind === "blog-list" ? "max-w-[1280px]" : kind === "list" ? "max-w-[1760px]" : kind === "needs-list" || kind === "campaigns" || kind === "need-detail" ? "max-w-[1560px]" : kind === "campaign-detail" ? "max-w-[1600px]" : "max-w-[1500px]";
  const layout = embedded || kind === "home" ? "w-full" : publicKind ? `mx-auto w-full ${width} px-3 py-4 sm:px-5 lg:px-8` : "mx-auto w-full max-w-7xl p-4 sm:p-8";
  return (
    <section dir="rtl" data-route-loading={kind} data-route-boundary-loading={routeBoundary || undefined} aria-busy="true" className={routeBoundary ? `${layout} ${styles.routeBoundary}` : layout}>
      <span role="status" className="sr-only">{label}</span>
      <div className="space-y-5" aria-hidden="true">
        {publicKind ? <PublicRouteSkeleton kind={publicKind} /> : kind === "dashboard" ? <DashboardAccountSkeleton /> : kind === "auth" ? (
          <div className="mx-auto max-w-md pt-10">
            <Surface><Block className="mx-auto h-8 w-32" /><Block className="h-12 w-full" /><Block className="h-12 w-full" /><Block className="h-11 w-full" /></Surface>
          </div>
        ) : kind === "calendar" ? (
          <Surface>
            <Block className="mx-auto h-6 w-32" />
            <div className="grid grid-cols-7 gap-2">
              {Array.from({ length: 28 }, (_, index) => <Block key={index} className="aspect-square" />)}
            </div>
          </Surface>
        ) : (
          <>
            <Surface>
              <Block className="h-8 w-48 max-w-full" />
              <Block className="h-4 w-80 max-w-full" />
            </Surface>
            {isForm ? (
              <div className={kind === "need" ? "mx-auto max-w-3xl" : "grid gap-4 lg:grid-cols-[2fr_1fr]"}>
                <Surface>
                  <Block className="h-12 w-full" />
                  <div className="grid grid-cols-3 gap-2">
                    {[0, 1, 2].map((step) => <Block key={step} className="h-2 w-full" />)}
                  </div>
                  <Block className="h-4 w-24" />
                  <Block className="h-12 w-full" />
                  <Block className={kind === "need" ? "h-36 w-full" : "h-24 w-full"} />
                  <Block className="h-11 w-28" />
                </Surface>
                {kind !== "need" ? <Surface><Block className="h-32 w-full" /><Block className="h-4 w-28" /></Surface> : null}
              </div>
            ) : kind === "detail" ? (
              <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
                <Surface><Block className="aspect-video w-full" /><Block className="h-4 w-full" /><Block className="h-4 w-3/4" /></Surface>
                <Surface><Block className="h-12 w-full" /><Block className="h-10 w-full" /></Surface>
              </div>
            ) : (
              <>
                <Block className="h-10 w-56 max-w-full" />
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {[0, 1, 2].map((card) => (
                    <Surface key={card}>
                      <Block className="aspect-[16/8] w-full" />
                      <Block className="h-5 w-2/3" />
                      <Block className="h-4 w-full" />
                    </Surface>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}
